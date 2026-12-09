## MODIFIED Requirements

### Requirement: Present mode
Present mode SHALL be the Render step of the project screen (⌘3), exclusive with the other steps. It SHALL show a resizable, collapsible side panel with Room, Light and Camera tabs and a render block, a viewport framed to the output format, and a gallery of the project's renders. Its code and assets SHALL load only when the step is first opened. Leaving the step SHALL cancel a running render and release its GPU resources. Without WebGPU the step SHALL say that it needs WebGPU and offer nothing else.

#### Scenario: Opening Present mode
- **WHEN** the user opens a project and presses ⌘3
- **THEN** the furniture is shown in a room, with the Room, Light and Camera tabs, the render block and the gallery

#### Scenario: Leaving during a render
- **WHEN** a path-traced render is running and the user switches to another step
- **THEN** the render stops, nothing is saved and the other step is shown
