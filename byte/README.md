# Bytebin CLI

The `byte` command stages files and sends them to the hosted Bytebin production service. It is production-only: login, refresh, logout, push, update, and `byte run` use `https://bytebin-psi.vercel.app`. Localhost endpoints, `.byterc.json`, environment URL overrides, and endpoint flags do not change the destination.

## Install

After this package has been published:

```sh
npm install --global bytebin-cli
```

The npm package is named `bytebin-cli`; its executable is still `byte`.

## Use

```sh
byte login
byte add .
byte push "Bytebin/my-project"
byte update "Bytebin/my-project"
byte logout
```

`byte add` only stages files locally. Network operations use your Bytebin production account. CLI credentials are stored under `~/.bytebin/` with restrictive file permissions and are separate from the staged source list.

Run `byte --help` for all commands. This CLI uploads staged source files to Bytebin; it does not deploy the Bytebin application itself.
