import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Architectural boundaries enforced by lint so the folder rules cannot drift.
 * Server modules are guarded by `import "server-only"` at runtime; this catches
 * the mistake earlier, with a readable message.
 */
const boundaries = {
  name: "bytebin/architecture",
  files: ["src/features/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}", "src/lib/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}"],
  ignores: ["src/server/**", "src/app/api/**"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["@/server/*", "@/server/**"],
            message: "Import server code only from src/server/** or from a route handler under src/app/api/**.",
          },
        ],
      },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  boundaries,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "node_modules/**",
    "src/components/iso/audit.mjs",
  ]),
]);

export default eslintConfig;
