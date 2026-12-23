## ADDED Requirements

### Requirement: Checks of rounded corners
A corner that cannot be built SHALL be refused with a blocking message and left square: bottom corners on a plinth, top corners with an overhang, without a top or with a slope, corners with column sizes or a board taken out, kerf-bent or bent corners between boards of different thickness, four kerf-bent corners, plan corners on a top between the sides, and a radius out of its range. A front, shelf, upright, divider, drawers or back element in a corner round inside SHALL be refused. A kerf bend tighter than four times the thickness inside SHALL give a warning.

#### Scenario: Plinth
- **WHEN** a cabinet on a plinth gets a rounded bottom corner
- **THEN** a blocking message says the corner needs feet or no base, and no corner piece is derived
