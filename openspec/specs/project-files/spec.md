# project-files Specification

## Purpose
Saves a project as a self-contained `.timbr` file (design, source drawings, scene, renders and thumbnail) that the app opens again from a dialog, the recent files, a double-click or a drop, and keeps it in step with the project.

## Requirements

### Requirement: Project file format
A project SHALL be saved as a `.timbr` file: a zip archive with `manifest.json`, `design.json`, `scene.json`, the assets under `assets/<sha256>.<ext>`, a `renders/` folder and `thumbnail.png`. The manifest SHALL carry the format id `timbr.project`, format version 1, the app and engine versions, the creation and modification dates, the project's name, customer and notes, and an index of the assets with their SHA-256, media type, size, original name and role. An asset SHALL be stored once whatever the number of references to it. `design.json` SHALL hold the design in the current schema version. `scene.json` SHALL hold the presentation scene (room, environment, furniture placement, camera, render settings, the records of the renders and the thumbnail render) with its schema version; the renders' images SHALL be stored under `renders/<sha256>.<ext>` and listed as assets with role `render`. A scene that cannot be read SHALL open as the default scene, keeping the renders that can be read.

#### Scenario: Round trip
- **WHEN** a project with a design and a source drawing is written to a file and the file is read back
- **THEN** name, customer, notes and design are the same, and the drawing's bytes are identical

#### Scenario: Same drawing twice
- **WHEN** a project lists the same drawing twice
- **THEN** the file has one `assets/` entry for it

#### Scenario: Unzipped file
- **WHEN** the user unzips a saved file
- **THEN** `manifest.json` names format `timbr.project`, format version 1 and every asset with its SHA-256

#### Scenario: Scene and renders round trip
- **WHEN** a project with a kitchen scene and two renders is saved as a file and opened again
- **THEN** the scene has the same settings, both renders are listed with their settings, and their images are identical

#### Scenario: Damaged scene
- **WHEN** `scene.json` in a file is not valid JSON
- **THEN** the project opens with the default scene

### Requirement: Reading project files safely
Reading a `.timbr` file SHALL refuse, with a message naming the reason and without changing any project: a file that is not a zip or has no valid manifest, a file from a newer format version (naming the version), a listed asset that is missing or whose SHA-256 does not match, and archives over the size limits (512 MB file, 1 GB uncompressed, 10 000 entries). A version 1 design in a file SHALL be migrated; a newer design schema SHALL be refused.

#### Scenario: Newer file
- **WHEN** the user opens a file whose manifest says format version 2
- **THEN** the app says the file was made by a newer version of Fabriq and opens nothing

#### Scenario: Corrupt file
- **WHEN** the user opens a truncated `.timbr` file
- **THEN** the app says the file cannot be read as a Fabriq project and opens nothing

### Requirement: Saving project files
Projects SHALL be kept in the workspace; a project in a file elsewhere is the exception. On the desktop, Save outside the workspace (⇧⌘S) SHALL say what it means, ask for the place in the system save dialog, write the project with its unsaved changes there and go on in that file, leaving the workspace's project as it was last saved. A place in the workspace's own folder SHALL be refused with the reason. The file SHALL be written only by Save (⌘S, Ctrl+S), not while editing; when it was changed elsewhere since it was read, Save SHALL ask before replacing it. A file SHALL be written to a temporary file next to it and then renamed over the old one, so that an interrupted save never leaves a partial file. The manifest SHALL name the project and the workspace it was made from (format minor version 3).

#### Scenario: Saved outside, then edited
- **WHEN** the user saves a project as `Kitchen.timbr` outside the workspace, changes the width of a column and saves
- **THEN** `Kitchen.timbr` holds the new width, and the project in the workspace still has the old one

#### Scenario: Changed elsewhere
- **WHEN** another computer wrote `Kitchen.timbr` since it was opened and the user saves
- **THEN** the app asks before replacing it, and Cancel leaves the file and the unsaved changes as they are

#### Scenario: Interrupted save
- **WHEN** writing the new content fails half way
- **THEN** `Kitchen.timbr` still holds its previous content and the error is shown

### Requirement: Projects outside the workspace
A project outside the workspace SHALL show a notice with its path while it is open, which can be folded to a badge but not removed, and a badge in the Projects list. It SHALL never be sent to the workspace's folder. Add to the workspace SHALL make it a project of the workspace under a name no other project has, and leave its file in place.

#### Scenario: Added under a taken name
- **WHEN** the user adds a project whose name another project of the workspace has
- **THEN** the app asks for another name before adding it

### Requirement: Files of a project that is in the workspace
When a file is opened whose project is also in the workspace (named by the manifest, or created at the same moment for older files), the app SHALL ask, with the date of each, whether to update the workspace's project, open the file separately or cancel. Updating SHALL open the workspace's project with the file's content as unsaved changes, keep its name and leave the file untouched; it SHALL be unavailable, with the reason, while someone else has the project open. A file in the workspace's own folder SHALL open its project.

#### Scenario: Update, then discard
- **WHEN** the user updates the workspace's project from a file and then discards the changes
- **THEN** the project is as it was before

### Requirement: Opening project files
The user SHALL be able to open a `.timbr` file with Open… (⌘O / Ctrl+O, the File menu, the Projects list, the command palette), by double-clicking it in the file manager, and by dropping it on the window. Opening a file SHALL show the project with its design, source drawing and thumbnail; opening a file already linked to a project SHALL reuse that project. The app SHALL keep a list of the last 10 files opened or saved, offered in the Projects list and the File menu.

#### Scenario: Double-click
- **WHEN** the user double-clicks `Kitchen.timbr` in the file manager while Fabriq is closed
- **THEN** Fabriq starts and shows the Kitchen project

#### Scenario: Opened twice
- **WHEN** the user opens `Kitchen.timbr` a second time
- **THEN** the Projects list still has one Kitchen project

#### Scenario: Recent file
- **WHEN** the user saved `Kitchen.timbr` and opens the recent files
- **THEN** `Kitchen.timbr` is first in the list

### Requirement: Missing project files
When the file of a project was moved or deleted, the Projects list SHALL mark the project, and opening it SHALL show the missing path with Locate… (choose the file, which is then read into the project) and Remove from list (removes the project from the app, never a file).

#### Scenario: File moved
- **WHEN** `Kitchen.timbr` was moved to another folder and the user opens the Kitchen project
- **THEN** the app says the file is not found and offers Locate… and Remove from list

#### Scenario: Located
- **WHEN** the user chooses the moved file with Locate…
- **THEN** the project opens and is linked to the new place

### Requirement: Project files in the browser preview
In the browser preview, Download SHALL download the project as a `.timbr` file and Open… SHALL read a `.timbr` file chosen in a file picker into a new project.

#### Scenario: Download and upload
- **WHEN** the user saves a project as a file in the browser preview and opens the downloaded file
- **THEN** a project with the same design and source drawing appears

### Requirement: Textures in project files
A project file SHALL carry the library textures its design, the profile boards it uses and its room's floor and walls name: their records in `textures.json` and their maps as assets with role `texture`, and the manifest SHALL record format minor version 1. Opening a file SHALL add the textures that are not in the user's library, marked as coming from a project. Files without `textures.json` SHALL open as before, and a damaged `textures.json` or a texture whose maps are missing SHALL be left out without stopping the project from opening.

#### Scenario: Open on another Mac
- **WHEN** a project using a library texture is saved and opened on a machine without that texture
- **THEN** the texture is added to that library and the furniture shows it

#### Scenario: Room texture travels
- **WHEN** a project whose room floor uses a library texture is saved and opened on a machine without it
- **THEN** the texture is added to that library and the room's floor shows it

#### Scenario: Older file
- **WHEN** a file saved before this change is opened
- **THEN** it opens as before, with no textures
