import "server-only";

import { randomUUID } from "node:crypto";
import { Writable } from "node:stream";
import { Sandbox, type Command } from "@vercel/sandbox";
import { serverEnv } from "@/lib/env";
import { getAuthorizedRepo, getInstallationToken } from "@/server/github/app";
import {
  appendPreviewLogs,
  createPreviewSessionGuarded,
  findActivePreviewSession,
  findPreviewSession,
  findPreviewSessionById,
  publicPreviewSession,
  updatePreviewSession,
  type PreviewSessionRow,
} from "@/server/preview/preview-session.repository";
import {
  buildInspectionScript,
  detectProjectLayout,
  normalizeBranch,
  normalizePreviewUrl,
  parseInspectionOutput,
  parsePreviewEnv,
  redactPreviewSecrets,
  startCommands,
  validateGitCloneUrl,
  type PreviewEnvKey,
  type ProjectLayout,
} from "@/server/preview/projectConfig";

export class PreviewRequestError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "PreviewRequestError";
  }
}

type SandboxHandle = Awaited<ReturnType<typeof Sandbox.create>>;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function settings() {
  return {
    vcpus: clamp(serverEnv.VERCEL_SANDBOX_VCPUS, 1, 4),
    timeoutMs: clamp(serverEnv.VERCEL_SANDBOX_TIMEOUT_MS, 5 * 60_000, 45 * 60_000),
    maxPerUser: clamp(serverEnv.VERCEL_SANDBOX_MAX_PER_USER, 1, 10),
    maxActive: clamp(serverEnv.VERCEL_SANDBOX_MAX_ACTIVE, 1, 10),
    creationsPerMonth: clamp(serverEnv.VERCEL_SANDBOX_CREATIONS_PER_MONTH, 1, 5000),
  };
}

/** Explicit credentials are only sent when all three are present; otherwise the SDK uses OIDC. */
function sandboxCredentials() {
  const token = serverEnv.VERCEL_TOKEN;
  const teamId = serverEnv.VERCEL_TEAM_ID;
  const projectId = serverEnv.VERCEL_PROJECT_ID;
  return token && teamId && projectId ? { token, teamId, projectId } : undefined;
}

function describeSandboxError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (/credential|oidc|vercel link|vercel env pull|token/i.test(raw)) {
    return "Vercel Sandbox is not configured. Run `npx vercel link` and `npx vercel env pull`, or set VERCEL_TOKEN, VERCEL_TEAM_ID and VERCEL_PROJECT_ID on the server.";
  }
  return raw.slice(0, 1200);
}

function sandboxPath(cwd: string, dir: string): string {
  if (!dir || dir === ".") return cwd;
  if (dir.startsWith("/")) return dir;
  return `${cwd.replace(/\/$/, "")}/${dir.replace(/^\.\//, "")}`;
}

/** Clone credentials must not survive into install scripts that can read the sandbox filesystem. */
async function scrubGitCredentials(sandbox: SandboxHandle, owner: string, repoName: string): Promise<void> {
  const publicUrl = `https://github.com/${owner}/${repoName}.git`;
  for (const dir of [sandbox.cwd, sandboxPath(sandbox.cwd, repoName)]) {
    try {
      await sandbox.runCommand({
        cmd: "git",
        args: ["-C", dir, "remote", "set-url", "origin", publicUrl],
        timeoutMs: 30_000,
      });
      await sandbox.runCommand({
        cmd: "git",
        args: ["-C", dir, "config", "--unset-all", "http.https://github.com/.extraheader"],
        timeoutMs: 30_000,
      });
    } catch {
      // Not every image uses git remotes for source clones; absence is already safe.
    }
  }
}

/** Debounced, redacted log sink. Only cleaned text is ever written to Postgres. */
function createLogSink(sessionId: string, secrets: Partial<Record<PreviewEnvKey, string>>) {
  let buffered = "";
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = async () => {
    const text = buffered;
    buffered = "";
    if (!text) return;
    await appendPreviewLogs(sessionId, text);
  };

  const stream = new Writable({
    write(chunk, _encoding, callback) {
      const text = redactPreviewSecrets(chunk.toString("utf8"), secrets);
      buffered = (buffered + text).slice(-40_000);
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          void flush().catch((error) => console.error("Failed to persist preview logs", error));
        }, 500);
      }
      callback();
    },
  });

  return {
    stream,
    async close() {
      if (timer) clearTimeout(timer);
      timer = null;
      await flush();
      stream.end();
    },
  };
}

async function runLoggedCommand(
  sandbox: SandboxHandle,
  sessionId: string,
  label: string,
  params: { cmd: string; args: string[]; cwd: string; env?: Record<string, string>; timeoutMs?: number },
  secrets: Partial<Record<PreviewEnvKey, string>>,
): Promise<void> {
  const sink = createLogSink(sessionId, secrets);
  await appendPreviewLogs(sessionId, `\n$ ${label}\n`);
  try {
    const result = await sandbox.runCommand({
      cmd: params.cmd,
      args: params.args,
      cwd: params.cwd,
      env: params.env ?? {},
      timeoutMs: params.timeoutMs,
      stdout: sink.stream,
      stderr: sink.stream,
    });
    await sink.close();
    if (result.exitCode !== 0) throw new Error(`${label} exited with code ${result.exitCode}`);
  } catch (error) {
    await sink.close();
    throw error;
  }
}

/** Detached commands keep streaming after `runCommand` resolves; follow their log feed in background. */
function collectCommandLogs(command: Command, sessionId: string, secrets: Partial<Record<PreviewEnvKey, string>>): void {
  void (async () => {
    try {
      for await (const log of command.logs()) {
        await appendPreviewLogs(sessionId, redactPreviewSecrets(log.data, secrets));
      }
    } catch (error) {
      console.error("Failed to follow preview command logs", error);
    }
  })();
}

function collectSecrets(inspection: { envFiles: Record<string, string> }): Partial<Record<PreviewEnvKey, string>> {
  const secrets: Partial<Record<PreviewEnvKey, string>> = {};
  for (const [, text] of Object.entries(inspection.envFiles).sort(([a], [b]) => a.localeCompare(b))) {
    Object.assign(secrets, parsePreviewEnv(text));
  }
  return secrets;
}

async function waitForPreview(url: string, timeoutMs = 20_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { method: "GET", signal: AbortSignal.timeout(3000), cache: "no-store" });
      // A 403 from Vite's host check or a 502 from the sandbox proxy is not a usable preview.
      if (response.ok) return true;
    } catch {
      // The dev server may still be booting; keep polling until the deadline.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

/**
 * Creates the database row and returns immediately. The actual clone/install/start work is done by
 * `startPreviewSession` from Next's `after()`, so an HTTP request never waits on `npm install`.
 */
export async function requestPreviewSession(
  userId: string,
  repoId: string,
  branchInput?: string,
): Promise<{ session: PreviewSessionRow; created: boolean }> {
  const repo = await getAuthorizedRepo(userId, repoId);
  if (!repo) throw new PreviewRequestError("Repository not found", 404);
  if (!validateGitCloneUrl(repo.clone_url)) {
    throw new PreviewRequestError("Only HTTPS GitHub repositories can be previewed", 400);
  }

  const branch = normalizeBranch(branchInput, repo.default_branch || "main");
  const active = await findActivePreviewSession(userId, repoId);
  if (active) return { session: active, created: false };

  const config = settings();
  const sessionId = randomUUID();
  const result = await createPreviewSessionGuarded(
    { userId, repoId, sandboxName: `bytebin-preview-${sessionId}`, branch, timeoutMs: config.timeoutMs },
    config,
  );
  if (!result.ok) throw new PreviewRequestError(result.reason, 429);
  return { session: result.session, created: true };
}

async function installDependencies(
  sandbox: SandboxHandle,
  sessionId: string,
  layout: ProjectLayout,
  timeoutMs: number,
): Promise<void> {
  const cwd = sandbox.cwd;
  const paths = [...new Set([layout.frontendDir, layout.backendDir].filter((dir): dir is string => Boolean(dir)))];
  for (const dir of paths) {
    await runLoggedCommand(
      sandbox,
      sessionId,
      `npm install in ${dir || "repository root"}`,
      {
        cmd: "npm",
        args: ["install", "--no-audit", "--no-fund"],
        cwd: sandboxPath(cwd, dir),
        // Install scripts are untrusted: they run without the project's database credentials.
        env: {},
        timeoutMs: Math.min(10 * 60_000, timeoutMs),
      },
      {},
    );
  }
}

async function startProcesses(
  sandbox: SandboxHandle,
  session: PreviewSessionRow,
  layout: ProjectLayout,
  secrets: Partial<Record<PreviewEnvKey, string>>,
  timeoutMs: number,
): Promise<void> {
  const commands = startCommands(layout);
  const cwd = sandbox.cwd;

  const frontend = await sandbox.runCommand({
    cmd: "npm",
    args: commands.frontend,
    cwd: sandboxPath(cwd, layout.frontendDir),
    // Vite's CLI has no supported `--allowedHosts` flag. This env override is the documented way
    // to allow the sandbox preview host without opening the dev server to arbitrary hosts.
    env: {
      ...secrets,
      HOST: "0.0.0.0",
      PORT: "5173",
      __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS: ".vercel.run",
    },
    detached: true,
    timeoutMs,
  });
  collectCommandLogs(frontend, session.id, secrets);
  await appendPreviewLogs(session.id, `\nFrontend command dispatched on ${normalizePreviewUrl(sandbox.domain(5173))}\n`);

  if (layout.backendDir && commands.backend) {
    const backend = await sandbox.runCommand({
      cmd: "npm",
      args: commands.backend,
      cwd: sandboxPath(cwd, layout.backendDir),
      env: { ...secrets, HOST: "0.0.0.0", PORT: "5000" },
      detached: true,
      timeoutMs,
    });
    collectCommandLogs(backend, session.id, secrets);
    await appendPreviewLogs(session.id, `\nBackend command dispatched on ${normalizePreviewUrl(sandbox.domain(5000))}\n`);
  }
}

/** Background worker: clone, inspect, install, start, then persist the public preview URLs. */
export async function startPreviewSession(sessionId: string): Promise<void> {
  const session = await findPreviewSessionById(sessionId);
  if (!session || session.status === "stopped" || session.status === "expired") return;

  let sandbox: SandboxHandle | null = null;
  try {
    await updatePreviewSession(sessionId, { status: "starting", error: null });
    const repo = await getAuthorizedRepo(session.user_id, session.repo_id);
    if (!repo) throw new PreviewRequestError("Repository is no longer connected to this account", 404);
    if (!validateGitCloneUrl(repo.clone_url)) throw new PreviewRequestError("Repository clone URL is not an HTTPS GitHub URL", 400);

    const config = settings();
    const token = await getInstallationToken(repo.github_installation_id);
    sandbox = await Sandbox.create({
      name: session.sandbox_name,
      source: {
        type: "git",
        url: repo.clone_url,
        username: "x-access-token",
        password: token,
        depth: 1,
        revision: session.branch,
      },
      ports: [5173, 5000],
      timeout: config.timeoutMs,
      resources: { vcpus: config.vcpus },
      persistent: false,
      env: { CI: "true", NPM_CONFIG_AUDIT: "false", NPM_CONFIG_FUND: "false" },
      tags: { purpose: "bytebin-preview", user: session.user_id, repo: session.repo_id },
      ...sandboxCredentials(),
    });
    await appendPreviewLogs(sessionId, `Sandbox ${sandbox.name} created from ${repo.full_name}@${session.branch}\n`);
    await scrubGitCredentials(sandbox, repo.owner, repo.name);

    const inspectionResult = await sandbox.runCommand({
      cmd: "node",
      args: ["-e", buildInspectionScript()],
      cwd: sandbox.cwd,
      timeoutMs: 60_000,
    });
    const inspection = parseInspectionOutput(await inspectionResult.stdout());
    const layout = inspection ? detectProjectLayout(repo.name, inspection) : null;
    if (!layout || !inspection) {
      throw new PreviewRequestError("No Vite/Node project was found at the repository root, client/, or frontend/", 400);
    }
    const secrets = collectSecrets(inspection);
    await updatePreviewSession(sessionId, { project_root: layout.projectRoot });

    // Parse first, then remove the files: install scripts can read the sandbox filesystem but never
    // see the allowlisted values as environment variables until the runtime commands below.
    for (const envPath of Object.keys(inspection.envFiles)) {
      try {
        await sandbox.fs.unlink(sandboxPath(sandbox.cwd, envPath));
      } catch {
        // Already removed or outside the clone — safe either way.
      }
    }
    if (Object.keys(inspection.envFiles).length > 0) {
      await appendPreviewLogs(sessionId, "Project .env files were removed; only allowlisted values were injected into runtime commands.\n");
    }

    await installDependencies(sandbox, sessionId, layout, config.timeoutMs);
    await startProcesses(sandbox, session, layout, secrets, config.timeoutMs);

    const previewUrl = normalizePreviewUrl(sandbox.domain(5173));
    const backendUrl = layout.backendDir ? normalizePreviewUrl(sandbox.domain(5000)) : null;
    const reachable = await waitForPreview(previewUrl);
    if (!reachable) {
      throw new Error("Preview server did not answer successfully within 20s; check the command logs above.");
    }

    await updatePreviewSession(sessionId, {
      status: "running",
      frontend_url: previewUrl,
      backend_url: backendUrl,
      error: null,
    });
  } catch (error) {
    const message = describeSandboxError(error);
    await appendPreviewLogs(sessionId, `\nPreview failed: ${message}\n`);
    await updatePreviewSession(sessionId, { status: "failed", error: message });
    if (sandbox) {
      try {
        await sandbox.delete({ deleteOrphanSnapshots: true });
      } catch (cleanupError) {
        console.error("Failed to clean up preview sandbox", cleanupError);
      }
    }
  }
}

/** Stops the VM and removes it so it no longer counts toward Vercel's concurrency allowance. */
export async function stopPreviewSession(userId: string, sessionId: string): Promise<PreviewSessionRow | null> {
  const session = await findPreviewSession(userId, sessionId);
  if (!session) return null;

  try {
    const sandbox = await Sandbox.get({ name: session.sandbox_name, ...sandboxCredentials() });
    await sandbox.delete({ deleteOrphanSnapshots: true });
  } catch (error) {
    // A sandbox that already timed out or was deleted is still a successful stop from the user's view.
    const message = describeSandboxError(error);
    await appendPreviewLogs(session.id, `\nStop cleanup: ${message}\n`);
  }

  await appendPreviewLogs(session.id, "\nPreview stopped by user.\n");
  return updatePreviewSession(session.id, { status: "stopped", error: null });
}

export { publicPreviewSession };
