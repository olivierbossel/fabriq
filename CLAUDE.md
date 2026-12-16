# Fabriq

@AGENTS.md

## Git hygiene

- Once a branch is merged into `main`, delete it locally and on the remote (`git branch -d <branch>`, `git push origin --delete <branch>`).
- Once a worktree's branch is merged into `main`, remove the worktree (`git worktree remove <path>`) and run `git worktree prune`.
- Never delete `main` or `dev`.
- Never delete a branch or worktree that is not merged into `main` (`git branch --merged main`), or that has uncommitted changes, without asking first.

## Platforms

- The desktop app must work on Windows as well as macOS. Linux is best effort.
- A feature that goes through a macOS-only path (the native app menu, macOS key equivalents, Finder, the title-bar inset, window Spaces) needs a working path on Windows too. For example, an action whose key exists only as a macOS menu accelerator also needs an in-page key or button on Windows.
- Keys are written with `mod` (⌘ on macOS, Ctrl on Windows). Check that each new key is free on both systems, not only against the macOS reserved list.
- Tooltips, menus and docs show each platform's own keys and names ("Show in Explorer", Ctrl+…).
- When a change can only be checked on macOS, say so in the report and list what still needs checking on Windows.
