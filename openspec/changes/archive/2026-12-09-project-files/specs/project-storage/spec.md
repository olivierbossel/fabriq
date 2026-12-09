## MODIFIED Requirements

### Requirement: Local project storage
The application SHALL store projects locally, in a SQLite database in the application data directory on the desktop and in browser storage in the browser preview. A project SHALL have an id, a name, a customer, notes, a design (the engine's design input), the dates it was created and last changed, an optional link to its project file with the file's modification time as last read or written, an optional thumbnail, and its assets (source drawings) stored once per SHA-256. The database SHALL record its schema version and apply pending migrations in order when it is opened.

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

### Requirement: Project management
The Projects section SHALL list the stored projects, most recently changed first, with a thumbnail of the front elevation, name, the file name for projects linked to a file, customer and date of last change. It SHALL offer New project, Open… and the recent files. The user SHALL be able to open, create, edit (name, customer, notes), duplicate and delete a project. A project name SHALL not be empty. Deleting SHALL ask for confirmation in a dialog; quotes kept in storage for the project SHALL be deleted with it; a project file SHALL never be deleted. A duplicate SHALL copy name (marked as a copy), customer, notes, design and assets, SHALL start without quotes and SHALL not be linked to a file.

#### Scenario: Opening a project
- **WHEN** the user selects a project in the list
- **THEN** the project screen shows that project's name, drawing and parts list, and no price

#### Scenario: Duplicating
- **WHEN** the user duplicates "Wall unit" which has 2 quotes in storage
- **THEN** a project "Wall unit (copy)" with the same design appears in the list, and the store has no quote for it

#### Scenario: Deleting with confirmation
- **WHEN** the user deletes a project with 3 quotes in storage and confirms
- **THEN** the project and its 3 quotes are removed

#### Scenario: Deleting cancelled
- **WHEN** the user deletes a project and cancels the confirmation
- **THEN** the project is still listed

#### Scenario: File-backed project in the list
- **WHEN** the project "Kitchen" is linked to `Kitchen.timbr`
- **THEN** its row shows the thumbnail, "Kitchen.timbr" under the name, and deleting it leaves the file in place
