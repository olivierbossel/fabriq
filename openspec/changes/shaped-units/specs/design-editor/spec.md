## ADDED Requirements

### Requirement: Slope in the Top panel
The Top panel of a cabinet SHALL offer Slope (Level, Low left, Low right) and, when sloped, Low side in mm with its allowed range and the resulting angle. The Slope options SHALL be disabled with an explanation when the cabinet has column sizes or an overhang; a column's Height and Depth SHALL be disabled when the top is sloped. The elevation SHALL draw shaped pieces, fronts and backs with their true outline, and selection and hover SHALL highlight that outline.

#### Scenario: Sloping a unit
- **WHEN** the user chooses Low left and types 1400 in Low side for a 2400 mm wide, 2000 mm high unit
- **THEN** the elevation and the 3D view show the top falling to 1400 mm on the left and the panel shows 14.0°

#### Scenario: Column sizes
- **WHEN** a unit has a column of its own height
- **THEN** Slope is disabled and its explanation says to give the columns the cabinet's size first
