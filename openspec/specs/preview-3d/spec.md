# preview-3d Specification

## Purpose
Shows the design as a 3D joinery model on the project screen, built from the part layout in the boards' decor colours and linked both ways with the parts list, loaded only when asked for.

## Requirements

### Requirement: 3D view of the design
The project screen SHALL offer a 3D view of the design built from the engine's part layout, showing every cabinet. Each part SHALL take its board's decor colour from the company profile with lit materials, a soft shadow on the floor and thin edge lines; glass SHALL be transparent; handles SHALL be shown by style and finish. The user SHALL be able to orbit, zoom and pan, choose a camera view (front, 3/4, side, top), fit the view and zoom with buttons. The view SHALL NOT rotate by itself.

#### Scenario: Opening the 3D view
- **WHEN** the user chooses 3D on the drawing sheet of the sample project
- **THEN** the cabinet is shown in 3D with its fronts in the front board's colour, its carcass in the carcass board's colour and its handles

#### Scenario: Reset view
- **WHEN** the user has orbited and zoomed, then presses Fit
- **THEN** the camera returns to the chosen view fitted to the design

#### Scenario: Front view
- **WHEN** the user has orbited and then chooses the Front view
- **THEN** the camera looks straight at the fronts, fitted to the cabinet

### Requirement: Fronts and exploded view
The 3D view SHALL offer toggles to open the fronts (doors turn on their hinges, flaps on their edge, drawers, inner drawers and pull-outs slide out, animated), to hide doors and drawer fronts, to show an exploded view, and to show the overall dimensions. When the system asks for reduced motion, opening and the exploded view SHALL appear without animation. In the editor, the Interior tab SHALL open the fronts and the Fronts tab SHALL close them. Open fronts SHALL open as far as their hardware allows (hinge angle from the design: 110° standard, 165° wide; drawers, inner drawers and pull-outs to their runner length) and SHALL NOT intersect each other, the furniture's other parts, closed fronts, handles or the floor, at any step of the opening. A colliding door or flap SHALL open less (down to 60°) before a drawer is pulled out less (down to 40 % of its runner); a front that still collides SHALL stay closed, the lower priority one first (doors before drawers, then a fixed order). A drawer or pull-out behind a door SHALL only come out when that door is open far enough to clear it; a door with a drawer out behind it SHALL NOT open less for another front, and a drawer that meets its own door SHALL come out less or stay in.

#### Scenario: Hiding the fronts
- **WHEN** the user turns the fronts off
- **THEN** doors and drawer fronts disappear and the shelves and drawer boxes behind them are visible

#### Scenario: Opening the doors
- **WHEN** the user turns Open fronts on
- **THEN** the doors swing open on their hinge side and the drawers slide out

#### Scenario: Inner drawers
- **WHEN** the user turns Open fronts on for a column with a pair of doors over inner drawers
- **THEN** the doors open fully and the inner drawers slide out without touching the doors

#### Scenario: A door next to open drawers
- **WHEN** a door hinged on the side of a column of drawers opens together with the drawers, with no drawer behind it
- **THEN** the door stops short of the pulled-out drawers and its handle does not pass through them

#### Scenario: No collision
- **WHEN** any set of fronts of any design is opened
- **THEN** no two moving fronts, and no moving front and a still part, overlap by more than the tolerance

### Requirement: Link with the parts list
Pointing at a part in the 3D view SHALL highlight its line in the parts list; pointing at or focusing a line SHALL highlight its pieces in the 3D view. In the editor, clicking a piece SHALL select it, and the editor's selection SHALL be highlighted in the 3D view.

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
