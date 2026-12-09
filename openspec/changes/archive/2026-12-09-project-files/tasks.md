# Tasks

## 1. Format

- [x] 1.1 Package `@timbr/project-file`: manifest schema (zod), writer and reader (fflate), errors with codes, size limits, asset paths by SHA-256
- [x] 1.2 Tests: round trip, manifest validation, corrupt archive, newer format version, newer design schema, v1 design migrated, asset deduplication and integrity, size limits
- [x] 1.3 Commit: `feat(project-file): .timbr project file format`

## 2. Rust shell

- [x] 2.1 Migration 5: `file_path`, `thumbnail`, `modified` on projects (unique path index), `project_assets`, `recent_files`; project rows and list carry them, `fileMissing` in the list
- [x] 2.2 Asset store under `<app data>/assets/<sha256>`; duplicate copies assets; delete removes unreferenced bytes
- [x] 2.3 `project_files.rs`: structural check (`zip` crate), atomic write, read with limits, allowed write paths, open/save dialogs, stat, recent files, pending opens
- [x] 2.4 File association in `tauri.conf.json`; `RunEvent::Opened`, launch arguments and window drops queue `.timbr` paths and emit `project-file-open`
- [x] 2.5 cargo tests: migration from schema 4, assets, atomic write, read/write round trip, corrupt, newer and oversized files refused, write paths
- [x] 2.6 Commit: `feat(desktop): project files, assets and file association in the Rust shell`

## 3. Interface

- [x] 3.1 Project stores (SQLite and browser) with file link, thumbnail, assets; platform file API (desktop dialogs, browser download/upload)
- [x] 3.2 Thumbnail SVG from the elevation geometry, rasterised to PNG; tests for the SVG
- [x] 3.3 Service: save, save as, open (import or reuse), refresh when the file changed, locate, autosave in place with a queue
- [x] 3.4 Intake keeps the source drawing; Source tab on the project screen
- [x] 3.5 File menu in the project top bar (Save, Save as…, Open…, recent, show in Finder), ⌘O / ⌘S / ⇧⌘S, command palette, OS opens and drops
- [x] 3.6 Projects list: thumbnails, file names, Open…, recent files, missing-file state with Locate… / Remove from list
- [x] 3.7 Strings in en, fr, de, it
- [x] 3.8 Commit: `feat(desktop): open and save .timbr project files`

## 4. Verification

- [x] 4.1 In the running app: intake drawing → Save as `.timbr` → reload → open: design, drawing and thumbnail present; unzip and check the manifest; a legacy database project opens and saves; light/dark, EN/FR, 960/1280/1600
- [x] 4.2 Finish review fixes: `fix(desktop): project files polish after the finish review`

## 5. Specs and archive

- [x] 5.1 Proposal, design, spec deltas, tasks; ROADMAP row; `openspec validate project-files --strict`
- [x] 5.2 Commit: `docs(openspec): project-files change`
