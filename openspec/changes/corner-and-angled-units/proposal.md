## Why

Kitchens and fitted wardrobes turn corners, and units at the end of a run often finish with an angled end panel. `shaped-units` delivered the sloped top; corner units and angled end panels were left out because they need what the editor does not have yet: a plan (top-down) view, and joints that are not at right angles. Without them a corner is drawn as two separate units with a hand-made filler, and the corner hardware and the angled panel are worked out on paper.

## What Changes

- **Corner units**: a cabinet's `corner` is `{ kind: "l", leg: { width, depth } }` (an L-shaped unit: two carcass legs sharing a corner post, a bi-fold door or two doors meeting at the corner) or `{ kind: "blind", side: "left" | "right", blind: width }` (a straight unit whose blind part runs behind the neighbouring unit, with a filler and a corner front). Placement in the room carries the corner's turn.
- **Angled end panels**: a cabinet's `end?: { left?: { angle }, right?: { angle } }` cuts the unit's end in plan (a 45° or 30° end, its shelves and top cut to it, its door hinged on the angled face) — the angle is in plan, between the front and the end.
- **Parts**: the L unit's two legs, corner post, shared bottom and top as an L-shaped or two parts with a joint, angled shelves; the blind unit's blind panel and filler; angled ends as bevelled or face-cut parts with `cuts` (from `shaped-units`).
- **Layout and machining**: placements turned in plan (pieces with an outline across z); joints at non-right angles not drilled (info message), corner hinges (170° or bi-fold) from the profile's hardware.
- **Checks**: leg and blind sizes too small for the fronts or the hardware, an angle out of 15°–75°, a corner unit with a sloped top or column sizes (refused, as in `shaped-units`).
- **Editor**: a Plan view (top-down) beside the elevation for corner and angled units, Corner and Ends in the cabinet menu, keys for both; the elevation unfolds the L unit's two faces.
- **Outputs**: parts list, cut list, cutting plan, 3D, renders, glTF, STEP and DXF use the shapes `shaped-units` already handles (outlines, cuts); the client sheet and quote draw the plan and both faces.
- Engine minor version; designs without the new fields derive exactly as before (property tests against a frozen engine).

## Non-goals

- Corner units at angles other than 90° (a wall that is not square).
- Curved or rounded ends, and diagonal corner units (a 45° front across the corner) — possibly later on the same plan view.
- A room-scale plan editor for whole kitchens (the plan view shows one unit).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `furniture-design`: corner and angled-end fields, migration and edits.
- `parts-derivation`: parts of corner units and angled ends.
- `machining`: joints at non-right angles, corner hinges.
- `manufacturing-rules`: checks of corners and ends.
- `design-editor`: plan view, Corner and Ends panels.
- `keyboard-shortcuts`: plan view and corner keys.
- `preview-3d`: corner and angled units in 3D.
- `cutlist-export`: corner hardware and angled ends in the cut list.
- `cad-export`: corner and angled units in STEP, glTF and DXF.

## Impact

- `packages/engine`: design schema (`corner`, `end`), migrate, normalize (legs and angled ends), derive, layout (plan outlines, turned legs), machining, rules, limits, edits; a frozen copy of the previous engine for the property tests.
- `packages/ai`: intake schema and repair paths.
- `apps/desktop`: new plan view component, elevation of both faces, side panel, keymap, i18n (en, fr, de, it), PDFs, DESIGN.md.
- Older projects open unchanged (optional fields).
