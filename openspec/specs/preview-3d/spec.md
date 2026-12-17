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
The 3D view SHALL offer toggles to open the fronts (doors turn on their hinges, flaps on their edge, drawers, inner drawers, pull-outs and pull-out clothes rails slide out, fold-down clothes rails swing down, animated), to hide doors and drawer fronts, to show an exploded view, and to show the overall dimensions. When the system asks for reduced motion, opening and the exploded view SHALL appear without animation. In the editor, the Interior tab SHALL open the fronts and the Fronts tab SHALL close them. Open fronts SHALL open as far as their hardware allows (hinge angle from the design: 110° standard, 165° wide; drawers, inner drawers and pull-outs to their runner length) and SHALL NOT intersect each other, the furniture's other parts, closed fronts, handles or the floor, at any step of the opening. A colliding door or flap SHALL open less (down to 60°) before a drawer is pulled out less (down to 40 % of its runner); a front that still collides SHALL stay closed, the lower priority one first (doors before drawers, then a fixed order). A drawer or pull-out behind a door SHALL only come out when that door is open far enough to clear it; a door with a drawer out behind it SHALL NOT open less for another front unless that front is the user's last action, and then only as far as the drawer still clears it; a drawer that meets its own door SHALL come out less or stay in.

Every change of pose SHALL be a transition of each front's own opening (its hinge angle or its runner extension, never a blend of matrices), eased out without bounce: about 0.45 s for doors and flaps, 0.36 s for drawers and pull-outs. Drawers and pull-outs going in SHALL move first, then doors and flaps, then drawers and pull-outs coming out, with a stagger of about 50 ms between fronts of the same step (0.3 s at most); a front that would pass through another on the way SHALL wait until that one has stopped. A new target during a transition SHALL continue from the current pose without a jump. The view SHALL render only while something moves. While the fronts are open, clicking a front SHALL open or shut it with its transition (a drawer behind a door opens that door with it; shutting a door puts the drawers behind it in), and pressing and dragging a front SHALL set how far it opens: a door or flap follows the pointer about its hinge, a drawer or pull-out along its runners, within the opening the resolution gives it as the user's last action: the fronts in its way move aside as it goes, it waits while one is still in its way, and released it stays where it was let go. A movement of under 4 px SHALL count as a click; the camera SHALL NOT orbit while a front is held; movable fronts SHALL show a grab cursor.

A fold-down or pull-out clothes rail SHALL open and close like a front, with Open fronts, a click or a drag, and SHALL be listed by name among the fronts in Scene. It SHALL behave as a drawer does: behind doors it opens them with it and goes in when they are shut, it waits for them, and it stops before it meets a board, another front or the floor. The bar of a fold-down rail stays level and its pull rod hangs straight down all the way. A fixed rail does not move. In a cabinet turned in the room the rails stay closed, as the fronts do.

#### Scenario: Clothes rail that opens
- **WHEN** the user clicks a fold-down rail, then one of the doors in front of it
- **THEN** the rail swings down out of the cabinet; then it goes back up and the door shuts after it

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

#### Scenario: Door before its drawers
- **WHEN** the fronts open over a pair of doors with inner drawers behind them
- **THEN** the doors swing open first and the drawers start sliding out once the doors are nearly open; closing, the drawers go in before the doors turn

#### Scenario: Changing course
- **WHEN** the user turns Open fronts off while the fronts are still opening
- **THEN** every front turns back from where it is, with no jump

#### Scenario: Reduced motion
- **WHEN** the system asks for reduced motion and the user toggles Open fronts
- **THEN** the fronts appear in their end pose at once

#### Scenario: Dragging a door ajar
- **WHEN** the fronts are open and the user drags a door toward its closed position
- **THEN** the door follows the pointer about its hinge and stays where it is released; a drawer out behind it slides in ahead of it

#### Scenario: Clicking a front in the editor
- **WHEN** the fronts are open and the user clicks an open drawer
- **THEN** the drawer slides in, and clicking it again slides it out; with the fronts closed, a click selects the piece as before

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

### Requirement: The user's last action on a front
In the editor 3D view and in Present, what the user does last to a front (a click, a drag, a switch) SHALL be satisfied first and SHALL never be undone by the resolution: the fronts in its way SHALL give way (turn less, come in, or close), the doors in front of a drawer asked for SHALL open as far as their hinge allows even if the user set them ajar before (and go back to that opening if the drawer cannot come out anyway), and only a still obstacle or its own door turning no further SHALL limit it. A front that would be limited to nothing SHALL NOT move at all (no opening and shutting again); the view SHALL show a no-go cursor over it and say why. The opening shown while dragging SHALL be the one kept at the release.

#### Scenario: The reported scene
- **WHEN** a pair of doors over three inner drawers stands open at about 90°, a drawer of the next column half out, and the user drags or clicks an inner drawer
- **THEN** the inner drawer comes out as far as asked and stays there; the drawer beside stays half out

#### Scenario: A door set ajar before
- **WHEN** the user set both doors at 45° and then clicks an inner drawer behind them
- **THEN** the doors open further and the drawer slides out fully

#### Scenario: A door shut on its drawer
- **WHEN** an inner drawer is out and the user drags its door toward closed
- **THEN** the drawer slides in ahead of the door, which waits until the drawer is clear and stays where it is released

#### Scenario: Cannot open
- **WHEN** the user clicks a drawer whose doors cannot open far enough because of a room object
- **THEN** nothing moves, the cursor shows no-go and a message names the front and the reason

### Requirement: Columns of their own size in 3D
The 3D view SHALL show a cabinet whose columns differ in height or depth as built: each lower column under its own top, a shallower column ending further forward with its own back, and the uprights between them rising to the taller column; selecting a column SHALL outline that column at its own size.

#### Scenario: Stepped wall unit
- **WHEN** the middle column of a wall unit is lower and shallower than the others
- **THEN** the 3D view shows the step in the top and the shallower middle with its back further forward

### Requirement: Shaped pieces in 3D
The 3D view SHALL draw shaped pieces as their true solids (the outline extruded through the thickness), textured like boxes at real size, and the sloped top tilted, in the assembled and exploded views.

#### Scenario: Sloped unit in 3D
- **WHEN** a unit has a sloped top
- **THEN** the 3D view shows the top tilted, the sides and back cut along it and the doors as trapezoids

### Requirement: Decor along the part's length
A decor SHALL lie with its grain along each part's length, for the built-in woods as for library textures, in the 3D view and in renders.

#### Scenario: Built-in oak on a door
- **WHEN** a door in built-in oak is shown
- **THEN** its grain is vertical, and horizontal once the door is turned

### Requirement: Everything in the design is drawn in 3D
The 3D views of Design and Build, the Scene and the renders SHALL draw everything a design contains: every board with its cut-outs and skirting notches as real holes, the handles (of inner drawers too) and the hardware (hinges, lift systems, runners, shelf pins, feet, wall hangers, clothes rails of each kind, push latches, panel clips), also in a cabinet turned in the room. Connectors and screws, which are inside the boards, are not drawn. A clothes rail SHALL be selected by a click (one that opens does so instead while the fronts are open) and SHALL light up when it is selected or pointed at in 2D.

#### Scenario: Clothes rail
- **WHEN** a compartment holds a fixed, fold-down or pull-out clothes rail
- **THEN** it is drawn at its height between the sides (a pull-out one from front to back), in the 3D views and in the renders

#### Scenario: Hole in the back
- **WHEN** a back panel has a round or rectangular cut-out
- **THEN** what is behind the cabinet shows through it

### Requirement: An overlap holds no front shut
A front SHALL open whatever its closed boxes are already in, and through a cabinet that is in the same place as its own. The room, the floor, its own cabinet and the cabinets beside it still limit it.

#### Scenario: Wall unit inside a tall unit
- **WHEN** the user clicks the flap of a wall unit that stands inside a tall unit
- **THEN** it opens
