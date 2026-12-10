## ADDED Requirements

### Requirement: Checks of the sloped top
The engine SHALL refuse with blocking messages: a slope whose low side is at or above the cabinet's height or below the smallest the carcass allows (`sloped_top_height`, with the range); a slope steeper than 45° (`sloped_top_too_steep`, rule `slopeAngle`); and a slope with column sizes, an overhang, a flap under it, or drawers not behind a door in a compartment reaching it (`sloped_top_unsupported`, naming which). When the height, column sizes or an overhang are refused, the slope SHALL be dropped so the rest still derives. Joints left undrilled at the slope SHALL give the info message `sloped_top_joints`.

#### Scenario: Too steep
- **WHEN** a 500 mm wide, 2000 mm high unit has its low side at 1400 mm
- **THEN** a blocking message says the slope is 50.2°, over 45°

#### Scenario: With column sizes
- **WHEN** a unit with a column of its own height gets a sloped top
- **THEN** a blocking message says a slope and column sizes cannot be combined, and the unit derives level
