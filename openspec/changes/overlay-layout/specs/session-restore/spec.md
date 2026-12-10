## MODIFIED Requirements

### Requirement: Place in the app is restored
The app SHALL save where the user is as it changes (the open project or none; the last overlay tab used; the step of each project, Drawing, Design, Render or Build; the project's inspector tab; the canvas view 2D, 3D or Sheets; the sizes of the resizable panels, collapsed or not; the Company profile section; the Settings page General, AI models or About) as a versioned document (version 3) through the platform layer, and SHALL reopen there at launch, in the desktop app and in the browser preview: the last project with the overlay closed, or, without one, the Projects tab of the overlay. An unreadable, invalid or unknown-version document SHALL give the defaults (no project and Projects, Design step, Parts, 2D, default panel sizes, Workshop, General) without an error; an invalid field SHALL fall back to its own default only. A document of version 2 SHALL keep its fields: its open project reopens, and a document saved on another section reopens with no project and that section's tab remembered (Library › Textures as Textures). A document of version 1 SHALL keep its fields; its project opens on the Design step when its inspector tab was the design tab, on the Build step otherwise. A document saved while AI models was a section of its own SHALL remember Settings › AI models. A document saved on a stored quote, from before pricing left the interface, SHALL reopen that quote's project on the Parts tab.

#### Scenario: Reopen on a project tab
- **WHEN** the user opens a project on the Build step, chooses the Checks tab and the 3D view, quits and relaunches
- **THEN** the app opens on that project's Build step with the Checks tab and the 3D view, and no overlay

#### Scenario: Step per project
- **WHEN** the user leaves project A on Render and project B on Drawing, then reopens A
- **THEN** A opens on Render, and B opens on Drawing when it is reopened

#### Scenario: Panel sizes
- **WHEN** the user widens the Build inspector and collapses the Design preview, then relaunches
- **THEN** the inspector has its new width and the Design preview stays folded

#### Scenario: Previous version
- **WHEN** the saved document is of version 1 with the design tab of a project
- **THEN** the app opens that project on the Design step

#### Scenario: Version 2 on another section
- **WHEN** the saved document of version 2 is on Library › Textures
- **THEN** the app opens with no project and the Projects tab, and Textures is the remembered tab

#### Scenario: Former stored-quote view
- **WHEN** the saved document points at stored quote 2 of a project, on the Quotes tab
- **THEN** the next launch opens that project on the Parts tab

#### Scenario: Other sections
- **WHEN** the user quits after visiting Company profile › Boards and Settings › About
- **THEN** after the next launch those tabs open on Boards and About

#### Scenario: Former AI models section
- **WHEN** the saved document's section is `models`
- **THEN** the Settings tab opens on AI models

#### Scenario: Project deleted
- **WHEN** the saved project no longer exists at launch
- **THEN** the app opens the Projects tab over the welcome canvas and shows no error

#### Scenario: Drawing intake
- **WHEN** the user quits while a drawing is being read on the Drawing step
- **THEN** the next launch opens that project on the Drawing step (the reading is not resumed)

#### Scenario: Damaged document
- **WHEN** the saved document is not JSON, has another version or invalid values
- **THEN** the app opens with the defaults for the invalid parts and keeps the valid ones
