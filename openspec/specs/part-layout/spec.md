# part-layout Specification

## Purpose
Places every piece of the parts list in space, in millimetres, with the construction standards it was derived with, so that the 3D preview and later exports (glTF, STEP, DXF) show and build the same parts the list counts.

## Requirements

### Requirement: Every part placed
The engine SHALL place every piece of the parts list in cabinet coordinates (mm): x from the left outer face to the right, y from the carcass front face towards the rear, z from the floor up. Each placed piece SHALL be an axis-aligned box that keeps its part line id, role, board, cabinet and design source path, and states which axis carries its length, width and thickness. Its extents SHALL equal the part line's length, width and thickness. The number of placed pieces of a line SHALL equal its quantity. The layout SHALL be deterministic.

#### Scenario: Quantities placed
- **WHEN** the sample design is derived and laid out
- **THEN** every part line appears in the layout exactly as many times as its quantity, and each box's extents are that line's length, width and thickness in some order

#### Scenario: Repeat layout
- **WHEN** the same design and profile are laid out twice
- **THEN** both layouts are deeply equal

### Requirement: Placement follows the construction
Pieces SHALL be placed with the construction standards the parts were derived with: sides at both ends, top and bottom between the sides, uprights and fixed shelves between them, adjustable shelves spaced evenly in their section and flush with the back, the back in its grooves (inset) or behind the sides (overlay), plinth boards under the bottom, doors and drawer fronts in front of the carcass where the elevation draws them, drawer boxes inside their opening. Carcass panels SHALL NOT overlap each other (touching allowed); an inset back and a drawer bottom MAY overlap their neighbours only within the groove depth. Every piece except doors and drawer fronts SHALL lie within the cabinet's outside envelope; doors and drawer fronts SHALL lie in front of it, within its width and height.

#### Scenario: Door in front of its opening
- **WHEN** a single-column cabinet with one left door section is laid out
- **THEN** the door lies in front of the carcass (y below 0), covering the opening and the whole of the surrounding outer boards, less half the door gap at each edge

#### Scenario: Inset back in its grooves
- **WHEN** a cabinet is laid out with an inset back
- **THEN** the back lies at the inset distance from the rear and overlaps sides, top and bottom by no more than the groove depth

#### Scenario: Any manufacturable cabinet
- **WHEN** a generated manufacturable cabinet is laid out
- **THEN** no two carcass panels overlap and every piece respects the envelope rules

### Requirement: Several cabinets side by side
Cabinets of a design SHALL be placed side by side in design order, touching, with their carcass front faces aligned. The layout SHALL give each cabinet's origin and outside envelope.

#### Scenario: Two cabinets
- **WHEN** a design with a 600 mm and an 800 mm wide cabinet is laid out
- **THEN** the second cabinet starts at x = 600 and no piece of one cabinet overlaps a piece of the other

### Requirement: Cabinet placement
The layout SHALL place each part of the compartment tree, and of every new part role (divider, glass shelf, pull-out shelf, filler, front panel, flap), inside its cabinet. A cabinet with a placement SHALL be placed at its x and y with its rotation; cabinets without placement SHALL stand side by side as before. Machining SHALL work in each cabinet's own frame, so placement and rotation do not move bores.

#### Scenario: Rotated cabinet
- **WHEN** a cabinet has placement x 3000, y 0, rotation 90
- **THEN** its layout box starts at x 3000 with rotation 90, and its machining operations stay inside their pieces

#### Scenario: Fascia set back
- **WHEN** a fascia is set back 50 mm
- **THEN** its front face is placed 50 mm behind the carcass front and nothing else moves

#### Scenario: Fillers
- **WHEN** a cabinet has a 50 mm filler on the left
- **THEN** a filler part is placed on its left and the next cabinet starts after it

### Requirement: Placement of columns of their own size
Each run of columns SHALL have its top at its columns' height, its bottom on the base and its back at its columns' depth, between the boards left and right of it; an upright between two runs SHALL stand on the base. No two carcass boards SHALL overlap except a back in its grooves (step uprights included), every piece of a column SHALL stay within its column's height and depth, and pieces of snapshots stored before column sizes SHALL be placed as before.

#### Scenario: Step in the top
- **WHEN** the middle column of three is 1200 mm high in a 2000 mm cabinet
- **THEN** the middle top's upper face is at 1200 mm, the other tops' at 2000 mm, and the uprights beside the middle column start at the base

#### Scenario: Old snapshot
- **WHEN** a build stored by engine 0.5 (columns without height and depth) is laid out
- **THEN** every piece is placed as engine 0.5 placed it

### Requirement: Outlines of shaped pieces
A piece cut to a sloped top SHALL be placed with its true outline across one axis (the piece is the outline extruded along it) and its box SHALL be the outline's bounds; the top SHALL carry its tilt in degrees. Turning a cabinet SHALL turn the outlines and the tilt with it. Every outline SHALL stay inside its box and under the slope.

#### Scenario: Sloped side
- **WHEN** a unit's top is low on the left
- **THEN** the left side's outline is a quadrilateral whose top edge follows the slope, inside the side's box

### Requirement: Turned pieces in the layout
A turned piece SHALL keep its place and its box; only its length and width axes SHALL swap.

#### Scenario: Turned door
- **WHEN** a door is turned
- **THEN** its box is the same and its length axis is horizontal
