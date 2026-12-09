# project-storage Specification

## Purpose
Keeps the workshop's projects and their quotes on the computer, numbers each quote within its project and keeps every stored quote exactly as it was created.

## Requirements

### Requirement: Local project storage
The application SHALL store projects locally, in a SQLite database in the application data directory on the desktop and in browser storage in the browser preview. A project SHALL have an id, a name, a customer, notes, a design (the engine's design input) and the dates it was created and last changed. The database SHALL record its schema version and apply pending migrations in order when it is opened.

#### Scenario: Project kept across restarts
- **WHEN** the user creates the project "Kitchen Muller" and restarts the application
- **THEN** the project list shows "Kitchen Muller" with its customer

#### Scenario: New database
- **WHEN** the application opens a database file that does not exist yet
- **THEN** the file is created with every migration applied and the current schema version recorded

#### Scenario: Database from a newer version
- **WHEN** the database records a schema version higher than the application knows
- **THEN** storage reports an error and the database is not changed

### Requirement: Project management
The Projects section SHALL list the stored projects, most recently changed first, with name, customer and date of last change. The user SHALL be able to open, create, edit (name, customer, notes), duplicate and delete a project. A project name SHALL not be empty. Deleting SHALL ask for confirmation in a dialog; quotes kept in storage for the project SHALL be deleted with it. A duplicate SHALL copy name (marked as a copy), customer, notes and design, and SHALL start without quotes.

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

### Requirement: Stored quotes
The project store SHALL store an engine quote snapshot unchanged, with a number one higher than the highest number in that project (1 for the first). A stored quote SHALL never be modified; it SHALL only be removed together with its project. While pricing is out of the interface, no screen creates or shows quotes; the store and its quotes stay.

#### Scenario: Numbering
- **WHEN** two quotes are stored for a project that has none
- **THEN** they are numbered 1 and 2

#### Scenario: Snapshot unchanged
- **WHEN** a quote is stored and read back
- **THEN** its JSON is identical to the JSON that was stored

#### Scenario: Update refused
- **WHEN** anything tries to update a stored quote in the database
- **THEN** the update is refused and the quote is unchanged

### Requirement: Sample project on first start
When the store has never been seeded, the application SHALL add the bundled sample project once. A store that was seeded SHALL not get the sample again, even when every project was deleted.

#### Scenario: First start
- **WHEN** the application starts with an empty, never seeded store
- **THEN** the project list contains the sample project

#### Scenario: All projects deleted
- **WHEN** the user deleted every project and restarts the application
- **THEN** the project list is empty and offers to create a project

### Requirement: Stored designs migrate on load
Projects and library jobs stored with a version 1 design SHALL be migrated to version 2 when loaded, including the paths of guessed values, and SHALL be saved as version 2. The database schema SHALL NOT change for this.

#### Scenario: Version 1 project
- **WHEN** a project saved with a version 1 design is opened
- **THEN** it shows the same parts as before and is saved with schema version 2 at the next change

#### Scenario: Version 1 library job
- **WHEN** a library job with a version 1 design and guessed paths is loaded
- **THEN** its design is version 2 and its guessed paths point at the same fields
