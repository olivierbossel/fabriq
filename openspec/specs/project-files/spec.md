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
- **THEN** the app says the file was made by a newer version of timbr and opens nothing

#### Scenario: Corrupt file
- **WHEN** the user opens a truncated `.timbr` file
- **THEN** the app says the file cannot be read as a timbr project and opens nothing

### Requirement: Saving project files
On the desktop, Save as SHALL ask for the place in the system save dialog and link the project to the chosen file. A project linked to a file SHALL be saved to it automatically after each stored change, and at once with ⌘S (Ctrl+S); ⌘S on a project without a file SHALL ask where to save it. ⇧⌘S SHALL always ask. A file SHALL be written to a temporary file next to it and then renamed over the old one, so that an interrupted save never leaves a partial file. The interface SHALL show the file name and whether it is saved.

#### Scenario: Save as then edit
- **WHEN** the user saves a project as `Kitchen.timbr` and then changes the width of a column
- **THEN** after the autosave delay `Kitchen.timbr` holds the new width

#### Scenario: Interrupted save
- **WHEN** writing the new content fails half way
- **THEN** `Kitchen.timbr` still holds its previous content and the error is shown

### Requirement: Opening project files
The user SHALL be able to open a `.timbr` file with Open… (⌘O / Ctrl+O, the File menu, the Projects list, the command palette), by double-clicking it in the file manager, and by dropping it on the window. Opening a file SHALL show the project with its design, source drawing and thumbnail; opening a file already linked to a project SHALL reuse that project. The app SHALL keep a list of the last 10 files opened or saved, offered in the Projects list and the File menu.

#### Scenario: Double-click
- **WHEN** the user double-clicks `Kitchen.timbr` in the file manager while timbr is closed
- **THEN** timbr starts and shows the Kitchen project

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
In the browser preview, Save as SHALL download the project as a `.timbr` file and Open… SHALL read a `.timbr` file chosen in a file picker into a new project.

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

### Requirement: The project's profile
A project and its file SHALL record the id, name and shared version of the profile it was made with (manifest `profile`, optional). Opened under another profile that is available, the application SHALL ask whether to switch to it or to open with the one in use, which then becomes the project's. When it is not available, the project SHALL open with a notice. A project without a recorded profile SHALL take the one in use without asking, and an unreadable record SHALL never stop a file from opening.

#### Scenario: Made with another profile
- **WHEN** the user opens a project made with "Atelier" while "Essais" is in use
- **THEN** Switch to Atelier and Open with Essais are offered before the project shows
