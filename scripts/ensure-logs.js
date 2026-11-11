"use strict";

const fs = require("node:fs");
const path = require("node:path");

const dir = process.env.LOG_DIR ? path.resolve(process.env.LOG_DIR) : path.resolve(__dirname, "..", "logs");
fs.mkdirSync(dir, { recursive: true });

const services = ["client", "api-gateway", "llms-service", "file-service", "chat-worker", "email-service"];
for (const service of services) {
  const file = path.join(dir, `${service}.log`);
  if (!fs.existsSync(file)) fs.closeSync(fs.openSync(file, "a"));
}

console.log(`Log files ready in ${dir}`);
