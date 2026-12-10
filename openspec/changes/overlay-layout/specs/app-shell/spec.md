## ADDED Requirements

### Requirement: Project window and overlay
The main window SHALL show the open project, or a quiet welcome canvas (the app mark, "No project open" and the ⌘N, ⌘O and ⇧⌘P keys) when none is open; there SHALL be no sidebar. Projects, Library, Textures, mtextur, Company profile and Settings SHALL open as tabs of one near-fullscreen overlay over the project: a panel inset 24 px from the window (16 px under 1100 px wide) below the 56 px title bar, with the project dimmed behind, a header with the tab list (each tab's key in its tooltip), the active tab's actions and a close button. Esc, the close button or a click in the margin SHALL close the overlay, inner sheets, menus and popovers closing first; focus SHALL return to the project. While no project is open the overlay SHALL show Projects and SHALL NOT be dismissible. Opening a project (from Projects, ⌘O, a file the system asks to open, New project or the palette) SHALL show it in the main window and close the overlay; deleting or closing the open project SHALL open Projects. Each tab SHALL load on its first visit and keep its state (search, scroll) while the overlay stays open. The project's top bar of 56 px (48 px on short windows) SHALL show the project name as a button that opens Projects, the step tabs, the shortcuts button and the search button, and the work area SHALL sit edge to edge under it without outer gutters. On macOS the top bar SHALL be the window's title bar and drag region, with room for the window buttons, and the title bar SHALL stay draggable while the overlay is open. Settings SHALL have its own list of pages, General, AI models and About; the AI models page SHALL show the local model catalogue, the cloud services and external local servers with their model checks, and the task routing. Every link that opens AI models SHALL open Settings › AI models.

#### Scenario: Switching tabs
- **WHEN** the overlay shows Projects and the user selects the Company profile tab
- **THEN** the Company profile shows in the overlay, with its status and Publish in the overlay's header

#### Scenario: Default at first start
- **WHEN** the application starts with no project to reopen
- **THEN** the Projects tab shows over the welcome canvas, and Esc does not close it

#### Scenario: Close with Esc
- **WHEN** a project is open, the user opens the Library with ⇧⌘L and presses Esc
- **THEN** the overlay closes and the project shows on the step and with the panel sizes it had

#### Scenario: Inner layer first
- **WHEN** a texture's sheet is open in the Textures tab and the user presses Esc twice
- **THEN** the first Esc closes the sheet and the second closes the overlay

#### Scenario: AI models section
- **WHEN** the user opens Settings › AI models with no provider configured
- **THEN** the page explains what models are used for, shows the local models that can be downloaded, and offers to add a cloud service

#### Scenario: Open AI models from a task
- **WHEN** drawing intake has no usable model and the user clicks "Open AI models"
- **THEN** the overlay opens on Settings › AI models

#### Scenario: Open a project from Projects
- **WHEN** the overlay shows Projects and the user presses ↓ then ↵
- **THEN** the project in focus opens in the main window and the overlay closes

#### Scenario: Project name opens Projects
- **WHEN** the user clicks the project name in the top bar
- **THEN** the overlay opens on Projects

#### Scenario: Work area height
- **WHEN** a project is open on the Build step in a 1280 × 800 window
- **THEN** the work area under the top bar is at least 88 % of the window height

#### Scenario: Library tab
- **WHEN** the user selects the Library tab
- **THEN** the list of past jobs shows with its search box and filters, and a job opened from it shows a back link to the Library

## MODIFIED Requirements

### Requirement: Command palette
The shell SHALL offer a command palette, opened with ⌘K on macOS or Ctrl+K elsewhere and from a search button in the top bar, also over the overlay, that finds and runs: opening a stored project (always listed), opening each overlay tab, creating a project, opening a project file and the recent files, saving the open project and saving it as a file, and choosing the theme. It SHALL be fully usable with the keyboard.

#### Scenario: Opening a project by name
- **WHEN** the user presses Ctrl+K, types "sample" and presses Enter on the sample project
- **THEN** the sample project opens in the main window and the overlay, if open, closes

#### Scenario: Saving from the palette
- **WHEN** a project is open and the user runs "Save as…" from the command palette
- **THEN** the save dialog asks where to save the project file

#### Scenario: Palette over the overlay
- **WHEN** the overlay shows the Library and the user presses ⌘K and chooses Settings
- **THEN** the overlay switches to the Settings tab

### Requirement: Profile in use
Projects, quotes, drawing intake and the 3D view SHALL use the latest published version of the stored company profile, not a profile built into the interface. The Profile tab's tooltip SHALL show the profile's name and version and SHALL say "sample data, uncalibrated" while the sample profile is in use; the Company profile's status SHALL show the published version. A stored quote SHALL show board names and colours from the profile version it was priced with when that version is stored.

#### Scenario: New version in use
- **WHEN** the user publishes version 2 with a higher hourly rate and opens a project
- **THEN** the project's live price uses version 2, a new quote records version 2, and the Profile tab's tooltip shows "profile v2"

#### Scenario: Sample flagged
- **WHEN** the sample profile is in use
- **THEN** the Profile tab's tooltip says "sample data, uncalibrated"

## REMOVED Requirements

### Requirement: Main navigation
**Reason**: the sidebar and its sections are replaced by the project in the main window and one tabbed overlay.
**Migration**: see "Project window and overlay"; ⌘B is gone, the sections are overlay tabs with their own keys.
