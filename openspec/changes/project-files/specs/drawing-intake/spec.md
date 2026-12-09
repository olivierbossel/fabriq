## MODIFIED Requirements

### Requirement: Applying a proposal
The review screen SHALL offer Apply to this project, Create new project from it, and Discard. Applying SHALL replace the project's design at once; quotes kept in storage SHALL NOT change. Creating SHALL store a new project with the proposal as its design. Applying and creating SHALL keep the drawing file that was read, unchanged, as a source asset of the project, shown in the project's Source tab and written into its project file. Discarding SHALL store nothing. An invalid proposal SHALL NOT be applied or stored.

#### Scenario: Apply to a project with stored quotes
- **WHEN** the project has 2 quotes in storage and the user applies the proposal
- **THEN** the project's design is the proposal, and both stored quotes keep their original parts and totals

#### Scenario: New project
- **WHEN** the user creates a new project from a proposal read from `wardrobe.pdf`
- **THEN** a project named "wardrobe" with the proposal as its design is stored and opened, and the original project is unchanged

#### Scenario: Discard
- **WHEN** the user discards the proposal
- **THEN** the project is shown unchanged

#### Scenario: Drawing kept
- **WHEN** the user applies a proposal read from `wardrobe.pdf` and opens the project's Source tab
- **THEN** the drawing is shown, and saving the project as a file stores `wardrobe.pdf` in its assets
