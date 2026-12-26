# design-editor Specification

## Purpose
Lets a workshop describe any cabinet the engine supports by editing a project's design directly on its front elevation, beside a live 3D preview, with the engine's result updated live, input errors shown at the field, and changes saved to the project without touching stored quotes.

## Requirements

### Requirement: Design editing on the project screen
A stored project's screen SHALL offer the editor workspace as its Design step (⌘2), replacing the work area:
- a left column showing the cabinet menu (cabinet choice; dimensions; top; base; options; colours; handles; add cabinet from a template) when the cabinet is selected, and the inspector of the selection otherwise, with a back arrow, an information tip and delete;
- the 2D front elevation of the selected cabinet as the editing surface, with tabs Interior, Fronts and Back that filter what is shown and what a click on a niche adds;
- the live 3D preview of the design, or the parts list, with the checks;
- undo and redo buttons.

The panes SHALL be resizable and collapsible and SHALL keep their sizes; 2, 3 and 0 SHALL show the 2D view only, the 3D view only or both. When the workspace is narrower than about 980 px (a window of about 1260 px or less) the 2D and 3D views SHALL take turns in the middle pane with a switch. Choices among a few kinds (door kind, overlay or inset, runners, base, rail kind, top, back, width policy) SHALL be picture cards, not selects. Templates SHALL be wardrobe, bookcase, TV unit, desk, sideboard and free-form. The selection SHALL be movable by keyboard (Esc to the parent, ↵ to the first child, ← and → between elements of the same level) and the selected niche SHALL take additions by key (shelf, glass shelf, door, drawer, rail, dividers, cut-out, back), each one undo step.

#### Scenario: Opening the editor
- **WHEN** the user presses ⌘2 on the sample project
- **THEN** the cabinet menu, the elevation with the Interior tab and the 3D preview are shown side by side, and ⌘4 brings back the Build step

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

#### Scenario: Door by key
- **WHEN** a niche is selected and the user presses D
- **THEN** the niche gets a door, the Fronts tab is shown and the door is selected

### Requirement: Live result while editing
Every change SHALL be computed by the engine at once: the elevation, 3D view, parts list, checks, cutting plan and build figures SHALL follow the edited design; no price is computed or shown. Engine messages SHALL keep showing in the status pill, part flags and checks list, and SHALL also be shown next to the cabinet, column or section their design path names.

#### Scenario: Width change
- **WHEN** the user changes the cabinet width from 2400 to 2000 mm
- **THEN** the drawing, the parts list and the build figures change without any other action

#### Scenario: Message next to the column
- **WHEN** the given column widths exceed the cabinet's inner width
- **THEN** the blocking overflow message is shown next to the cabinet's columns and the status pill counts it

### Requirement: Invalid input shown at the field
Input that the design schema rejects SHALL be shown next to the field concerned, in the interface language, and SHALL NOT break the screen. While the design is invalid, the screen SHALL keep the last valid drawing and parts list marked as not current and SHALL disable the exports, saying why.

#### Scenario: Empty width
- **WHEN** the user clears the cabinet width
- **THEN** the field says that a number is required, the drawing stays visible marked as the last valid design, and the exports are disabled

#### Scenario: Duplicate reference
- **WHEN** two cabinets get the same reference
- **THEN** the reference field says another cabinet uses it

#### Scenario: Comma as decimal mark
- **WHEN** the user types "600,5" in a column width
- **THEN** the column width is 600.5 mm

### Requirement: Automatic sizes
A column width or section height left empty SHALL be automatic: the field SHALL show the size the engine resolved as a placeholder, and clearing a given size SHALL make it automatic again.

#### Scenario: Placeholder shows the shared width
- **WHEN** a cabinet 1000 mm wide built from 19 mm boards has 3 columns without width
- **THEN** each column width field is empty with the placeholder "auto · 308.0"

### Requirement: Selection from the drawing
The editor SHALL keep one selection (cabinet, upright, column, compartment, fixed board, element or front) shared by the elevation, the 3D preview, the left column and the checks. Clicking a piece in the elevation or in the 3D view SHALL select it; the selection SHALL be outlined in 2D and highlighted in 3D. Escape SHALL select the parent level; Delete SHALL remove the selection when it can be removed. When the selection disappears (undo, removal), its nearest remaining parent SHALL be selected.

#### Scenario: Clicking a door
- **WHEN** the user clicks the door of the lower niche of the third column in the 3D view
- **THEN** the inspector shows that door, and the door is outlined in the elevation

#### Scenario: Escape goes up
- **WHEN** a shelf is selected and the user presses Escape twice
- **THEN** its niche and then its column are selected

### Requirement: Saving the design
Valid designs SHALL be saved to the project automatically shortly after the last change and when the screen is left. Invalid designs SHALL NOT be saved; the editor SHALL say that the design is not saved. Saving a design SHALL NOT change any quote kept in storage.

#### Scenario: Change kept
- **WHEN** the user changes the depth to 560 mm, goes back to the project list and opens the project again
- **THEN** the depth is 560 mm

#### Scenario: Stored quote unchanged
- **WHEN** a project has quote 1 in storage and the user then changes the design
- **THEN** reading quote 1 from the store gives its original parts and total

#### Scenario: Invalid design not saved
- **WHEN** the user clears the height and leaves the project
- **THEN** reopening it shows the last valid height

### Requirement: Undo
The editor SHALL undo and redo design changes made since the project was opened, with buttons and with Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z outside text fields. Consecutive typing in one field SHALL undo as one step, and one drag SHALL undo as one step.

#### Scenario: Undo a removal
- **WHEN** the user removes a column and then chooses Undo
- **THEN** the column is back with its niches and the result is recomputed

#### Scenario: Undo a drag
- **WHEN** the user drags a shelf from 400 to 600 mm and chooses Undo
- **THEN** the shelf is at 400 mm again

### Requirement: Guessed values marked
The design editor SHALL be able to mark values as guessed, given as design paths. A marked field, and the column or section containing it, SHALL be visibly marked with text as well as a line style, without the colours reserved for engine messages. Editing a marked value or confirming it SHALL remove its mark.

#### Scenario: Guessed depth
- **WHEN** the editor shows a proposal whose path `cabinets.0.depth` is marked as guessed
- **THEN** the depth field carries a "guess" tag and a dashed border

#### Scenario: Mark removed by editing
- **WHEN** the user types a new depth into the marked field
- **THEN** the mark disappears and the count of values to check decreases by one

### Requirement: Pure edit operations
The engine SHALL offer pure edit operations on a version 2 design that return a new design and leave the input unchanged: update a cabinet, column, compartment or element; add an element at a height; remove; nudge; split a compartment (at a position or into equal parts); merge siblings; set a front and its span; set a column width with proportional or last-column redistribution; set the cabinet width; equalise columns; move an upright; add a column at an upright; add a cabinet from a template; set a material or handle with scope element, element type or cabinet. A move SHALL change only the sizes next to it.

#### Scenario: Split and merge
- **WHEN** a leaf is split along the height at 1000 mm and the two parts are merged again
- **THEN** the compartment is a leaf again with its original height, and the design is valid

#### Scenario: Column width with redistribution
- **WHEN** the first of three columns is set to 300 mm with last-column redistribution
- **THEN** the second column keeps its width, the last one takes the difference and the cabinet width is unchanged

#### Scenario: Material for every shelf
- **WHEN** a shelf board is set with scope element type
- **THEN** it is stored on the cabinet's shelf slot, the shelves' own choices are cleared, and every shelf of that cabinet uses that board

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

Moving, adding or removing a board, shelf, rail or upright SHALL leave every other one, and every hole, at its place in the cabinet. A shelf, pull-out or rail that the moved one runs into SHALL be pushed along, only as far as needed, and the move SHALL stop when there is no room left. Boards are not pushed: the move stops at them.

#### Scenario: Board under a rail
- **WHEN** the user drags a fixed shelf up in a wardrobe with a rail above it
- **THEN** the rail stays at its height from the cabinet's floor until the shelf reaches it, then goes up with the shelf, and back when the shelf is dragged back in the same drag

#### Scenario: One of several shelves spread evenly
- **WHEN** the user moves or deletes one of three shelves spread evenly
- **THEN** the two others stay where they are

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

### Requirement: Column width limits from the profile
The engine SHALL give the smallest clear width of a column from the company profile. It SHALL take the largest of these rules:
- two carcass boards;
- the smallest part length of the machines plus the shelf clearances;
- for hinged doors, each leaf carrying its hinge cups;
- for drawers, a box no narrower inside than the smallest drawer front is high, after the runner deduction.

The editor SHALL use this minimum in the column and upright width fields and when dragging an upright.

#### Scenario: Minimum from the sample profile
- **WHEN** the minimum is asked for an empty column with the sample workshop profile
- **THEN** it is the larger of two carcass thicknesses and the smallest machine part length plus twice the shelf width clearance

#### Scenario: Drawers need more width
- **WHEN** a column holds drawers
- **THEN** its minimum is at least the runner deduction plus two drawer box boards plus the smallest drawer front height

#### Scenario: Dragging an upright
- **WHEN** an upright is dragged towards a column with a double door
- **THEN** the drag stops at that column's minimum width

### Requirement: Drawers replace shelves in their band
When drawers are added at a height to a niche that holds shelves, rails or pull-out shelves, the drawers SHALL take a compartment of their own below that height. The shelves inside that band SHALL be removed. The shelves above it SHALL keep their height from the floor of the niche. When drawers are added to the whole niche, they SHALL replace its shelves, rails, pull-outs and drawers, and keep its backs and cut-outs. Each case SHALL be one undo step.

#### Scenario: Drawers below shelves
- **WHEN** two drawers are added at 600 mm in a niche with shelves at 400 mm and 1200 mm
- **THEN** the shelf at 400 mm is removed, the shelf at 1200 mm keeps its height, and the drawers have their own compartment below the cut

#### Scenario: Drawers in the whole niche
- **WHEN** drawers are added without a height to a niche with two shelves and a back
- **THEN** the niche holds the drawers and the back, and no shelves

### Requirement: Camera kept after a manual move
The editor's 3D view SHALL refit its camera on its own only if the camera has not been moved by hand (orbit, pan, wheel or zoom buttons) since the last fit. Automatic refits happen when the fronts open or close, the exploded view changes, the view is resized or the overall size changes. The Fit button, a view preset and a change of cabinet SHALL always refit.

#### Scenario: Opening the doors after an orbit
- **WHEN** the user orbits the camera and then opens the doors
- **THEN** the camera stays where the user left it

#### Scenario: Fit after an orbit
- **WHEN** the user orbits the camera and then presses Fit
- **THEN** the camera frames the cabinet again, and later door toggles refit it

### Requirement: Selection restored on undo
Undo and redo SHALL restore the selection that was active when the design was last at that step, if it still exists. Otherwise the selection settles on its nearest remaining ancestor.

#### Scenario: Undo after deleting a shelf
- **WHEN** a shelf is selected and deleted (the selection moves to its niche), and the user presses undo
- **THEN** the shelf is back and selected again

#### Scenario: Redo
- **WHEN** the user then presses redo
- **THEN** the shelf is gone again and its niche is selected

### Requirement: Short elevation hint
The line under the elevation SHALL be a short label with an info tip that holds the full explanation. It SHALL fit without truncation at a 1280 px window in English, French, German and Italian.

#### Scenario: French at 1280 px
- **WHEN** the editor is open in French in a 1280 px window
- **THEN** the hint is shown in full and its info tip explains clicks and Escape

### Requirement: Column height and depth
The column inspector SHALL show the column's outside Height and Depth beside its clear width, within the range the engine gives from the company profile and the cabinet (at least the base, boards and the clear size the profile's machines, slides and back need; at most the cabinet's), with a Full size button when the column has a size of its own. The cabinet's Height and Depth fields SHALL keep the columns' own sizes that stay smaller. In the elevation the carcass SHALL be drawn by runs (a lower column with its own top, the upright beside it rising to the taller top), the selected column SHALL show a grip on its top edge that sets its height by dragging, with a live label, snapping to the other columns' heights and the cabinet's and stopping at the range (Alt drags freely), and nudge buttons beside it; a column of its own height SHALL show its height above its top, which can be typed by double-click, and a column of its own depth SHALL show its depth.

#### Scenario: Dragging a column's top
- **WHEN** the user selects the middle column of a 2000 mm wall unit and drags its top grip down to 1200 mm
- **THEN** the middle column becomes 1200 mm high with its own top, the label shows the height during the drag, the other columns and the cabinet's height are unchanged, and the 3D view shows the step

#### Scenario: Typing a depth
- **WHEN** the user types 400 in the Depth field of a column of a 600 mm deep cabinet
- **THEN** that column ends 400 mm from the front, its depth is shown in the elevation, and its back moves forward in 3D

#### Scenario: Out of range
- **WHEN** the user types a column height above the cabinet's
- **THEN** the field shows the allowed range and nothing changes

### Requirement: Slope in the Top panel
The Top panel of a cabinet SHALL offer Slope (Level, Low left, Low right) and, when sloped, Low side in mm with its allowed range and the resulting angle. The Slope options SHALL be disabled with an explanation when the cabinet has column sizes or an overhang; a column's Height and Depth SHALL be disabled when the top is sloped. The elevation SHALL draw shaped pieces, fronts and backs with their true outline, and selection and hover SHALL highlight that outline.

#### Scenario: Sloping a unit
- **WHEN** the user chooses Low left and types 1400 in Low side for a 2400 mm wide, 2000 mm high unit
- **THEN** the elevation and the 3D view show the top falling to 1400 mm on the left and the panel shows 14.0°

#### Scenario: Column sizes
- **WHEN** a unit has a column of its own height
- **THEN** Slope is disabled and its explanation says to give the columns the cabinet's size first

### Requirement: Turning the grain
In the Design step, a piece clicked in 3D, or the front or board the selection names, SHALL show an arrow along its grain and a bar with its name, its length × width, Turn grain and, on a front, All fronts (the fronts of the cabinet shown, or of the whole unit). When every front is turned already, All fronts SHALL turn them back. The bar SHALL say when the piece no longer fits the sheet and when its direction is fixed. Each line of the parts list, in Design and in Build, SHALL have a button that turns all its pieces. Each turn SHALL be one undo step. With all units shown in Build, the list SHALL only show.

#### Scenario: Turn from the 3D view
- **WHEN** the user clicks a door in 3D and presses Turn grain
- **THEN** the arrow and the decor turn, and the parts list, the cutting plan and the exports show length and width swapped

#### Scenario: Too large for the sheet
- **WHEN** a side of a 2400 mm cabinet is turned
- **THEN** the bar says it is too large for the sheet, with the sheet's size

### Requirement: Panel and texture
The panel and the texture of a slot SHALL be two separate choices; changing the panel SHALL keep the texture. In the Design step the bar of the targeted piece SHALL offer Texture…, which sets the texture of that piece alone, and, when it has one, a way back to its group's texture. The board chip of a parts-list line SHALL set the texture of all its pieces. Each SHALL be one undo step. Glass SHALL have no texture.

#### Scenario: Another panel
- **WHEN** the fronts have a texture and the user chooses another panel for them
- **THEN** the fronts keep the texture on the new panel

#### Scenario: One door
- **WHEN** the user clicks a door in 3D, presses Texture… and chooses a texture
- **THEN** only that door shows it, with its own line in the parts list and its own sheet in the cutting plan

### Requirement: Leaving a size field
Leaving a size field SHALL apply only what was typed since it last showed the design's value.

#### Scenario: Enter then leave at once
- **WHEN** the user types a height, presses Enter and leaves the field at once
- **THEN** the new height stays

### Requirement: Editing the pieces of the unit
The cabinet menu SHALL list the pieces of the unit on the cabinet (worktop, fascia, plinth front) and add those that are missing. The panel of a worktop, a fascia or a plinth front SHALL set the cabinets it runs from and to, cut it after a cabinet, join it with the next one and delete it; a worktop's SHALL also set its thickness, overhangs and board. Deleting a plinth front SHALL ask whether the cabinets keep their height or stand on the floor, lower by the plinth's height with the same openings. Each change SHALL be one undo step.

#### Scenario: Deleting a plinth front down to the floor
- **WHEN** the user deletes the plinth front (80 mm) of 2000 mm high cabinets and chooses "Down to the floor"
- **THEN** the cabinets are 1920 mm high, stand on the floor and their openings have not changed

### Requirement: Sliding a cabinet in depth
When the furniture has several cabinets, the selected one, unless it is turned, SHALL have a handle in the 3D view that slides it in depth, snapping where its front or its back is in line with another cabinet's (Alt: without snapping) and stopping against a cabinet in its way, with Escape to put it back; the arrow keys SHALL move it by 1 mm, with Shift by 10 mm. No other cabinet SHALL move. Each change SHALL be one undo step.

#### Scenario: Backs in line
- **WHEN** the user drags the handle of a 350 mm deep cabinet back beside a 560 mm deep one, near 210 mm
- **THEN** it snaps to 210 mm and is back flush

### Requirement: Side and top views of the 2D drawing
The 2D drawing SHALL show the furniture from the front, from the side or from above, chosen with a switch, a key (U) or the command palette; the choice SHALL be kept between sessions and be the same in Build. The side view SHALL be a section through the selected niche or column, else through the first column of the selected cabinet, with the inside visible and the cabinet named. The top view SHALL have the wall at the top, with wall units and cabinets under a worktop dashed. Both SHALL be to scale with their dimensions in mm. In Build, pointing at a piece SHALL light its line in the parts list, and pointing at a line its piece. A click SHALL select the cabinet or the piece without leaving the view.

#### Scenario: Going round the views
- **WHEN** the user presses U twice in Design
- **THEN** the drawing shows the section, then the furniture from above, and F shows the front view with its Fronts tab

#### Scenario: A shelf in the section
- **WHEN** the user clicks a shelf in the side view
- **THEN** its settings open in the side panel and the side view stays

### Requirement: Dragging depths in the side and top views
The selected cabinet, unless it is turned, SHALL have grips on its front and back edges that change its depth (100 to 1200 mm) while the opposite edge stays where it is. A back-flush cabinet SHALL stay back flush: its back edge SHALL be draggable only when it is the deepest one. The handles that slide a cabinet or a piece of the unit in depth in the 3D view SHALL be there too. Each drag SHALL be one undo step, and Escape SHALL put it back.

#### Scenario: Front edge
- **WHEN** the user drags the front edge of a cabinet back by 100 mm
- **THEN** the cabinet is 100 mm shallower and set back by 100 mm, its back where it was, and no other cabinet moves

### Requirement: Placing a unit piece in depth
The panel and the right-click menu of a fascia, a filler or a plinth front SHALL put it with the fronts, with the carcass or set back; the panel SHALL take the distance in mm. The selected piece SHALL have a handle in the 3D view that slides it along the depth of its cabinet, snapping to the fronts and the carcass (Alt: without snapping), with Escape to put it back; the arrow keys SHALL move it by 1 mm, with Shift by 10 mm. Each change SHALL be one undo step.

#### Scenario: Plinth front with the fronts
- **WHEN** the user chooses "With the fronts" in the panel of a plinth front
- **THEN** the board stands in the plane of the doors, cut lower by the gap between doors, and the choice is still there after a reload

### Requirement: Deleting boards and cabinets
Every board of a cabinet SHALL be deletable, with the Delete key or from the bar of the targeted piece. An upright SHALL give its space to the column on its left; the contents of the column on its right go. The cabinet menu SHALL list the boards taken out, say when the cabinet no longer holds together, and put each one back. A cabinet SHALL be deletable from its menu, and with the Delete key only when it is shown alone with no piece picked; the last one SHALL stay.

#### Scenario: Deleting a side
- **WHEN** the user clicks the left side and presses Delete
- **THEN** the side is gone and the menu offers to put it back

### Requirement: Wall units follow
When an edit moves floor cabinets (one added, removed, or given another width or a filler), the cabinets raised above them SHALL move with the floor cabinet under them, in the same undo step, unless raised cabinets would then overlap.

#### Scenario: Cabinet added before a wall unit
- **WHEN** a 1200 mm cabinet is added before a base unit with a wall unit over it
- **THEN** the wall unit moves 1200 mm to the right and stays over that base unit

### Requirement: No cabinet inside another one
No edit SHALL leave a cabinet newly inside another one: a raised cabinet that would be goes to the closest free place over the furniture at its height, in the same undo step, and a message says so with Undo; when there is no free place it goes past the right end of the furniture, at its height, and the message says that, with Undo. A floor cabinet with a place of its own SHALL be pushed along by the one it would be inside. The same SHALL hold for edits while reviewing a drawing, and for a reading put in a project. A design that already has cabinets in the same place SHALL name each pair over the 2D view, outline them in 2D and 3D, and offer to move them to a free place. When their height has none, it SHALL offer a button for each way out that works, each one undo step: lower a tall open cabinet, empty or with shelves only, to the height of the base units and go over it (the button says how many shelves no longer fit and go), add a base unit under each, go to the right end of the furniture, or delete them. Pointing at a button or reaching it by key SHALL light every cabinet it changes or moves, in 2D and 3D. A raised cabinet SHALL have its distance from the left and from the floor as fields, and SHALL be dragged along the wall in the view of the whole unit, lining up with the cabinets' sides.

#### Scenario: Base unit made tall
- **WHEN** a base unit with a wall unit over it is made 2200 mm high and there is room over the next base unit
- **THEN** the wall unit moves over that one and a message offers to undo

#### Scenario: Deleting with no place left
- **WHEN** the user deletes the only base unit, with a wall unit over it, beside tall units
- **THEN** the wall unit stands past the right end of the furniture, a message offers to undo, and no cabinet is inside another one

#### Scenario: Old project
- **WHEN** a project opens with a wall unit inside a tall unit
- **THEN** both are outlined and named, and one click moves the wall unit to a free place

#### Scenario: No free place
- **WHEN** two wall units are inside tall units, no place is free at their height and one tall cabinet is empty
- **THEN** one click lowers the empty cabinet and puts both wall units over it, in the same order, and the notice is gone
