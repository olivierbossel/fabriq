# Fabriq: guidelines for agents

## Name

- The product is called **Fabriq** (Timbr until December 2026). Everything people see says Fabriq: interface, documents, installers, docs.
- The repository is `olivierbossel/fabriq` (renamed from `timbr`; GitHub redirects the old address).
- `timbr` stays as the technical name: the `@timbr/*` packages, the bundle identifier `ch.timbr.desktop` (app data, keychain), `timbr.*` storage keys, `timbr.db`, the `.timbr` project files and the `timbr-releases` repository. Changing one of them cuts installed copies off from their data or their updates: do it only with a migration.

## Editing a design

- An edit moves only what the user moves. Every other board, shelf, rail, hole or cabinet stays where it is in the furniture, unless the moved element runs into it: it is then pushed, only as far as needed.
- No edit leaves two cabinets in the same place. Edits go through `keepApart` (`packages/engine/src/overlaps.ts`): a wall unit goes to the closest free place, else past the right end with a message; a new edit joins the random test in `packages/engine/test/overlaps.test.ts`.
- Heights are stored from the floor of their niche (or not at all: spread evenly), so an edit that moves, adds or removes a board must recompute them. Use `packages/engine/src/in-place.ts`, and test the heights from the cabinet's floor, not the stored values.
- Changing the size of a cabinet or a column is different: its content follows the rule chosen for it (in proportion, last column…).

## Tests

- Every feature ships with its tests in the same commit: unit tests for its logic (`packages/*/test`, `apps/desktop/src/**/*.test.ts`) and an end-to-end test of what the user does with it (`e2e/tests`, Playwright).
- A changed feature updates its tests; a fixed bug gets a test that fails without the fix.
- End-to-end tests go through the interface (roles and accessible names), and check the result the user sees, not only that a button exists. Cover the main path, undo or cancel, and what is kept after a reload when the feature saves something. Add the file or the new coverage to the table in `e2e/README.md`.
- What the browser preview cannot run (native dialogs, keychain, network shares, a real AI reading…) is replaced by a fake in the test. When that is not possible, list it under "Not covered" in `e2e/README.md` and say so in the report.
- A feature is finished when `pnpm typecheck`, `pnpm test` and `pnpm e2e` pass. Say which of them ran, and report any failure as it is.

## Commits

- Commit automatically, without being asked, as soon as a feature, a fix or any other self-contained change (refactor, docs, tests, build) is finished as defined above. Do not leave finished work uncommitted.
- One commit per feature or fix, with its tests and docs; do not mix unrelated changes. A large feature may be several commits, each of which works by itself.
- Messages follow the history: `feat(scope): …`, `fix(scope): …`, `docs: …`, `test(e2e): …`.
- Work on a branch, never directly on `main`.
- Commit only your own changes: leave out those of the user or of another session, and say so. Do not commit into a merge or rebase that someone else has under way.
- Never commit secrets, or temporary files.
- Committing is automatic; pushing, merging into `main` and releasing are not: do them only when asked.

## Disk space

Keep the project small: delete what can be built or downloaded again as soon as it is no longer needed, instead of letting it pile up.

- **What can go at any time** (ignored by git, rebuilt when needed):

  | What | Where | Delete with | Cost of deleting it |
  |---|---|---|---|
  | Rust build of the desktop app (the largest: several GB) | `apps/desktop/src-tauri/target/` | `cargo clean --manifest-path apps/desktop/src-tauri/Cargo.toml`, or only `target/release/` after a local release build | The next `pnpm dev` or build compiles again (several minutes) |
  | End-to-end builds and results | `e2e/.app/`, `e2e/.site/`, `e2e/test-results/`, `e2e/playwright-report/`, `e2e/blob-report/` | `rm -rf` | The next `pnpm e2e` builds again |
  | Builds of the apps | `dist/`, `dist-linux/`, `apps/website/.astro/` | `rm -rf` | None |
  | The website's optimised images | `apps/website/node_modules/.astro/` | `rm -rf` | The next website build takes minutes longer |
  | Installers downloaded to try a release | `releases/` | `rm -rf releases/*` | None: they stay on the releases page |
  | Impeccable mocks and scratch | `apps/*/.impeccable/{mocks,tmp,review}/` | `rm -rf` | None |
  | Temporary files of a session | the session's scratchpad | `rm -rf` | None |

- **When:**
  - at the end of a task that built something large (a local release build, a full `pnpm e2e`, downloaded installers), delete what it left behind, unless the user still needs it (installers not tried yet, a report they are reading);
  - downloaded installers go once their release is published;
  - before a long task, and when a build fails with "no space left" (`ENOSPC`): check `df -h .` and `du -sh apps/desktop/src-tauri/target`. Below 20 GB free, or with `target/` over 10 GB, run `cargo clean` first;
  - a removed worktree takes its own `target/` and `node_modules/` with it: remove merged worktrees (see Git hygiene in `CLAUDE.md`).
- **Never, without asking:**
  - delete a file tracked by git (`git ls-files` lists them: `assets/` is the project's own material, not a cache) or one with uncommitted changes;
  - delete what a running process uses: stop the dev server or the tests before you clean `target/`, `node_modules/` or `e2e/.app/`;
  - touch anything outside the project: the app's data (`ch.timbr.desktop`, `timbr.db`, keychain), the global caches (pnpm store, `~/.cargo`, `~/Library/Caches/ms-playwright`). Suggest the command instead (`pnpm store prune`, `cargo cache --autoclean`), with the size it would free;
  - delete `node_modules/`: `pnpm install` brings it back, but only when there is a reason (a broken install, or very little space left).
- Say in the report what was deleted and how much space it freed (`du -sh` before and after).
