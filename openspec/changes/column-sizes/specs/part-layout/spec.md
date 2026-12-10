## ADDED Requirements

### Requirement: Placement of columns of their own size
Each run of columns SHALL have its top at its columns' height, its bottom on the base and its back at its columns' depth, between the boards left and right of it; an upright between two runs SHALL stand on the base. No two carcass boards SHALL overlap except a back in its grooves (step uprights included), every piece of a column SHALL stay within its column's height and depth, and pieces of snapshots stored before column sizes SHALL be placed as before.

#### Scenario: Step in the top
- **WHEN** the middle column of three is 1200 mm high in a 2000 mm cabinet
- **THEN** the middle top's upper face is at 1200 mm, the other tops' at 2000 mm, and the uprights beside the middle column start at the base

#### Scenario: Old snapshot
- **WHEN** a build stored by engine 0.5 (columns without height and depth) is laid out
- **THEN** every piece is placed as engine 0.5 placed it
