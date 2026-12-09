## Why

A timbr project lives only as a row in the app's SQLite database: it cannot be sent to a colleague, kept with the customer's folder, backed up on its own, or reopened on another computer, and the drawing it was read from is thrown away after intake. The re-scope (sketch → editable 3D model → client presentation) needs a project to be a document that carries everything it needs: the design, the source drawing, later the presentation scene and its renders. It also feeds the sample dataset (drawing + `.timbr` pairs) planned for the next intake work.

## What Changes

- A `.timbr` project file: a zip with `manifest.json` (format id, format version 1, app and engine versions, dates, name, customer, notes, an asset index with sha256, media type and size), `design.json` (design v2), `scene.json` (placeholder for the presentation scene), `assets/<sha256>.<ext>` (source drawings now, textures later), an empty `renders/` folder and `thumbnail.png` (the front elevation).
- A new package `@timbr/project-file` reads and writes the format (fflate + zod), shared by the desktop app and the browser preview, with tests: round trip, manifest validation, corrupt archives, newer versions, asset deduplication and integrity.
- Desktop: native Open… / Save as… dialogs; atomic writes (temporary file, then rename); reads with size limits and a structural check in Rust (`zip` crate); `.timbr` registered with the operating system (file association, exported type on macOS) so a double-click opens the file; a `.timbr` dropped on the window opens it; a recent-files list.
- Projects keep a link to their file: SQLite migration 5 adds `file_path`, `thumbnail` and `modified` to `projects`, a `project_assets` table and a `recent_files` table. Asset bytes are kept once per sha256 in the app data folder.
- A project with a file is saved in place automatically (the existing autosave writes the database, then the file). ⌘S saves at once, ⇧⌘S saves as, ⌘O opens; the same commands are in a File menu in the project's top bar and in the command palette.
- The Projects list shows a thumbnail per project, the file name of file-backed projects, Open… and recent files. A project whose file was moved or deleted shows a clear state with Locate… and Remove from list.
- Drawing intake keeps the source drawing in the project's assets; the project screen shows it in a Source tab. It is written into the `.timbr` file and read back.
- Browser preview: Save as downloads a `.timbr`, Open… uploads one.

## Non-goals

- Scene editing and renders (Step 3 fills `scene.json` and `renders/`).
- Custom textures and handle models as assets (the index has room for them).
- A single-instance plugin for Windows and Linux: macOS sends a second open to the running app; a second launch on other systems opens a second window.
- Merging concurrent changes when the same file is edited on two computers: the last save wins; a file changed outside the app is read again when its project is opened.
- Turning the bundled sample project into a file: it stays in the database and can be saved as a file.

## Capabilities

### New Capabilities
- `project-files`: the `.timbr` format, opening and saving files, file association, recent files, missing files and the browser fallback.

### Modified Capabilities
- `project-storage`: projects gain a file link, a thumbnail and assets; the list shows them.
- `drawing-intake`: applying a proposal keeps the source drawing.
- `app-shell`: the command palette gains Open, Save and Save as.

## Impact

- New package `packages/project-file` (fflate MIT, zod MIT).
- Rust: `storage.rs` migration 5, new `project_files.rs` module, `zip` crate (MIT), `tauri.conf.json` file associations, open-file and drag-drop events in `lib.rs`.
- Desktop: `lib/projects.ts`, `lib/platform.ts`, new `lib/project-files.ts` and `lib/thumbnail.ts`, `ProjectsSection`, `ProjectScreen`, `IntakeScreen`, `CommandPalette`, `App`, i18n (en, fr, de, it).
