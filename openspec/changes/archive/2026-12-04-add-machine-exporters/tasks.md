# Tasks

## 1. Engine: machining with geometry

- [x] 1.1 Profile: `machining` settings (shelf pins, hinges, connectors, screw and handle holes, front fixing, groove clearance, DXF layer names), slide mounting holes and height, handle hole spacing, drawer-bottom offset, machine export format; defaults for profiles stored before; sample values
- [x] 1.2 `drilling.ts`: rules shared by counts and geometry (shelf-pin heights, hinge centres, connector stations, bores per connector)
- [x] 1.3 `machining.ts`: operations in cabinet coordinates from the layout, piece frames (inner face up, Y from `length1`), programs per line and hand
- [x] 1.4 `derive.ts`: counts follow the geometry (connectors with cams and dowels on both parts, drawer box ends, no plinth holes, slide holes from the slide data, handle holes from the handle, front fixing only with a box); engine 0.3.0; golden files and machining summaries; synthetic calibration actuals regenerated
- [x] 1.5 Tests (vitest + fast-check): counts per piece, operations inside the piece, frames, mirrored sides, hinge cups and plates, shelf pins under shelves, system-32 rows, back grooves, slide holes, mating bores across joints in cabinet coordinates, determinism
- [x] 1.6 Commit: `feat(engine): machining operations with positions per part`

## 2. Profile editor

- [x] 2.1 Machining section (shelf pins, hinges, connectors, holes, DXF layer names), slide and handle fields in Hardware, drawer-bottom offset in Construction, export format in Machines; translations en, fr, de, it
- [x] 2.2 Tests of the editing helpers and labels
- [x] 2.3 Commit: `feat(desktop): machining settings in the profile editor`

## 3. Machine program writers

- [x] 3.1 `lib/machining/mpr.ts`: woodWOP MPR 4.0 (header, variables, workpiece, vertical and horizontal bores, grooves), second program for the opposite face
- [x] 3.2 `lib/machining/cix.ts`: bSolid CIX (ID, MAINDATA, BV, BH, ROUT path for grooves)
- [x] 3.3 `lib/cad/dxf.ts`: DXF R12 with machining layers named by the profile's convention
- [x] 3.4 Zip with one file per program, names from part id and board, README with the validation warning
- [x] 3.5 Tests: round-trip parsers for MPR and CIX, DXF parse-back, layer names, file names, determinism
- [x] 3.6 Dev-time checks: ezdxf audit of every DXF, PNG renderings from the parsed MPR and CIX (side, door, top) looked at
- [x] 3.7 Commit: `feat(desktop): woodWOP MPR, bSolid CIX and DXF machining writers`

## 4. Export menu and machining preview

- [x] 4.1 Export menu: Machining · woodWOP MPR, bSolid CIX, DXF layers (zip) for live project and stored quote, machine names beside the formats, note "Validate on your machine before production"
- [x] 4.2 Parts list: clicking a line opens its machining preview (operations drawn on the outline seen from the inner face, the other face dashed, one drawing per hand, legend, the note)
- [x] 4.3 Verify in the app: light/dark, en/fr, 960/1280/1600; exported files re-checked
- [x] 4.4 Commit: `feat(desktop): machine program exports and machining preview`
