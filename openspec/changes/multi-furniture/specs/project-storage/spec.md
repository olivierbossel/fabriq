## ADDED Requirements

### Requirement: Stored designs of several meubles
Stored project designs SHALL be read as version 3 wherever they are read (the SQLite row, browser storage, `.timbr` files, intake results), and written as version 3 at the next save; the projects table SHALL not change. The `project_assets` table SHALL gain a nullable `meuble_id` (migration 8) linking a source drawing to its meuble; an asset kept again for a meuble SHALL keep the meuble it had. The scene SHALL be version 2 with placements by meuble id; version 1 scenes and the settings of stored renders SHALL migrate the same way. `.timbr` files SHALL be written with format minor 2 (version 3 design, assets with an optional `meuble`), and files of minor 1 SHALL open as one meuble.

#### Scenario: Database from before meubles
- **WHEN** the application opens a version 7 database with projects and source drawings
- **THEN** the drawings are kept without a meuble and each project opens as one meuble

#### Scenario: Old project file
- **WHEN** the user opens a `.timbr` file of format 1.1
- **THEN** the project opens with one meuble named after the project, its drawing and its scene placement

#### Scenario: Several meubles round trip
- **WHEN** a project of three meubles, one with its own drawing, is saved as a file and opened again
- **THEN** the three meubles, their names, their placements and the drawing's meuble are as before
