## MODIFIED Requirements

### Requirement: Main navigation
The shell SHALL provide a sidebar with the sections Projects, Library, Company profile and Settings, each with an icon and a label. The stored projects SHALL be nested under Projects, most recently changed first, followed by a "New project" item. The sidebar SHALL be hidden by default and SHALL open over the work area with ⌘B (Ctrl+B elsewhere), from the menu button of the top bar or from the command palette; choosing an item SHALL open it, mark it as active and close the sidebar, and closing it SHALL give the space back. Every screen SHALL have a top bar of 56 px (48 px on short windows) with the breadcrumb, the screen's actions, a shortcuts button and the search button, and the work area SHALL sit edge to edge under it without outer gutters. On macOS the top bar SHALL be the window's title bar and drag region, with room for the window buttons. Sections without features yet SHALL show an explanatory empty state. Settings SHALL have its own list of pages, General, AI models and About; the AI models page SHALL show the local model catalogue, the cloud services and external local servers with their model checks, and the task routing. Every link that opens AI models SHALL open Settings › AI models.

#### Scenario: Switching sections
- **WHEN** the user opens the sidebar and selects "Company profile"
- **THEN** the content area shows the Company profile section, the sidebar closes, and the next time it opens it marks Company profile as active

#### Scenario: Default section
- **WHEN** the application starts
- **THEN** the Projects section is active and the sidebar is hidden

#### Scenario: AI models section
- **WHEN** the user opens Settings › AI models with no provider configured
- **THEN** the page explains what models are used for, shows the local models that can be downloaded, and offers to add a cloud service

#### Scenario: Open AI models from a task
- **WHEN** drawing intake has no usable model and the user clicks "Open AI models"
- **THEN** Settings opens on the AI models page

#### Scenario: Project from the sidebar
- **WHEN** the user presses ⌘B and selects the sample project under Projects
- **THEN** the project screen of the sample project opens and the sidebar closes

#### Scenario: Collapsed sidebar
- **WHEN** the user closes the sidebar with ⌘B or Esc
- **THEN** no rail remains and the work area takes the full width of the window

#### Scenario: Work area height
- **WHEN** a project is open on the Build step in a 1280 × 800 window
- **THEN** the work area under the top bar is at least 88 % of the window height

#### Scenario: Library section
- **WHEN** the user selects "Library"
- **THEN** the list of past jobs opens with its search box and filters, and the navigation marks Library as active

### Requirement: Project preview
The Projects section SHALL list the stored projects. An opened project SHALL be organised in four steps shown as tabs in the centre of the top bar, each with a shortcut: Drawing (⌘1), Design (⌘2), Render (⌘3) and Build (⌘4). The Build step SHALL show the engine's live build of its design (parts, layout and cutting plan, without cost or price) as a canvas and an inspector:
- the canvas shows a 2D | 3D | Sheets switch: in 2D, a front elevation drawn from the resolved design, one cabinet at a time, with a choice of cabinet when the design has several; in 3D, every cabinet of the design from the engine's part layout; in Sheets, the cutting plan of every board;
- the inspector shows the project's name, customer and dimensions, then tabs with counts: Parts (the boards in use, a parts filter and the parts list, with checks flagged on the affected parts), Checks (the engine's messages), Similar (similar past jobs) and Source when a drawing was read;
- at the foot of the inspector, one line with the build's figures: pieces, sheets and metres of edge banding, and the engine version.

The inspector SHALL be resizable and collapsible and SHALL keep its size. Read drawing and Add to library SHALL be reachable from the File menu and the command palette.

The project screen SHALL NOT show a price, a market, a sales channel or a quote anywhere: top bar, canvas, inspector, menus or dialogs.

Pointing at a part line SHALL highlight the pieces it comes from in the elevation, the 3D view or the sheets. A design the engine rejects SHALL NOT break the screen.

#### Scenario: Sample project on start
- **WHEN** the application starts for the first time and the user opens the sample project on the Build step
- **THEN** it shows its parts list and build figures computed by the engine, and no price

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

#### Scenario: Edit mode
- **WHEN** the user presses ⌘2 on a project
- **THEN** the editor workspace takes the work area and the Design tab is marked in the top bar; ⌘4 brings back the canvas and inspector

#### Scenario: Collapsing the inspector
- **WHEN** the user presses ⌘\ on the Build step
- **THEN** the inspector folds away and the canvas takes the width; ⌘\ again brings it back at its former size

#### Scenario: Focus mode
- **WHEN** the user presses ⇧⌘F
- **THEN** the top bar and the side panels are hidden, and ⇧⌘F again brings them back
