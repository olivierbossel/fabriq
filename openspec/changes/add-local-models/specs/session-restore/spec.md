## MODIFIED Requirements

### Requirement: Place in the app is restored
The app SHALL save where the user is as it changes (the section; in Projects the list, the open project or the open stored quote; the project's inspector tab; the canvas view 2D or 3D; the Company profile section; the Settings page General, AI models or About) as a versioned document through the platform layer, and SHALL reopen there at launch, in the desktop app and in the browser preview. An unreadable, invalid or unknown-version document SHALL give the defaults (projects list, Parts, 2D, Workshop, General) without an error; an invalid field SHALL fall back to its own default only. A document saved while AI models was a section of its own SHALL reopen on Settings › AI models.

#### Scenario: Reopen on a project tab
- **WHEN** the user opens a project, chooses the Quotes tab and the 3D view, quits and relaunches
- **THEN** the app opens on that project with the Quotes tab and the 3D view

#### Scenario: Reopen on a stored quote
- **WHEN** the user quits while a stored quote is open
- **THEN** the next launch opens the same stored quote

#### Scenario: Other sections
- **WHEN** the user quits on Company profile › Pricing, or on Settings › About
- **THEN** the next launch opens Company profile › Pricing, or Settings › About

#### Scenario: Former AI models section
- **WHEN** the saved document's section is `models`
- **THEN** the next launch opens Settings › AI models

#### Scenario: Project or quote deleted
- **WHEN** the saved project or quote no longer exists at launch
- **THEN** the app opens the projects list and shows no error

#### Scenario: Drawing intake
- **WHEN** the user quits during drawing intake
- **THEN** the next launch opens that project (the scan is not kept)

#### Scenario: Damaged document
- **WHEN** the saved document is not JSON, has another version or invalid values
- **THEN** the app opens with the defaults for the invalid parts and keeps the valid ones
