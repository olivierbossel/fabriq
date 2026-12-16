# Moving the development environment to another Mac

A `git clone` is not enough: the key that signs updates, unpushed work, the app's data and the AI keys exist only on the Mac you work on.

## On the current Mac

1. Quit Fabriq, and stop what is working in the repository (Claude Code sessions, dev server).
2. Run `pnpm migrate:export`.
3. Answer the questions, and choose a password of 12 characters or more. Keep it in your password manager: without it the zip cannot be opened.
4. macOS asks to read each of Fabriq's keys in the Keychain: type your Mac password, then **Allow**.

The result is `~/Desktop/timbr-migration-<date>.zip`. `--out <folder>` puts it elsewhere.

## On the new Mac (Apple Silicon)

1. Copy the zip (AirDrop, USB drive) and open it.
2. In Terminal, type `bash` and a space, drag `setup.sh` into the window, press Return.
3. Type the password and answer the questions. Have your Mac password, your GitHub account, and for Xcode your Apple account at hand.
4. Open a new Terminal window, then `pnpm dev` in the project. Fabriq asks once for each key in the Keychain: choose **Always Allow**.
5. Once everything works, delete the zip and its folder on both Macs.

It can be stopped and started again at any point: it checks before each step and goes on where it was.

| Option of `setup.sh` | Effect |
|---|---|
| `--check` | Only lists what is present and what is missing |
| `--restore-only` | Puts the files back, installs nothing |
| `--repo <folder>` | Where the project goes, without asking. No spaces or accents in the path |

## What moves

| What | Where it is |
|---|---|
| The repository as it is: every branch, stashes, uncommitted and new files | chosen folder, the same by default |
| Update signing key | `~/.tauri/timbr-updater.key`, `.key.password`, `.key.pub` |
| Fabriq's data: projects, profile, imported files, settings | `~/Library/Application Support/ch.timbr.desktop` |
| `.timbr` files kept outside the repository | same place in the new home folder |
| Interface settings of the development build | `~/Library/WebKit/desktop/WebsiteData/Default` |
| Keys of the AI providers and shared folders | Keychain, service `ch.timbr.desktop` |
| Claude Code: memory of the project, global `CLAUDE.md`, `graphify` skill | `~/.claude` |
| If you say yes: Claude Code's conversations, AI models, downloaded installers | same places |

If the user name or the project's folder changes, the paths in Fabriq's database and the name of Claude's folder are corrected.

**Never overwritten:** a file or folder that already exists and differs is kept, and listed at the end. To take the version of the zip, move yours away and start `setup.sh` again.

**Not moved:** dependencies and builds (made again), uncommitted files of other git worktrees (the export lists those worktrees), other projects and their keys, SSH private keys (a new one is made for GitHub), shell settings, Claude Code's connected accounts. The secrets of the release workflow stay on GitHub.

## What gets installed

Xcode command line tools, Homebrew, nvm and Node, pnpm, Rust, cmake, GitHub CLI, actionlint, OpenSpec, Claude Code, the browser of the e2e tests, `llama-server`.
Asked one by one: Xcode, the iOS simulator, Android Studio, the Android SDK packages and emulator of the old Mac, OrbStack. Fabriq does not need these today.

It ends with the type check, the tests, and a file signed with the restored key and checked against the public key in `tauri.conf.json`.

## Security

Everything private is in `payload.sparseimage`, an AES-256 encrypted disk image. It is written straight into that image, never in clear on the disk first. Passwords go through standard input or the environment, never on a command line. In clear in the zip: the scripts, the Node version and the names of the Android packages.

## When a step fails

The end of `setup.sh` lists what is left to do. Fix it, then start `setup.sh` again. The logs of the last check are in `~/.timbr-migration/`.
