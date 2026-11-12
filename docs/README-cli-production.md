# Bytebin CLI: local and production targets

The `byte` CLI can stage project files locally, then send them to Bytebin’s hosted push/update pipeline. The CLI does not deploy the Bytebin application itself; it submits code to Bytebin using the signed-in account.

## Install from this checkout

From the repository root:

```sh
npm install --global ./byte
```

If your npm setup does not permit a global install, run `npm link` inside `byte/` instead.

## Select where commands go

The CLI starts in **local** mode, preserving the existing development defaults. Select the hosted Bytebin once:

```sh
byte env production
byte env show
byte login
```

Then stage and submit code as usual:

```sh
byte add .
byte push "Bytebin/my-project"
byte update "Bytebin/my-project"
```

Switch back to local development with `byte env local`. The selected target is stored in `~/.bytebin/config.json`; it does not contain credentials. Login tokens remain in the separate, permission-restricted credentials file.

Production uses `https://bytebin-psi.vercel.app` for the web app, CLI authentication, push, and update. The web app relays push/update requests to the private API gateway and forwards the logged-in user's bearer token. No gateway URL or service credential is exposed in the CLI.

## Overrides

Per-command `--api` overrides the selected push/update endpoint. Environment overrides are `BYTE_API` (push), `BYTE_UPDATE_API` (update), `BYTE_AUTH_URL` (login), and `BYTE_FRONTEND_URL` (`byte run`). `.byterc.json` may set `apiUrl`, `updateUrl`, `authUrl`, and `frontendUrl`; project config takes precedence over home config, which takes precedence over the selected profile. Environment variables and explicit flags take precedence over config.

Production requests pass through Vercel’s web service before reaching the gateway. Keep individual deployments within the hosting provider’s request-size and execution-time limits; very large source trees may need to be pushed in smaller batches.

## Deployment note

The Vercel deployment must include the new Next.js API routes at `/api/push/execute` and `/api/update/execute`, and its existing `BACKEND_URL` must point to the API gateway. Redeploy the Bytebin web project after merging this change. Kafka, PostgreSQL, and background workers remain separate infrastructure; selecting the CLI production target does not start those services.
