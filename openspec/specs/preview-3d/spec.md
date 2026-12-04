# preview-3d Specification

## Purpose
Shows the design as a 3D joinery model on the project screen, built from the part layout in the boards' decor colours and linked both ways with the parts list, loaded only when asked for.

## Requirements

### Requirement: 3D view of the design
The project screen SHALL offer a 3D view of the design built from the engine's part layout, showing every cabinet. Each part SHALL take its board's decor colour from the company profile, with thin edge lines so that panels read separately. The user SHALL be able to orbit, zoom and pan, and to reset the view. The view SHALL NOT rotate by itself.

#### Scenario: Opening the 3D view
- **WHEN** the user chooses 3D on the drawing sheet of the sample project
- **THEN** the cabinet is shown in 3D with its fronts in the front board's colour and its carcass in the carcass board's colour

#### Scenario: Reset view
- **WHEN** the user has orbited and zoomed, then presses Reset view
- **THEN** the camera returns to the initial view fitted to the design

### Requirement: Fronts and exploded view
The 3D view SHALL offer a toggle that hides doors and drawer fronts, and a toggle that shows an exploded view in which parts move apart. When the system asks for reduced motion, the exploded view SHALL appear without animation.

#### Scenario: Hiding the fronts
- **WHEN** the user turns the fronts off
- **THEN** doors and drawer fronts disappear and the shelves and drawer boxes behind them are visible

### Requirement: Link with the parts list
Pointing at a part in the 3D view SHALL highlight its line in the parts list; pointing at or focusing a line SHALL highlight its pieces in the 3D view. In edit mode, clicking a piece SHALL select its cabinet, column and section in the editor.

#### Scenario: Part highlighted in 3D
- **WHEN** the user points at the drawer-side line in the parts list
- **THEN** the drawer box sides are highlighted in the 3D view

#### Scenario: Line highlighted from 3D
- **WHEN** the user points at a door in the 3D view
- **THEN** the door line in the parts list is highlighted

### Requirement: Loaded on demand
The 3D library SHALL be loaded only when the 3D view is first opened, so that starting the application does not load it. If the 3D view cannot start (no WebGL), the drawing sheet SHALL show a short note instead and the rest of the screen SHALL keep working.

#### Scenario: Start without 3D
- **WHEN** the application starts and a project opens in 2D
- **THEN** the 3D library has not been loaded
