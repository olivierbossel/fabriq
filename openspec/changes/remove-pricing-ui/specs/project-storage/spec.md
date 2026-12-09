## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Quote history
**Reason**: Pricing is out of the interface for now (remove-pricing-ui). The Quotes tab and its list of stored quotes leave the project screen.
**Migration**: Stored quotes stay in the database and can be read through the project store; the tab comes back with pricing.

### Requirement: Read-only stored quote
**Reason**: Pricing is out of the interface for now (remove-pricing-ui). The project screen has no stored-quote mode any more.
**Migration**: A session saved on a stored quote reopens its project. Stored snapshots are unchanged in the database.
