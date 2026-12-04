# Design

## Coordinates
Layout coordinates are millimetres, right-handed, and follow the engine's existing names (`ResolvedSection.z` is already a height above the floor):
- **x**: width, from the left outer face of the first cabinet (0) to the right;
- **y**: depth, from the front face of the carcass (0) towards the wall; fronts sit at negative y, in front of the carcass;
- **z**: height, from the floor (0) up.

Every part is an axis-aligned box `{ x, y, z }` (lower corner) plus `{ dx, dy, dz }` (extent). `axes` says which axis carries the part's `length`, `width` and `thickness`, so a later export can rebuild the panel's own frame (grain along `length`). The viewer maps x→X, z→Y (up) and y→−Z, so the front faces the camera.

## Sizes come from the parts list, positions from the construction
`layoutParts(cabinets, parts, profile)` takes the resolved cabinets and merged part lines of a `DeriveResult` (or a stored quote) and the parsed profile. For each piece the derivation produces, it computes where it sits with the same formulas `derive.ts` uses (thickness, back type, groove depth, inset from rear, shelf clearance and setback, door gap, drawer deductions), then takes its size from the matching part line. A piece is matched to a line by cabinet, role and design source path; a line's `sources` lists each source once per piece, so counting them consumes the quantity exactly. Sizes are therefore always the parts-list sizes; a test checks that every line's quantity is placed. The derivation code is not changed: placement is a separate module so that the parts list, its ids and its golden files stay as they are.

Placement per role (t = carcass thickness, B = base height, D = depth, W = width):
- **Sides** at x 0 and W−t, from B to the top, from the front to the side depth (D, or D − back thickness for an overlay back).
- **Top and bottom** between the sides; **uprights** at the column boundaries between top and bottom, as deep as the inner depth; **fixed shelves** above every section but the last, spanning their column, inner depth.
- **Adjustable shelves**: centred in the column width (the width clearance split on both sides), flush with the back (the front setback is at the front), spaced evenly in the section as the elevation draws them: shelf k centred at section bottom + (k+1)·h/(n+1).
- **Back**: inset backs sit in their grooves, `insetFromRear` from the rear, overlapping the sides, top and bottom by the groove depth (the groove); overlay backs cover the whole rear behind the shortened sides.
- **Plinth**: front board flush with the carcass front, rear board flush with the rear, both under the bottom (the elevation draws it flush).
- **Doors and drawer fronts**: exactly where the elevation draws them (half overlay on the surrounding boards minus the gap), at y from −front thickness to 0. Double doors: two leaves separated by the gap. Drawer fronts stacked from the bottom.
- **Drawer boxes**: centred in the opening width (box width deduction split on both sides), from the carcass front back to the slide length, vertically centred on its front by the box height deduction and kept inside the opening. Box sides at both ends of the box width; ends between the sides at the front and back; the bottom in the grooves, 10 mm above the box's lower edge, overlapping sides and ends by the groove depth. When no slide fits, the engine produces no box parts and the layout places none.

## Several cabinets
The design schema has no cabinet positions, so cabinets stand side by side in design order, touching, front faces aligned at y = 0 (a run of cabinets along a wall). `PartLayout.cabinets` gives each cabinet's origin and envelope, so a future schema field for positions only changes the origins.

## Overlap rules (what the tests check)
- No two carcass panels (sides, top, bottom, uprights, fixed shelves, plinth boards) overlap; touching is allowed (tolerance 0.1 mm for rounding to 0.1 mm).
- The inset back overlaps sides, top and bottom only within the groove depth; the drawer bottom overlaps its box only within the groove depth.
- Everything except doors and drawer fronts is inside the cabinet's outside envelope; fronts are in front of it (y < 0) and inside its width and height.
- Property test (fast-check) over manufacturable cabinets from the same generator as the price coherence tests.

Adjustable shelves can collide with each other or with a fixed shelf in an absurdly short section (that is a design problem the engine does not block today); the property test keeps sections where shelves have room, and the layout does not move pieces to hide such a design.

## Viewer
- **Library:** `three` and `@react-three/fiber` 9 (React 19), both MIT. `@react-three/drei` was considered for OrbitControls and Edges but it installs many unrelated packages (video, mediapipe); three's own `OrbitControls` (examples/jsm) and `EdgesGeometry` are enough.
- **Lazy loading:** `Preview3D` is imported with `React.lazy` only when the 3D switch is chosen, so three.js lands in its own chunk. The fallback is a caption ("Loading the 3D view…").
- **Look:** boards use `MeshLambertMaterial` in the board's `color` (fallback #d6d2c9, the Board Is Data rule), with ambient plus two directional lights so faces read by tone; black edges would be loud, so edges are Drawing Graphite line segments at 55 % opacity. `flat` rendering (no tone mapping) keeps decor colours close to their chips. The background is the sheet (transparent canvas). No shadows. Highlighted parts take their decor mixed 60 % with forest and forest edges: Forest Wash alone is indistinguishable from a white decor once lit. When the lit line is hidden behind the fronts (shelves, drawer boxes), the fronts turn translucent so it shows.
- **Camera:** perspective, 30° field of view, from front-right and slightly above, fitted so the eight corners of the layout's bounds fill the view (tighter than a bounding sphere in the narrow drawing column); refitted on Reset view, on resize, when the overall dimensions change and when the exploded view is toggled (its parts need more room). Orbit, zoom (wheel) and pan (right drag or shift-drag) through OrbitControls. Reset view restores the fitted camera. The frame loop is on demand: it renders only after a change. Known console notice: @react-three/fiber 9.8 still creates a `THREE.Clock`, which three r187 reports as deprecated (a warning from the library, harmless).
- **Fronts and exploded view:** two toggle buttons (aria-pressed) and Reset view, as small secondary buttons in a row at the bottom left of the sheet. Hide fronts removes doors and drawer fronts so the inside reads. Exploded moves every part away from its cabinet's centre (and fronts and drawer boxes forward), animated over ~250 ms unless `prefers-reduced-motion: reduce`, then it snaps. No auto-rotation in any case.
- **Link:** pointer over a mesh reports its part line id (not its source: drawer boxes share their front's source path); the screen's existing hovered-part state lights the row. The active part from the list or the elevation lights every mesh of that line. In edit mode, a click on a piece selects its cabinet, column and section through the existing `selectionOfPath`.
- **Placement in the screen:** the drawing sheet's caption row gets a 2D | 3D switch (the existing Switch pattern). 3D shows every cabinet, so the cabinet choice is shown in 2D only. The choice lasts while the screen is open. Stored quotes get the 3D view too (it is read-only). The intake review keeps its elevation.
- **Without WebGL:** if the canvas cannot create a context, the sheet shows a one-line note instead of crashing (error boundary around the lazy component).
