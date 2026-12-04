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
The Projects section SHALL list the stored projects, most recently changed first, with name, customer, number of quotes and date of last change. The user SHALL be able to open, create, edit (name, customer, notes), duplicate and delete a project. A project name SHALL not be empty. Deleting SHALL ask for confirmation in a dialog, stating how many quotes are deleted with it. A duplicate SHALL copy name (marked as a copy), customer, notes and design, and SHALL start without quotes.

#### Scenario: Opening a project
- **WHEN** the user selects a project in the list
- **THEN** the project screen shows that project's name, drawing, parts list and live price

#### Scenario: Duplicating
- **WHEN** the user duplicates "Wall unit" which has 2 quotes
- **THEN** a project "Wall unit (copy)" with the same design and no quotes appears in the list

#### Scenario: Deleting with confirmation
- **WHEN** the user deletes a project with 3 quotes and confirms
- **THEN** the project and its 3 quotes are removed

#### Scenario: Deleting cancelled
- **WHEN** the user deletes a project and cancels the confirmation
- **THEN** the project is still listed

### Requirement: Stored quotes
"Create quote" SHALL store the engine's quote snapshot unchanged, with a number one higher than the highest number in that project (1 for the first). A stored quote SHALL never be modified; it SHALL only be removed together with its project.

#### Scenario: Numbering
- **WHEN** the user creates two quotes for a project that has none
- **THEN** they are stored as quote 1 and quote 2 and the screen confirms "Quote 2 saved"

#### Scenario: Snapshot unchanged
- **WHEN** a quote is stored and read back
- **THEN** its JSON is identical to the JSON that was stored

#### Scenario: Update refused
- **WHEN** anything tries to update a stored quote in the database
- **THEN** the update is refused and the quote is unchanged

### Requirement: Quote history
Each project SHALL have a quote history, in the Quotes tab of the project screen, listing its stored quotes, newest first, with number, date and time, total including VAT in the market's number style (or "No price"), market, channel, engine version and profile id and version. Opening a quote from the history and going back SHALL return to the project with its Quotes tab open.

#### Scenario: History of a project
- **WHEN** the user opens the Quotes tab of a project with quotes 1 and 2
- **THEN** quote 2 is listed above quote 1, each with its date, total, market, channel and versions

#### Scenario: No quote yet
- **WHEN** the user opens the Quotes tab of a project without quotes
- **THEN** the tab explains that quotes created from the project are stored there

#### Scenario: Back from a stored quote
- **WHEN** the user opens quote 1 from the Quotes tab and goes back
- **THEN** the project screen shows the Quotes tab

### Requirement: Read-only stored quote
Opening a stored quote SHALL show its stored parts, messages, cost and price in the project screen layout, read-only: market and channel cannot be changed and no quote can be created from it. The values SHALL be read from the stored snapshot and never recomputed.

#### Scenario: Values from the snapshot
- **WHEN** a quote was stored with total CHF 1’000.00 and the profile prices have changed since
- **THEN** opening that quote still shows CHF 1’000.00

#### Scenario: No actions on a stored quote
- **WHEN** the user opens a stored quote
- **THEN** there is no Create quote button and market and channel are shown as text

### Requirement: Sample project on first start
When the store has never been seeded, the application SHALL add the bundled sample project once. A store that was seeded SHALL not get the sample again, even when every project was deleted.

#### Scenario: First start
- **WHEN** the application starts with an empty, never seeded store
- **THEN** the project list contains the sample project

#### Scenario: All projects deleted
- **WHEN** the user deleted every project and restarts the application
- **THEN** the project list is empty and offers to create a project
