# keyboard-shortcuts Specification

## Purpose
Every frequent action of Fabriq can be reached from the keyboard through one registry of shortcuts scoped to where they apply, and every active shortcut can be discovered in its button's tooltip, the ⌘? dialog and the command palette.

## Requirements

### Requirement: Shortcut registry
Every keyboard shortcut of the application SHALL be declared in one registry with an identifier, one or more keys, a translated label, a group and a scope (global, screen, step, overlay or tool), and SHALL be dispatched by a single listener. `mod` SHALL mean ⌘ on macOS and Ctrl elsewhere, and keys SHALL be displayed with ⌘ ⇧ ⌥ ⌃ symbols on macOS and as `Ctrl+Shift+…` elsewhere. When several shortcuts take the same key, the most specific scope SHALL win (tool, overlay, step, screen, global). A shortcut without ⌘ or Ctrl SHALL NOT fire while the focus is in a text field, a select, an editable area, a menu or a list box; ⌘ shortcuts SHALL, except undo and redo, which text fields keep. While a dialog, sheet or popover is open, only the tool's shortcuts, the shortcuts marked for dialogs (⌘K, ⌘?, the overlay tab keys) and, while the overlay is the topmost dialog, the overlay's shortcuts SHALL run. A screen shown in an overlay tab SHALL register its screen shortcuts in the overlay scope, only while its tab is active. While the overlay is open, the project's screen and step shortcuts SHALL be neither run nor listed.

#### Scenario: Letters while typing
- **WHEN** the user types "s" in a dimension field of the design editor
- **THEN** the field gets the letter and no shelf is added

#### Scenario: Save from a field
- **WHEN** the focus is in a field and the user presses ⌘S on a project
- **THEN** the project is saved

#### Scenario: Dialog open
- **WHEN** the colour picker dialog is open and the user presses D
- **THEN** no door is added

#### Scenario: Projects list in the overlay
- **WHEN** the overlay shows Projects and the user presses ↓ and ↵
- **THEN** the focus moves to the next project and that project opens

#### Scenario: Project keys behind the overlay
- **WHEN** a project is on the Design step, the overlay is open and the user presses S
- **THEN** no shelf is added and ⌘? does not list Shelf

#### Scenario: Other platforms
- **WHEN** the application runs on Windows
- **THEN** the save shortcut is shown and works as Ctrl+S

### Requirement: No conflicting or reserved keys
No two shortcuts that can be active at the same time SHALL share a key, in any combination of the global scope, a screen, a step and its tools. No shortcut SHALL use a key macOS reserves (⌘H, ⌘Q, ⌘W, ⌘M and the system's window and fullscreen keys) or a key WebKit uses for text editing (⌘A, ⌘C, ⌘V, ⌘X, ⌘ or ⌥ with arrows). An automated test SHALL check both on the application's key map.

#### Scenario: Conflict detected
- **WHEN** a developer binds S to a Build tool while S also shows the Sheets view
- **THEN** the key map test fails and names both shortcuts

### Requirement: Shortcuts dialog
⌘? (also ⇧⌘/) SHALL open a dialog that lists only the shortcuts active on the current screen and step, or in the overlay's active tab while the overlay is open, grouped by scope and group, each with its label and key caps, with the names of the screen, tab and step in the heading and a filter field. The dialog SHALL also open from the command palette and from a `?` button in the top bar.

#### Scenario: Lists change with the step
- **WHEN** the user opens the dialog on the Design step and then on the Render step
- **THEN** the first lists Shelf (S) and Undo (⌘Z) and not Render (⌘↵); the second lists Render (⌘↵) and Room tab (R) and not Shelf

#### Scenario: Overlay keys
- **WHEN** the overlay shows Projects and the user presses ⌘?
- **THEN** the dialog lists Next project (↓), Close (Esc) and Next tab (⌃⇥), and no project step key

#### Scenario: Filter
- **WHEN** the user types "door" in the dialog's filter
- **THEN** only shortcuts whose label contains "door" remain

### Requirement: Shortcuts in the palette and tooltips
Every active shortcut SHALL be a command of the command palette with its key shown, grouped as Steps, View, Tools, File and Go to, and every button that has a shortcut SHALL show the key in its tooltip. Commands without a key (Read drawing, Add to library) SHALL also be palette commands.

#### Scenario: Step by name
- **WHEN** the user opens the palette on a project and types "render"
- **THEN** the Render step command is listed with ⌘3, and choosing it opens the Render step

#### Scenario: Tooltip
- **WHEN** the user points at the Design step tab
- **THEN** its tooltip reads the step's name and ⌘2

### Requirement: Shortcut map per screen and step
The application SHALL offer the shortcut map recorded in the change's design: global navigation (palette, shortcuts, new project, open, and the overlay tabs Projects ⇧⌘P, Library ⇧⌘L, Textures ⇧⌘T, mtextur ⌥⌘T, Profile ⇧⌘U, Settings ⌘,, each opening its tab, switching to it, or closing the overlay when it already shows that tab); in the overlay Esc to close and ⌃⇥ / ⌃⇧⇥ to cycle the tabs; on a project the steps ⌘1–⌘4, save, save as, export, side panels and focus mode; on the projects list moving, opening, creating and searching; in Drawing reading and applying; in Design the tabs, panes, preview, selection moves, delete, duplicate, adding shelves, doors, drawers, rails, dividers and backs to the selected niche, equal widths, undo, redo and the 3D tools; in Render render, stop, quality, panel tabs, rooms, light, camera view, engine, the open fronts and, in the render viewer, the gallery; in Build the views, the inspector tabs and the 3D tools. There SHALL be no sidebar key.

#### Scenario: Add a shelf by key
- **WHEN** a niche is selected on the Design step and the user presses S
- **THEN** an adjustable shelf is added to the niche and selected, as one undo step

#### Scenario: Move through the design by key
- **WHEN** a column is selected and the user presses ↵, then →, then Esc
- **THEN** its first compartment is selected, then the next one at the same level, then the column again

#### Scenario: Render quality by key
- **WHEN** the user presses 3 on the Render step
- **THEN** the render quality becomes High

#### Scenario: Build view by key
- **WHEN** the user presses S on the Build step
- **THEN** the canvas shows the cutting plan

#### Scenario: Tab key toggles
- **WHEN** a project is open and the user presses ⇧⌘U twice
- **THEN** the overlay opens on the Company profile, then closes

#### Scenario: Cycle tabs
- **WHEN** the overlay shows Settings and the user presses ⌃⇥
- **THEN** the overlay shows Projects

### Requirement: Texture shortcuts
⇧⌘T SHALL open the Textures tab of the overlay and ⇧⌘I SHALL start Import texture…, from anywhere, both in the command palette and with their keys in the tooltips of their buttons and tab, without conflicting with any other key active at the same time.

#### Scenario: Open the textures
- **WHEN** the user presses ⇧⌘T on the project screen
- **THEN** the overlay opens on Textures

### Requirement: Browse mtextur shortcut
⌥⌘T SHALL open the mtextur tab of the overlay from anywhere, as a palette command and with its key in the tooltips of the tab and the Browse mtextur buttons, without conflicting with any other key active at the same time. While the mtextur browser is not enabled, the tab SHALL show the terms.

#### Scenario: Open the mtextur window
- **WHEN** the mtextur browser is enabled and the user presses ⌥⌘T
- **THEN** the overlay opens on the mtextur tab with the site as it was left

### Requirement: Column size shortcuts
In the Design step, outside text fields, ⇧H SHALL select the column of the selection and focus its Height field, ⇧D its Depth field, ⇧E SHALL give that column the cabinet's height and depth, and ⇧↑ / ⇧↓ SHALL raise or lower its top by 10 mm. They SHALL be in the command palette and in the tooltips of their buttons and fields, without conflicting with any key active at the same time.

#### Scenario: Lowering a column from the keyboard
- **WHEN** a shelf of the middle column is selected and the user presses ⇧↓ three times
- **THEN** the middle column is 30 mm lower and the shelf stays selected

### Requirement: Slope shortcuts
In the Design step, ⇧L SHALL slope the selected cabinet's top down to the left and ⇧R down to the right, and the same key again SHALL make it level; ⇧S SHALL focus the Low side field. Each SHALL be a palette command and SHALL show its key in its tooltip.

#### Scenario: Toggle
- **WHEN** the user presses ⇧L twice on a level unit
- **THEN** the top first slopes down to the left, then is level again

### Requirement: Grain shortcuts
In the Design step ⇧G SHALL turn the grain of the targeted piece and ⌥⇧G (Alt+Shift+G on Windows) the grain of every front shown. ⇧X SHALL open the texture of the targeted piece.

#### Scenario: All fronts by key
- **WHEN** the user presses ⌥⇧G with no front turned
- **THEN** every front shown is turned
