"use strict";

const fs = require("node:fs");
const path = require("node:path");

const LEVELS = { log: "info", info: "info", warn: "warn", error: "error", debug: "debug", trace: "trace" };

let installed = false;

function serialize(value) {
  if (value instanceof Error) return value.stack || `${value.name}: ${value.message}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function formatArgs(args) {
  return args.map(serialize).join(" ");
}

/**
 * Mirror this process's console output into a newline-delimited JSON log file that Grafana Alloy
 * tails into Loki. Every existing console.log/warn/error call is captured without touching call
 * sites, and the terminal output is preserved.
 *
 * Returns the log file path, or null when file logging is disabled or already installed.
 */
function installFileLogging(service) {
  if (installed) return null;
  if (process.env.NODE_ENV === "test" || process.env.VITEST) return null;
  if (process.env.LOG_TO_FILE === "false") return null;

  const dir = process.env.LOG_DIR
    ? path.resolve(process.env.LOG_DIR)
    : path.resolve(__dirname, "..", "..", "logs");
  fs.mkdirSync(dir, { recursive: true });

  const file = path.join(dir, `${service}.log`);
  let stream = fs.createWriteStream(file, { flags: "a" });
  let enabled = true;

  const originals = {};
  for (const method of Object.keys(LEVELS)) {
    originals[method] = typeof console[method] === "function" ? console[method].bind(console) : () => {};
  }

  stream.on("error", () => {
    enabled = false;
    stream = null;
  });

  for (const [method, level] of Object.entries(LEVELS)) {
    console[method] = (...args) => {
      if (enabled && stream) {
        const entry = { ts: new Date().toISOString(), level, service, msg: formatArgs(args) };
        try {
          stream.write(`${JSON.stringify(entry)}\n`);
        } catch {
          enabled = false;
        }
      }
      originals[method](...args);
    };
  }

  installed = true;
  process.once("exit", () => {
    try {
      if (stream) stream.end();
    } catch {
      // Ignore flush errors on shutdown.
    }
  });

  return file;
}

module.exports = { installFileLogging };
