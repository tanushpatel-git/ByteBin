#!/usr/bin/env node

import {
  readdirSync,
  readFileSync,
  existsSync,
  statSync,
  writeFileSync,
  mkdirSync,
  chmodSync,
  rmSync,
} from "node:fs";

import { join, relative, dirname } from "node:path";

import { createInterface } from "node:readline/promises";

import { stdin, stdout } from "node:process";

import { execSync } from "node:child_process";

import { homedir } from "node:os";

import axios from "axios";


// ===============================
// Constants
// ===============================

const DEFAULT_API_URL =
  "http://localhost:8008/api/push/execute";

const DEFAULT_UPDATE_URL =
  "http://localhost:8008/api/update/execute";

const DEFAULT_FRONTEND_URL =
  "http://localhost:3000";

// Auth (login/refresh/logout) lives on the Next.js server; push/update go through the API gateway.
const DEFAULT_AUTH_URL =
  "http://localhost:3000";

// Credentials are stored separately from .byterc.json (plain config) so a shared or committed
// config file can never leak a token. The directory and file are created with restrictive modes.
const CREDENTIALS_DIR =
  join(homedir(), ".bytebin");

const CREDENTIALS_PATH =
  join(CREDENTIALS_DIR, "credentials.json");

// Refresh a little before the access token actually expires so an in-flight push never races it.
const TOKEN_EXPIRY_BUFFER_MS =
  60 * 1000;

const PUSH_TIMEOUT_MS = 150 * 1000; // 150s global cap for the push chain (2 LLM calls + fallback)

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".pnp",
  ".yarn",
  "coverage",
  "out",
  "build",
  ".vercel",
]);

const IGNORED_FILE_PATTERNS = [
  name => name === ".DS_Store",
  name => name === "next-env.d.ts",
  name => name === ".env",
  name => name.startsWith(".env."),
  name => name.endsWith(".pem"),
  name => name.endsWith(".tsbuildinfo"),
  name => name.startsWith(".pnp."),
  name => name.startsWith("npm-debug.log"),
  name => name.startsWith("yarn-debug.log"),
  name => name.startsWith("yarn-error.log"),
  name => name.startsWith(".pnpm-debug.log"),
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB limit per file


// ===============================
// Parse CLI Arguments
// ===============================

function parseArgs() {
  const args = process.argv.slice(2);

  const command = args[0];

  const extra = {};

  const positional = [];

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];

    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }

    const key = arg.slice(2);

    const value =
      args[i + 1] &&
        !args[i + 1].startsWith("--")
        ? args[++i]
        : true;

    extra[key] = value;
  }

  return {
    command,
    extra,
    positional,
  };
}


// ===============================
// Parse a Code ID
// ===============================

// A code id is what the dashboard shows for a repo, e.g. "Bytebin/project-alpha"
// or "Bytebin/project-alpha/src" for a sub repo. A bare "project-alpha/src" is
// accepted too, so a value without the "Bytebin" prefix still works.
//
// A code id may contain spaces ("Bytebin/my project"). Those must be quoted at
// the shell so the id arrives as one argument; the shell normally strips the
// quotes, but any that survive are dropped here so a quoted literal still parses.
function parseCodeId(value) {

  const trimmed = String(value || "").trim();

  const unwrapped =
    trimmed.length > 1 &&
    (
      (trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    )
    ? trimmed.slice(1, -1)
    : trimmed;

  const parts = unwrapped
    .split("/")
    .map(part => part.trim())
    .filter(Boolean);

  if (parts[0] && parts[0].toLowerCase() === "bytebin") {
    parts.shift();
  }

  return {
    mainFileName: parts[0] || null,
    subFileName: parts[1] || null,
  };

}


// ===============================
// Open Browser
// ===============================

function openBrowser(url) {
  try {
    switch (process.platform) {

      case "darwin":
        execSync(`open "${url}"`);
        break;

      case "win32":
        execSync(`start "" "${url}"`);
        break;

      default:
        execSync(`xdg-open "${url}"`);
    }

    console.log(`Opened ${url}`);

  } catch {

    console.error(
      "Failed to open browser."
    );

    process.exit(1);
  }
}


// ===============================
// Read JSON File Safely
// ===============================

function readJson(file) {

  try {

    return JSON.parse(
      readFileSync(file, "utf8")
    );

  }

  catch {

    return null;

  }

}


// ===============================
// Load Config
// ===============================

function loadConfig() {

  const configFiles = [

    join(
      process.cwd(),
      ".byterc.json"
    ),

    join(
      homedir(),
      ".byterc.json"
    ),

  ];

  for (const file of configFiles) {

    if (existsSync(file)) {

      const config =
        readJson(file);

      if (config) {
        return config;
      }

    }

  }

  return {};

}


// ===============================
// Credentials (login session)
// ===============================

// The access token is short-lived (15 min). The long-lived credential is `cliToken`: an opaque
// token minted by `byte login` against /api/auth/cli/login, stored here and never rotated. Each
// exchange at /api/auth/cli/refresh returns a fresh access token and slides the CLI token's own
// expiry another seven days forward, so an actively used CLI stays logged in and an idle one
// expires on its own. Older files may still hold a `refreshToken` (the bb_refresh cookie path);
// that flow is kept as a fallback until the next `byte login` replaces it.

function loadCredentials() {
  try {
    if (!existsSync(CREDENTIALS_PATH)) return null;
    const raw = JSON.parse(readFileSync(CREDENTIALS_PATH, "utf8"));
    return raw && typeof raw === "object" ? raw : null;
  } catch {
    return null;
  }
}

function saveCredentials(creds) {
  mkdirSync(CREDENTIALS_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(CREDENTIALS_PATH, JSON.stringify(creds, null, 2), { mode: 0o600 });
  try { chmodSync(CREDENTIALS_PATH, 0o600); } catch { /* best effort on platforms without chmod */ }
}

function clearCredentials() {
  try { rmSync(CREDENTIALS_PATH, { force: true }); } catch { /* already gone */ }
}

// Pull the bb_refresh cookie value out of an axios Set-Cookie header (one or more cookies).
function extractRefreshCookie(headers) {
  const setCookie = headers && (headers["set-cookie"] || headers["Set-Cookie"]);
  if (!setCookie) return null;
  const list = Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const entry of list) {
    const match = String(entry).match(/(?:^|;\s*)bb_refresh=([^;]*)/);
    if (match && match[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

// Resolve the base URL for auth (Next.js server). Kept separate from the push API URL, which
// points at the API gateway.
function resolveAuthUrl(extra) {
  return (
    extra["auth-url"] ||
    process.env.BYTE_AUTH_URL ||
    loadConfig().authUrl ||
    DEFAULT_AUTH_URL
  ).replace(/\/+$/, "");
}

// The legacy --id flag sends a raw userId in the request body with no token. It trusts a
// client-supplied owner id, so it is off by default; set BYTE_ALLOW_LEGACY_ID=1 to re-enable it
// for scripts that predate `byte login`.
function resolveLegacyId(extra) {
  const raw = extra.id;
  if (typeof raw !== "string" || !raw) return null;
  if (process.env.BYTE_ALLOW_LEGACY_ID !== "1") {
    console.error(
      "Passing --id without logging in is disabled. Run 'byte login', or set BYTE_ALLOW_LEGACY_ID=1 to allow the legacy path."
    );
    process.exit(1);
  }
  return raw;
}

// Return a valid access token, transparently refreshing it when it is expired or about to expire.
// Returns null if the refresh fails (session revoked/expired) so the caller can prompt to log in.
async function ensureFreshToken(creds, authBase) {
  const expiresAt = typeof creds.expiresAt === "number" ? creds.expiresAt : 0;
  if (Date.now() < expiresAt - TOKEN_EXPIRY_BUFFER_MS && creds.accessToken) {
    return creds.accessToken;
  }

  // Preferred flow: exchange the stable CLI token for a fresh 15-minute access token. Nothing is
  // rotated — the server slides the token's own seven-day expiry on every use — so a response that
  // is lost in flight cannot deaden the credentials we stored.
  if (creds.cliToken) {
    try {
      const response = await axios.post(
        `${authBase}/api/auth/cli/refresh`,
        {},
        {
          headers: { Authorization: `Bearer ${creds.cliToken}` },
          timeout: 15 * 1000,
          validateStatus: () => true,
        }
      );

      if (response.status !== 200 || !response.data?.accessToken) {
        return null;
      }

      const expiresIn = Number(response.data.expiresIn) || 900;

      creds.accessToken = response.data.accessToken;
      creds.expiresAt = Date.now() + expiresIn * 1000;
      const slid = response.data.cliExpiresAt ? Date.parse(response.data.cliExpiresAt) : 0;
      if (slid) creds.cliExpiresAt = slid;
      if (response.data.user) creds.user = response.data.user;

      saveCredentials(creds);
      return creds.accessToken;
    } catch {
      return null;
    }
  }

  if (!creds.refreshToken) return creds.accessToken || null;

  try {
    const response = await axios.post(
      `${authBase}/api/auth/refresh`,
      {},
      {
        headers: { Cookie: `bb_refresh=${encodeURIComponent(creds.refreshToken)}` },
        timeout: 15 * 1000,
        validateStatus: () => true,
      }
    );

    if (response.status !== 200 || !response.data?.accessToken) {
      return null;
    }

    const rotated = extractRefreshCookie(response.headers) || creds.refreshToken;
    const expiresIn = Number(response.data.expiresIn) || 900;

    creds.accessToken = response.data.accessToken;
    creds.refreshToken = rotated;
    creds.expiresAt = Date.now() + expiresIn * 1000;
    if (response.data.user) creds.user = response.data.user;

    saveCredentials(creds);
    return creds.accessToken;
  } catch {
    return null;
  }
}


// ===============================
// Auth Commands
// ===============================

async function loginCommand(extra) {
  const authBase = resolveAuthUrl(extra);
  // Read before we overwrite: a successful login revokes whatever token this machine replaced.
  const previous = loadCredentials();

  let email = typeof extra.email === "string" ? extra.email : null;
  let password = typeof extra.password === "string" ? extra.password : null;

  const rl = createInterface({ input: stdin, output: stdout });

  try {
    if (!email) email = (await rl.question("Email: ")).trim();
    if (!password) password = await rl.question("Password: ");
  } finally {
    rl.close();
  }

  if (!email || !password) {
    console.error("Email and password are required.");
    process.exit(1);
  }

  console.log(`Logging in to ${authBase} ...`);

  try {
    const response = await axios.post(
      `${authBase}/api/auth/cli/login`,
      { email, password },
      { timeout: 20 * 1000, validateStatus: () => true }
    );

    if (response.status !== 200 || !response.data?.accessToken) {
      const message = response.data?.message || `HTTP ${response.status}`;
      console.error(`Login failed: ${message}`);
      process.exit(1);
    }

    const expiresIn = Number(response.data.expiresIn) || 900;
    const user = response.data.user || {};

    // Only after the new token is in hand: retire the previous one against the server it belongs to,
    // so repeated logins on one machine do not accumulate live CLI sessions. Best effort — if this
    // fails the old token still lapses on its own seven-day window.
    if (previous?.cliToken && previous.cliToken !== response.data.cliToken) {
      try {
        await axios.post(
          `${previous.authUrl || authBase}/api/auth/cli/logout`,
          {},
          {
            headers: { Authorization: `Bearer ${previous.cliToken}` },
            timeout: 10 * 1000,
            validateStatus: () => true,
          }
        );
      } catch { /* the old row expires on its own if this fails */ }
    }

    const saved = {
      accessToken: response.data.accessToken,
      cliToken: response.data.cliToken,
      expiresAt: Date.now() + expiresIn * 1000,
      authUrl: authBase,
      user: { id: user.id, name: user.name, email: user.email },
    };

    const cliExpiresAt = response.data.cliExpiresAt ? Date.parse(response.data.cliExpiresAt) : 0;
    if (cliExpiresAt) saved.cliExpiresAt = cliExpiresAt;

    saveCredentials(saved);

    console.log(`Logged in as ${user.email || email}`);
  } catch (error) {
    console.error(`Login failed: ${error.response ? `HTTP ${error.response.status}` : error.message}`);
    process.exit(1);
  }
}

async function logoutCommand() {
  const creds = loadCredentials();
  const authBase = creds?.authUrl || DEFAULT_AUTH_URL;

  if (creds?.cliToken) {
    try {
      await axios.post(
        `${authBase}/api/auth/cli/logout`,
        {},
        {
          headers: { Authorization: `Bearer ${creds.cliToken}` },
          timeout: 10 * 1000,
          validateStatus: () => true,
        }
      );
    } catch { /* best effort — always clear local credentials */ }
  } else if (creds?.refreshToken) {
    // Pre-cliToken credentials file: revoke through the old cookie route before deleting it.
    try {
      await axios.post(
        `${authBase}/api/auth/logout`,
        {},
        {
          headers: { Cookie: `bb_refresh=${encodeURIComponent(creds.refreshToken)}` },
          timeout: 10 * 1000,
          validateStatus: () => true,
        }
      );
    } catch { /* best effort — always clear local credentials */ }
  }

  clearCredentials();
  console.log("Logged out.");
}

async function whoamiCommand() {
  const creds = loadCredentials();

  if (!creds?.accessToken && !creds?.refreshToken && !creds?.cliToken) {
    console.log("Not logged in. Run 'byte login'.");
    return;
  }

  const user = creds.user || {};
  console.log(`Logged in as ${user.email || "(unknown)"}${user.name ? ` (${user.name})` : ""}`);

  // An expired CLI token is terminal (the next refresh will 401), so it takes precedence over the
  // access-token note, which only promises a refresh that would fail the same way.
  if (creds.cliExpiresAt && Date.now() >= creds.cliExpiresAt) {
    console.log("CLI session expired; run 'byte login' again.");
  } else if (creds.expiresAt && Date.now() >= creds.expiresAt) {
    console.log("Access token expired; it will be refreshed on the next push/update.");
  }
}


// ===============================
// Walk Files Recursively
// ===============================

function walkFiles(
  dir,
  baseDir,
  files = {}
) {

  let entries;

  try {

    entries = readdirSync(
      dir,
      {
        withFileTypes: true,
      }
    );

  }

  catch {

    return files;

  }


  for (const entry of entries) {

    const fullPath = join(
      dir,
      entry.name
    );


    // Ignore by file name/pattern

    if (
      IGNORED_FILE_PATTERNS.some(
        fn => fn(entry.name)
      )
    ) {

      continue;

    }


    if (
      entry.isDirectory() &&
      (
        IGNORED_DIRS.has(
          entry.name
        ) ||

        entry.name.startsWith(".")
      )
    ) {

      continue;

    }


    // Recurse into other directories

    if (entry.isDirectory()) {

      walkFiles(
        fullPath,
        baseDir,
        files
      );

      continue;

    }


    // Check file size before reading

    try {

      const stats = statSync(fullPath);

      if (stats.size > MAX_FILE_SIZE_BYTES) {
        console.error(
          `Error: '${entry.name}' exceeds the ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB file size limit (${(stats.size / (1024 * 1024)).toFixed(2)} MB).`
        );
        process.exit(1);
      }

    }

    catch {

      // Skip if we can't stat

      continue;

    }


    // Read file

    try {

      const relativePath =
        relative(
          baseDir,
          fullPath
        );

      files[relativePath] =
        readFileSync(
          fullPath,
          "utf8"
        );

    }

    catch {

      // Ignore binary files

    }

  }

  return files;

}


// ===============================
// Staging
// ===============================

const STAGING_DIR = ".byte";
const STAGING_FILE = "index.json";

function getStagingPath() {
  return join(process.cwd(), STAGING_DIR, STAGING_FILE);
}

function addCommand(paths) {
  const baseDir = process.cwd();

  if (paths.length === 0) {
    console.error("Usage: byte add <path> [<path> ...]");
    console.error("       byte add .");
    process.exit(1);
  }

  let staged = [];

  if (paths.length === 1 && paths[0] === ".") {
    staged = Object.keys(
      walkFiles(baseDir, baseDir)
    );
  } else {
    for (const p of paths) {
      const fullPath = join(baseDir, p);

      if (!existsSync(fullPath)) {
        console.error(
          `Error: '${p}' does not exist`
        );
        process.exit(1);
      }

      const stats = statSync(fullPath);

      if (stats.isDirectory()) {
        staged.push(
          ...Object.keys(
            walkFiles(
              fullPath,
              baseDir
            )
          )
        );
      } else {
        if (
          IGNORED_FILE_PATTERNS.some(
            fn => fn(p)
          )
        ) {
          console.warn(
            `Warning: '${p}' is ignored, skipping`
          );
          continue;
        }

        if (
          stats.size >
          MAX_FILE_SIZE_BYTES
        ) {
          console.error(
            `Error: '${p}' exceeds the ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB file size limit`
          );
          process.exit(1);
        }

        const relPath = relative(
          baseDir,
          fullPath
        );

        try {
          readFileSync(
            fullPath,
            "utf8"
          );
          staged.push(relPath);
        } catch {
          console.warn(
            `Warning: '${p}' is not a readable text file, skipping`
          );
        }
      }
    }
  }

  if (staged.length === 0) {
    console.log("No files staged.");
    return;
  }

  const stagingPath = getStagingPath();
  mkdirSync(dirname(stagingPath), { recursive: true });

  writeFileSync(
    stagingPath,
    JSON.stringify(
      { files: staged },
      null,
      2
    )
  );

  console.log(
    `Staged ${staged.length} file(s)`
  );
}


// ===============================
// Push Code
// ===============================

async function pushCode(extra, positional) {

  // Filled in below once the code id is known (positional, --code-id, or a prompt).
  let mainFileName = null;
  let subFileName = null;

  const stagingPath =
    getStagingPath();

  if (
    !existsSync(stagingPath)
  ) {

    console.error(
      "No files staged."
    );

    console.error(
      "Run 'byte add .' to stage all files, or 'byte add <path>' to stage specific files."
    );

    process.exit(1);

  }

  const staging =
    readJson(stagingPath);

  if (
    !staging ||
    !Array.isArray(
      staging.files
    ) ||
    staging.files.length === 0
  ) {

    console.error(
      "No files staged."
    );

    console.error(
      "Run 'byte add .' to stage all files."
    );

    process.exit(1);

  }


  const config =
    loadConfig();

  const apiUrl =

    extra.api ||

    process.env.BYTE_API ||

    config.apiUrl ||

    DEFAULT_API_URL;


  const baseDir =
    process.cwd();

  console.log(
    `Pushing code from:\n${baseDir}`
  );

  console.log(
    `API: ${apiUrl}`
  );


  const files = {};

  for (const filePath of
    staging.files
  ) {

    const fullPath =
      join(baseDir, filePath);

    if (
      !existsSync(fullPath)
    ) {

      console.warn(
        `Warning: '${filePath}' no longer exists, skipping`
      );

      continue;

    }

    try {

      const stats =
        statSync(fullPath);

      if (
        stats.size >
        MAX_FILE_SIZE_BYTES
      ) {

        console.warn(
          `Warning: '${filePath}' exceeds size limit, skipping`
        );

        continue;

      }

      files[filePath] =
        readFileSync(
          fullPath,
          "utf8"
        );

    } catch {

      console.warn(
        `Warning: '${filePath}' is not readable, skipping`
      );

    }

  }

  const fileCount =
    Object.keys(files).length;

  if (fileCount === 0) {

    console.log(
      "No files to push."
    );

    return;

  }

  console.log(
    `Pushing ${fileCount} file(s)`
  );


  let codeId = positional[0] || extra["code-id"] || null;

  const rl = createInterface({
    input: stdin,
    output: stdout,
  });

  if (!codeId) {

    codeId = (
      await rl.question(
        "Enter the code ID (quote it if it has spaces, e.g. \"Bytebin/project-alpha/src\"): "
      )
    ).trim();

  }

  if (!codeId) {

    rl.close();

    console.error(
      "Code ID is required."
    );

    process.exit(1);

  }

  ({ mainFileName, subFileName } = parseCodeId(codeId));

  if (!mainFileName) {

    rl.close();

    console.error(
      `Invalid code ID '${codeId}'. Expected 'Bytebin/<main>[/<sub>]'.`
    );

    process.exit(1);

  }

  // Resolve identity: the legacy --id path (gated behind BYTE_ALLOW_LEGACY_ID) or the login session.
  let pushId = resolveLegacyId(extra);
  let authHeader = null;

  if (!pushId) {

    const creds = loadCredentials();

    if (!creds || (!creds.accessToken && !creds.refreshToken && !creds.cliToken)) {

      rl.close();

      console.error(
        "Not logged in. Run 'byte login' first."
      );

      process.exit(1);

    }

    const authBase = creds.authUrl || resolveAuthUrl(extra);

    const token = await ensureFreshToken(creds, authBase);

    if (!token) {

      rl.close();

      console.error(
        "Your session has expired. Run 'byte login' again."
      );

      process.exit(1);

    }

    authHeader = `Bearer ${token}`;

  }

  rl.close();

  console.log(
    `Code ID: ${codeId}`
  );


  try {

    const response =
      await axios.post(apiUrl, {

        files,

        cwd: baseDir, 

        ...(pushId ? { userId: pushId } : {}),

        mainFileName,

        subFileName,

      }, {

        headers: {

          "Content-Type":
            "application/json",

          ...(authHeader ? { Authorization: authHeader } : {}),

        },

        timeout:
          PUSH_TIMEOUT_MS,

      });


    console.log(
      "Push successful"
    );

  }

  catch (error) {

    console.error(
      "Push failed:"
    );

    console.error(
      error.response
        ? `HTTP ${error.response.status}: ${error.response.statusText}`
        : error.message
    );

    process.exit(1);

  }

}


// ===============================
// Update Code
// ===============================

async function updateCode(extra, positional) {

  const { mainFileName, subFileName } = parseCodeId(
    positional[0] || extra["code-id"] || ""
  );

  const stagingPath =
    getStagingPath();

  if (
    !existsSync(stagingPath)
  ) {

    console.error(
      "No files staged."
    );

    console.error(
      "Run 'byte add .' to stage all files, or 'byte add <path>' to stage specific files."
    );

    process.exit(1);

  }

  const staging =
    readJson(stagingPath);

  if (
    !staging ||
    !Array.isArray(
      staging.files
    ) ||
    staging.files.length === 0
  ) {

    console.error(
      "No files staged."
    );

    console.error(
      "Run 'byte add .' to stage all files."
    );

    process.exit(1);

  }


  const config =
    loadConfig();

  const apiUrl =

    extra.api ||

    process.env.BYTE_API ||

    config.apiUrl ||

    DEFAULT_UPDATE_URL;


  const baseDir =
    process.cwd();

  console.log(
    `Updating code from:\n${baseDir}`
  );

  console.log(
    `API: ${apiUrl}`
  );


  const files = {};

  for (const filePath of
    staging.files
  ) {

    const fullPath =
      join(baseDir, filePath);

    if (
      !existsSync(fullPath)
    ) {

      console.warn(
        `Warning: '${filePath}' no longer exists, skipping`
      );

      continue;

    }

    try {

      const stats =
        statSync(fullPath);

      if (
        stats.size >
        MAX_FILE_SIZE_BYTES
      ) {

        console.warn(
          `Warning: '${filePath}' exceeds size limit, skipping`
        );

        continue;

      }

      files[filePath] =
        readFileSync(
          fullPath,
          "utf8"
        );

    } catch {

      console.warn(
        `Warning: '${filePath}' is not readable, skipping`
      );

    }

  }

  const fileCount =
    Object.keys(files).length;

  if (fileCount === 0) {

    console.log(
      "No files to update."
    );

    return;

  }

  console.log(
    `Updating ${fileCount} file(s)`
  );


  // Resolve identity: the legacy --id path (gated behind BYTE_ALLOW_LEGACY_ID) or the login session.
  let userId = resolveLegacyId(extra);
  let authHeader = null;

  if (!userId) {

    const creds = loadCredentials();

    if (!creds || (!creds.accessToken && !creds.refreshToken && !creds.cliToken)) {

      console.error(
        "Not logged in. Run 'byte login' first."
      );

      process.exit(1);

    }

    const authBase = creds.authUrl || resolveAuthUrl(extra);

    const token = await ensureFreshToken(creds, authBase);

    if (!token) {

      console.error(
        "Your session has expired. Run 'byte login' again."
      );

      process.exit(1);

    }

    authHeader = `Bearer ${token}`;

  }


  try {

    const response =
      await axios.put(apiUrl, {

        files,

        cwd: baseDir, 

        ...(userId ? { userId } : {}),

        mainFileName,

        subFileName,

      }, {

        headers: {

          "Content-Type":
            "application/json",

          ...(authHeader ? { Authorization: authHeader } : {}),

        },

        timeout:
          PUSH_TIMEOUT_MS,

      });


    console.log(
      "Update successful"
    );

  }

  catch (error) {

    console.error(
      "Update failed:"
    );

    console.error(
      error.response
        ? `HTTP ${error.response.status}: ${error.response.statusText}`
        : error.message
    );

    process.exit(1);

  }

}


// ===============================
// Help
// ===============================

function showHelp() {

  console.log("");

  console.log(
    "Usage:"
  );

  console.log(
    "  byte <command> [options]"
  );

  console.log("");

  console.log(
    "Commands:"
  );

  console.log(
    "  run"
  );

  console.log(
    "      Open frontend in browser"
  );

  console.log("");

  console.log(
    "  login [--email value] [--password value]"
  );

  console.log(
    "      Sign in and store credentials in ~/.bytebin/credentials.json"
  );

  console.log("");

  console.log(
    "  logout"
  );

  console.log(
    "      Sign out and delete stored credentials"
  );

  console.log("");

  console.log(
    "  whoami"
  );

  console.log(
    "      Show the signed-in user"
  );

  console.log("");

  console.log(
    "  add ."
  );

  console.log(
    "    Stage all project files"
  );

  console.log("");

  console.log(
    "  add <path> [<path> ...]"
  );

  console.log(
    "      Stage specific files or directories"
  );

  console.log("");

  console.log(
    "  push [code-id]"
  );

  console.log(
    "      Push staged files (uses your login; prompts for the code ID if omitted)"
  );

  console.log("");

  console.log(
    "  update [code-id]"
  );

  console.log(
    "      Update staged files (uses your login)"
  );

  console.log("");

  console.log(
    "Examples:"
  );

  console.log(
    "byte run"
  );

  console.log(
    "byte login"
  );

  console.log(
    "byte add ."
  );

  console.log(
    "byte add src/main.js src/utils.js"
  );

  console.log(
    "  byte push \"Bytebin/Array/Sliding Window\""
  );

  console.log(
    "  byte push --api http://localhost:5000/api/push/execute"
  );

  console.log("");

  console.log(
    "Environment Variable:"
  );

  console.log(
    "  BYTE_API=http://localhost:5000/api/push/execute"
  );

  console.log(
    "  BYTE_AUTH_URL=http://localhost:3000"
  );

  console.log(
    "  BYTE_ALLOW_LEGACY_ID=1  # allow push/update with --id and no login"
  );

  console.log("");

  console.log(
    "Config File (.byterc.json)"
  );

  console.log(`{
  "apiUrl": "http://localhost:5000/api/push/execute",
  "authUrl": "http://localhost:3000"
}`);

  console.log("");

}


// ===============================
// Main
// ===============================

const {
  command,
  extra,
  positional,
} = parseArgs();


switch (command) {

  case "run":

    openBrowser(
      DEFAULT_FRONTEND_URL
    );

    break;


  case "login":

    await loginCommand(extra);

    break;


  case "logout":

    await logoutCommand();

    break;


  case "whoami":

    await whoamiCommand();

    break;


  case "add":

    addCommand(
      positional
    );

    break;


  case "push":

    await pushCode(
      extra,
      positional
    );

    break;


  case "update":

    await updateCode(
      extra,
      positional
    );

    break;


  default:

    showHelp();
    process.exit(1);

}