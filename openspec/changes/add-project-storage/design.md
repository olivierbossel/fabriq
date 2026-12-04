# Design

## Database
One SQLite file, `timbr.db`, in the app data directory (`app_data_dir()`), opened by the Rust shell on the first storage command and kept behind a mutex. `rusqlite` with the `bundled` feature, so every OS gets the same SQLite version and nothing has to be installed. Foreign keys are switched on per connection; the file uses WAL journaling.

Schema version 1:

| Table | Columns |
|---|---|
| `schema_version` | `version` (one row) |
| `meta` | `key` PK, `value` |
| `projects` | `id` PK, `name`, `customer`, `notes`, `design` (JSON text), `created_at`, `updated_at` |
| `quotes` | `id` PK, `project_id` → `projects` (cascade delete), `number`, `created_at`, `market`, `currency`, `channel`, `gross` (null when no price), `engine_version`, `profile_id`, `profile_version`, `quote` (JSON text); unique (`project_id`, `number`) |

## Migrations
Migrations are an ordered list of SQL batches in `storage.rs`. On open, the store reads `schema_version` (0 for a new file) and runs each later batch in one transaction, then records the new version. A database written by a newer app (version above the known list) is refused with an error rather than modified.

## Quotes are stored as received
The interface sends the quote as the JSON text produced by `JSON.stringify(createQuote(...))`. The store keeps that text unchanged and returns it unchanged. The columns `created_at`, `market`, `currency`, `channel`, `gross`, `engine_version`, `profile_id` and `profile_version` are copies taken from that JSON at insert time, so the history lists without parsing every snapshot. A quote missing any of them is refused. A `BEFORE UPDATE` trigger on `quotes` aborts every update: quotes can be added, never changed. There is no command to delete a quote; quotes go only when their project is deleted, after a confirmation that says how many quotes go with it.

The quote number is `max(number) + 1` within the project, computed in the same transaction as the insert. Numbers are never reused while the project exists. A duplicated project starts without quotes and numbers from 1 again.

## Ids and timestamps
Ids are 32 hex characters (`lower(hex(randomblob(16)))` in SQLite, `crypto.randomUUID()` without dashes in the browser). Project timestamps are set by the store in UTC ISO 8601 with milliseconds (`strftime('%Y-%m-%dT%H:%M:%fZ','now')`). A quote's date is its own `createdAt`, supplied by the interface to `createQuote`, as the engine requires.

## Commands
`project_list` (summaries with quote count, most recently changed first), `project_get`, `project_create`, `project_update` (name, customer, notes and design, each optional), `project_delete`, `project_duplicate` (new name supplied by the interface, so it is translated), `project_seed`, `quote_list` (summaries, newest first), `quote_get`, `quote_create`. Design and quote travel as JSON text. Errors are returned as strings and shown in the interface.

## Seeding the sample project
`project_seed` adds the sample project only when the `meta` key `seeded` is absent, then sets it. Deleting every project later leaves an empty list with a "New project" action: the sample does not come back. The sample's name and customer are data, shown as stored.

## Browser preview
`pnpm dev:web` has no Rust shell. The same store interface is implemented over one localStorage document (`timbr.projects`, with its own `schemaVersion`). It keeps quote JSON text unchanged too, numbers quotes the same way and refuses quotes missing the same fields. Vitest covers it with an in-memory Storage.

## New projects
Designs cannot be edited yet (change `add-design-editor`). A new project starts with a copy of the sample design, and the form says so. The design stays opaque to storage: it is validated only as JSON; the engine validates it when quoting.

## Screens
The Projects section has four views, kept in component state:
1. **Project list** (primary action: New project): name, customer, quote count, last change. Each row opens the project; Edit (name, customer, notes inline), Duplicate and Delete (inline confirmation, as in the AI models screen) sit at the end of the row.
2. **Project** (the existing project screen): a "Projects" back link before the title, a "Quotes" secondary button with the count, and Create quote, the one primary action. Creating a quote stores it and shows "Quote 3 saved".
3. **Quote history:** a sheet with one row per quote: number, date and time, total incl. VAT in the market's style (or "No price"), market and channel, engine and profile versions. A row opens the quote.
4. **Stored quote:** the project screen layout fed with the stored snapshot, read-only. Market and channel are text, not selects; there is no Create quote. A line under the title says that the values are the ones computed when the quote was created. Board colours and names still come from the current profile (display only); every part, amount, message and version comes from the snapshot.

## Not recomputed
The stored quote view never calls `createQuote`: it parses the stored JSON and renders it. If the engine or profile has changed since, the stored amounts stay as they were.
