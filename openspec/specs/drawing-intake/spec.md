# drawing-intake Specification

## Purpose
Reads a scanned drawing, photo or PDF into a design proposal with an AI model, validated and repaired against the engine, reviewed by a person before it is applied to a project; and measures model accuracy on reference drawings.

## Requirements

### Requirement: Design proposal from a drawing
The application SHALL send a drawing image to the model routed to `drawing_intake`, with a prompt that describes the design schema (units mm, outside dimensions, columns left to right, sections bottom to top, optional sizes, the profile's boards), and SHALL ask for a JSON object with the design, notes for the reviewer and the paths of uncertain values. Only the design, the notes and the uncertain paths SHALL be used; any other value in the answer (price, parts, unknown fields) SHALL be ignored.

#### Scenario: Valid first answer
- **WHEN** the model answers with a valid design, two notes and `["cabinets.0.depth"]` as uncertain
- **THEN** the intake succeeds after one attempt with that design, the notes and the uncertain depth

#### Scenario: Price in the answer ignored
- **WHEN** the model answers with a valid design and a field `price: 999` at the top level and inside the cabinet
- **THEN** the proposal contains no price and no price is shown

#### Scenario: Prompt follows the schema
- **WHEN** the design schema gains, loses or renames a property
- **THEN** a test fails until the prompt's description and the schema snapshot are updated

### Requirement: Engine validation and repair loop
Each proposal SHALL be validated by the engine with the workshop's profile. A proposal with input issues, or whose given sizes overflow the cabinet, SHALL be sent back to the model with the issues (path, code, message) for a corrected answer, at most twice. An answer that is not JSON SHALL be treated as a failed attempt and repaired the same way. When the last attempt still fails, the intake SHALL stop with the remaining issues. A provider error SHALL stop the intake at once with its error text.

#### Scenario: Repaired on the second attempt
- **WHEN** the first answer has a door section without a door type and the second answer adds it
- **THEN** the second request names the path `cabinets.0.columns.0.sections.0.door` with code `door_required`, and the intake succeeds after 2 attempts

#### Scenario: Still invalid after the last attempt
- **WHEN** all 3 answers have a negative width
- **THEN** the intake fails as invalid after 3 attempts and reports the issue at that width

#### Scenario: Not JSON
- **WHEN** the first answer is prose without a JSON object and the second is valid
- **THEN** the second request says the previous answer was not JSON, and the intake succeeds after 2 attempts

#### Scenario: Cancelled
- **WHEN** the user cancels while the model is reading
- **THEN** the intake stops as cancelled and its later answer is ignored

### Requirement: Drawing files
The application SHALL accept PNG, JPEG and WebP images and PDF files, picked with a file chooser or dropped on the intake screen. For a PDF it SHALL render the chosen page (the first by default) to an image. Images whose long side exceeds 2000 px SHALL be reduced to 2000 px before sending.

#### Scenario: Large scan
- **WHEN** the user picks a 4960 × 3508 px JPEG scan
- **THEN** the image sent to the model is 2000 × 1415 px

#### Scenario: PDF page
- **WHEN** the user drops a PDF with 3 pages and chooses page 2
- **THEN** page 2 is rendered and shown, and that image is read

#### Scenario: Unsupported file
- **WHEN** the user drops a DXF file
- **THEN** the screen says which file types are accepted and nothing is sent

### Requirement: Starting intake from a project
Drawing intake SHALL be the Drawing step of a stored project (⌘1). Without a source drawing the step SHALL show the intake (drop or choose a file, then Read drawing, R); with one it SHALL show the source drawing and offer Read again (R), which reads the stored file again. Read drawing SHALL also be a command of the File menu and the command palette. When no usable model is routed to `drawing_intake`, the step SHALL say why in the interface language and SHALL offer to open the AI models section. While the model reads, the step SHALL show the attempt number and SHALL allow cancelling. Applying the proposal (⌘↵ in review) SHALL save the design and open the Design step.

#### Scenario: No model routed
- **WHEN** no model is routed to drawing intake and the user opens the Drawing step of a project without a source drawing
- **THEN** the step says that no model is chosen and offers Open AI models, which opens that section

#### Scenario: Progress
- **WHEN** the first answer is rejected and the model is asked again
- **THEN** the step shows "attempt 2 of 3" and the problems being corrected

#### Scenario: Reading again
- **WHEN** a project has a source drawing and the user presses R on the Drawing step
- **THEN** the stored drawing is opened for reading without choosing the file again

### Requirement: Review before use
A successful intake SHALL open a review screen that shows the drawing (with zoom and pan) beside the proposed values in the design editor, with the uncertain values marked, the model's notes, and the engine's result for the proposal: elevation, number of parts and checks, without a price. Edits SHALL be computed by the engine at once. Nothing SHALL be stored until the user applies the proposal or creates a project from it.

#### Scenario: Uncertain values marked
- **WHEN** the model listed the depth and one drawer count as uncertain
- **THEN** both fields are marked as guesses and the top bar says 2 values to check

#### Scenario: Edited proposal
- **WHEN** the user changes the proposed width on the review screen
- **THEN** the elevation, parts count and checks follow at once

### Requirement: Applying a proposal
The review screen SHALL offer Apply to this project, Create new project from it, and Discard. Applying SHALL replace the project's design at once; quotes kept in storage SHALL NOT change. Creating SHALL store a new project with the proposal as its design. Applying and creating SHALL keep the drawing file that was read, unchanged, as a source asset of the project, shown in the project's Source tab and written into its project file. Discarding SHALL store nothing. An invalid proposal SHALL NOT be applied or stored.

#### Scenario: Apply to a project with stored quotes
- **WHEN** the project has 2 quotes in storage and the user applies the proposal
- **THEN** the project's design is the proposal, and both stored quotes keep their original parts and totals

#### Scenario: New project
- **WHEN** the user creates a new project from a proposal read from `wardrobe.pdf`
- **THEN** a project named "wardrobe" with the proposal as its design is stored and opened, and the original project is unchanged

#### Scenario: Discard
- **WHEN** the user discards the proposal
- **THEN** the project is shown unchanged

#### Scenario: Drawing kept
- **WHEN** the user applies a proposal read from `wardrobe.pdf` and opens the project's Source tab
- **THEN** the drawing is shown, and saving the project as a file stores `wardrobe.pdf` in its assets

### Requirement: Intake benchmark
The repository SHALL contain a benchmark harness: drawings in `bench/drawings/<name>.(png|jpg|jpeg|webp|pdf)` with an expected design in `<name>.expected.json`, and a command that runs intake on each with a chosen provider and model, scores the proposal against the expected design per field (dimensions within max(5 mm, 1 %), structure, kinds, doors, drawers, shelves) and by engine outcome (identical parts list), and writes a Markdown and a JSON report. Synthetic drawings SHALL be labelled as synthetic.

#### Scenario: Benchmark run
- **WHEN** `pnpm bench:intake --provider ollama --model gemma3:12b` runs on the seeded drawings
- **THEN** a report lists, per drawing, the attempts, the field accuracy, whether the parts lists are equal, and the overall accuracy

### Requirement: Examples from past jobs
When the setting "Use similar past jobs as examples" is on, the application SHALL add up to two reviewed library jobs with a design to the drawing intake prompt, each as a short description and its design JSON, chosen by vector similarity to the project's name, customer, notes, the file name and the PDF's text when an embedding route is usable, else by word overlap. Without a match, no example SHALL be added. Images of past drawings SHALL NOT be sent. The setting SHALL be off by default.

#### Scenario: Examples in the prompt
- **WHEN** the setting is on and two reviewed jobs match the drawing's project
- **THEN** the system prompt contains both jobs' descriptions and designs under the examples heading, and the answer is validated as before

#### Scenario: Setting off
- **WHEN** the setting is off
- **THEN** the prompt contains no example

#### Scenario: Benchmark with and without
- **WHEN** the benchmark runs with `--examples bench/library`
- **THEN** each drawing's prompt carries the selected examples and the report names them, so a run with and a run without can be compared

### Requirement: Intake on design version 1
Drawing intake SHALL keep asking models for a version 1 design, constrained by the version 1 JSON Schema. The answer SHALL be validated and migrated to version 2 before review, and the paths the model marks as guessed SHALL be mapped to version 2 paths. Library examples SHALL be shown in version 1 when expressible and left out otherwise.

#### Scenario: Guessed section height
- **WHEN** the model marks `cabinets.0.columns.1.sections.0.height` as guessed in a column of two sections
- **THEN** the review marks the size of compartment `sec0` of column `col1` as guessed

#### Scenario: Example not expressible
- **WHEN** a library job uses a cut-out
- **THEN** it is not used as an intake example

### Requirement: Dropped files in the desktop app
In the desktop app, files dropped on the intake area and on the library drop areas SHALL be taken from Tauri's drag-drop event. The native handler takes the drop before the web view, so HTML5 drop events never fire there. The drop outline SHALL show while files are over the area. The Rust shell SHALL read only paths that were part of the last drop, up to a size limit. Project files (`.timbr`) dropped on the window SHALL still open as projects. The browser preview SHALL keep HTML5 drops.

#### Scenario: A scan dropped on intake in the desktop app
- **WHEN** a PNG drawing is dropped on the intake area in the desktop app
- **THEN** intake reads it as if it had been chosen with the file chooser

#### Scenario: A path that was not dropped
- **WHEN** the web view asks the shell to read a path that was not part of the last drop
- **THEN** the shell refuses
