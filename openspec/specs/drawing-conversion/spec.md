# drawing-conversion Specification

## Purpose
Turns a drawing dropped anywhere in the app into a 3D meuble through an interactive loop: the AI's first reading, rounds of feedback and hand edits as numbered versions, then validation into an existing or a new project, with the conversion kept as a record of the meuble.

## Requirements

### Requirement: Drop a drawing anywhere
In the desktop app and the browser preview, a PNG, JPEG, WebP or PDF file dropped anywhere on the main window SHALL start a conversion of that file — on the welcome canvas, on any step of a project and over the overlay — unless a drop area under the pointer accepts the file itself (library documents, textures, a job's files, price lists), which then keeps it. While files that would start a conversion are dragged over the window, a veil SHALL say "Drop to convert to 3D"; it SHALL NOT show over a drop area that takes the file. Only the first drawing of a drop SHALL be converted. Files of another type dropped outside a drop area SHALL be ignored, and `.timbr` project files SHALL still open as projects. Convert a drawing… (⌘⇧O) in the File menu and the command palette SHALL choose a file with the system file chooser and start a conversion the same way. When a conversion is already open with at least one version, a new drawing SHALL ask "Start over with <file>?" before replacing it.

#### Scenario: Drop on a project step
- **WHEN** a project is open on the Render step and the user drops `sideboard.png` in the middle of the window
- **THEN** the conversion workspace opens with that drawing and waits for the user to read it

#### Scenario: Drop on the welcome canvas
- **WHEN** no project is open and the user drops `wardrobe.pdf` on the window
- **THEN** the workspace opens and asks for the page to read

#### Scenario: Library keeps its files
- **WHEN** the Library tab of the overlay is open and the user drops a PDF on its drop area
- **THEN** the PDF is added to the library and no conversion starts

#### Scenario: Other files ignored
- **WHEN** the user drops a DXF file on a project's Design step
- **THEN** nothing happens and no veil was shown while dragging

#### Scenario: Conversion in progress
- **WHEN** the workspace shows version 3 and the user drops another drawing
- **THEN** the app asks "Start over with <file>?", and Cancel keeps the 3 versions

### Requirement: Conversion workspace
A conversion SHALL open a full-window workspace over the main window, with or without an open project. It SHALL show the drawing (zoom and pan; the page select for a PDF), the current version as a 3D model, a front view, a section from the side or a view from above (V goes round them; 3D by default), and a rail with a Rework tab (default) and a Values tab. The top bar SHALL show the file name, the versions, Compare, Discard and Validate… (⌘↵). When no usable model is routed to `drawing_intake`, the workspace SHALL say so and offer to open Settings › AI models. Nothing SHALL be sent to a model before the user asks for it: before the first version, the Rework tab SHALL show an optional instructions field with the focus (↵ is a new line) and Read the drawing (⌘↵; Read this page for a PDF of several pages). The instructions SHALL be sent with the reading, SHALL stay in the field after a failed or cancelled reading, and SHALL be kept and shown with version 1. While a reading runs, the rail SHALL show the attempt number and the problems being corrected, and Cancel. Discard (and Esc when nothing is being typed) SHALL close the workspace and store nothing, after a confirmation when there are versions.

#### Scenario: Instructions before reading
- **WHEN** a PNG is dropped, a model is routed to drawing intake and the user has not chosen Read the drawing
- **THEN** the workspace shows the drawing and the instructions field, and no request was sent

#### Scenario: Reading with instructions
- **WHEN** the user types "oak fronts" and presses ⌘↵
- **THEN** the workspace shows "Reading the drawing · attempt 1 of 3", then version 1 in 3D

#### Scenario: No model
- **WHEN** no model is routed to drawing intake and a drawing is dropped
- **THEN** the workspace says no model is chosen and Open AI models opens Settings › AI models

#### Scenario: Discard
- **WHEN** the workspace has 2 versions and the user chooses Discard and confirms
- **THEN** the workspace closes, the window shows what it showed before, and no project changed

### Requirement: Rework with feedback
The Rework tab SHALL offer a feedback field (↵ sends, ⇧↵ a new line). Sending SHALL ask the model routed to `drawing_intake` for a corrected design, giving it the drawing, the current version's design, the feedback, the parts pointed at, the values the user set by hand and the feedback of the earlier rounds. The answer SHALL pass the same engine validation and repair loop as the first reading. A valid answer SHALL become a new version, the next number, opened at once; a failed or cancelled round SHALL keep the current version and say why. Values the user set by hand SHALL be kept in the new version wherever their element still exists, and the round SHALL say which of them the model tried to change. Feedback SHALL NOT be sent while a round is running or with an empty field.

#### Scenario: Text feedback
- **WHEN** version 1 has 3 drawers in the left column and the user sends "the left column has 4 drawers"
- **THEN** version 2 opens with 4 drawers in that column and the rail lists the feedback and "1 change"

#### Scenario: Kept hand edit
- **WHEN** the user set the depth to 600 by hand and the model's next answer has a depth of 450
- **THEN** the new version's depth is 600 and the round notes that the depth was kept

#### Scenario: Failed round
- **WHEN** the model's answers stay invalid for all attempts of a round
- **THEN** the current version stays open and the rail shows the remaining problems, and the feedback text is still in the field

### Requirement: Pointing at parts
In point mode (P, or ⌥-click without it), clicking a cabinet, a column or a section in the 3D model or the 2D views SHALL add it to the feedback as a chip with a short description (for example "column 2 of Sideboard · 600 mm · 3 drawers") and outline it; clicking it again or removing its chip SHALL remove it. Pointed parts SHALL go with the next feedback and be shown with it in the rail.

#### Scenario: Point and send
- **WHEN** the user turns on point mode, clicks the second column and sends "this is a double door"
- **THEN** the request names that column, and the rail shows the feedback with its chip

### Requirement: Versions and comparison
Every reading, every round and hand edits SHALL be numbered versions (v1, v2, …). Editing values in the Values tab SHALL create one "Your edits" version from the version shown, updated by further edits until the next round or until another version is opened. The user SHALL open any version from the top bar, the rail or ⌥←/⌥→; feedback and edits SHALL apply to the version shown. Compare (C) SHALL show, against the previous version, the changed parts highlighted in the 3D model or front view and the list of changes (element, before, after). Each version SHALL show its values still to check (the paths the model was unsure of that are still in its design).

#### Scenario: Hand edit version
- **WHEN** version 2 is shown and the user changes the width and then the height in the Values tab
- **THEN** one version 3 "Your edits" exists with both changes

#### Scenario: Back to an earlier version
- **WHEN** the user opens version 1 from version 3 and sends feedback
- **THEN** the new version 4 is based on version 1

#### Scenario: Compare
- **WHEN** version 2 differs from version 1 by the drawer count of one section and the user presses C
- **THEN** that section is highlighted and the list shows the drawer count with its old and new values

### Requirement: Validate into a project
Validate… (⌘↵) SHALL be possible only when the shown version is valid for the engine. It SHALL open a dialog with the meuble's name (default: the first cabinet's name, else the file name without extension) and a choice of: Add to the open project (default when a project is open), Add to another project (a searchable list of stored projects) or New project (name, default the file name without extension, and customer). Confirming SHALL add the shown version as a new meuble to the chosen project, or create the project with it as its only meuble, keep the drawing file unchanged as a source asset of that meuble, keep the conversion record, and open that project on the Design step with the new meuble selected. When the conversion was opened from a meuble, the first choice SHALL be Update <meuble> in <project>, which replaces that meuble's cabinets after a confirmation and keeps its name, place in the room and styling. Stored quotes SHALL NOT change.

#### Scenario: Add to the open project
- **WHEN** project "Dupont kitchen" with one meuble is open and the user validates version 3 of `tall-unit.png`
- **THEN** the project has 2 meubles, the second named after the drawing, and the Design step shows it

#### Scenario: New project
- **WHEN** no project is open and the user validates with New project
- **THEN** a project named after the file is stored with one meuble and opened on the Design step

#### Scenario: Invalid version
- **WHEN** the shown version has a blocking input issue
- **THEN** Validate… is disabled and ⌘↵ does nothing

#### Scenario: Update a meuble
- **WHEN** the workspace was opened with Rework with AI on meuble "Wardrobe" and the user validates Update Wardrobe
- **THEN** that meuble's cabinets are the validated version and the project still has the same number of meubles

### Requirement: Conversion record
Validating SHALL keep, with the meuble, a record of the conversion: the source drawing, the PDF page, the model, every version (number, origin, feedback, pointed parts, notes, values to check, time, design) and the version kept. The record SHALL be stored as an asset of the project linked to the meuble and SHALL be written into and read from the project's `.timbr` file. A record of an unknown format SHALL be ignored.

#### Scenario: Record travels with the file
- **WHEN** the user saves a project with a converted meuble as a `.timbr` file and opens it on another machine
- **THEN** the meuble's Drawing step shows the same versions and feedback

### Requirement: Drawing step
The project's Drawing step (⌘1) SHALL show the selected meuble. When the meuble has a source drawing it SHALL show the drawing (zoom and pan) beside a small front view of the meuble, or its section or view from above, and its conversion record: model and date, the versions with their feedback and number of changes, the kept version, the values still to check, and "Edited since" with the number of changes when the meuble's design differs from the kept version. It SHALL offer Rework with AI (R), which opens the workspace with the record's versions (and the meuble's current design as the last version when it changed) and the meuble as target, Replace drawing…, which chooses a file and opens the workspace with the meuble as target, and Open in Design (⌘2). When the meuble has no source drawing, the step SHALL show a short hint — no drawing for this meuble, drop one anywhere or choose a file (⌘⇧O) — and no drop area of its own.

#### Scenario: Record shown
- **WHEN** a meuble was validated at version 3 after two feedback rounds and its width was changed later in Design
- **THEN** the Drawing step shows 3 versions with both feedbacks, version 3 kept, and "Edited since · 1 change"

#### Scenario: Rework from the step
- **WHEN** the user presses R on that step
- **THEN** the workspace opens with versions 1 to 3 and a version 4 with the current design, and Validate offers Update <meuble>

#### Scenario: Meuble without drawing
- **WHEN** a meuble was added by hand
- **THEN** the step shows the hint and the drawing is added only by dropping or choosing a file

### Requirement: Values to check in Design
In the Design step, the values the model was unsure of in a meuble's kept version SHALL stay marked as to check, in the design editor and with a count in the top bar, until the user edits or confirms each one. Editing a marked value or confirming it SHALL remove its mark, and the change SHALL be kept in the meuble's conversion record, so the Drawing step and a later Rework with AI show the same values to check. A meuble without a record SHALL show no marks.

#### Scenario: Marks survive the workspace
- **WHEN** a meuble is validated with the depth and one drawer count still to check and the Design step opens
- **THEN** both fields are marked and the top bar says 2 values to check

#### Scenario: Edit or confirm
- **WHEN** the user changes the marked depth and confirms the drawer count
- **THEN** no mark remains, and the Drawing step shows no value to check after the project is reopened
