# project-meubles Specification

## Purpose
Lets a project hold several meubles (units), each with its own name, cabinets, source drawing, place in the room and price line, and lets the user switch between them, build them together and arrange them in the presentation room.

## Requirements

### Requirement: Projects of several meubles
A project's design SHALL be version 3: `{schemaVersion: 3, defaults?, meubles}` with at least one and at most 24 meubles. A meuble SHALL have an id unique in the project (`m_` and 8 base-36 characters for new ones), a non-empty name, at least one cabinet with ids unique in the meuble, optional defaults over the project's, and optionally the SHA-256 of its source drawing. A meuble SHALL be a version 2 design for derivation, layout, machining, editing and the 3D views. Design paths inside a project SHALL start with the meuble id.

#### Scenario: Version 2 design migrated
- **WHEN** a version 2 design of the project "Kitchen Muller" is read
- **THEN** it becomes one meuble with id `m_1`, named "Kitchen Muller", whose cabinets, defaults, parts, hardware and messages are exactly those of the version 2 design

#### Scenario: Version 1 design migrated
- **WHEN** a version 1 design is read as a project design
- **THEN** it is migrated to version 2 and then to one meuble

#### Scenario: Same id after reading twice
- **WHEN** the same stored version 2 design is read twice
- **THEN** both readings give the meuble id `m_1`

#### Scenario: Invalid meuble named
- **WHEN** the second meuble of a project has two columns with the same id
- **THEN** the issue's path starts with `meubles.1.` and the project is not saved

#### Scenario: Ids stay unique
- **WHEN** meubles are added, duplicated and removed in any order
- **THEN** every meuble id stays unique and every design path names exactly one meuble

### Requirement: Meuble switcher and commands
The project's top bar SHALL show the meubles: a "+" (Add unit) while there is one; a segmented control of their names for two to four on a wide bar; otherwise a menu with the selected meuble's name and its position. The menu SHALL list every meuble with its key and offer Add, Duplicate, Rename… and Delete…, each with its key. The keys SHALL be ⌥⌘1…⌥⌘9 (select), ⌥⌘N (add a bookcase meuble), ⇧⌥⌘N (duplicate), ⌥⌘R (rename) and ⌥⌘⌫ (delete); every command SHALL be in the palette. Deleting SHALL ask in a dialog; the last meuble SHALL not be deleted. The editor, the Drawing step and Build SHALL work on the selected meuble; undo and redo SHALL be project-wide and select the meuble they change.

#### Scenario: Add and select
- **WHEN** the user presses ⌥⌘N in a project of one meuble, then ⌥⌘1
- **THEN** a bookcase meuble "Unit" is added and selected, then the first meuble is selected again

#### Scenario: Undo a deletion
- **WHEN** the user deletes the meuble "Tall unit" and presses ⌘Z in the Design step
- **THEN** "Tall unit" is back with its cabinets and is selected

#### Scenario: Last meuble kept
- **WHEN** the user asks to delete the only meuble
- **THEN** nothing is deleted and a message says a project keeps at least one unit

### Requirement: Whole-project build
Build SHALL offer "All units" (A) when the project has several meubles: the parts list, the cutting plan, the checks and the exports then cover every meuble together. The whole-project build SHALL place each meuble's cabinets side by side (400 mm apart), with cabinet ids `<n>.<cabinet id>` and names `<meuble> – <cabinet>`. Every part SHALL map back to its meuble. The client sheet SHALL have one section per meuble (name, front view, size, section and view from above, materials) when there are several, and a price per meuble with the total only when pricing is shown. "Add to library" SHALL add the selected meuble, named `<project> – <meuble>` when there are several.

#### Scenario: All units
- **WHEN** a project has a wall unit of 32 part lines and a bookcase, and the user presses A in Build
- **THEN** the parts list shows the lines of both meubles and the cabinet list names each cabinet with its meuble

### Requirement: Meubles in the room
Render SHALL have a Units tab (M) listing every meuble with show/hide and Frame, and for the selected meuble its place across the room, its distance from the back wall ("At wall" when empty), its turn in degrees, turn buttons (T: +90°, ⇧T: −90°), Back to the wall, its fronts and shelf styling. H SHALL show or hide the selected meuble and Z SHALL frame it. Dragging a meuble's carcass in the scene SHALL move it on the floor; its edges SHALL snap (60 mm) to the side walls and to the other meubles' edges and its back to the back wall. A meuble SHALL never overlap a wall or another meuble shown: a drag slides along one axis or stops, a typed place or a turn that would overlap is refused and the panel says what is in the way. A meuble without a place SHALL stand on the next free stretch of the back wall (the first in the middle, then right, then left). The room's automatic size SHALL grow to hold the meubles shown and SHALL stay as it is while a meuble is dragged. Props SHALL stand clear of every meuble shown. A meuble's fronts SHALL open against the walls, the room objects and the other meubles.

#### Scenario: Blocked by a wall
- **WHEN** the user drags a bookcase standing near the right wall further right
- **THEN** it stops against the wall and the panel says "A wall is in the way"

#### Scenario: Turn
- **WHEN** the user selects a meuble standing in the room and presses T
- **THEN** it turns by 90° about its centre, unless that would overlap a wall or a meuble

#### Scenario: Hidden meuble
- **WHEN** the user presses H with "Tall unit" selected
- **THEN** "Tall unit" disappears from the room and the renders, and the room and props are laid out without it

#### Scenario: Old scene
- **WHEN** a scene stored before meubles, with the furniture 250 mm right of the middle, is opened
- **THEN** the meuble `m_1` stands 250 mm right of the middle against the back wall, with the same fronts and styling
