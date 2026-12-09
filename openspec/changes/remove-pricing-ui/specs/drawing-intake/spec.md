## MODIFIED Requirements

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

### Requirement: Starting intake from a project
A stored project's top bar SHALL offer Read drawing as an icon action beside the other project tools. When no usable model is routed to `drawing_intake`, the intake screen SHALL say why in the interface language and SHALL offer to open the AI models section. While the model reads, the screen SHALL show the attempt number and SHALL allow cancelling.

#### Scenario: No model routed
- **WHEN** no model is routed to drawing intake and the user chooses Read drawing
- **THEN** the screen says that no model is chosen and offers Open AI models, which opens that section

#### Scenario: Progress
- **WHEN** the first answer is rejected and the model is asked again
- **THEN** the screen shows "attempt 2 of 3" and the problems being corrected

### Requirement: Review before use
A successful intake SHALL open a review screen that shows the drawing (with zoom and pan) beside the proposed values in the design editor, with the uncertain values marked, the model's notes, and the engine's result for the proposal: elevation, number of parts and checks, without a price. Edits SHALL be computed by the engine at once. Nothing SHALL be stored until the user applies the proposal or creates a project from it.

#### Scenario: Uncertain values marked
- **WHEN** the model listed the depth and one drawer count as uncertain
- **THEN** both fields are marked as guesses and the top bar says 2 values to check

#### Scenario: Edited proposal
- **WHEN** the user changes the proposed width on the review screen
- **THEN** the elevation, parts count and checks follow at once

### Requirement: Applying a proposal
The review screen SHALL offer Apply to this project, Create new project from it, and Discard. Applying SHALL replace the project's design at once; quotes kept in storage SHALL NOT change. Creating SHALL store a new project with the proposal as its design. Discarding SHALL store nothing. An invalid proposal SHALL NOT be applied or stored.

#### Scenario: Apply to a project with stored quotes
- **WHEN** the project has 2 quotes in storage and the user applies the proposal
- **THEN** the project's design is the proposal, and both stored quotes keep their original parts and totals

#### Scenario: New project
- **WHEN** the user creates a new project from a proposal read from `wardrobe.pdf`
- **THEN** a project named "wardrobe" with the proposal as its design is stored and opened, and the original project is unchanged

#### Scenario: Discard
- **WHEN** the user discards the proposal
- **THEN** the project is shown unchanged
