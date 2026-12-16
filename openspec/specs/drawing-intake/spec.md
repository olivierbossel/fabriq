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

### Requirement: Instructions for a drawing
The intake SHALL accept instructions written by the person for one drawing. They SHALL be in the user turn of every request of the reading, repairs included, and of every later rework of it. The model SHALL be told that they come before the workshop's rules, its habits and the defaults, that a contradiction with a written dimension is followed and noted, and that a decor without a matching board, or for a part the design cannot describe, is noted instead of guessed. Without instructions the request SHALL be unchanged.

#### Scenario: Kept through a repair
- **WHEN** the instructions say "oak fronts" and the first answer is rejected
- **THEN** the repair request contains "oak fronts"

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
In the desktop app, files dropped on the window and on the library drop areas SHALL be taken from Tauri's drag-drop event. The native handler takes the drop before the web view, so HTML5 drop events never fire there. A drop SHALL go to the drop area under the pointer; a drawing dropped outside every drop area SHALL start a conversion. The drop outline or the conversion veil SHALL show while files are over their target. The Rust shell SHALL read only paths that were part of the last drop, up to a size limit. Project files (`.timbr`) dropped on the window SHALL still open as projects. The browser preview SHALL keep HTML5 drops.

#### Scenario: A scan dropped on intake in the desktop app
- **WHEN** a PNG drawing is dropped on a project's Design step in the desktop app
- **THEN** a conversion reads it as if it had been chosen with Convert a drawing…

#### Scenario: A path that was not dropped
- **WHEN** the web view asks the shell to read a path that was not part of the last drop
- **THEN** the shell refuses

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

### Requirement: Column heights and depths in intake
The intake prompt SHALL describe a column's optional outside `height` and `depth`, to give only when that column is visibly lower or shallower than the rest of the cabinet, and SHALL say that the cabinet's height and depth are those of its tallest and deepest column. An answer with a column larger than its cabinet SHALL go back to the model as a problem at that column's `height` or `depth` path with a hint, and guessed column sizes SHALL be marked on the migrated design.

#### Scenario: Lower column read from a drawing
- **WHEN** the model answers with a second column 600 mm high in an 800 mm sideboard and marks its height as guessed
- **THEN** the proposal's second column is 600 mm high and its height is marked as guessed

#### Scenario: Column taller than its cabinet
- **WHEN** the model gives a column a height of 950 mm in an 800 mm cabinet
- **THEN** the repair request names `cabinets.0.columns.1.height` with `column_exceeds_cabinet` and explains that column sizes are outside sizes at most the cabinet's

### Requirement: Sloped tops in intake
The intake schema and its description SHALL include the sloped top (`slope: { low, height }` on a version 1 cabinet), and the repair loop SHALL treat a refused slope height as a problem at the slope's height path, with a hint giving the allowed range.

#### Scenario: Under the stairs
- **WHEN** a drawing shows a unit 2000 mm high on the right and 1400 mm on the left
- **THEN** the proposal has `slope: { low: "left", height: 1400 }` and derives a sloped unit
