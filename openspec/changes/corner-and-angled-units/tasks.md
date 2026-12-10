## 1. Engine

- [ ] 1.1 `corner` and `end` on design versions 2 and 1, migration and path maps; frozen copy of the engine before the change
- [ ] 1.2 Resolve L legs, blind widths and angled ends; parts with cuts; layout outlines across z; machining (no drilling at non-right angles, corner hinges)
- [ ] 1.3 Checks and limits; edits (set corner, set end angle, mirror)
- [ ] 1.4 Property tests (old designs identical, soundness, determinism, mirror) and examples; intake schema and repair
- [ ] 1.5 Commit: `feat(engine): corner units and angled end panels`

## 2. Desktop views and files

- [ ] 2.1 Plan view component; elevation of both faces of an L unit
- [ ] 2.2 3D, renders, PDFs, thumbnails, cut list, glTF, STEP and DXF for the new shapes; tests
- [ ] 2.3 Commit: `feat(desktop): corner units and angled ends in views and exports`

## 3. Editor

- [ ] 3.1 Corner and Ends panels, plan grips, keys with palette commands and tooltips; i18n en, fr, de, it
- [ ] 3.2 Headless check and screenshots
- [ ] 3.3 Commit: `feat(desktop): corner units and angled ends in the editor`

## 4. Docs

- [ ] 4.1 DESIGN.md, ROADMAP row 39
- [ ] 4.2 Commit: `docs(desktop): corner-and-angled-units in DESIGN.md and the roadmap`
