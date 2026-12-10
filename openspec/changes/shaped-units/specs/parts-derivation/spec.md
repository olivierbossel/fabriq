## ADDED Requirements

### Requirement: Angled parts under a sloped top
Under a sloped top, every piece the slope reaches SHALL be cut to it and SHALL carry its angled cuts: where (one end, both ends or one edge), the kind (bevel through the thickness, or face cut making a trapezoid), the angle in degrees to 0.1° and the short side in mm. Its length and width SHALL be the blank's (long point) sizes. The top SHALL lie between the sides with both ends bevelled; sides, uprights and dividers SHALL have a bevelled top end; the cabinet back, back elements, doors and panels SHALL be face-cut. Shelves, rails, bottoms, fillers and the plinth SHALL stay rectangles. The cuts SHALL be part of what makes two parts the same part line. Joints at the sloped top SHALL not be drilled and an info message SHALL say how many.

#### Scenario: Sloped wall unit
- **WHEN** a 2400 mm wide, 2000 mm high unit with 19 mm boards has its top 300 mm lower on the left
- **THEN** the top has both ends bevelled at 7.1°, the left side is shorter than the right one and has a bevelled top end, and the back is face-cut along one edge

#### Scenario: Same parts, different cuts
- **WHEN** two uprights have the same blank size but different angles
- **THEN** they are two part lines
