# Proposal

## Why

The Projects section shows one hard-coded sample project, and "Create quote" keeps quotes in memory only. A workshop needs to keep its projects and to find, months later, the exact quote it sent: same parts, same amounts, same engine and profile versions. Without storage there is no history, no second project and nothing to build drawing intake, exports or the knowledge base on.

## What Changes

- **Local database** in the Rust shell: SQLite (`rusqlite`, bundled) in the app data directory, with a schema-version table and ordered migrations. Projects keep name, customer, notes, design (the engine's `DesignInput`, as JSON) and created/updated timestamps. Quotes keep the engine's `Quote` snapshot as JSON text, exactly as received, plus a sequential number per project. A trigger refuses any update of a stored quote.
- **Tauri commands:** `project_list`, `project_get`, `project_create`, `project_update`, `project_delete`, `project_duplicate`, `project_seed`, `quote_list`, `quote_get`, `quote_create`, tested with `cargo test` on an in-memory database.
- **Platform layer:** a `projects` store in `lib/platform.ts`: Tauri commands on the desktop, a localStorage document in the browser preview, with the same behaviour (tested with vitest).
- **Projects section:**
  - a project list: open, create, edit name, customer and notes, duplicate, delete with confirmation;
  - opening a project shows the existing project screen for it;
  - "Create quote" stores the quote and confirms its number;
  - a quote history per project: number, date, total, market and channel, engine and profile versions;
  - a stored quote opens read-only and shows its stored values, never recomputed.
- **First start:** when the store was never seeded, the sample project is added so the app is not empty.

## Non-goals

- Editing the design (change `add-design-editor`): a new project starts from the sample design.
- Deleting or editing single quotes: quotes are immutable; they go only with their project.
- Multi-user sync, backups, import/export of the database, search.
- Storing the company profile (change 8); a stored quote keeps its profile id and version only.
- PDF of a quote (change 9).

## Capabilities

### New Capabilities
- `project-storage`: local storage of projects and immutable, numbered quotes, with a project list and a quote history.

### Modified Capabilities
- `app-shell`: the Projects section opens stored projects instead of a bundled sample.

## Impact

- `apps/desktop/src-tauri`: `rusqlite` crate (bundled SQLite); new `storage` module and commands; database `timbr.db` in the app data directory.
- `apps/desktop/src`: project store in the platform layer, project list, quote history and read-only quote screens, project screen wired to storage, translations in en, fr, de, it; vitest for the browser store.
