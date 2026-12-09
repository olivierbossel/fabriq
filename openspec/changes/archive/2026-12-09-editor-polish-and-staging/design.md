## Context

Items left open by `editor-3d` and `scene-rendering`, and the first renders of Present mode
(scratchpad `scene-rendering/kitchen-3.png`, `living-1.png`, `bedroom-evening.png`). Those renders show empty
white shelves in front of dark brown backs, a rubber plant made of ellipsoids, a counter that is a painted box, a
sofa that is too high in the seat, and a bed with a flat block for bedding.

## Decisions

### Column minimum (engine `limits.ts`)
- `minColumnWidth(profile, content, thickness?)` takes the largest of four rules, rounded up to a whole mm:
  - **Boards:** two carcass boards.
  - **Machines:** a shelf or fixed board across the column has the column as its short side, so the short side must
    pass every machine: the largest `minPartWidth`, plus the adjustable shelf `widthClearance` on each side.
    (`machineLimits` checks the short side against `minPartWidth` in the same way.)
  - **Hinged leaves:** each leaf must carry its cups: twice the cup's reach from the hinge edge
    (`cupEdgeDistance + cupDiameter / 2`), with `doorGap` around every leaf. We use the inset reckoning: it is
    stricter than overlay, so it covers both.
  - **Drawers:** `boxWidthDeduction` plus two drawer-box boards, plus an inner box at least as wide as the smallest
    front is high (`minFrontHeight`). This is a heuristic: below that, a drawer box is narrower than it is tall.
- The sample profile gives 44 mm for an empty column, 84 mm for a door, 165 mm for a pair and 164 mm for drawers.
- `columnContent` reads the leaves and drawers anywhere in a column's tree.
- `columnMinWidth(design, ref, profile)` uses the cabinet's (or the design's) carcass board.
- The engine's width operations still accept anything of 1 mm or more. The limits are used by the editor (fields and
  drags). The engine's checks still flag parts that are too small.
- `snapPair` gets a minimum for each side. A side that is already under its minimum is not pushed out by a drag.

### Drawers over shelves
- At a height, the drawers get a compartment below the cut (`splitAt` with `lowerFresh`).
- Before the split, every shelf, rail and pull-out is pinned at its resolved height. Shelves that were spread evenly
  therefore stay where the user saw them instead of spreading again over the smaller niche.
- Elements in the band, or less than one hole pitch above the new board, are removed. Older drawers in the niche are
  replaced.
- Without a height, the drawers replace the niche's shelves, rails, pull-outs and drawers. Backs and cut-outs stay.
- The add menu cuts at the clicked height, but at least the smallest fronts high.
- It is all one `apply`, so one undo step.

### Camera
- `Camera` keeps a `moved` flag. drei's `onStart` (camera-controls `controlstart`, which only user input fires) sets
  it, and so do the zoom buttons. A fit clears it.
- Changes of `view` (Fit, presets) or `focus` (another cabinet), and the first fit, are forced. Other refits run only
  if `!moved` (`shouldRefit`).

### Selection on undo
- The editor remembers, in a WeakMap, the selection last active with each design object. When the design prop changes
  to an object it knows (undo or redo), it restores that selection.
- This needs stable design objects. ProjectScreen used to parse the history's design again on every change, so it now
  caches one parsed design per history entry, also in a WeakMap.
- Clicking a niche selects it, so undoing an add brings back the niche selection. This is correct: the niche was
  selected before the step. The case the change fixes is undo after a delete (or any step that removed the selected
  piece): the piece is selected again.

### Hint
- A short label ("Click a niche or a piece") with an InfoTip that holds the full sentence. Checked at 960, 1280 and
  1440 in EN and FR. DE and IT are shorter than FR.

### Native drops (what was checked)
- Tauri 2.13 `tauri-runtime-wry` registers `with_drag_drop_handler` when `dragDropEnabled` is on (the default; our
  `tauri.conf.json` does not turn it off). Its closure forwards the event and **returns `true`**.
- In wry 0.58 macOS (`wkwebview/drag_drop.rs`), `draggingEntered`, `draggingUpdated` and `performDragOperation` call
  `super` (WebKit) only when the handler returns `false`. So WebKit never sees a file drag, and HTML5
  `dragover`/`drop` never fire in the desktop app. Windows (WebView2) behaves the same way, as Tauri's docs say.
- Intake, the library and the price list import were therefore unreachable by drop in the app. They work only in the
  browser preview.
- Turning `dragDropEnabled` off would break the `.timbr` drop on the window (project-files), which relies on
  `WindowEvent::DragDrop`. So we keep it on and handle Tauri's event:
  - Rust remembers the non-project paths of the last drop. `dropped_file_read` reads only those: regular files up to
    256 MB.
  - The `useNativeFileDrop` hook listens to `getCurrentWebview().onDragDropEvent`. It shows the outline while files
    are over its area and turns the paths into `File`s, typed by extension.
  - The position is in points on macOS (wry passes `draggingLocation` as is) but in physical pixels elsewhere. The
    hit test tries both. If no area contains the point and only one area is shown, that area takes the drop.
  - The HTML5 handlers stay for the browser preview.

### THREE.Clock
- The warning comes from `@react-three/fiber` 9.8.2 (`createStore` makes `new THREE.Clock()`). Our code does not use
  `Clock`, and 9.8.2 is the latest stable release. It is left as it is; it goes away when R3F moves to `Timer`.

### Shelf decor (`lib/scene/decor.ts`, pure)
- **Bays:** taken from the resolved cabinets (not the parts), cabinets standing square only.
  - A leaf compartment that is not covered by a front, and has no drawers, rail or pull-out, gives one bay per gap
    between its floor, its shelves and its top.
  - A bay above a glass or half-depth shelf is skipped, and so is any bay under 150 × 120 mm.
  - Scene coordinates follow `sceneHandles` (X = x, Y = z, Z = −y).
- **Seed:** FNV-1a of `<compartment path>#<bay index>`. So the decor depends only on where the bay is, and it changes
  only when that niche changes.
- **Clearances:** 15 mm at the sides, 30 mm under the shelf above, 25 mm from the front edge and 8 mm from the back.
  A test checks containment on 300 random bays.
- **Compositions:** a row of books (often with a bookend object), a stack of books with a small object on it, a vase or
  ceramics with a small plant, or lidded boxes. About one bay in six stays empty, because styled shelves need air.
  A small object on a stack stands inside the top book's footprint.
- **Plant budget:** at most one shelf plant per piece of furniture, two from eight bays up. Further plants become
  vases where they stood. Bays are walked in key order, so this stays deterministic. (Baskets were tried and dropped:
  in the path-traced renders they read as cardboard parcels.)
- **Colours:** muted palettes for spines, ceramics and boxes (no saturated colour), so the furniture stays the subject.
- The renderer draws the items with the kit's materials (books with paper edges, lathed ceramics, linen-covered boxes,
  leaves with the shared leaf geometry).
- **Never in the design:** the decor lives in the Present viewport only. Exports, parts and the client sheet's front
  view do not see it. The client sheet includes renders, which do show it, as intended.
- `furniture.styling` in `scene.json` (zod default true, so older files read as on).

### Hardboard
- The sample's raw hardboard `#8a6a4c` is 0.16 linear luminance, too dark for tempered hardboard (about 0.35–0.45).
- `plausibleAlbedo(hex, [0.35, 0.45])` scales the linear RGB so the luminance falls into the range. This keeps the
  hue (the chromaticity). Channels are capped at 0.9.
- It applies only to `kind: "hdf"` boards in the Present material kit. The profile's colour stays data, and the
  editor's 3D view is unchanged.

### Plants
- One leaf geometry: an outline with a pointed tip, folded along the midrib and curved down along its length,
  double-sided. It is shared by every leaf, which is only scaled.
- Leaves follow phyllotaxis (137.5°) on several stems. Each leaf has its own scale, droop, twist and one of three
  greens.
- The floor plant's stems and leaves stay within `FLOOR_PLANT_SPREAD` (380 mm) of the pot's axis. The plant stands at
  that distance plus a gap from the furniture, so it never grows into the furniture. Its seed is its rank among the
  plants, not its index among the props, so a side table that comes and goes does not reshape it.
- The pot is a lathed ceramic with a rim, and holds soil (dark, rough, with a small mound). There is a small variant
  for shelves.

### Room details
- **Kitchen:** the counter gets a backsplash, an inset sink with a tap, a black glass hob with rings, a utensil crock
  with spoons and a cutting board.
- **Living room:** the sofa gets a seat at 450 mm, arms at 620 mm and a back at 820 mm. A round side table (new
  `sideTable` prop) stands beside the sofa.
- **Bedroom:** the bed gets a fitted sheet, a duvet folded back at the head, a throw at the foot, two pillows and a
  cushion.
- Everything is built in code from existing CC0 textures. No new assets or licences.

## Risks / Trade-offs
- More objects cost path tracing time. Decor uses few, simple meshes (rounded boxes with 2 segments, 24-segment
  lathes), and render time is measured against the old renders.
- The decor's taste is fixed. It is a switch, not a styling tool (see Non-goals).
