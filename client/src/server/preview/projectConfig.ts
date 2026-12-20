/**
 * Pure helpers for turning an unfamiliar cloned repository into a small, predictable preview.
 *
 * Nothing here executes repository code. The sandbox runs the inspection script below, returns a
 * JSON snapshot of paths/package manifests/env files, and this module makes all decisions from that
 * snapshot. Keeping the decisions server-side also makes them unit-testable and keeps the script
 * deliberately boring: read a few files, print JSON.
 */

export type PackageManifest = {
  name?: string;
  scripts?: Record<string, unknown>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export type RepoInspection = {
  cwd: string;
  directories: string[];
  packages: Record<string, PackageManifest>;
  envFiles: Record<string, string>;
};

export type ProjectLayout = {
  projectRoot: string;
  frontendDir: string;
  backendDir: string | null;
  frontendKind: "vite" | "node";
  backendKind: "express" | "node";
  frontendScripts: string[];
  backendScripts: string[];
};

/** Only these project-supplied values may cross into a sandbox command. ByteBin env is never copied. */
export const PREVIEW_ENV_KEYS = [
  "MONGODB_URI",
  "MONGO_URI",
  "MONGO_URL",
  "MONGODB_URL",
  "DATABASE_URL",
  "ATLAS_URI",
  "CORS_ORIGIN",
  "CLIENT_URL",
  "API_URL",
  "VITE_API_URL",
  "VITE_BACKEND_URL",
  "NODE_ENV",
] as const;

export type PreviewEnvKey = (typeof PREVIEW_ENV_KEYS)[number];

const ALLOWED_ENV_KEYS = new Set<string>(PREVIEW_ENV_KEYS);
const ENV_LINE = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/;

/** GitHub clone URLs are the only source accepted by the preview runner. */
export function validateGitCloneUrl(value: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "github.com" || parsed.username || parsed.password) return false;
  if (parsed.search || parsed.hash) return false;
  return /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(parsed.pathname);
}

/** Keep branch refs boring: they become a `git` revision, never a shell argument. */
export function normalizeBranch(value: unknown, fallback = "main"): string {
  if (typeof value !== "string") return fallback;
  const branch = value.trim().replace(/^refs\/heads\//, "");
  if (!branch || branch.length > 200 || branch.includes("..") || !/^[A-Za-z0-9._/-]+$/.test(branch)) return fallback;
  return branch;
}

export function normalizePreviewUrl(value: string): string {
  const url = value.trim();
  if (!url) return "";
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function unquoteEnvValue(raw: string): string {
  const value = raw.trim();
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1);
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1);
  // Unquoted dotenv comments start at a whitespace-prefixed `#`; a bare `#` can be part of a URI.
  return value.split(/\s+#/)[0].trim();
}

/**
 * Parses only allowlisted keys from a project `.env`. Values are returned to the caller so they can
 * be injected as command-scoped environment variables; callers must never log or persist them.
 */
export function parsePreviewEnv(text: string): Partial<Record<PreviewEnvKey, string>> {
  const result: Partial<Record<PreviewEnvKey, string>> = {};
  for (const line of text.split(/\r?\n/)) {
    const match = ENV_LINE.exec(line);
    if (!match) continue;
    const [, rawKey, rawValue] = match;
    if (!ALLOWED_ENV_KEYS.has(rawKey)) continue;
    const value = unquoteEnvValue(rawValue);
    if (!value) continue;
    result[rawKey as PreviewEnvKey] = value.slice(0, 4000);
  }
  return result;
}

/** Logs can contain echoed connection strings; replace any known secret before it reaches storage. */
export function redactPreviewSecrets(text: string, secrets: Partial<Record<PreviewEnvKey, string>>): string {
  let result = text;
  const values = Object.values(secrets)
    .filter((value): value is string => typeof value === "string" && value.length >= 4)
    .sort((a, b) => b.length - a.length);
  for (const value of values) {
    result = result.split(value).join("***");
    const encoded = encodeURIComponent(value);
    if (encoded !== value) result = result.split(encoded).join("***");
  }
  return result;
}

function joinPath(root: string, child: string): string {
  if (!child) return root || ".";
  if (!root || root === ".") return child;
  return `${root.replace(/\/$/, "")}/${child.replace(/^\.\//, "")}`;
}

function scriptsOf(layout: RepoInspection, dir: string): string[] {
  const scripts = layout.packages[dir]?.scripts;
  if (!scripts || typeof scripts !== "object") return [];
  return Object.keys(scripts);
}

function hasDependency(manifest: PackageManifest | undefined, name: string): boolean {
  if (!manifest) return false;
  return Boolean(manifest.dependencies?.[name] || manifest.devDependencies?.[name]);
}

function scriptUses(layout: RepoInspection, dir: string, token: string): boolean {
  const scripts = layout.packages[dir]?.scripts;
  if (!scripts || typeof scripts !== "object") return false;
  return Object.values(scripts).some((command) => typeof command === "string" && command.includes(token));
}

function isVite(layout: RepoInspection, dir: string): boolean {
  return hasDependency(layout.packages[dir], "vite") || scriptUses(layout, dir, "vite");
}

function isExpress(layout: RepoInspection, dir: string): boolean {
  return hasDependency(layout.packages[dir], "express") || scriptUses(layout, dir, "express");
}

/**
 * Chooses a frontend and optional backend from the inspected paths. Preference order follows the
 * most common MERN layouts: `client`/`server`, `frontend`/`backend`, then a root app with a sibling
 * API. A missing backend is valid — the preview URL is still exposed on port 5173.
 */
export function detectProjectLayout(repoName: string, inspection: RepoInspection): ProjectLayout | null {
  const directories = new Set(["", ...inspection.directories]);
  const repoDir = inspection.directories.find((dir) => !dir.includes("/") && dir.toLowerCase() === repoName.toLowerCase()) ?? "";
  const root = directories.has(repoDir) ? repoDir : "";
  const child = (name: string) => joinPath(root, name);
  const exists = (dir: string) => directories.has(dir) && Boolean(inspection.packages[dir]);

  const frontendCandidates = [child("client"), child("frontend"), child("web"), child("ui"), root, child("app")];
  const frontendDir = frontendCandidates.find((dir) => exists(dir) && isVite(inspection, dir)) ?? frontendCandidates.find((dir) => exists(dir)) ?? "";
  if (!exists(frontendDir)) return null;

  const backendCandidates = [child("server"), child("backend"), child("api"), root];
  let backendDir: string | null = backendCandidates.find((dir) => dir !== frontendDir && exists(dir) && isExpress(inspection, dir)) ?? null;
  if (!backendDir) {
    // A root Express app is a valid backend even when the frontend lives in client/frontend.
    const rootExpress = root && exists(root) && isExpress(inspection, root) ? root : null;
    backendDir = rootExpress && rootExpress !== frontendDir ? rootExpress : null;
  }

  return {
    projectRoot: root,
    frontendDir,
    backendDir,
    frontendKind: isVite(inspection, frontendDir) ? "vite" : "node",
    backendKind: backendDir && isExpress(inspection, backendDir) ? "express" : "node",
    frontendScripts: scriptsOf(inspection, frontendDir),
    backendScripts: backendDir ? scriptsOf(inspection, backendDir) : [],
  };
}

/** Gathers package manifests and project env files without sourcing or executing any of them. */
export function buildInspectionScript(): string {
  return `
const fs = require("fs");
const path = require("path");
const root = process.cwd();
const skip = new Set([".git", "node_modules", "dist", "build", ".next", "coverage"]);
const directories = [];
function walk(rel, depth) {
  if (depth > 3 || directories.length >= 300) return;
  let entries;
  try { entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    if (!entry.isDirectory() || skip.has(entry.name)) continue;
    const child = rel ? rel + "/" + entry.name : entry.name;
    directories.push(child);
    walk(child, depth + 1);
  }
}
walk("", 0);
const packages = {};
const envFiles = {};
for (const dir of ["", ...directories]) {
  for (const name of ["package.json", ".env", ".env.local"]) {
    const file = path.join(root, dir, name);
    try {
      const stat = fs.statSync(file);
      const limit = name === "package.json" ? 200000 : 32000;
      if (!stat.isFile() || stat.size > limit) continue;
      const text = fs.readFileSync(file, "utf8");
      if (name === "package.json") {
        try { packages[dir] = JSON.parse(text); } catch {}
      } else {
        envFiles[dir ? dir + "/" + name : name] = text;
      }
    } catch {}
  }
}
process.stdout.write(JSON.stringify({ cwd: root, directories, packages, envFiles }));
`;
}

/** Strips any SDK chatter around the JSON payload before handing it to the detector. */
export function parseInspectionOutput(output: string): RepoInspection | null {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(output.slice(start, end + 1)) as Partial<RepoInspection>;
    if (!value || typeof value.cwd !== "string" || !Array.isArray(value.directories)) return null;
    return {
      cwd: value.cwd,
      directories: value.directories.filter((dir): dir is string => typeof dir === "string"),
      packages: value.packages && typeof value.packages === "object" ? value.packages : {},
      envFiles: value.envFiles && typeof value.envFiles === "object" ? value.envFiles : {},
    };
  } catch {
    return null;
  }
}

/** Installs first without secrets; only these commands receive the project's allowlisted env. */
export function startCommands(layout: ProjectLayout): { frontend: string[]; backend: string[] | null } {
  // Vite 6.0.9+ rejects unknown Host headers by default. Sandbox preview domains are always
  // `*.vercel.run`; `startProcesses` injects that suffix through Vite's supported env override.
  // The CLI has no `--allowedHosts` option, so passing it crashes Vite with an unknown-option error.
  const viteHostArgs = ["--host", "0.0.0.0", "--port", "5173", "--strictPort"];
  const frontendArgs = layout.frontendScripts.includes("dev")
    ? ["run", "dev", "--", ...viteHostArgs]
    : layout.frontendScripts.includes("start")
      ? ["run", "start", "--", ...viteHostArgs]
      : ["exec", "vite", ...viteHostArgs];
  const frontend = layout.frontendKind === "vite" ? frontendArgs : ["run", layout.frontendScripts.includes("dev") ? "dev" : "start"];

  if (!layout.backendDir) return { frontend, backend: null };
  const backend = layout.backendScripts.includes("dev") ? ["run", "dev"] : layout.backendScripts.includes("start") ? ["start"] : ["run", "start"];
  return { frontend, backend };
}
