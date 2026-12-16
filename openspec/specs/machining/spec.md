# machining Specification

## Purpose
Places every machining operation (holes, hinge cups, connectors, grooves) of every piece in the piece's own frame from the company profile, groups pieces into programs per line and hand, and keeps the operation counts equal to the placed operations.

## Requirements

### Requirement: Piece frame
The engine SHALL give every placed piece a machining frame: X along its length from 0 to the length, Y across its width from 0 to the width with Y = 0 at its edge `length1` (the front edge of carcass parts, the bottom edge of drawer fronts and backs, the left edge of doors seen from the front), and Z from 0 to the thickness out of its inner face (the face towards the inside of the cabinet or drawer box). The inner face SHALL be face "top", the other face "bottom", and the edges SHALL be named `x0`, `xL`, `y0`, `yW`. X SHALL be Y × Z, so mirrored pieces get mirrored frames.

#### Scenario: Left and right sides
- **WHEN** a symmetric open cabinet with three adjustable shelves is machined
- **THEN** each side's Z points into the cabinet, both have Y = 0 at the front, every hole of the right side is the mirror image of one of the left side in cabinet coordinates, and the sides' line gets two programs, a and b

### Requirement: Operations with positions
The engine SHALL place, from the profile's data only:
- shelf-pin holes under each adjustable shelf or in full system-32 rows, front and rear rows;
- hinge cups on doors on the hinge side and hinge mounting-plate holes on the matching side at the cup heights;
- cam-and-dowel connectors at every carcass and drawer-box joint: bolt and dowel face bores on the face part, the cam housing, the connector edge bore and the dowel edge bores on the end part;
- back-panel grooves for an inset back and drawer-bottom grooves;
- drawer-slide mounting holes from the slide's mounting data, and none when the slide has none;
- handle holes and drawer-front fixing holes.

Every bore SHALL state its side (face or edge), centre, diameter, depth, whether it goes through and its purpose; every groove its face, centre line, width, depth and purpose. Every operation SHALL lie within the piece.

#### Scenario: Mating holes coincide
- **WHEN** any generated design is machined and each connector's bores are transformed back to cabinet coordinates
- **THEN** the face bore of the face part and the edge bore of the end part lie on one axis within 0.02 mm

#### Scenario: Slide without mounting data
- **WHEN** the selected slide has no mounting holes in the profile
- **THEN** no slide holes are placed and the side's hole count does not include them

### Requirement: Programs per line and hand
The engine SHALL group the pieces of each parts-list line by identical operations (positions compared at 0.01 mm) into programs. A line machined alike SHALL have one program without suffix; otherwise each distinct program SHALL get a suffix a, b, … in layout order and its quantity.

#### Scenario: Stacked drawers
- **WHEN** a column holds three drawers of one size
- **THEN** their box sides form one program of six pieces

### Requirement: Counts match the operations
The operation counts of every parts-list line SHALL equal the operations placed on its pieces: holes (bores other than hinge cups), hinge cups and grooves, per piece.

#### Scenario: Counts on any design
- **WHEN** any generated design is derived and machined
- **THEN** each line's counts equal the counts of the operations of each of its pieces

### Requirement: Machining of columns of their own size
The tops and bottoms of each run SHALL be joined to the boards left and right of the run with the profile's connectors, and the uprights inside a run to its top and bottom. With an inset back, each run's top and bottom and the sides SHALL have a back groove at their run's depth, and an upright between a run and a strictly shallower one SHALL have one groove on its face towards the shallower run, at that run's back position, from its foot to the top edge of that back. The operations of every piece SHALL still give the parts list's counts.

#### Scenario: Groove for a shallower column
- **WHEN** the right column of two is 400 mm deep in a 600 mm cabinet with an inset back
- **THEN** the upright between them has one back groove on its right face (opposite its machining face), stopped at the right column's back, and no groove on its left face

### Requirement: Machining under a sloped top
Joints between the sloped top and the pieces under it SHALL not be drilled. The sloped top SHALL have its own frame along its tilt, so its back groove runs along its lower face inside the piece. Doors under the slope SHALL get their hinge count and positions from the true height of their hinge edge, and their handle on their free edge. Programs SHALL be for the blank; the angled cuts are made on the saw.

#### Scenario: Door under the slope
- **WHEN** a door is hinged on the low side of a sloped unit
- **THEN** its hinges are spaced along the low edge's height and its handle stays on the free edge

### Requirement: Machining of turned pieces
The operations of a turned piece SHALL fall on the same points of the furniture as before, written in the frame of the piece with its length and width swapped, with the same machining face.

#### Scenario: Any choice of turned pieces
- **WHEN** any pieces of a design are turned
- **THEN** every bore, groove and cut-out is at the same point and direction in the furniture
