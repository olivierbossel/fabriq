## MODIFIED Requirements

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

### Requirement: Window widths
Every screen SHALL fit windows from 960 px to 1920 px wide and from 600 px high in every interface language without horizontal overflow of the shell, its top bars or its panels. Narrow windows SHALL keep every action reachable, using short labels, icon buttons with tooltips or a collapsed sidebar. On short windows the project screen SHALL keep room for the parts list: the board legend SHALL scroll with the parts table while the guide words and the table head stay visible, and below 761 px of window height the cost summary SHALL start with the total only, with a control that shows the cost lines. Toasts SHALL NOT cover the inspector.

#### Scenario: Project screen at 960 px in French
- **WHEN** the window is 960 px wide, the interface is in French and a project is open
- **THEN** the top bar, canvas and inspector fit the window and every action is reachable

#### Scenario: Parts list at the minimum size in German
- **WHEN** the window is 960 × 600, the interface is in German and a project is open on the Parts tab
- **THEN** every column of the parts table including "Anz." is visible, and scrolling the tab shows the rows under the guide words and the table head

#### Scenario: Cost lines on a short window
- **WHEN** the window is 1280 × 720 and a project is open
- **THEN** the cost summary shows the total, the market and channel and Create quote, at least six part rows are visible, and the cost lines open from the summary's toggle

#### Scenario: Toast at 960 px
- **WHEN** the window is 960 px wide and a quote has just been saved
- **THEN** the "Quote saved" toast appears over the canvas and Create quote stays visible

## ADDED Requirements

### Requirement: Loading on demand
The interface SHALL load at start only what the Projects section needs in the interface language. Other sections (Library and its screens, Company profile, AI models, Settings), drawing intake, the other languages' texts, the 3D view, PDF reading and writing and the file exporters SHALL load when first used, without a visible change in behaviour. The start-up chunk of the application's own code SHALL stay under 500 kB.

#### Scenario: Opening the library
- **WHEN** the application started on a project and the user opens the Library for the first time
- **THEN** the Library's code loads then and the Library shows as before

#### Scenario: Changing language
- **WHEN** the user chooses Italian in Settings
- **THEN** the Italian texts load and the whole interface switches to Italian
