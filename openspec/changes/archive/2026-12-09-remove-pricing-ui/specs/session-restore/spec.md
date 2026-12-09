## MODIFIED Requirements

### Requirement: Place in the app is restored
The app SHALL save where the user is as it changes (the section; in Projects the list or the open project; the project's inspector tab; the canvas view 2D or 3D; the Company profile section; the Settings page General, AI models or About) as a versioned document through the platform layer, and SHALL reopen there at launch, in the desktop app and in the browser preview. An unreadable, invalid or unknown-version document SHALL give the defaults (projects list, Parts, 2D, Workshop, General) without an error; an invalid field SHALL fall back to its own default only. A document saved while AI models was a section of its own SHALL reopen on Settings › AI models. A document saved on a stored quote, from before pricing left the interface, SHALL reopen that quote's project on the Parts tab.

#### Scenario: Reopen on a project tab
- **WHEN** the user opens a project, chooses the Checks tab and the 3D view, quits and relaunches
- **THEN** the app opens on that project with the Checks tab and the 3D view

#### Scenario: Former stored-quote view
- **WHEN** the saved document points at stored quote 2 of a project, on the Quotes tab
- **THEN** the next launch opens that project on the Parts tab

#### Scenario: Other sections
- **WHEN** the user quits on Company profile › Boards, or on Settings › About
- **THEN** the next launch opens Company profile › Boards, or Settings › About

#### Scenario: Former AI models section
- **WHEN** the saved document's section is `models`
- **THEN** the next launch opens Settings › AI models

#### Scenario: Project deleted
- **WHEN** the saved project no longer exists at launch
- **THEN** the app opens the projects list and shows no error

#### Scenario: Drawing intake
- **WHEN** the user quits during drawing intake
- **THEN** the next launch opens that project (the scan is not kept)

#### Scenario: Damaged document
- **WHEN** the saved document is not JSON, has another version or invalid values
- **THEN** the app opens with the defaults for the invalid parts and keeps the valid ones
