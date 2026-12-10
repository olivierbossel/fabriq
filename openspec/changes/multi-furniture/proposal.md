## Why

A workshop job is rarely one piece of furniture: a kitchen run and a tall unit, a wardrobe and a chest of drawers. Today a project holds one design, so a second piece means a second project, the client sees them in separate rooms and gets separate sheets. The user asked for projects that hold several pieces of furniture ("meubles"), each with its own name, drawing, cabinets, place in the room and price line.

## What Changes

- **Project design version 3** (engine): `{schemaVersion: 3, defaults?, meubles: Meuble[]}`; a meuble has an id (`m_…`), a name, cabinets, optional defaults and the SHA-256 of its source drawing. A meuble is exactly a version 2 design, so derivation, layout, machining, edits and the editor keep working on one meuble. Pure helpers read, replace, add, duplicate, rename and remove meubles.
- **Migration**: version 1 and 2 designs become one meuble named after the project (`m_1`, deterministic), wherever a design is read: the SQLite row (rewritten at the next save), `.timbr` files, the AI output. Library jobs keep one meuble (version 2).
- **Project build**: one build per meuble plus the whole project (cabinets of every meuble side by side, ids `1.c1`, `2.c1`, a name `Meuble – cabinet`) for the cut list, the cutting plan and the exports; parts know their meuble.
- **Project quote** (engine): one line per meuble (price and cost lines) and the total; quotes stored before read as one line.
- **Storage**: `project_assets.meuble_id` (migration 8) links a source drawing to its meuble.
- **Scene version 2**: `furniture` becomes `placements` by meuble id (`x`, `y`, `rotation`, `visible`, fronts, styling); the old offset becomes `x`, `y` stays "against the back wall"; render records migrate the same way.
- **`.timbr` format minor 2**: version 3 design, assets with an optional `meuble`.
- **Editor**: a meuble switcher in the top bar (segmented, a menu past 4), ⌥⌘1–9, add ⌥⌘N, duplicate ⇧⌥⌘N, rename ⌥⌘R, delete ⌥⌘⌫; the editor and Build work on the selected meuble, undo stays project-wide; Build has an "All meubles" toggle (A).
- **Render**: a Meubles tab (M): show/hide each meuble, focus it, x/y/angle fields; drag a meuble on the floor (snaps to walls and other meubles), turn it by 90° (T / ⇧T); meubles never overlap each other or the walls. Rooms and props take every visible meuble.
- **Client sheet and quote PDF**: one section per meuble (front view, size, materials; price when pricing is shown) and the total.

## Non-goals

- Dropping a drawing anywhere and adding it as a meuble (next change, `drop-intake`).
- Free rotation of cabinets inside a meuble (cabinet placement stays as it is).
- Walls other than the room's back and side walls (no L-shaped rooms).
- Pricing back in the interface: per-meuble prices show only where pricing is shown (`PRICING_UI`).

## Capabilities

### New Capabilities
- `project-meubles`: several meubles per project: schema, migration, switcher, per-meuble build and exports, placement in the room.

### Modified Capabilities
- `project-storage`: stored designs migrate to version 3; assets link to a meuble.
- `quote-pricing`: a quote has one line per meuble plus the total.

## Impact

- `packages/engine` (new `project.ts`, quote lines), `packages/project-file` (scene v2, format minor 2), `apps/desktop` (projects, project files, ProjectScreen, Present, client sheet, quote PDF, keymap, i18n), `src-tauri/storage.rs` (migration 8).
- Old projects, `.timbr` files, library jobs and stored quotes keep opening.
