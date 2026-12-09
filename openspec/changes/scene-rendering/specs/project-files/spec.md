## MODIFIED Requirements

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
