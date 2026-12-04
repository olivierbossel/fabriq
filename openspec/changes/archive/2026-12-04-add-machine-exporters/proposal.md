## Why
Workshops drill their panels on CNC machining centres (Homag with woodWOP, Biesse with bSolid) or import DXF drawings into their CAM. Today the engine only counts operations per part (holes, hinge cups, grooves) and the DXF per panel shows these counts as text: the operator still programs every hole by hand. The roadmap row 16 asks for machine exporters "validated on a partner's machines". No partner machine and no woodWOP or bSolid licence is available yet, so this change builds the exporters so that they can be validated on a real machine later, and says so in the interface, the design and the specification.

## What Changes
- **Engine: machining with geometry.** A new `machineParts` function places every operation of every piece in the piece's own coordinate system (documented origin, axes, faces and edges): shelf-pin holes (system 32: at the shelves or in full rows, front and rear rows), hinge cups (positions from the hinge table, distances from the profile), hinge mounting-plate holes on the side, cam-and-dowel connector holes (cam housing, bolt and dowel face bores, edge bores) at every carcass and drawer-box joint, back-panel grooves, drawer-bottom grooves, drawer-slide mounting holes (from the slide data, omitted when the slide has none), handle holes and drawer-front fixing holes. Pieces of one parts-list line that are mirror images (left and right sides, left- and right-hinged doors) get one program per hand.
- **Operation counts follow the geometry.** The counts in `operations` are derived with the same rules, and a test checks them against the placed operations. Placeholders are replaced deliberately: a connector is now a cam housing plus a bolt bore plus its dowels (bores on both mating parts, including the drawer box ends), plinth boards have no holes (no mating part), drawer-front fixing holes only exist when the drawer box exists. Engine version 0.3.0; golden files updated.
- **Profile data.** A `machining` section (shelf pins, hinge cups and plates, connectors, screw and handle holes, groove clearance, DXF layer names), slide mounting holes and height, handle hole spacing, a drawer-bottom groove offset, and an export format per machine; sample values in the sample profile; all editable in the profile editor, in four languages.
- **Writers** (desktop app): Homag woodWOP MPR 4.0, Biesse bSolid CIX, and DXF R12 with machining layers named by a configurable convention (`DRILL_V_D5_T10`…). One file per part line (per hand when the pieces are mirrored; a second file for the opposite face when a part is drilled on both faces), named from the part id and the board, zipped with a README that says the files are not validated on a machine.
- **Interface.** Export menu entries for the three formats (live project and stored quote), the machine using each format named beside it, and a machining preview per part in the parts list (operations drawn on the panel outline, one view per hand), with the note "Validate on your machine before production".

## Non-goals
- No validation on a real machine or in woodWOP or bSolid: the files are checked by round-trip parsers, a DXF audit and renderings only.
- No tool tables, feeds, speeds, clamps or nesting-based (nested-based manufacturing) programs; the machine operator's software assigns tools.
- No routing of contours or rebates, no edge-banding programs, no machine-specific macros (Homag "Rafix" components, Biesse sub-programs).
- No change to STEP and glTF (panels stay boxes) or to the existing "Panels · DXF" export.
- Costing still counts each hole as one operation (a multi-spindle drill block that drills a row in one stroke is not modelled).

## Capabilities

### New Capabilities
- `machining`: operations with geometry per piece, their coordinate system, programs per line and hand, and the consistency with the operation counts.
- `machine-export`: the MPR, CIX and DXF-layer writers, the zip, the export actions and the machining preview.

### Modified Capabilities
- `parts-derivation`: operation counts follow the placed operations.
- `company-profile`: machining settings, slide and handle data, machine export format.
- `profile-management`: the editor edits the new fields.

## Impact
- `packages/engine`: `profile.ts`, `derive.ts`, `layout.ts` (drawer-bottom offset from the profile), new `machining.ts`, sample profile, tests and golden files; version 0.3.0.
- `apps/desktop`: `lib/machining/` (writers, zip, labels), `lib/cad/dxf.ts` (shared DXF primitives), `ExportMenu`, `PartsList` (machining preview), profile editor sections, translations en/fr/de/it.
- No new runtime dependency (fflate already used); no Rust change.
