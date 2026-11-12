# Publishing the Bytebin CLI

The package in `byte/` installs a global `byte` executable. It is intentionally production-only: all CLI network operations target `https://bytebin-psi.vercel.app`. `byte add` reads/stages files locally; login, token refresh, logout, push, update, and `byte run` use the production domain. Endpoint environment variables, `.byterc.json`, and URL flags do not redirect it to another host.

## Package identity

The npm package name is `bytebin-cli` because the unscoped npm name `byte` is already occupied by another package. The installed command remains `byte`.

## Install from the repository before publishing

```sh
npm install --global ./byte
```

## Publish

Sign in with the npm account that owns the package name, then from the `byte/` directory:

```sh
npm login
npm pack --dry-run
npm publish
```

The package `files` allowlist includes only `bin/cli.js` and `README.md`, so local `.byte` credentials and staged files are excluded. `npm pack --dry-run` lets you inspect the archive contents before publishing. Publishing a package is an external registry action and must be done from an authenticated npm account.

## Use after publishing

```sh
npm install --global bytebin-cli
byte login
byte add .
byte push "Bytebin/my-project"
byte update "Bytebin/my-project"
```

The npm CLI does not deploy Bytebin itself. It sends staged project files to the hosted Bytebin account. Production push/update requests enter through the web service routes `/api/push/execute` and `/api/update/execute`, then relay to the private API gateway using the caller's bearer token. The Vercel web service needs its existing `BACKEND_URL` binding to the gateway.
