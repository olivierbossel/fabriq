# Spec Delta

## MODIFIED Requirements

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
