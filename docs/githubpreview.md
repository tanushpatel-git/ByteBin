# GitHub Preview in ByteBin

The Git Preview panel runs a connected GitHub repository in a Vercel Sandbox and opens the running frontend in the browser. The source stays available in the Git workspace. The preview uses the selected GitHub branch, so unsaved or unpushed editor changes do not appear in a new preview.

## How the pieces fit together

```mermaid
sequenceDiagram
    participant UI as Git Workspace
    participant API as Next.js preview route
    participant DB as Preview session repository
    participant SB as Vercel Sandbox
    UI->>API: POST preview with branch
    API->>DB: Find or create session
    API-->>UI: Session ID and status
    API->>SB: Create sandbox from GitHub branch
    API->>SB: Inspect project and install dependencies
    API->>SB: Start frontend and optional backend
    API->>DB: Save preview URLs and status
    UI->>API: GET preview status
    API-->>UI: Session and logs
    UI->>API: DELETE preview
    API->>SB: Delete sandbox
```

## Existing implementation

| File | Responsibility |
| --- | --- |
| `client/src/features/git/components/GitWorkspace.tsx` | Git workspace and preview UI |
| `client/src/app/api/git-workspace/[workspaceId]/preview/route.ts` | Start, poll and stop preview sessions |
| `client/src/server/preview/projectRunner.ts` | Coordinates sandbox creation, dependency installation, startup and cleanup |
| `client/src/server/preview/projectConfig.ts` | Inspects project layout and selects startup commands |
| `client/src/server/preview/preview-session.repository.ts` | Stores sessions, status and logs |
| `client/src/server/preview/projectConfig.test.ts` | Tests project configuration helpers |

## Request lifecycle

1. The UI sends a POST to `/api/git-workspace/{workspaceId}/preview` with an optional `branch` field. In this route the workspace ID is treated as the repository ID.
2. The server finds the connected repository and reuses an active session or creates a new one within configured limits.
3. Next.js `after()` starts the preview work after the response. The runner creates a sandbox using the repository branch.
4. The runner inspects package manifests and looks for common directories such as `client`, `frontend`, `web`, `ui`, `server`, `backend` and `api`.
5. It installs dependencies using npm, then starts the frontend on port 5173 and an optional backend on port 5000.
6. The runner obtains the sandbox URLs and checks whether the frontend responds. It stores the running URLs or a failure message.
7. The UI polls GET on the same route. A DELETE request stops the preview and attempts to remove the sandbox.

## How Vercel supplies the preview URL

The `@vercel/sandbox` SDK provides `Sandbox.create()`, `runCommand()` and `domain(port)`. ByteBin declares ports 5173 and 5000 when creating the sandbox. The frontend URL comes from `sandbox.domain(5173)`. The development server must listen on the expected port and be reachable through the sandbox proxy. The runner launches long-running commands in detached mode.

## Supported projects and limitations

The current detector prioritizes Vite and recognizes common Node and Express layouts. It uses npm scripts named `dev` or `start`, with a Vite fallback. Projects with custom commands, other package managers, complex monorepos or different ports may need changes to the runner. A backend URL is provided only when a backend is detected. The frontend must be configured by its own project to use the appropriate backend URL.

## Configuration and operation

The runner reads Vercel credentials from server environment configuration. It supports explicit `VERCEL_TOKEN`, `VERCEL_TEAM_ID` and `VERCEL_PROJECT_ID` together, or SDK authentication through OIDC where available. GitHub integration must already be connected.

The server also reads `VERCEL_SANDBOX_VCPUS`, `VERCEL_SANDBOX_TIMEOUT_MS`, `VERCEL_SANDBOX_MAX_PER_USER`, `VERCEL_SANDBOX_MAX_ACTIVE` and `VERCEL_SANDBOX_CREATIONS_PER_MONTH`. Check `client/src/lib/env/index.ts` for defaults. Sandbox usage can incur charges. Stop sessions when finished.

## Troubleshooting

- **No project found** — check that the selected branch contains a supported package manifest.
- **Install fails** — inspect the session logs and check npm dependencies.
- **Preview does not respond** — check the startup logs, listening port and framework configuration. The runner currently waits up to 20 seconds for a successful frontend response.
- **Changes are missing** — commit and push changes to the selected branch, then start a new preview.
- **Session limit reached** — stop unused previews or review the configured limits.

## References

- [Vercel Sandbox overview](https://vercel.com/docs/sandbox)
- [Create a sandbox and run code](https://vercel.com/docs/sandbox/examples/create-a-sandbox-and-run-code)
- [Expose a port](https://vercel.com/docs/sandbox/examples/expose-a-port)
