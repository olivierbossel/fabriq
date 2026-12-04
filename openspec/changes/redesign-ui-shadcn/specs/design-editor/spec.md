# Spec Delta

## MODIFIED Requirements

### Requirement: Design editing on the project screen
A stored project's screen SHALL offer design editing in the Design tab of its inspector, which edits every field of the design schema:
- cabinets: add, duplicate, remove (at least one remains); reference, name, width, height, depth, carcass board and front board;
- columns of a cabinet: add, duplicate, remove (at least one remains), move left or right; clear width given or automatic;
- sections of a column: add, remove (at least one remains), move up or down; kind open, door or drawers; clear height given or automatic; adjustable shelves; door type left, right or double; drawer count.

Board choices SHALL be the workshop default and the boards of the company profile. A stored quote SHALL offer no editing.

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

#### Scenario: Stored quote is read-only
- **WHEN** the user opens a stored quote
- **THEN** there is no Design tab and no Edit design button
