# Tasks

## 1. Storage in the Rust shell

- [x] 1.1 Add `rusqlite` (bundled) and a `storage` module: open `timbr.db` in the app data directory, schema-version table and ordered migrations, refusal of newer schemas
- [x] 1.2 Implement projects (list, get, create, update, delete, duplicate, seed once) and quotes (create with per-project number and summary columns copied from the JSON, list, get, update refused by trigger)
- [x] 1.3 Expose the Tauri commands and verify every storage scenario with `cargo test` on an in-memory database
- [x] 1.4 Commit: `feat(desktop): SQLite project and quote storage in the Rust shell`

## 2. Project store in the platform layer

- [x] 2.1 Define the project store interface and types; implement it with Tauri commands (desktop) and one localStorage document (browser preview)
- [x] 2.2 Add vitest to the desktop app and test the browser store: numbering, JSON kept unchanged, duplicate, delete with quotes, seed once
- [x] 2.3 Commit: `feat(desktop): project store in the platform layer with a browser fallback`

## 3. Projects section

- [ ] 3.1 Project list: open, create, edit name/customer/notes, duplicate, delete with confirmation; sample project seeded on first start
- [ ] 3.2 Project screen for a stored project: back link, Create quote stores the quote, quotes count
- [ ] 3.3 Quote history and read-only stored quote rendered from the snapshot; translate all text in en, fr, de, it
- [ ] 3.4 Verify in the browser preview (create, rename, duplicate, delete, quote, history, stored quote, French) and check the console
- [ ] 3.5 Commit: `feat(desktop): project list, stored quotes and quote history`
