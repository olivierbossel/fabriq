## ADDED Requirements

### Requirement: Carcass of columns of their own size
Neighbouring columns of the same outside height and depth SHALL form a run. A cabinet of one run SHALL be built as before. With several runs:
- each run SHALL have its own top, bottom and back between the boards left and right of it, named `<cabinet>/top<i>`, `/bottom<i>` and `/back<i>` (`i` the index of its first column), as wide as the run's clear span, its top and bottom as deep as the run's sides;
- the upright between two runs (`/upright<i>`) SHALL stand on the base, rise to the taller run's top, be as deep as the deeper run's uprights and be joined to both runs' tops and bottoms like a side;
- a back SHALL pass behind such an upright when its run is deeper (behind all of it) or as deep (to its middle); the back of a strictly shallower run SHALL sit in a groove of that upright (inset back, counted as one groove of the upright) or butt against it (overlay back);
- the sides SHALL be as high and deep as the first and last columns, fillers as high as the column beside them, and the rear plinth board SHALL stand under the back of the shallowest column;
- every compartment of a column SHALL take its column's inner height and depth, so shelves, drawers, slides and fronts follow the column.

#### Scenario: Lower middle column
- **WHEN** a cabinet 1200×2000×600 mm on an 80 mm plinth with 19 mm boards has three columns and the middle one is 1200 mm high
- **THEN** the parts list has three tops (`top0`, `top1`, `top2`), the sides and both uprights are 1920 mm long, the middle column's clear height is 1082 mm and its back is shorter than the others

#### Scenario: Shallower column
- **WHEN** the second of two columns of a 600 mm deep cabinet with an inset back is 400 mm deep
- **THEN** its bottom and the right side are 400 mm deep, the upright between the columns is 587 mm deep with one groove, and the first column's back passes behind the upright

#### Scenario: Neighbours of the same size
- **WHEN** the first two of three columns are both 1500 mm high
- **THEN** they share one top, one bottom and one back, and the upright between them stands between that top and bottom
