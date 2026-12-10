## 1. Engine and intake

- [x] 1.1 `TopSpec.slope` in design version 2, `CabinetV1.slope`, migration, downgrade and path maps
- [x] 1.2 `slope.ts` (slope line, ceiling, rises, leaf edges, back edges); slope validation and rises in `resolveCabinet`
- [x] 1.3 Angled parts and `cuts` in derive (top, sides, uprights, dividers, backs, fronts), cuts in the merge key; joints at the top skipped with `sloped_top_joints`
- [x] 1.4 Layout outlines and the tilted top; machining: tilted frame and groove, hinges and handles of shaped doors
- [x] 1.5 Checks `sloped_top_height`, `sloped_top_too_steep` (rule `slopeAngle`), `sloped_top_unsupported`; limits `slopeMinHeight`, `slopeHeightRange`; edits `setTopSlope`, levelling in `setCabinetSize`, mirror
- [x] 1.6 Frozen 0.6 engine in `test/legacy-0.6/`; property tests (level designs identical, soundness, determinism, mirror, v1 round trip) and examples; engine 0.7.0
- [x] 1.7 Intake: schema description, rules, repair path; schema regenerated; message texts in en, fr, de, it
- [x] 1.8 Commit: `feat(engine): sloped tops with angled parts, checks and a migration`

## 2. Shapes in the desktop's views and files

- [x] 2.1 `shaped-piece.ts` and `shapedGeometry.ts`; 3D view and renders draw shaped solids
- [x] 2.2 Elevation polygons; editor, client sheet, quote drawing and thumbnail draw them
- [x] 2.3 Parts list angle chip, cut list "Angled cuts" column, cutting plan angle; glTF, STEP and DXF shapes
- [x] 2.4 Tests: elevation, solids, cut list, DXF, STEP, glTF validator
- [x] 2.5 Commit: `feat(desktop): shaped parts in 3D, renders, cut lists and exports`

## 3. Editor

- [x] 3.1 Top panel: Slope options and Low side with its range and angle; disabled with column sizes or overhangs; column sizes disabled when sloped; top kind keeps the slope
- [x] 3.2 Keys ⇧L, ⇧R, ⇧S with palette commands and tooltips; i18n en, fr, de, it
- [x] 3.3 Headless check and screenshots (editor, cut list, Render; light and dark; EN and FR)
- [x] 3.4 Commit: `feat(desktop): slope a unit's top in the editor`

## 4. Docs

- [x] 4.1 Follow-up change `corner-and-angled-units` (proposal, design, specs, tasks); ROADMAP row 38 done, row 39 planned; DESIGN.md
- [x] 4.2 Commit: `docs(desktop): shaped-units in DESIGN.md and the roadmap`
