## 1. Engine: column limits and drawers over shelves

- [x] 1.1 `minColumnWidth`, `columnContent` and `columnMinWidth` in `limits.ts`, from boards, machines, shelf clearance, hinge cups and drawer runners, with tests
- [x] 1.2 Drawers added to a niche with shelves: band below the height, shelves in it removed, the others pinned at their height; whole niche replaces shelving and keeps backs; tests
- [x] 1.3 Commit: `feat(engine): column width limits from the profile and drawers that replace shelves`

## 2. Editor polish

- [x] 2.1 Column and upright fields and the upright drag use the per-column minimum (`snapPair` keeps a minimum per side)
- [x] 2.2 The add menu passes a drawer band of at least the smallest fronts; one undo step
- [x] 2.3 The 3D camera refits on its own only if it has not been moved since the last fit (`shouldRefit`); Fit, presets and another cabinet always refit
- [x] 2.4 Undo and redo restore the selection of the step (`selectionMemory`, one parsed design per history step)
- [x] 2.5 Short elevation hint with an info tip in EN, FR, DE and IT
- [x] 2.6 `THREE.Clock` warning traced to react-three-fiber's store (not our code); recorded in design.md
- [x] 2.7 Commit: `fix(desktop): editor column limits, drawers over shelves, kept camera, selection on undo`

## 3. Native file drops

- [x] 3.1 Rust: dropped paths remembered from the window's drag-drop event; `dropped_file_read` reads only those, with tests
- [x] 3.2 `platform.drops` and `useNativeFileDrop`; `FileDrop` and the intake drop area use it in the desktop app; pure helpers tested
- [x] 3.3 Commit: `fix(desktop): files dropped on intake and the library arrive through Tauri's drag-drop event`

## 4. Staging in Present mode

- [x] 4.1 Scene schema: `furniture.styling` (default true), with a test
- [x] 4.2 Shelf decor: bays from the resolved cabinets, seeded decor inside clearances (pure, tested), drawn with the kit's materials; Room tab switch
- [x] 4.3 Plausible hardboard albedo (pure, tested) in the board material
- [x] 4.4 Plants: leaf geometry, phyllotaxis, pot with soil; a small shelf plant
- [x] 4.5 Room details: kitchen backsplash, sink, hob and utensils; living sofa proportions and side table; bedroom layered bedding
- [x] 4.6 Renders at 1920 Standard of the kitchen, living room and bedroom, compared with the old ones and timed
- [x] 4.7 Finish review of Present mode and its material fixes
- [x] 4.8 Commit: `feat(desktop): staged present renders with shelf decor, room details and plants`

## 5. Wrap-up

- [x] 5.1 Screenshots of the editor fixes in light and dark, EN and FR
- [x] 5.2 `pnpm typecheck`, `pnpm test`, `cargo test`, `openspec validate --all --strict`, desktop build
- [x] 5.3 Commit: `docs(openspec): editor-polish-and-staging change`
