## ADDED Requirements

### Requirement: Rounded corners
A cabinet SHALL accept a rounded corner where its top or bottom meets a side, each with an outside radius in mm and a method (`block`, `kerf`, `bent`; omitted: the workshop's), and a top lying on its sides or a worktop SHALL accept rounded corners seen from above. Version 1 designs SHALL carry the same corners and migrate to them. Edits SHALL keep a radius within its allowed range, square a corner at 0, square the corners of a board taken out, swap them when mirroring and keep them within a lower cabinet.

#### Scenario: Console with a curved top
- **WHEN** a 1000 mm wide, 800 mm high console standing on its sides gets top corners of radius 100 mm made as blocks
- **THEN** the design keeps both corners and derives a top 800 mm long, two sides 700 mm long and two corner blocks

#### Scenario: Radius out of range
- **WHEN** the user sets a radius of 5000 mm on that console
- **THEN** the radius is set to the largest the corner allows
