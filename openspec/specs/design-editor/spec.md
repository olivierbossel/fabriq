# design-editor Specification

## Purpose
Lets a workshop describe any cabinet the engine supports by editing a project's design on the project screen, with the engine's result updated live, input errors shown at the field, and changes saved to the project without touching stored quotes.

## Requirements

### Requirement: Design editing on the project screen
A stored project's screen SHALL offer design editing in the Design tab of its inspector:
- cabinets: add from a template (wardrobe, bookcase, TV unit, desk, sideboard, free-form), duplicate, remove (at least one remains); reference, name, width, height, depth, carcass board and front board;
- columns of a cabinet: add, duplicate, remove (at least one remains), move left or right; clear width given or automatic;
- rows of a column (the children of its root height split, or the root alone): add, remove (at least one remains), move up or down; kind open, door or drawers; clear height given or automatic; adjustable shelves; door kind hinged left, hinged right, double, fixed panel, lift-up or drop-down; drawer count.

Content of a row the form cannot show (nested splits, rails, pull-out shelves, glass, cut-outs, own materials) SHALL be kept unchanged and SHALL be signalled with a short note. Board choices SHALL be the workshop default and the boards of the company profile.

#### Scenario: Adding a column
- **WHEN** the user adds a column to a cabinet with two columns
- **THEN** the cabinet has three columns, the new one with an automatic width and one open row, and the elevation shows three columns

#### Scenario: Changing a section to drawers
- **WHEN** the user changes an open row with 2 shelves to drawers and sets 4 drawers
- **THEN** the row has 4 drawers and no shelves, and the parts list shows 4 drawer fronts for it

#### Scenario: Front board from the profile
- **WHEN** the user opens the front board choice
- **THEN** it lists the workshop default and every board of the company profile, each with its decor chip, and choosing one changes the front colour in the drawing

#### Scenario: Last element kept
- **WHEN** a column has a single row
- **THEN** that row cannot be removed

#### Scenario: Lift-up door
- **WHEN** the user sets a door row's door kind to lift-up
- **THEN** the elevation draws one flap opening upwards and the parts list has a flap instead of doors

#### Scenario: Cabinet from a template
- **WHEN** the user adds a cabinet from the TV unit template
- **THEN** a second cabinet with the template's columns, flaps and cable cut-out is added and selected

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
In edit mode, clicking a piece in the elevation SHALL select its cabinet, column and section in the editor; the selected opening SHALL be outlined in the drawing. Pointing at a part line SHALL still highlight its pieces, and pointing at a piece SHALL still highlight its line.

#### Scenario: Clicking a door
- **WHEN** the user clicks the door of the lower section of the third column
- **THEN** the editor shows the third column with its lower section selected, and that opening is outlined in the drawing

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
The editor SHALL undo and redo design changes made since the project was opened, with buttons and with Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z outside text fields. Consecutive typing in one field SHALL undo as one step.

#### Scenario: Undo a removal
- **WHEN** the user removes a column and then chooses Undo
- **THEN** the column is back with its sections and the result is recomputed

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
