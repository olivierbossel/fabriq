## MODIFIED Requirements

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
