## MODIFIED Requirements

### Requirement: Design editing on the project screen
A stored project's screen SHALL offer design editing in the Design tab of its inspector, which edits every field of the design schema:
- cabinets: add, duplicate, remove (at least one remains); reference, name, width, height, depth, carcass board and front board;
- columns of a cabinet: add, duplicate, remove (at least one remains), move left or right; clear width given or automatic;
- sections of a column: add, remove (at least one remains), move up or down; kind open, door or drawers; clear height given or automatic; adjustable shelves; door type left, right or double; drawer count.

Board choices SHALL be the workshop default and the boards of the company profile.

#### Scenario: Adding a column
- **WHEN** the user adds a column to a cabinet with two columns
- **THEN** the cabinet has three columns, the new one with an automatic width and one open section, and the elevation shows three columns

#### Scenario: Changing a section to drawers
- **WHEN** the user changes an open section with 2 shelves to drawers and sets 4 drawers
- **THEN** the section has 4 drawers and no shelves, and the parts list shows 4 drawer fronts for it

#### Scenario: Front board from the profile
- **WHEN** the user opens the front board choice
- **THEN** it lists the workshop default and every board of the company profile, each with its decor chip, and choosing one changes the front colour in the drawing

#### Scenario: Last element kept
- **WHEN** a column has a single section
- **THEN** that section cannot be removed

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
