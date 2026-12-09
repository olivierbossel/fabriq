## ADDED Requirements

### Requirement: Intake on design version 1
Drawing intake SHALL keep asking models for a version 1 design, constrained by the version 1 JSON Schema. The answer SHALL be validated and migrated to version 2 before review, and the paths the model marks as guessed SHALL be mapped to version 2 paths. Library examples SHALL be shown in version 1 when expressible and left out otherwise.

#### Scenario: Guessed section height
- **WHEN** the model marks `cabinets.0.columns.1.sections.0.height` as guessed in a column of two sections
- **THEN** the review marks the size of compartment `sec0` of column `col1` as guessed

#### Scenario: Example not expressible
- **WHEN** a library job uses a cut-out
- **THEN** it is not used as an intake example
