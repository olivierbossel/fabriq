## MODIFIED Requirements

### Requirement: Design templates
The engine SHALL provide cabinet templates: wardrobe, bookcase, TV unit, desk, sideboard and free-form. Each template SHALL be a valid version 2 cabinet that derives without blocking messages or warnings with the sample company profile. A template asked for without glass SHALL have no glass front and no glass shelf, so that it derives without a blocking message with a profile that has no glass board.

#### Scenario: Template manufacturable
- **WHEN** a design is made from any template and derived with the sample profile
- **THEN** it is manufacturable and has no warning

#### Scenario: Template without glass
- **WHEN** a cabinet is added from any template without glass and derived with a profile that has no glass board
- **THEN** it has no `no_glass_board` message

## ADDED Requirements

### Requirement: Mirror and exact sizes
The engine SHALL offer edit operations to mirror a cabinet left to right (columns, width splits, hinge sides, fillers, overhangs, side and back cut-outs) and to give a compartment an exact height or width by moving the board next to it, leaving the input unchanged and the other sizes as they are.

#### Scenario: Mirrored sideboard
- **WHEN** a cabinet with a left-hinged door in its first column is mirrored
- **THEN** its last column has a right-hinged door and the cabinet width is unchanged

#### Scenario: Niche height typed
- **WHEN** the lower of two niches 900 mm high each is given 700 mm
- **THEN** the lower niche is 700 mm high and the upper one takes the difference
