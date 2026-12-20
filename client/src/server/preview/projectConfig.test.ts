import { describe, expect, it } from "vitest";
import {
  detectProjectLayout,
  normalizeBranch,
  normalizePreviewUrl,
  parseInspectionOutput,
  parsePreviewEnv,
  redactPreviewSecrets,
  startCommands,
  validateGitCloneUrl,
  type RepoInspection,
} from "./projectConfig";

const inspection: RepoInspection = {
  cwd: "/vercel/sandbox",
  directories: ["bytebin-mern", "bytebin-mern/client", "bytebin-mern/server"],
  packages: {
    "bytebin-mern": {},
    "bytebin-mern/client": {
      scripts: { dev: "vite", build: "vite build" },
      dependencies: { react: "^19.0.0", vite: "^7.0.0" },
    },
    "bytebin-mern/server": {
      scripts: { start: "node index.js" },
      dependencies: { express: "^5.0.0" },
    },
  },
  envFiles: {
    "bytebin-mern/server/.env": "MONGODB_URI=\"mongodb+srv://user:secret@cluster.mongodb.net/app\"\nNODE_OPTIONS=--require /tmp/evil.js\n",
  },
};

describe("preview URL and ref validation", () => {
  it("accepts only plain HTTPS GitHub clone URLs", () => {
    expect(validateGitCloneUrl("https://github.com/acme/app.git")).toBe(true);
    expect(validateGitCloneUrl("http://github.com/acme/app.git")).toBe(false);
    expect(validateGitCloneUrl("https://evil.example/acme/app.git")).toBe(false);
    expect(validateGitCloneUrl("https://user:pass@github.com/acme/app.git")).toBe(false);
    expect(validateGitCloneUrl("https://github.com/acme/../app.git")).toBe(false);
    expect(validateGitCloneUrl("https://github.com/acme/app.git?x=1")).toBe(false);
  });

  it("normalizes branches and preview domains", () => {
    expect(normalizeBranch("refs/heads/feature/preview")).toBe("feature/preview");
    expect(normalizeBranch("../etc")).toBe("main");
    expect(normalizeBranch("bad branch", "develop")).toBe("develop");
    expect(normalizePreviewUrl("login.vercel.run")).toBe("https://login.vercel.run");
  });
});

describe("untrusted env parsing", () => {
  it("keeps only allowlisted project keys and strips quotes/comments", () => {
    const parsed = parsePreviewEnv(
      [
        'MONGODB_URI="mongodb://user:pass@host:27017/db"',
        "CORS_ORIGIN=http://localhost:5173 # local preview",
        "PATH=/tmp/evil",
        "NODE_OPTIONS=--require /tmp/evil.js",
      ].join("\n"),
    );
    expect(parsed.MONGODB_URI).toBe("mongodb://user:pass@host:27017/db");
    expect(parsed.CORS_ORIGIN).toBe("http://localhost:5173");
    expect(parsed).not.toHaveProperty("PATH");
    expect(parsed).not.toHaveProperty("NODE_OPTIONS");
  });

  it("redacts known secrets from log text", () => {
    const logs = redactPreviewSecrets("connected to mongodb://user:pass@host:27017/db", {
      MONGODB_URI: "mongodb://user:pass@host:27017/db",
    });
    expect(logs).toBe("connected to ***");
    expect(
      redactPreviewSecrets("password=pass%40word", { DATABASE_URL: "pass@word" }),
    ).toBe("password=***");
  });
});

describe("project detection", () => {
  it("finds a client/server MERN layout inside the cloned repo directory", () => {
    const layout = detectProjectLayout("bytebin-mern", inspection);
    expect(layout).not.toBeNull();
    expect(layout?.projectRoot).toBe("bytebin-mern");
    expect(layout?.frontendDir).toBe("bytebin-mern/client");
    expect(layout?.backendDir).toBe("bytebin-mern/server");
    expect(layout?.frontendKind).toBe("vite");
    expect(layout?.backendKind).toBe("express");

    const commands = startCommands(layout!);
    expect(commands.frontend).toContain("--port");
    expect(commands.frontend).toContain("--host");
    expect(commands.frontend).not.toContain("--allowedHosts");
    expect(commands.frontend).not.toContain(".vercel.run");
    expect(commands.backend).toEqual(["start"]);
  });

  it("supports a root Vite app with a sibling API", () => {
    const rootInspection: RepoInspection = {
      cwd: "/vercel/sandbox",
      directories: ["api"],
      packages: {
        "": { scripts: { dev: "vite" }, dependencies: { vite: "^7.0.0" } },
        "api": { scripts: { dev: "nodemon index.js" }, dependencies: { express: "^5.0.0" } },
      },
      envFiles: {},
    };
    const layout = detectProjectLayout("app", rootInspection);
    // The clone landed directly in cwd, so the repo name is not a nested directory here.
    expect(layout?.frontendDir).toBe("");
    expect(layout?.backendDir).toBe("api");
  });

  it("parses inspection JSON from sandbox stdout", () => {
    const parsed = parseInspectionOutput(`noise\n{"cwd":"/tmp","directories":["client"],"packages":{},"envFiles":{}}\n`);
    expect(parsed?.directories).toEqual(["client"]);
    expect(parseInspectionOutput("not json")).toBeNull();
  });
});
