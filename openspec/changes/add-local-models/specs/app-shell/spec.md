## MODIFIED Requirements

### Requirement: Main navigation
The shell SHALL provide a persistent sidebar with the sections Projects, Library, Company profile and Settings, each with an icon and a label. The stored projects SHALL be nested under Projects, most recently changed first, each with its number of quotes, followed by a "New project" item. Selecting a section or a project SHALL show it in the content area and mark it as active. The sidebar SHALL collapse to icons on request and SHALL start collapsed when the window is narrower than 1200 px. Sections without features yet SHALL show an explanatory empty state. Settings SHALL have its own list of pages, General, AI models and About; the AI models page SHALL show the local model catalogue, the cloud services and external local servers with their model checks, and the task routing. Every link that opens AI models SHALL open Settings › AI models.

#### Scenario: Switching sections
- **WHEN** the user selects "Company profile" in the navigation
- **THEN** the content area shows the Company profile section and the navigation marks it as active

#### Scenario: Default section
- **WHEN** the application starts
- **THEN** the Projects section is active

#### Scenario: AI models section
- **WHEN** the user opens Settings › AI models with no provider configured
- **THEN** the page explains what models are used for, shows the local models that can be downloaded, and offers to add a cloud service

#### Scenario: Open AI models from a task
- **WHEN** drawing intake has no usable model and the user clicks "Open AI models"
- **THEN** Settings opens on the AI models page and the sidebar marks Settings as active

#### Scenario: Project from the sidebar
- **WHEN** the user selects the sample project under Projects in the sidebar
- **THEN** the project screen of the sample project opens and its sidebar item is marked as active

#### Scenario: Collapsed sidebar
- **WHEN** the user collapses the sidebar
- **THEN** only the section icons remain, each named by a tooltip and an accessible label

#### Scenario: Library section
- **WHEN** the user selects "Library"
- **THEN** the list of past jobs opens with its search box and filters, and the navigation marks Library as active
