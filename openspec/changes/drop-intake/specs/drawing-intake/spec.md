## ADDED Requirements

### Requirement: Rework request
Besides the first reading, the application SHALL ask the model for a corrected design from the drawing, a current design, the user's feedback, the parts pointed at (path and a short description), values to keep exactly (path and value) and up to three earlier feedbacks. The current design SHALL be sent in the version 1 shape when it can be expressed in it, with paths in that shape, and in version 2 otherwise. The answer SHALL go through the same validation and repair loop as the first reading. After a valid answer, every value to keep SHALL be written back where its path still exists, and the values the model had changed SHALL be reported.

#### Scenario: Request content
- **WHEN** a rework is asked with the feedback "4 drawers", the second column pointed at and the depth 600 to keep
- **THEN** the request contains the drawing, the current design, the feedback, `cabinets.0.columns.1` with its description and the depth with 600

#### Scenario: Value kept
- **WHEN** the model answers a valid design with a depth of 450 while 600 is to keep
- **THEN** the result's depth is 600 and the depth is reported as changed by the model

#### Scenario: Repaired rework
- **WHEN** the first answer of a rework is not JSON and the second is valid
- **THEN** the rework succeeds after 2 attempts

## MODIFIED Requirements

### Requirement: Drawing files
The application SHALL accept PNG, JPEG and WebP images and PDF files, picked with a file chooser or dropped anywhere on the main window outside a drop area that takes the file. For a PDF it SHALL render the chosen page (the first by default) to an image. Images whose long side exceeds 2000 px SHALL be reduced to 2000 px before sending.

#### Scenario: Large scan
- **WHEN** the user picks a 4960 × 3508 px JPEG scan
- **THEN** the image sent to the model is 2000 × 1415 px

#### Scenario: PDF page
- **WHEN** the user drops a PDF with 3 pages and chooses page 2
- **THEN** page 2 is rendered and shown, and that image is read

#### Scenario: Unsupported file
- **WHEN** the user chooses a DXF file with Convert a drawing…
- **THEN** the app says which file types are accepted and nothing is sent

### Requirement: Starting intake from a project
Drawing intake SHALL start from a dropped or chosen drawing in the conversion workspace, and from the Drawing step of a meuble with Rework with AI (R) or Replace drawing…. Convert a drawing… SHALL be a command of the File menu and the command palette. When no usable model is routed to `drawing_intake`, the workspace SHALL say why in the interface language and SHALL offer to open Settings › AI models. While the model reads, the workspace SHALL show the attempt number and SHALL allow cancelling.

#### Scenario: No model routed
- **WHEN** no model is routed to drawing intake and the user drops a drawing
- **THEN** the workspace says that no model is chosen and offers Open AI models, which opens that section

#### Scenario: Progress
- **WHEN** the first answer is rejected and the model is asked again
- **THEN** the workspace shows "attempt 2 of 3" and the problems being corrected

#### Scenario: Reading again
- **WHEN** a meuble has a source drawing and the user presses R on the Drawing step
- **THEN** the stored drawing opens in the workspace without choosing the file again

### Requirement: Dropped files in the desktop app
In the desktop app, files dropped on the window and on the library drop areas SHALL be taken from Tauri's drag-drop event. The native handler takes the drop before the web view, so HTML5 drop events never fire there. A drop SHALL go to the drop area under the pointer; a drawing dropped outside every drop area SHALL start a conversion. The drop outline or the conversion veil SHALL show while files are over their target. The Rust shell SHALL read only paths that were part of the last drop, up to a size limit. Project files (`.timbr`) dropped on the window SHALL still open as projects. The browser preview SHALL keep HTML5 drops.

#### Scenario: A scan dropped on intake in the desktop app
- **WHEN** a PNG drawing is dropped on a project's Design step in the desktop app
- **THEN** a conversion reads it as if it had been chosen with Convert a drawing…

#### Scenario: A path that was not dropped
- **WHEN** the web view asks the shell to read a path that was not part of the last drop
- **THEN** the shell refuses

## REMOVED Requirements

### Requirement: Review before use
**Reason**: The one-shot review screen is replaced by the conversion workspace, where the drawing, the 3D model, the values with guesses marked, the notes and the engine checks are shown for every version.
**Migration**: See `drawing-conversion` — Conversion workspace, Versions and comparison.

### Requirement: Applying a proposal
**Reason**: Applying replaced the whole project design; with several meubles per project, a conversion is validated into a project as a new meuble, a new project, or an update of the meuble it came from.
**Migration**: See `drawing-conversion` — Validate into a project.
