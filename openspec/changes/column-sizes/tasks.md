## 1. Engine and intake

- [x] 1.1 `Column.height` / `Column.depth` (outside, optional) in design versions 2 and 1; migration, downgrade and path mapping carry them
- [x] 1.2 `carcass.ts`: runs of columns of the same size, step uprights, run backs; resolved columns get `height`, `depth`, `sideDepth`, `innerDepth` (snapshots without them read as the cabinet's)
- [x] 1.3 Derivation, layout and machining by runs (joints, back grooves per run, stopped groove of a step upright); fillers and rear plinth follow the columns
- [x] 1.4 Checks `column_exceeds_cabinet`, `column_sizes_with_overhang`, `column_depth_step_too_small` with texts (en, fr, de, it)
- [x] 1.5 `columnSizeRange` (limits from the profile), `setColumnSize`, `setCabinetSize`; `addColumnAt` carries the size; engine 0.6.0, golden files reviewed (only the new resolved fields)
- [x] 1.6 Property tests against a frozen copy of the engine before the change (`test/legacy-v2`): identical parts, hardware, messages, layout and programs for designs without column sizes, and with sizes written as the cabinet's; soundness of stepped cabinets (carcass apart, pieces inside their column, operation counts); version 1 round trip
- [x] 1.7 Intake prompt and rules describe column height and depth; `column_exceeds_cabinet` repaired with a hint; schema snapshot
- [x] 1.8 Commit: `feat(engine): columns of their own height and depth`

## 2. Editor

- [x] 2.1 `elevationGeometry` and `editorTargets` by runs (tops, bottoms, step uprights, backs in the Back tab); thumbnails, quote and client-sheet drawings follow
- [x] 2.2 Column inspector: Height and Depth fields with the engine's range and an InfoTip, Full size; the cabinet's Height and Depth through `setCabinetSize`
- [x] 2.3 Elevation: top grip of the selected column (snap to neighbours and the cabinet, range, Alt free, live label), nudges, height and depth labels, double-click to type the height
- [x] 2.4 Keys ⇧H, ⇧D, ⇧E, ⇧↑, ⇧↓ in the keymap, the palette and the tooltips; i18n en, fr, de, it
- [x] 2.5 Tests: geometry by runs, targets, keymap conflicts
- [x] 2.6 Check headless: stepped columns in the elevation (selected column, grips), the inspector fields, the 3D view; light and dark, EN and FR
- [x] 2.7 Commit: `feat(desktop): set column heights and depths in the editor`

## 3. Docs

- [ ] 3.1 DESIGN.md (Editor workspace, Side panel, Elevation editor, Keyboard); ROADMAP row 37 Done
- [ ] 3.2 Commit: `docs(desktop): column-sizes in DESIGN.md and the roadmap`
