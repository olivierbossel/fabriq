## MODIFIED Requirements

### Requirement: Main navigation
The shell SHALL provide a persistent sidebar with the sections Projects, Library, Company profile and Settings, each with an icon and a label. The stored projects SHALL be nested under Projects, most recently changed first, followed by a "New project" item. Selecting a section or a project SHALL show it in the content area and mark it as active. The sidebar SHALL collapse to icons on request and SHALL start collapsed when the window is narrower than 1200 px. Sections without features yet SHALL show an explanatory empty state. Settings SHALL have its own list of pages, General, AI models and About; the AI models page SHALL show the local model catalogue, the cloud services and external local servers with their model checks, and the task routing. Every link that opens AI models SHALL open Settings › AI models.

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

### Requirement: Project preview
The Projects section SHALL list the stored projects. An opened project SHALL show the engine's live build of its design (parts, layout and cutting plan, without cost or price) as a canvas and an inspector:
- the canvas shows a 2D | 3D | Sheets switch: in 2D, a front elevation drawn from the resolved design, one cabinet at a time, with a choice of cabinet when the design has several; in 3D, every cabinet of the design from the engine's part layout; in Sheets, the cutting plan of every board;
- the inspector shows the project's name, customer and dimensions, then tabs with counts: Parts (the boards in use and the parts list, with checks flagged on the affected parts), Design (the design editor), Checks (the engine's messages) and Similar (similar past jobs);
- at the foot of the inspector, one line with the build's figures: pieces, sheets and metres of edge banding, and the engine version.

The project screen SHALL NOT show a price, a market, a sales channel or a quote anywhere: top bar, canvas, inspector, menus or dialogs.

Pointing at a part line SHALL highlight the pieces it comes from in the elevation, the 3D view or the sheets. A design the engine rejects SHALL NOT break the screen.

#### Scenario: Sample project on start
- **WHEN** the application starts for the first time
- **THEN** the Projects section lists the sample project, and opening it shows its parts list and build figures computed by the engine, and no price

#### Scenario: Part highlighted in the drawing
- **WHEN** the user points at or focuses the drawer-front line
- **THEN** the drawer fronts are highlighted in the elevation

#### Scenario: Several cabinets
- **WHEN** a design has two cabinets and the user chooses the second on the canvas
- **THEN** the elevation draws the second cabinet, and the parts list still lists the parts of both

#### Scenario: Switching to 3D
- **WHEN** the user chooses 3D on the canvas
- **THEN** the canvas shows the 3D view of every cabinet, and choosing 2D brings back the elevation

#### Scenario: Checks tab
- **WHEN** the design has two warnings
- **THEN** the Checks tab shows the count 2 and lists both messages with the part they concern

#### Scenario: Switching to Sheets
- **WHEN** the user chooses Sheets on the canvas
- **THEN** the canvas shows the cutting plan of every board, and the choice is kept the next time a project opens

### Requirement: Window widths
Every screen SHALL fit windows from 960 px to 1920 px wide and from 600 px high in every interface language without horizontal overflow of the shell, its top bars or its panels. Narrow windows SHALL keep every action reachable, using short labels, icon buttons with tooltips or a collapsed sidebar. On short windows the project screen SHALL keep room for the parts list: the board legend SHALL scroll with the parts table while the guide words and the table head stay visible,. Toasts SHALL NOT cover the inspector.

#### Scenario: Project screen at 960 px in French
- **WHEN** the window is 960 px wide, the interface is in French and a project is open
- **THEN** the top bar, canvas and inspector fit the window and every action is reachable

#### Scenario: Parts list at the minimum size in German
- **WHEN** the window is 960 × 600, the interface is in German and a project is open on the Parts tab
- **THEN** every column of the parts table including "Anz." is visible, and scrolling the tab shows the rows under the guide words and the table head

#### Scenario: Parts on a short window
- **WHEN** the window is 1280 × 720 and a project is open
- **THEN** at least six part rows are visible and the build line stays at the foot of the inspector

#### Scenario: Toast at 960 px
- **WHEN** the window is 960 px wide and a cut list has just been exported
- **THEN** the "Saved" toast appears over the canvas and the inspector stays uncovered
