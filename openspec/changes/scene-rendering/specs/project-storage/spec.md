## MODIFIED Requirements

### Requirement: Local project storage
The application SHALL store projects locally, in a SQLite database in the application data directory on the desktop and in browser storage in the browser preview. A project SHALL have an id, a name, a customer, notes, a design (the engine's design input), the dates it was created and last changed, an optional link to its project file with the file's modification time as last read or written, an optional thumbnail, its presentation scene with the records of its renders, and its assets (source drawings and render images) stored once per SHA-256. The thumbnail SHALL be the render chosen as thumbnail when there is one, else the front elevation. The database SHALL record its schema version and apply pending migrations in order when it is opened.

#### Scenario: Project kept across restarts
- **WHEN** the user creates the project "Kitchen Muller" and restarts the application
- **THEN** the project list shows "Kitchen Muller" with its customer

#### Scenario: New database
- **WHEN** the application opens a database file that does not exist yet
- **THEN** the file is created with every migration applied and the current schema version recorded

#### Scenario: Database from a newer version
- **WHEN** the database records a schema version higher than the application knows
- **THEN** storage reports an error and the database is not changed

#### Scenario: Database from before project files
- **WHEN** the application opens a database with projects created before project files existed
- **THEN** the projects are listed and open as before, without a file, and can be saved as a file

#### Scenario: Assets kept once
- **WHEN** two projects keep the same drawing and one of them is deleted
- **THEN** the other project still shows the drawing, and the drawing's bytes are removed when the second project is deleted

#### Scenario: Database from before scenes
- **WHEN** the application opens a database with projects created before Present mode existed
- **THEN** each project opens Present mode with the default scene and an empty gallery

#### Scenario: Deleted render
- **WHEN** the user deletes a render that was the project thumbnail
- **THEN** the render's image is removed from the project's assets and the thumbnail goes back to the front elevation
