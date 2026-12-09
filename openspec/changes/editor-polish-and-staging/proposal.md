## Why

Two earlier changes left small editor faults open (a hard-coded column minimum, drawers that squeeze shelves, a 3D camera that forgets a manual orbit, a truncated French hint, a selection lost on undo, a doubt about file drops in the desktop app). Present mode works, but its renders look like empty showroom boxes: bare shelves, near-black hardboard backs, stylised plants and generic rooms. Clients judge furniture in a lived-in room, so the pictures should look like interior photography.

## What Changes

**Editor polish**
- The engine gives the smallest clear width of a column from the profile: board thickness, the machines' smallest part, shelf clearance, hinge cups and drawer runners. The editor's fields and drags use it instead of 50 mm.
- Drawers added to a niche that holds shelves take the band below the click. The shelves in that band are removed, and the shelves above keep their height. Drawers added to the whole niche replace its shelves and rails. Either way it is one undo step.
- The editor's 3D view refits on its own (open or close the fronts, exploded view, resize, size change) only if the camera has not been moved since the last fit. The Fit button, the view presets and a change of cabinet always refit.
- Undo and redo bring back the selection that was active at that step.
- The hint under the elevation becomes a short label with an info tip, in all four languages.
- In the desktop app, files dropped on intake and on the library areas arrive through Tauri's drag-drop event: the native handler takes the drop before the web view. The Rust shell reads only paths that were actually dropped.

**Staging in Present mode**
- Shelf styling: open shelves get books, ceramics, vases, a small plant, and boxes or baskets. The decor is generated from a seed per compartment, so the same design always looks the same, and it stays inside the niche with clearances. A switch in the Room tab turns it on or off (on by default). It changes nothing in the design, the exports or the client sheet front view.
- Room details by type: kitchen worktop with a backsplash, a sink and a hob, and a few utensils; living room rug, a better sofa and a side table; bedroom bed with layered bedding.
- Plants with more leaves of varied shape and orientation, and a pot with soil.
- Raw hardboard is rendered with a physically plausible albedo (0.35 to 0.45 linear). The board's colour in the profile is unchanged.

## Non-goals

- No change to the design schema, the parts, the exports or the client sheet's front elevation.
- No user-editable decor: no choice of objects, no dragging decor around.
- No textures or models from outside sources. Everything is built in code.
- No upgrade of react-three-fiber. The `THREE.Clock` deprecation warning comes from its store, not from our code.

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `design-editor`: adds column width limits from the profile, drawers that replace shelves, a 3D camera that keeps a manual orbit, and the selection restored on undo.
- `scene-rendering`: adds shelf styling, room details, better plants and plausible hardboard.
- `drawing-intake`: adds native file drops in the desktop app.

## Impact

- `packages/engine`: `minColumnWidth` and `columnMinWidth` (new `limits.ts`); the drawers rule in `addElementAt`.
- `packages/project-file`: the scene's furniture placement gains `styling` (default true). Older scene files still read.
- `apps/desktop`: editor (SidePanel, ElevationEditor, AddMenu, EditorWorkspace, Preview3D, the i18n hint); `FileDrop`, the intake drop area and a `useFileDrop` hook; Present mode (decor, props, plants, materials, Room tab switch).
- `apps/desktop/src-tauri`: dropped paths are remembered, and a `dropped_file_read` command reads them.
