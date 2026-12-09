## ADDED Requirements

### Requirement: Cabinet placement
The layout SHALL place each part of the compartment tree, and of every new part role (divider, glass shelf, pull-out shelf, filler, front panel, flap), inside its cabinet. A cabinet with a placement SHALL be placed at its x and y with its rotation; cabinets without placement SHALL stand side by side as before. Machining SHALL work in each cabinet's own frame, so placement and rotation do not move bores.

#### Scenario: Rotated cabinet
- **WHEN** a cabinet has placement x 3000, y 0, rotation 90
- **THEN** its layout box starts at x 3000 with rotation 90, and its machining operations stay inside their pieces

#### Scenario: Fillers
- **WHEN** a cabinet has a 50 mm filler on the left
- **THEN** a filler part is placed on its left and the next cabinet starts after it
