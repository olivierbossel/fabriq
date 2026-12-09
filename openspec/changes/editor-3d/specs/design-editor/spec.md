## MODIFIED Requirements

### Requirement: Design editing on the project screen
A stored project's screen SHALL offer an editing mode, opened and closed with the Edit button of the top bar, that replaces the canvas and inspector with the editor workspace:
- a left column showing the cabinet menu (cabinet choice; dimensions; top; base; options; colours; handles; add cabinet from a template) when the cabinet is selected, and the inspector of the selection otherwise, with a back arrow, an information tip and delete;
- the 2D front elevation of the selected cabinet as the editing surface, with tabs Interior, Fronts and Back that filter what is shown and what a click on a niche adds;
- the live 3D preview of the design, or the parts list, with the checks;
- undo and redo buttons and a Done button that closes the editing mode.

The panes SHALL be resizable. When the workspace is narrower than about 980 px (a window of about 1260 px or less) the 2D and 3D views SHALL take turns in the middle pane with a switch. Choices among a few kinds (door kind, overlay or inset, runners, base, rail kind, top, back, width policy) SHALL be picture cards, not selects. Templates SHALL be wardrobe, bookcase, TV unit, desk, sideboard and free-form.

#### Scenario: Opening the editor
- **WHEN** the user presses Edit on the sample project
- **THEN** the cabinet menu, the elevation with the Interior tab and the 3D preview are shown side by side, and Done brings back the project view

#### Scenario: Adding a column
- **WHEN** the user presses "+" on the second upright of a cabinet with two columns
- **THEN** the cabinet has three columns and the elevation shows three columns

#### Scenario: Changing a section to drawers
- **WHEN** the user clicks an empty niche and chooses 3 drawers
- **THEN** the niche gets 3 drawers, and the parts list shows 3 drawer fronts for it

#### Scenario: Front board from the profile
- **WHEN** the user opens the front colour of a door
- **THEN** the picker lists every board of the company profile grouped by kind, each with its decor chip, and choosing one changes the front colour in 2D and 3D

#### Scenario: Last element kept
- **WHEN** a cabinet has a single column
- **THEN** that column cannot be deleted

#### Scenario: Lift-up door
- **WHEN** the user picks the lift-up card for a front
- **THEN** the elevation draws one flap opening upwards and the parts list has a flap instead of doors

#### Scenario: Cabinet from a template
- **WHEN** the user adds a cabinet from the TV unit template
- **THEN** a second cabinet with the template's columns, flaps and cable cut-out is added and selected

#### Scenario: Narrow window
- **WHEN** the window is 960 px wide
- **THEN** the elevation fills the middle pane and a 2D | 3D switch shows the 3D preview in its place

### Requirement: Selection from the drawing
The editor SHALL keep one selection (cabinet, upright, column, compartment, fixed board, element or front) shared by the elevation, the 3D preview, the left column and the checks. Clicking a piece in the elevation or in the 3D view SHALL select it; the selection SHALL be outlined in 2D and highlighted in 3D. Escape SHALL select the parent level; Delete SHALL remove the selection when it can be removed. When the selection disappears (undo, removal), its nearest remaining parent SHALL be selected.

#### Scenario: Clicking a door
- **WHEN** the user clicks the door of the lower niche of the third column in the 3D view
- **THEN** the inspector shows that door, and the door is outlined in the elevation

#### Scenario: Escape goes up
- **WHEN** a shelf is selected and the user presses Escape twice
- **THEN** its niche and then its column are selected

### Requirement: Undo
The editor SHALL undo and redo design changes made since the project was opened, with buttons and with Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z outside text fields. Consecutive typing in one field SHALL undo as one step, and one drag SHALL undo as one step.

#### Scenario: Undo a removal
- **WHEN** the user removes a column and then chooses Undo
- **THEN** the column is back with its niches and the result is recomputed

#### Scenario: Undo a drag
- **WHEN** the user drags a shelf from 400 to 600 mm and chooses Undo
- **THEN** the shelf is at 400 mm again

## ADDED Requirements

### Requirement: Adding by clicking a niche
Clicking an empty niche in the elevation SHALL open an add popover at the cursor with picture cards grouped by kind: on Interior, shelves (adjustable, fixed, glass, half depth, pull-out), drawers (1 to 3), hanging rails (fixed, fold-down, pull-out) and dividers (2 or 3 niches); on Fronts, doors (left, right, pair, glass door, glass pair), flaps and fixed panel; on Back, back panel and cut-outs. The element SHALL be placed at the clicked height, snapped to the shelf pitch. Glass choices SHALL be offered only when the company profile has a glass board; otherwise they SHALL be disabled with a tip saying to add one in the company profile.

#### Scenario: Shelf at the click
- **WHEN** the user clicks an empty niche 589 mm above its floor and chooses an adjustable shelf
- **THEN** a shelf is added at 576 mm (the nearest 32 mm step), selected and shown in 2D and 3D

#### Scenario: No glass board
- **WHEN** the company profile has no glass board
- **THEN** the glass shelf and glass door cards are disabled and their tip explains how to add a glass board

### Requirement: Direct manipulation in the elevation
The selected upright, fixed board or shelf SHALL be draggable in the elevation, snapping to the 32 mm pitch, equal shares and neighbouring edges, with a live dimension label; holding Alt SHALL drag freely. Buttons next to the selection SHALL nudge it, delete it, add a column at an upright, and extend or reduce a front's span to the niche above or below; grips on a front's top and bottom edges SHALL change its span by dragging. Double-clicking a dimension (overall width and height, column widths, niche sizes) SHALL let the user type an exact value. Changing the width of a cabinet with several columns SHALL ask whether every column changes in proportion or only the last one.

#### Scenario: Dragging an upright
- **WHEN** the user drags the first upright of a three-column cabinet to the right
- **THEN** the first column widens and the second narrows by the same amount, the label shows the new width during the drag, and the outer width is unchanged

#### Scenario: Door over two niches
- **WHEN** a door covers the lower niche and the user drags its top grip over the niche above
- **THEN** the door covers both niches

#### Scenario: Width with last column
- **WHEN** the user types 2000 mm as the width of a 2200 mm cabinet with three columns and chooses Last column
- **THEN** the first two columns keep their width and the last one is 200 mm narrower

### Requirement: Colours and handles with scope
The inspector SHALL show the colour of each board slot of the selection (carcass, shelves, front, back, drawer box, glass) with a "Default" badge when it is inherited, the recent choices, and a picker grouped by board kind. A colour or handle SHALL be applied to the element, to every element of its type in the cabinet, or to the whole cabinet. The handle catalogue SHALL offer the profile's handle models with a style (bar, knob, edge pull), a finish, orientation and position, as well as push-to-open and no handle.

#### Scenario: Colour for every shelf
- **WHEN** the user picks a board for a shelf with scope "every shelf"
- **THEN** every shelf of the cabinet uses it, and the other shelves show it without the Default badge

#### Scenario: Knob handle
- **WHEN** the user picks a knob for a door
- **THEN** the elevation and the 3D view show a knob on that door

### Requirement: Checks in the editor
The editor SHALL show a checks button with the count of warnings and blocking messages over the 3D preview, coloured by the worst level, opening a list that updates after every change. Clicking a message SHALL select the element, front, niche or part it names.

#### Scenario: Selecting from a check
- **WHEN** a glass door is too tall and the user clicks its message
- **THEN** the door is selected in 2D, 3D and the inspector
