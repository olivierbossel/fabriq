## ADDED Requirements

### Requirement: Stored designs migrate on load
Projects and library jobs stored with a version 1 design SHALL be migrated to version 2 when loaded, including the paths of guessed values, and SHALL be saved as version 2. The database schema SHALL NOT change for this.

#### Scenario: Version 1 project
- **WHEN** a project saved with a version 1 design is opened
- **THEN** it shows the same parts as before and is saved with schema version 2 at the next change

#### Scenario: Version 1 library job
- **WHEN** a library job with a version 1 design and guessed paths is loaded
- **THEN** its design is version 2 and its guessed paths point at the same fields
