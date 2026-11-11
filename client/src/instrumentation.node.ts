const LEVELS = { log: "info", info: "info", warn: "warn", error: "error", debug: "debug" } as const;

let installed = false;

function serialize(value: unknown): string {
  if (value instanceof Error) return value.stack || `${value.name}: ${value.message}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function formatArgs(args: unknown[]): string {
  return args.map(serialize).join(" ");
}

/**
 * Node-only half of the instrumentation hook. Kept in its own module so the Edge compiler never
 * resolves `node:fs` / `node:path` — importing those from `instrumentation.ts` directly trips the
 * "Node.js module is loaded ... not supported in the Edge Runtime" warnings on every request.
 */
export async function registerNodeInstrumentation(): Promise<void> {
  if (installed) return;
  if (process.env.NODE_ENV === "test" || process.env.LOG_TO_FILE === "false") return;

  const fs = await import("node:fs");
  const path = await import("node:path");

  const dir = process.env.LOG_DIR
    ? path.resolve(process.env.LOG_DIR)
    : path.resolve(process.cwd(), "..", "logs");
  fs.mkdirSync(dir, { recursive: true });

  let stream: ReturnType<typeof fs.createWriteStream> | null = fs.createWriteStream(path.join(dir, "client.log"), { flags: "a" });
  let enabled = true;
  stream.on("error", () => {
    enabled = false;
    stream = null;
  });

  const target = console as unknown as Record<string, (...args: unknown[]) => void>;
  const originals: Record<string, (...args: unknown[]) => void> = {};

  for (const method of Object.keys(LEVELS)) {
    originals[method] = typeof target[method] === "function" ? target[method].bind(console) : () => {};
  }

  for (const [method, level] of Object.entries(LEVELS)) {
    target[method] = (...args: unknown[]) => {
      if (enabled && stream) {
        const entry = { ts: new Date().toISOString(), level, service: "client", msg: formatArgs(args) };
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
}
