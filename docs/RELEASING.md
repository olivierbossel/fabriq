# Releasing Fabriq

A release is built from a tag and offered to every installed copy once you publish its draft.

1. Set the new version in `apps/desktop/package.json` (the only place: the installers, Settings › About and the updater read it) and commit.
2. Tag and push: `git tag v0.2.0 && git push origin main v0.2.0`.
3. The **Release** workflow checks the tag and the secrets, runs the end-to-end tests, builds Windows, macOS and Linux, and makes a **draft** in [olivierbossel/timbr-releases](https://github.com/olivierbossel/timbr-releases/releases) with the installers, their signatures and `latest.json`.
4. Write the changelog entry for the website: `apps/website/src/content/changelog/<version>.en.md` (for the people who use Fabriq: what changed for them, not the commits), then its French, German and Italian versions (`.fr.md`, `.de.md`, `.it.md`). A unit test fails while a language is missing.
5. Try an installer from the draft, paste the English changelog entry as the release notes, then **Publish release**. From then on, installed copies find the update at their next launch. Keep "Set as the latest release" ticked: the app and the website's download page read the latest release.
6. Deploy the website (it goes out with the next push to `main` once Cloudflare Pages is set up: `apps/website/README.md`), so that the changelog shows the new version. The download page finds the new installers by itself.

To take back a bad release, publish a newer fixed version. Copies that already updated do not go back to an older one.

## Secrets (repository olivierbossel/fabriq)

| Secret | What |
|---|---|
| `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Sign the updates. The files are `~/.tauri/timbr-updater.key` and `.key.password` on the Mac where they were made; the public key is in `tauri.conf.json`. **Keep a copy in a safe place: without this key, installed copies can no longer be updated.** |
| `RELEASES_TOKEN` | Publishes to the public repository: a fine-grained token for `olivierbossel/timbr-releases` only, with Contents: read and write. Renew it when it expires. |
| `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD` | Sign the macOS app: the Developer ID Application certificate with its private key, as a base64 `.p12`, and its password. |
| `APPLE_API_KEY`, `APPLE_API_ISSUER`, `APPLE_API_KEY_P8` | Have Apple notarize it: the id, issuer and text of the App Store Connect API key "Fabriq notarization" (Developer role). |

Without the `APPLE_*` secrets the macOS app is signed ad hoc, and its first launch shows the system's warning.

## Signed macOS build on a Mac

`pnpm build:mac` builds, signs, notarizes and checks the app, then leaves the `.dmg` in `apps/desktop/src-tauri/target/release/bundle/dmg`. It makes no update files. It needs:

- the Developer ID Application certificate with its private key in the keychain (open the `.p12` to add it);
- in `~/.tauri/apple`: `AuthKey_<key id>.p8`, and a file `issuer` with the issuer id.

**Keep a copy of `~/.tauri/apple` in a safe place**: Apple lets the `.p8` be downloaded only once, and the certificate is useless without its private key. Fabriq is distributed outside the Mac App Store, so it needs no app in App Store Connect.

## Builds outside a release

`pnpm --filter @timbr/desktop tauri build` needs no key and makes no update files. The platform workflows can also be run by hand from the Actions tab; their installers are attached to the run.

The update signature is not an operating-system signature: without a Windows certificate, the first install on Windows still shows the system's warning.
