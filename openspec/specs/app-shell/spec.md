# app-shell Specification

## Purpose
Provides the cross-platform desktop window and navigation frame that hosts every feature of the workshop application.

## Requirements

### Requirement: Cross-platform desktop application
The application SHALL run as a native desktop application on Windows 10+, macOS 12+ and mainstream Linux distributions (x86_64), from a single codebase.

#### Scenario: Application starts on a supported OS
- **WHEN** a user launches the application on Windows, macOS or Linux
- **THEN** a window titled "timbr" opens showing the application shell

### Requirement: Offline start
The application SHALL start and display its shell without any network connection.

#### Scenario: No network available
- **WHEN** the application is launched on a machine with networking disabled
- **THEN** the shell and all navigation sections are displayed without error

### Requirement: Engine version visibility
The Settings section SHALL display the version of the calculation engine in use, so that results can be related to an engine version.

#### Scenario: Engine version shown
- **WHEN** the user opens Settings
- **THEN** the engine version string (for example "engine 0.1.0") is displayed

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

### Requirement: Interface language
The interface SHALL be available in English, French, German and Italian. Settings SHALL offer a language picker that applies the choice immediately and keeps it across restarts. When no choice was saved, the first supported system language SHALL be used, otherwise English. Every piece of interface text, including engine messages, part roles and check flags, SHALL come from the chosen language's dictionary; data (project, customer, profile and decor names, market and channel codes) SHALL be shown as stored.

#### Scenario: Switching to French
- **WHEN** the user selects "Français" in Settings
- **THEN** the navigation reads "Projets", "Profil de l’entreprise", "Modèles d’IA", "Réglages" without restarting

#### Scenario: Choice kept
- **WHEN** the user selected German and restarts the application
- **THEN** the interface starts in German

#### Scenario: System language on first start
- **WHEN** no language was saved and the system languages are "it-CH", "en"
- **THEN** the interface starts in Italian

#### Scenario: Engine messages translated
- **WHEN** the interface is in French and a shelf span exceeds the maximum
- **THEN** the part shows the flag "fléchit" and the message starts with "Portée de"

### Requirement: Localised numbers
Lengths, areas, percentages and times SHALL use the number style of the interface language. Prices and costs SHALL keep the number style of their market and cost currency, whatever the interface language. Every percentage the application writes (screens, dictionaries, PDFs and exports) SHALL have a non-breaking space before "%", so the figure and its sign never wrap apart.

#### Scenario: Length in French
- **WHEN** the interface is in French and a part is 1812.5 mm long
- **THEN** the parts list shows "1812,5"

#### Scenario: Price unchanged by language
- **WHEN** the interface is in French and the market is CH
- **THEN** prices are shown in Swiss style, for example "CHF 1’812.30"

#### Scenario: Percent kept with its figure
- **WHEN** the VAT rate 8.1 % is shown in the cost summary, the board legend or the quote PDF
- **THEN** the space between "8.1" and "%" is a non-breaking space

### Requirement: Colour theme
Settings SHALL offer the theme choices Light, Dark and System. The choice SHALL apply immediately, SHALL be kept across restarts and SHALL be applied before the interface is first painted, so that a dark theme never flashes light. On the desktop the native window SHALL take the theme's background colour before it is shown, and again when the choice or (with System) the operating system's appearance changes. System SHALL follow the operating system's setting, including when it changes while the application runs; System SHALL be the default. Every screen SHALL be legible in both themes: text, the elevation's lines and dimensions, the 3D view, bars, the sidebar's project tree line, focus rings and the warning and blocking colours, which SHALL keep a contrast of at least 4.5:1 for text. Board and decor colours SHALL be the company profile's colours in both themes.

#### Scenario: Choosing dark
- **WHEN** the user chooses Dark in Settings
- **THEN** the whole interface switches to the dark theme without restarting

#### Scenario: Choice kept
- **WHEN** the user chose Dark and restarts the application
- **THEN** the first frame is already dark

#### Scenario: No white window before the interface
- **WHEN** the theme is Dark (or System with macOS in dark mode) and the desktop application starts
- **THEN** the window appears with the dark background colour before the interface has painted

#### Scenario: Following the system
- **WHEN** the theme is System and the operating system switches to dark mode
- **THEN** the interface switches to the dark theme

#### Scenario: Board colours unchanged
- **WHEN** the theme is dark
- **THEN** a board's decor chip and the fronts drawn in its decor have the same colour as in the light theme

### Requirement: Command palette
The shell SHALL offer a command palette, opened with ⌘K on macOS or Ctrl+K elsewhere and from a search button in the top bar, also over the overlay, that finds and runs: opening a stored project (always listed), opening each overlay tab, each section of the Company profile and each page of the Settings directly ("Company profile › Values"), creating a project, opening a project file and the recent files, saving the open project and saving it as a file, and choosing the theme. Entries whose words hold what is typed, without regard to case or accents, SHALL come before those that only have its letters. It SHALL be fully usable with the keyboard.

#### Scenario: Opening a project by name
- **WHEN** the user presses Ctrl+K, types "sample" and presses Enter on the sample project
- **THEN** the sample project opens in the main window and the overlay, if open, closes

#### Scenario: Straight to a section
- **WHEN** the user presses ⌘K on a project, types "val" and presses Enter
- **THEN** the overlay opens on the Company profile with the Values section shown, whichever section was shown before

#### Scenario: Without accents
- **WHEN** the interface is in French and the user types "regles"
- **THEN** "Profil de l’entreprise › Règles de lecture" is found

#### Scenario: Saving from the palette
- **WHEN** a project is open and the user runs "Save as…" from the command palette
- **THEN** the save dialog asks where to save the project file

#### Scenario: Palette over the overlay
- **WHEN** the overlay shows the Library and the user presses ⌘K and chooses Settings
- **THEN** the overlay switches to the Settings tab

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

### Requirement: Profile in use
Projects, quotes, drawing intake and the 3D view SHALL use the latest published version of the stored company profile, not a profile built into the interface. The Profile tab's tooltip SHALL show the profile's name and version and SHALL say "sample data, uncalibrated" while the sample profile is in use; the Company profile's status SHALL show the published version. A stored quote SHALL show board names and colours from the profile version it was priced with when that version is stored.

#### Scenario: New version in use
- **WHEN** the user publishes version 2 with a higher hourly rate and opens a project
- **THEN** the project's live price uses version 2, a new quote records version 2, and the Profile tab's tooltip shows "profile v2"

#### Scenario: Sample flagged
- **WHEN** the sample profile is in use
- **THEN** the Profile tab's tooltip says "sample data, uncalibrated"

### Requirement: Loading on demand
The interface SHALL load at start only what the Projects section needs in the interface language. Other sections (Library and its screens, Company profile, AI models, Settings), drawing intake, the other languages' texts, the 3D view, PDF reading and writing and the file exporters SHALL load when first used, without a visible change in behaviour. The start-up chunk of the application's own code SHALL stay under 500 kB.

#### Scenario: Opening the library
- **WHEN** the application started on a project and the user opens the Library for the first time
- **THEN** the Library's code loads then and the Library shows as before

#### Scenario: Changing language
- **WHEN** the user chooses Italian in Settings
- **THEN** the Italian texts load and the whole interface switches to Italian

### Requirement: Readable type and spacing
The interface SHALL use one type scale from the design tokens: body text (table cells, fields, buttons, menu items, prose) at 15 px with a line height of about 1.5, secondary and meta text at 13 px or more, and no text below 12 px, including badges, keyboard hints and captions. Screen titles SHALL be larger than panel and section titles, which SHALL be larger than body text. Controls SHALL be about 40 px high (32 px for compact controls), cards and dialogs SHALL have about 24 px of padding, and list and table rows SHALL be about 44 px high, with data-dense tables (parts list, profile tables, quote lines) at no less than 32 px. Panels SHALL separate groups by space and subtle surfaces rather than nested bordered boxes.

#### Scenario: Smallest text
- **WHEN** any screen is shown in any interface language
- **THEN** no visible text is smaller than 12 px and body text is 15 px

#### Scenario: Title hierarchy
- **WHEN** a screen with panels is shown
- **THEN** the screen title in the top bar is larger than the panel titles, which are larger than the body text

#### Scenario: Larger scale at the minimum window
- **WHEN** the window is 960 × 600, the interface is in French and a project is open
- **THEN** the top bar, canvas and inspector fit the window without horizontal overflow and the parts table keeps every column visible

### Requirement: Concise copy
Screens SHALL show labels rather than sentences: titles, field labels, buttons, tabs and column heads SHALL be short, and intro paragraphs, helper sentences under fields and descriptive subtitles SHALL NOT be shown on the screen. An explanation that helps SHALL be available in a tooltip from a focusable info icon next to the title or label it explains, reachable with the keyboard. Empty states SHALL be one short line with the screen's primary action. Errors and engine messages that need action SHALL stay visible.

#### Scenario: Section intro in a tooltip
- **WHEN** the user opens a section of the company profile
- **THEN** the section shows its title with an info icon and no intro paragraph, and focusing the icon with the keyboard shows the intro in a tooltip

#### Scenario: Empty projects list
- **WHEN** there is no project
- **THEN** the list shows one short line and New project stays the primary action in the top bar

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
