## MODIFIED Requirements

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

## ADDED Requirements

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
