## ADDED Requirements

### Requirement: Parts of corners rounded in the depth
The wall SHALL stop where the curve starts and a block, a shell or its own kerf-bent end SHALL go on to the front or back plane. Boards across the curve SHALL be cut to clear it. Fronts SHALL start where it ends, and a hinge edge there SHALL get a hinge post drilled for the plates. No hole SHALL be drilled outside solid wood.

#### Scenario: Door beside a curve
- **WHEN** a 1000 mm wide cabinet with a left-hinged overlay door gets its front left corner rounded at 100 mm seen from above
- **THEN** the door is 100 mm narrower, a hinge post is listed, and the hinge plates are drilled in the post

### Requirement: Length of edge band
Edge band SHALL be counted along rounded corners, once when both edges beside one are banded, and not where a board is cut away behind a curve.

#### Scenario: Rounded door
- **WHEN** a door banded all round has one corner rounded at 100 mm
- **THEN** its band is 43 mm shorter than that of the square door
