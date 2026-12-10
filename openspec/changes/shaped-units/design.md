## Context

The engine resolves a design (`resolveCabinet`), derives raw parts (`deriveCabinet`), merges them into part lines, runs the rules, places every piece as an axis-aligned box (`layoutParts`) and finds joints by geometry in piece frames (`machineParts`). Every consumer (elevation, 3D, renders, PDFs, CAD files) draws boxes. Column sizes (row 37) already let columns have their own height and depth.

## Scope

Roadmap row 38 asked for three shapes, each carried through schema, parts, cut list, machining, editor, checks, Render and exports. Done here, fully: **the sloped top**. Not done, proposed as `openspec/changes/corner-and-angled-units` (row 39): **corner units** (L-shaped and blind) and **angled end panels**. Both need a plan view (top-down) in the editor and joints that are not at right angles. That is a separate piece of work as large as this one, and doing it partly would leave shapes that cannot be checked or exported.

Exact scope of the sloped top:
- one slope per unit, side to side (low left or low right), from the unit's full height down to `height` at the low side;
- every piece the slope reaches is cut to it: top, sides, uprights, compartment dividers, the cabinet back and back elements, doors and panels;
- shelves, rails and fixed bottoms stay rectangles (they stay under the slope by construction: compartments are the rectangle under their lower corner);
- fillers and the plinth stay rectangles;
- column sizes, overhangs, flaps and drawers under the slope are refused with a clear check (below).

## Goals / Non-Goals

**Goals:** a sloped top that a workshop can cut, drill and show to the client; the true shapes in every view and file; old designs unchanged to the part.

**Non-Goals:** see the proposal.

## Decisions

### Design field, no schema version
`TopSpec.slope?: { low: "left" | "right"; height: number }` on design version 2, optional, so every existing design parses unchanged; an older app drops the field (zod strips it) and shows a level unit. `height` is the outside height at the low side (what the user measures on site); `cabinet.height` stays the high side, so sizes, limits and column logic keep their meaning. Version 1 designs get `CabinetV1.slope` (the intake's flat form), migrated to `top: { kind: "board", slope }`; the downgrade accepts a top that is a board with only a slope; issue paths map `cabinets.i.slope.*` ↔ `cabinets.i.top.slope.*`.

### Geometry (`slope.ts`)
`slopeOf(cab)` gives the slope's line: `topAt(x)` the outside top, `ceilingAt(x) = topAt(x) − t / cos a` the top board's lower face (no offset without a top board), the grade and the angle. Compartments under the slope are the rectangle under the column's low corner; each compartment and front touching the slope gets its `rise` (left and right), so existing code keeps working with rectangles and only the shaped parts look at the rise.

### Parts: long-point sizes and cuts
A part's length and width are its blank's (long point) sizes, which is what the saw starts from. `RawPart.cuts` lists its angled cuts `{ at: "end" | "ends" | "edge", kind: "bevel" | "face", angle, short }`:
- **bevel** (the saw blade tilted, through the thickness): the top's two ends, the top ends of sides, uprights and dividers;
- **face** (cut across the face, the part becomes a trapezoid): backs, back elements, doors, panels.
The top lies between the sides, both ends bevelled: length `span / cos a + t · tan a`, short side `span / cos a`. Cuts are part of the merge key, so mirrored or different cuts are separate lines. Angles are rounded to 0.1°.

### Layout: outlines and tilt
`PlacedPart.outline = { along, points }` is the piece's true outline across one axis (the piece is that outline extruded along `along`); the box stays its bounding box, so selection, bounds, exploded view and all box-based code keep working. The top has `tilt` (degrees about y, signed). Turning a cabinet turns the outline and flips the tilt.

### Machining
- Joints that involve the tilted top are not drilled: a bevelled butt joint at an angle needs angled bores the profile's machines do not describe. Derive emits `sloped_top_joints` (info) with the count. The top is fixed on site (screws or angle brackets); this is written in the message.
- The tilted top has its own frame (`tiltedFrame`), so its back groove runs along its lower face, inside the piece.
- Hinges: count and positions follow the hinge edge's true height; the handle goes on the free edge.
- CNC programs carry the blanks (rectangles); the angled cuts are made on the saw, as the cut list says.

### Checks
- `sloped_top_height` (blocking): the low side at or above the unit's height, or below `slopeMinHeight` = base + boards (`2t`, or `t` without a top) + `max(2t, machine minimum)`. The slope is dropped so the rest still derives.
- `sloped_top_too_steep` (blocking, rule `slopeAngle`): more than 45°, the usual limit of a panel saw's tilt.
- `sloped_top_unsupported` (blocking) with `with`: `column_sizes` and `overhang` (the slope is dropped), `flap` (a flap under the slope cannot open) and `drawers` (drawers not behind a door in a compartment touching the slope would hit it).
- Column sizes (row 37) and a slope are refused together rather than combined: a lower column under a sloping top has no single meaning.

### Edits
`setTopSlope(design, id, slope | null, profile)` clamps the height to `slopeHeightRange` (min the structural minimum and the 45° limit, max the height − 1). `setCabinetSize` levels the top when the new height is at or below the slope's low side. Mirroring flips `low`. Changing the top's kind keeps the slope.

### Desktop
- One pure helper, `lib/shaped-piece.ts`, turns an outline into faces and triangles (with mm UVs as for boxes); `three/shapedGeometry.ts` makes the BufferGeometry for the 3D view and the renders; glTF writes the same triangles (no tangents: the validator does not ask for them without normal maps); STEP writes one product per shaped piece as a closed polyhedral B-rep.
- DXF draws face-cut parts as their outline in the canonical orientation (length along X, width along Y) and bevels as the rectangle (the blank) with the cut in text.
- The elevation geometry gives polygons (`points`) for shaped pieces and their rectangle as bounds; every drawing (editor, client sheet, quote, thumbnail) draws the polygon when there is one.
- The cut list's "Angled cuts" column reads like "Bevel 7.1°, both ends, short side 2380.4"; the parts list and the cutting plan show "∠ 7.1°".
- Cut-outs in the tilted top are measured along the horizontal.
- Editor keys (design scope): ⇧L low left (again: level), ⇧R low right (again: level), ⇧S focuses Low side. They were free in the design scope; ⇧R is used by the Drawing step, which is another scope.

### Proving old designs unchanged
`test/legacy-0.6/` is a frozen copy of the 0.6 engine's resolve, derive, layout, machining and rules. Property tests generate level designs (with and without column sizes) and check that 0.7 gives the same part lines, placements, machining and messages. The golden files change only by the engine version.

## Risks / Trade-offs

- **Long-point sizes**: a workshop that orders cut-to-size panels gets blanks; the cut list names the cuts so nothing is cut short. Nesting on blanks wastes the triangle; acceptable for one or two units.
- **No drilled joints at the top**: the top is fitted by hand; the info message says so in the parts list.
- **Older app** opening a sloped design shows it level; the file is not changed unless it is saved there.
