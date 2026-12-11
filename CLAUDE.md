# timbr

## Git hygiene

- Once a branch is merged into `main`, delete it locally and on the remote (`git branch -d <branch>`, `git push origin --delete <branch>`).
- Once a worktree's branch is merged into `main`, remove the worktree (`git worktree remove <path>`) and run `git worktree prune`.
- Never delete `main` or `dev`.
- Never delete a branch or worktree that is not merged into `main` (`git branch --merged main`), or that has uncommitted changes, without asking first.
