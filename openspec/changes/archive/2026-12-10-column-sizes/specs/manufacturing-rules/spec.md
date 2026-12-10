## ADDED Requirements

### Requirement: Checks of column sizes
The engine SHALL report:
- `column_exceeds_cabinet` (blocking) for a column higher or deeper than its cabinet, naming the column, the axis, its size and the cabinet's, and build it at the cabinet's size;
- `column_sizes_with_overhang` (blocking) when a cabinet with an overhanging top has columns of their own size, and build them at the cabinet's size;
- `column_depth_step_too_small` (blocking) when, with an inset back, two neighbouring columns differ in depth by less than the back's thickness plus half the groove clearance, naming the upright between them.

#### Scenario: Column taller than its cabinet
- **WHEN** a column of a 2000 mm cabinet has a height of 2100 mm
- **THEN** a blocking `column_exceeds_cabinet` names that column with the axis height, 2100 and 2000

#### Scenario: Depth step too small
- **WHEN** two columns of a cabinet with a 3 mm inset back differ by 3 mm in depth
- **THEN** a blocking `column_depth_step_too_small` names the upright between them with a minimum of 3.5 mm, and a 4 mm step gives none
