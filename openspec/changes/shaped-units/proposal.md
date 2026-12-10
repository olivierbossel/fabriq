## Why

Workshops build units under stairs, in attics and under roof windows: the top follows the slope, so the sides, uprights, back and doors are cut at an angle. Today every timbr unit is a box, so these jobs are drawn by hand and their angled parts are worked out on paper. Corner units and angled end panels are the other common shapes; they need a plan view the editor does not have yet, so this change delivers the sloped top fully and proposes the rest as its own change (`corner-and-angled-units`).

## What Changes

- **Sloped top**: a unit's top may slope from side to side, `top.slope = { low: "left" | "right", height }`; `height` is the outside height at the low side, the unit's height stays the high side. Design version 2 without a version change; version 1 designs get `slope` on the cabinet and migrate to it.
- **Parts**: the top is cut to the slope's length with both ends bevelled; the sides, uprights and compartment dividers get a bevelled top end; the backs, doors and panels under the slope become trapezoids. Part lines carry their angled cuts (`cuts`: where, bevel or face cut, angle in degrees, the short side) and their long-point sizes; the cuts are part of what makes two parts the same line.
- **Layout and machining**: shaped pieces carry their outline; the top is tilted. Joints at the sloped top are not drilled (an info message says so); the top's back groove follows its lower face; hinges and handles follow the doors' true heights.
- **Checks**: a slope higher than the unit or too low for its carcass, a slope steeper than 45°, and a slope combined with column sizes, an overhang, a flap or drawers reaching under it are refused with coded blocking messages; the slope is then dropped so the rest still builds.
- **Editor**: the Top panel gets Slope (Level / Low left / Low right) and Low side (mm, with its range and the angle); the elevation and the 3D view draw the true shapes. Keys: ⇧L slope down to the left, ⇧R to the right (again: level), ⇧S the Low side field.
- **Outputs**: the parts list shows the angle, the cut list (CSV, Excel) has an "Angled cuts" column, the cutting plan PDF shows the angle; renders, client sheet, quote drawing and thumbnails draw the shapes; glTF and STEP export the true solids, DXF draws face cuts as their outline and names bevels in text.
- **Intake**: the AI schema and the repair loop know the slope.
- Engine version 0.7.0. Level designs give exactly the same parts, layout, machining and messages as 0.6 (property tests against a frozen 0.6 engine).

## Non-goals

- Corner units (L-shaped or blind) and angled end panels: proposed in `corner-and-angled-units`, not implemented here.
- A top sloping from front to back, or with two slopes (gable).
- Drilled joints at the sloped top, and CNC programs of the angled cuts (cut on the saw; programs carry the blanks).
- Nesting of the true outlines (the cutting plan nests the blanks).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `furniture-design`: sloped top in the design, its migration and edits.
- `parts-derivation`: angled parts and their cuts.
- `part-layout`: outlines and the tilted top.
- `machining`: joints and grooves under a sloped top, hinges and handles of shaped doors.
- `manufacturing-rules`: checks of the sloped top.
- `drawing-intake`: the slope in the intake schema and repair.
- `design-editor`: Slope and Low side in the Top panel; shapes in the elevation.
- `keyboard-shortcuts`: slope shortcuts.
- `preview-3d`: shaped pieces in 3D.
- `scene-rendering`: shaped pieces in renders and the client sheet.
- `cutlist-export`: angled cuts in the cut list and the cutting plan.
- `cad-export`: shaped pieces in STEP, glTF and DXF.

## Impact

- `packages/engine`: `design.ts`, `design-v1.ts`, `migrate.ts`, new `slope.ts`, `normalize.ts`, `derive.ts`, `parts.ts`, `layout.ts`, `machining.ts`, `rules.ts`, `messages.ts`, `limits.ts`, `edit.ts`, `index.ts`; version 0.7.0; `test/legacy-0.6/` (frozen engine) and `test/sloped-top.test.ts`.
- `packages/ai`: `intake.ts` (schema description, rules, repair path), `test/design-schema.json`.
- `apps/desktop`: `lib/shaped-piece.ts`, `components/three/shapedGeometry.ts`, `Preview3D.tsx`, `present/FurnitureModel.tsx`, `lib/elevation-geometry.ts`, `Elevation.tsx`, `editor/ElevationEditor.tsx`, `SidePanel.tsx`, `PartsList.tsx`, `lib/cutlist.ts`, `lib/cutting-plan-pdf.ts`, `lib/client-sheet-pdf.ts`, `lib/quote-pdf.ts`, `lib/thumbnail.ts`, `lib/cad/{gltf,step,dxf,export}.ts`, keymap and i18n (en, fr, de, it), `DESIGN.md`.
- Older projects, `.timbr` files, library jobs and quotes open unchanged: the field is optional and level designs derive as before.
