# Releasing Fabriq

A release is built from a tag and offered to every installed copy once you publish its draft.

1. Set the new version in `apps/desktop/package.json` (the only place: the installers, Settings › About and the updater read it) and commit.
2. Tag and push: `git tag v0.2.0 && git push origin main v0.2.0`.
3. The **Release** workflow checks the tag and the secrets, runs the end-to-end tests, builds Windows, macOS and Linux, and makes a **draft** in [olivierbossel/timbr-releases](https://github.com/olivierbossel/timbr-releases/releases) with the installers, their signatures and `latest.json`.
4. Try an installer from the draft, write the notes, then **Publish release**. From then on, installed copies find the update at their next launch. Keep "Set as the latest release" ticked: the app reads the latest release.

To take back a bad release, publish a newer fixed version. Copies that already updated do not go back to an older one.

## Secrets (repository olivierbossel/timbr)

| Secret | What |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Sign the updates. The files are `~/.tauri/timbr-updater.key` and `.key.password` on the Mac where they were made; the public key is in `tauri.conf.json`. **Keep a copy in a safe place: without this key, installed copies can no longer be updated.** |
| `RELEASES_TOKEN` | Publishes to the public repository: a fine-grained token for `olivierbossel/timbr-releases` only, with Contents: read and write. Renew it when it expires. |
| `APPLE_*` | Optional: Developer ID signing and notarization (see `.github/workflows/macos.yml`). |

## Builds outside a release

`pnpm --filter @timbr/desktop tauri build` needs no key and makes no update files. The platform workflows can also be run by hand from the Actions tab; their installers are attached to the run.

The update signature is not an operating-system signature: without an Apple Developer ID or a Windows certificate, the first install still shows the system's warning.
