## Context

A project stores one version 2 design (`cabinets[]`), one scene placement (`furniture.offset` along the back wall) and one source drawing. About thirty places in the engine and the app read `cabinets[0]` or `cabinets.length`: they all work on "the furniture". The user wants several meubles per project, each with its own name, drawing, cabinets, place in the room and price line.

## Goals / Non-Goals

**Goals:** a meuble level above cabinets; old projects, `.timbr` files, library jobs and stored quotes keep opening; the editor, Build and the exports work on one meuble at a time, with a whole-project view in Build; meubles placed freely in the room without overlapping; a price line per meuble in the engine quote.

**Non-goals:** see the proposal.

## Decisions

### A meuble is a version 2 design
`Meuble = {id, name, cabinets, defaults?, sourceAssetSha?}`, and `meubleDesign(project, id)` gives `{schemaVersion: 2, defaults, cabinets}` (the project's defaults under the meuble's). Everything that took a design keeps taking one: derivation, layout, machining, the edit operations, the editor, the thumbnail. That keeps the ~30 `cabinets[0]` sites correct without touching them: they now see the selected meuble. Writing back (`withMeubleDesign`) stores the edited cabinets and defaults in that meuble. The design objects are memoised per (project object, meuble id), so undo hands the editor back the very object it had (its selection is keyed by identity).

### Deterministic migration
Version 1 → 2 → 3 is pure and total. The single meuble gets the id `m_1` (not random), so reading the same stored row twice gives the same id, and the scene migration (which has no design at hand) can key the old placement by the same id. New meubles get `m_` + 8 random base-36 characters. The meuble is named after the project. The migration runs wherever a stored design is read (SQLite row in both stores, `.timbr`, intake results, ImpactPanel); the row is rewritten as version 3 at the next save ("lazily"), so the table does not change.

### Whole-project build by flattening
The Build step's "All meubles" view and the whole-project exports need one build. `flattenProject` makes a version 2 design whose cabinets are every meuble's cabinets, with ids `<n>.<cabinet id>` (n = 1-based meuble position, unique, no `/`) and names `<meuble> – <cabinet>`. Each cabinet gets an explicit placement: its place in its meuble plus an offset that puts the meubles side by side with 400 mm between them. A one-meuble project is not flattened (same ids as before). Identical parts of different meubles merge into one line, as a workshop cuts them; `meubleOfCabinet` maps a line's cabinet back to its meuble. The cut list has no separate "Meuble" column: in the whole-project view its Cabinet column already reads `1.c1 · Meuble – Cabinet`, so the meuble is on every line without changing the CSV format the workshop's import expects. Design paths of a meuble inside the project are `meubleId/cabinet/column/…` (`meublePath`).

The plan said "machining and STEP/DXF per meuble": the exports export the build on screen, so the selected meuble when "All meubles" is off and the whole project when it is on.

### Quote lines
`createProjectQuote` prices every meuble on its own (its own cutting plan, as if built alone) and adds the lines up: `lines: [{meubleId, name, price, totalCost, costLines}]` and `price` = the sum (net, VAT and gross added, each line already rounded to the market step). `price` keeps its name (not `total`) so the stored quote columns (`price.gross`) and the Rust store stay as they are. A stored `Quote` (no `lines`) reads as one line (`quoteLines`).

### Scene version 2: placements by meuble
`placements: Record<meubleId, {x: number | null, y: number | null, rotation, visible, doorsOpen, openFronts, styling}>`, in room mm: `x` across the room from its middle (the footprint's centre), `y` from the back wall to the nearest side of the *turned* footprint (so "against the wall" stays true after a turn), `rotation` in degrees about the footprint centre (counter-clockwise seen from above). (The plan measured `y` before the turn; measuring the turned footprint keeps a meuble turned at the wall against it, and typed values mean what the user sees.) `x: null` is "automatic" (the next free stretch of the back wall: the first meuble in the middle, the next ones to its right, then to its left); `y: null` is "against the back wall". The old `furniture.offset` becomes `x` with `y: null`, which is exactly where the furniture stood. Render records are migrated by the same function, so "Use settings" of an old render still works. A meuble without an entry uses the defaults.

### Room size
The automatic room width is the preset's, grown to hold the meubles shown: their span plus the preset's side margins, and at least 300 mm beyond the meuble that reaches furthest from the middle. For a single meuble against the wall this is the width it had before. Explicit places are kept inside a room of fixed width (as the offset was).

### Showing a meuble again
A hidden meuble does not take part in collisions. When it is shown again on a place another meuble now takes, it goes back to an automatic place instead of overlapping.

### Moving meubles in Render
- The footprint is the meuble's closed bounds (sceneBounds of its layout) turned by its rotation; collisions use the separating-axis OBB test of `lib/editor/open-fronts.ts` (2D in practice: boxes span the room's height).
- Dragging a carcass part (not a front: fronts keep click-to-open and drag-to-open) moves the meuble on the floor plane; orbiting is off while held. The candidate position snaps (60 mm) to the walls and to the other meubles' edges, then is checked: when it overlaps a wall or another meuble, the move slides along x or y alone, or stays.
- The room's automatic size is frozen while dragging, so a meuble meets the side walls instead of pushing them out; set the room size to make room.
- Typed x/y/angle go through the same check; a refused position keeps the old one and says why.
- T turns the selected meuble by +90° about its centre, ⇧T by −90°; the panel takes any angle.
- Open fronts are resolved per meuble with the walls, room objects and the other meubles (as boxes) as obstacles, in the meuble's own frame.

### Keys
⌥1…⌥9 from the plan are taken (Design 3D views, Build tabs), so meubles are ⌥⌘1…⌥⌘9. ⌥⌘D is the macOS Dock toggle (added to the reserved keys), so duplicate is ⇧⌥⌘N next to add ⌥⌘N. Rename ⌥⌘R, delete ⌥⌘⌫ (both also in the palette). In Render, R/L/C are the existing tabs, so the Meubles tab is M, turn is T/⇧T, show/hide H, focus Z. Build: A toggles "All meubles".

### Plan step (Drawing)
The plan mentioned an "All meubles" toggle in Plan (Drawing) too; a source drawing belongs to one meuble, so Drawing shows the selected meuble's drawing (its `sourceAssetSha`, else the asset linked by `meuble_id`, else for a one-meuble project the first source) and Build has the toggle.

### Prices on the client sheet
Pricing is out of the interface (`PRICING_UI` off). The client sheet gets one section per meuble (name, front view, overall size, materials); a price per meuble and the total print only when the caller passes prices (pricing on). The quote PDF (unused while pricing is hidden) prints one line per meuble and the total.

### Library
A job stays one meuble (version 2). "Add to library" adds the selected meuble, named `<project> – <meuble>` when the project has several.

## Risks / Trade-offs

- Flattened ids (`1.c1`) show in the whole-project parts list: acceptable, names carry the meuble.
- Pricing each meuble with its own cutting plan can cost more than one plan for all: honest per meuble, and the lines add up.
- Scene placement in the room uses footprints, not exact shapes: an L-shaped arrangement of cabinets inside one meuble is treated as its bounding box.

## Migration Plan

Read-time migration everywhere, written back on the next save. `.timbr` format minor 2 (readers of minor 1 reject nothing: the format version check is on the major). Database migration 8 adds a nullable column.

## Open Questions

None blocking.
