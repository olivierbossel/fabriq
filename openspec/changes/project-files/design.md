## Context

Projects are rows in SQLite (`storage.rs`, desktop) or one localStorage document (browser preview). The editor autosaves valid designs 700 ms after the last change (`useAutosave` in `ProjectScreen`). Intake reads a drawing into a design and drops the drawing. The library already keeps documents once per SHA-256 on disk. Step 3 (scene-rendering) will add a presentation scene and renders to a project.

## Goals / Non-Goals

**Goals:** a self-contained, versioned project file that reopens with every asset; open/save like a desktop document; nothing lost when a file disappears; existing database projects keep working.

**Non-goals:** see the proposal (scenes, renders, textures, single-instance plugin, merging).

## Decisions

### 1. The format lives in TypeScript (`@timbr/project-file`, fflate), Rust checks the structure
The same reader and writer serve the desktop app and the browser preview (which has no Rust), and the bench can read the files later for the dataset. fflate (MIT, already a dependency of the desktop app) zips synchronously and lets the reader see each entry's declared size before inflating it. zod (MIT) validates the manifest.

Rust does not interpret projects. It reads and writes bytes, and checks every file it reads or writes with the `zip` crate (MIT, `deflate` feature only): a zip archive, a `manifest.json` under 1 MB with `format = "timbr.project"` and a `formatVersion` it knows, at most 10 000 entries and 1 GB uncompressed, file at most 512 MB. Corrupt and newer files are refused before the interface sees them, and the interface can never write a file that is not a project. Alternative considered: the whole format in Rust; rejected because the browser preview would need a second implementation.

### 2. Format version 1
```
manifest.json   { format: "timbr.project", formatVersion: 1, app: { name, version }, engineVersion,
                  createdAt, modifiedAt, name, customer, notes,
                  design: "design.json", scene: "scene.json",
                  thumbnail: { path: "thumbnail.png", width, height } | null,
                  assets: [{ path: "assets/<sha256>.<ext>", sha256, mediaType, size, name, role }] }
design.json     the design, schema version 2
scene.json      { schemaVersion: 1 } until Step 3 defines the scene
assets/         content-addressed: one entry per SHA-256, whatever the number of references
renders/        empty folder entry; Step 3 writes renders here and lists them as assets with role "render"
thumbnail.png   the front elevation, long side 640 px, shape between 3:4 and 16:10
```
- `role` is `source` (drawings and photos), `texture`, `render` or `other`.
- Reading refuses: a missing or invalid manifest (`invalid`), another format id, a newer `formatVersion` (`newer`, with the version in the message), an asset listed but missing or whose SHA-256 differs (`asset`), entries over the size limits (`too_large`). Unknown extra entries and unknown manifest keys are kept out but do not fail the read (forward compatible within version 1).
- The design goes through `parseDesign`: version 1 is migrated, a newer schema version is refused with the engine's message. Files only ever contain valid designs (autosave never stores an invalid one).
- Already compressed assets (PNG, JPEG, WebP, PDF) are stored without compression; JSON is deflated.

### 3. A database row per project, the file as the document
Every open project has a row (the editor, the list, the sidebar and the session already work on rows). A file-backed row has `file_path`, `thumbnail` (PNG data URL, shown in the list) and `modified` (the file's modification time as last read or written). Opening a file finds the row with that path (unique index) or creates one, and copies the file's content into it. Opening a file-backed project from the list compares the file's modification time with `modified` and reads the file again when it changed outside the app.

Assets: `project_assets (project_id, sha256, name, media_type, size, role, added_at)`; bytes in `<app data>/assets/<sha256>`, written under a temporary name then renamed, removed when the last project using them is deleted. Browser: the same rows in the localStorage document, bytes in IndexedDB (`timbr-assets`).

### 4. Autosave in place, ⌘S saves now
A desktop app either saves in place or asks for an explicit Save with a dirty marker. timbr already autosaves every change to the database and shows no dirty state; a second, file-level dirty state would be a new concept for the user and a way to lose work in the file. So a file-backed project is saved in place: after the autosave writes the database, the file is written (atomically) with the new design and thumbnail. ⌘S writes at once (or asks Save as when the project has no file yet); ⇧⌘S always asks. The File menu shows the file name and "Saved" / "Saving…" / the error. Writes of one project are queued, never concurrent.

### 5. Which paths the interface may write
`project_file_write` writes only `.timbr` paths the user chose in a dialog, opened (dialog, Finder, drop) or that a stored project already points to. Reading accepts any `.timbr` path. Dialogs open from Rust (as `export_save`): the webview still has no dialog or file-system permission.

### 6. Opening from the operating system
- macOS: `RunEvent::Opened` (double-click, Open With, dock drop) queues the paths and emits `project-file-open`; the interface drains the queue when it starts (`project_file_pending`) and listens for the event afterwards. A second double-click goes to the running app (macOS keeps one instance).
- Windows and Linux: `.timbr` paths in the launch arguments are queued the same way.
- A `.timbr` dropped on the window (`WindowEvent::DragDrop`) is queued and opened the same way; other dropped files are left to the screen (intake).
- `tauri.conf.json` declares the association: extension `timbr`, role Editor, MIME `application/x-timbr-project`, exported type `ch.timbr.project` conforming to `public.data` and `public.zip-archive`.

### 7. Missing files
`project_list` reports `fileMissing` for each row whose file is not there. The list shows a neutral "File missing" badge (not amber: it is not an engine message); opening such a project shows a panel with Locate… (choose the file again, its content is read into the same row) and Remove from list (removes the row, never touches files).

### 8. Thumbnail
`lib/thumbnail.ts` draws the front elevation of every cabinet side by side as an SVG string from the same geometry as the 2D view (`elevationGeometry`), with explicit colours (board decor colours, ink lines on white) so it reads the same in light and dark and outside the app; it is rasterised to PNG through an image and a canvas (long side 640 px; lines thick enough to read in the 48 px tile of the Projects list). Projects stored before thumbnails get one drawn for display in the list and stored with their next change. A 3D snapshot was rejected: the 3D view is lazy and not always mounted.

### 9. Source drawing
Intake passes the original file (PDF or image, untouched) to Apply and New project, which add it as a `source` asset. The project screen gets a Source tab (shown when the project has a source) with the scan viewer; PDFs show their first page through the existing PDF renderer.

### 10. Browser preview
No paths: Save as downloads `<name>.timbr` (built by the same writer), Open… takes a file from a file input and imports it as a new project. No recent files and no missing files.

## Licences
- fflate 0.8 (MIT), already used by the desktop app.
- zip crate (MIT), with `deflate` only (flate2 with miniz_oxide: MIT/Apache-2.0/Zlib).

## Risks / Trade-offs
- Writing the whole zip on every autosave costs time with large assets → assets are stored uncompressed, the file write follows the 700 ms debounce and writes are queued; a project with several large scans still writes in well under a second.
- Two rows for one file cannot happen (unique index); a file copied by the user is a different path and opens as a different project, as expected.
- A file changed outside the app while its project is open is overwritten by the next autosave (last save wins).

## Verification notes
- Browser preview (Playwright, headless Chromium, provider replies mocked for intake): intake of `bench/drawings/synthetic-wardrobe.png` → New project → Source tab → Download `.timbr` → reload → Open… → design, drawing and thumbnail present; the unzipped manifest lists the drawing with the SHA-256 of the original file; a legacy localStorage project with a version 1 design opens and saves as version 2.
- Rust: the structure check accepts a file written by `@timbr/project-file` (fixture `src-tauri/tests/fixtures/written-by-ts.timbr`).
- Native dialogs, double-click in Finder and drops on the window need a person at the desktop app.
