## Context

Roadmap row 16 asks for machine exporters "validated on a partner's machines". There is no partner machine, no woodWOP licence and no bSolid licence in this project. This change therefore builds the operations with real geometry and the three writers so that a workshop can validate them on its own machine, and it says plainly, in the files, the README, the menu, the preview and this document, that **no machine, no woodWOP and no bSolid has read these files**. What was checked here: round-trip readers written for this change (MPR and CIX), a DXF reader (dxf-parser in the tests, ezdxf's audit at development time), and PNG renderings of the operations read back from the MPR and CIX files of a side, a door, a top and a drawer side, looked at by eye.

Before this change the engine only counted operations per part with placeholder rules (`derive.ts`), and the "Panels · DXF" export wrote those counts as text.

## Goals / Non-Goals

**Goals:**
- Every operation of every piece placed in the piece's own frame, from profile data only, with counts derived from the same rules.
- woodWOP MPR, bSolid CIX and DXF-with-layers files, one per program, zipped, with names that say which part and board they belong to.
- A preview the operator can compare with the machine software's view.

**Non-Goals:** see the proposal (no tools, feeds, speeds, clamping, routing of contours, machine macros, or multi-spindle modelling).

## Decisions

### Piece frame
- X along the piece's length (0 … length), Y across its width (0 … width), Z through its thickness (0 … thickness).
- Y = 0 is the edge `length1`: the front edge of carcass parts, the bottom edge of drawer fronts and backs, the left edge of doors (seen from the front).
- Z points out of the **inner face** (the face towards the inside of the cabinet or drawer box; for doors and drawer fronts the back face). The inner face is face "top": it lies up on the machine table and is drilled from above. The other face is "bottom".
- X = Y × Z. On a left side X runs down from the top, on a right side up from the bottom: their programs are mirror images of each other, and a parts-list line holding both gets one program per hand (a, b). This is what a machine needs: the operator loads the program of the hand on the table.
- Edges: `x0`, `xL`, `y0`, `yW` (the edge at X = 0, X = length, Y = 0, Y = width). Edge bores give the position along the edge and the height Z of their axis.
- Alternatives considered: the visible face up (the brief's example). Rejected because nearly every bore (shelf pins, hinge plates, cams, dowels, slide holes, hinge cups) is on the inner face; with the inner face up most parts need one program, and only parts drilled on both faces (an upright between two columns) need a second one.
- Operations are computed once in cabinet coordinates from `layoutParts`, then transformed with the piece's frame. This is what makes mating holes coincide: the property test transforms them back and checks that a connector's face bore and the mating edge bore are on one axis.

### Operations and where their numbers come from
All distances are profile data (`machining` section, hardware items, construction standards); nothing workshop-specific is in code. The sample profile values are common European hardware figures (35 mm cups, 32 mm system, cam ⌀15) and are marked as unvalidated in the sample.
- **Shelf pins:** under each adjustable shelf (default) or in full system-32 rows (`layout: "rows"`, `rowMargin`); front row at `frontDistance` from the front edge, rear row at `rearDistance` from the back (or the back groove).
- **Hinges:** cups on the door at `cupEdgeDistance` from the hinge edge, `endDistance` from the door ends, count from the hinge table; mounting-plate holes on the side at `plateFrontDistance` from the front, `plateHoles` holes `plateHoleSpacing` apart, at the cup height.
- **Connectors** (cam and dowel), per joint, at `connectorStations` positions (`edgeDistance` from the ends, kept inside short joints): the face part gets the bolt bore and the dowel face bores; the end part gets the cam housing on its inner face, the connector edge bore and the dowel edge bores. Carcass joints (top/bottom to sides, uprights, fixed shelves) and drawer box joints (box ends into box sides) use the same rule.
- **Grooves:** back grooves on sides, top and bottom for an inset back (construction groove settings, `grooveClearance`); drawer-bottom grooves on the box sides and ends at the construction's `drawer.bottomOffset`.
- **Slides:** mounting holes on the carcass side at the slide's `mountHoles` (distances from the carcass front) and `mountHeight` above the box bottom. A slide without `mountHoles` produces no holes.
- **Handles:** one hole, or two at the handle's `holeSpacing`, at `handles.edgeDistance` from the opening edge; vertical on doors unless the door is too short, always kept inside the front.
- **Drawer front fixing:** four screw holes at `frontFixingInset` from the box sides, only when there is a box.
- Plinth boards get no holes (no mating part is modelled).

### Counts follow the geometry (deliberate changes to the placeholder counts)
`derive.ts` uses the rules of `drilling.ts` that `machining.ts` uses. Changes from the placeholders, with the reason:
- A connector now counts its cam, bolt and dowel bores on both mating parts (before: one hole per connector on one part). Reason: the CNC drills all of them.
- Drawer box ends are drilled (cam, edge bores) and box sides get bolt and dowel bores. Reason: the box is assembled with the same connector.
- Plinth boards: 0 holes. Reason: nothing mates with them in the model.
- Drawer-front fixing holes only with a drawer box; slide holes from the slide data (0 when the slide has none).
- Shelf-pin holes follow the shelf heights or the rows.
Engine version 0.3.0. Golden files and the bench's synthetic actual costs were regenerated; the differences were reviewed (machine time per operation changes the production cost slightly).

### Programs per line and hand
`machineParts` groups the pieces of each parts-list line by identical operation lists (positions rounded to 0.01 mm after snapping float noise). One group: the program has no suffix. Several (mirrored hands, or pieces of one line drilled differently): suffixes a, b, … in layout order. This departs from "one file per part line" deliberately: splitting the parts-list lines would change the cut list, the costing and the golden files; a second file per hand keeps both.

### File formats
Written from public material only: the woodWOP MPR structure as seen in the sample programs of the HOMAG-Connect repository (github.com/HomagGroup/HOMAG-Connect) and in Xil2WOP (github.com/stormychel/Xil2WOP); the CIX structure as seen in BppLib (github.com/viachpaliy/BppLib), furnigen (github.com/lasselukkari/furnigen), vscode-cix-extension (github.com/ayousif00/vscode-cix-extension) and public forum posts; HOMAG's "woodWOP DXF import basic" PDF and a Stiles Machinery article for DXF layer naming. No code was copied; these were read for structure and field names only.
- **MPR 4.0:** `[H` header (VERSION "4.0 Alpha", `_BSX/_BSY/_BSZ`), `[001` variables L, B, D, `]1` contour (the outline), `<100 \WerkStck\` workpiece (LA, BR, DI from the variables), `<101 \Kommentar\` (part, board, quantity, cabinet and the NOT VALIDATED line), `<102 \BohrVert\` (XA, YA, TI, DU), `<103 \BohrHoriz\` (XA, YA, ZA, BM = XP/XM/YP/YM, the drilling direction from the edge entered), `<109 \Nuten\` (XA, YA, XE, YE, NB, TI, RK="NOWRK"), terminated by `!`. CRLF, ASCII (accents transliterated). Assumptions to check on a machine: the values of the many header flags copied from the samples, `RK="NOWRK"` (no radius compensation) for grooves, ZA measured from the bottom face.
- **CIX:** `BEGIN ID CID3`, `MAINDATA` (LPX, LPY, LPZ, ORLST "1"…), a `VB` section with the comments, then macros: `BV` (SIDE 0, X, Y, DP, DIA, THR), `BH` (SIDE 1 = X0, 2 = Y0, 3 = XL, 4 = YW; X along the side, Y the height of the axis), `ROUT` + `START_POINT`, `LINE_EP`, `ENDPATH` for grooves (DIA the groove width). Tab-indented, CRLF, ASCII. Assumptions: the side numbering and the X/Y meaning for BH (they differ between sources), the tool fields left empty (TNM "") so bSolid assigns tools.
- **Second face:** MPR and CIX get a `_2` file for the other face: the piece turned over about its length (X kept, Y → width − Y, Z → thickness − Z), so the machine always drills from above. The DXF keeps both faces in one file on different layers, as CAM imports usually expect.
- **DXF:** R12 (AC1009), Windows-1252, millimetres, outline on `CONTOUR`, face bores as circles, edge bores and grooves as lines (from the edge inward; groove centre line), texts on `TEXT` below the panel. Layer names from the profile's templates (`DRILL_V_D{d}_T{t}`, `DRILL_V2_…`, `DRILL_H_{edge}_D{d}_T{t}`, `GROOVE_W{w}_T{t}`, `GROOVE2_…`): a decimal point becomes `p` then upper-cased `P`, characters outside A–Z 0–9 _ $ - become `_`.
- **Zip:** one file per program named `<part id><hand>_<board id>[_2].<ext>`, plus README.txt (frame, warning, file list, parts without machining), deterministic (fixed timestamp per export) and built with fflate (already a dependency).

### Interface
- Export menu: three entries (live project and stored quotes, same component), the profile's machines using each format beside it, and the note "Not validated on a machine yet: validate on your machine before production".
- Parts list: clicking a line (or Enter) opens a dialog with its programs: outline seen from the inner face with Y up, inner-face bores filled, other-face bores dashed, edge bores as bars from their edge, grooves as wide lines, counts per program, legend and the note. A dialog rather than a panel because the inspector is too short at 900 px height to show the table and a drawing together.
- Profile editor: a Machining section; slide mounting holes, mounting height and handle hole spacing in Hardware; drawer-bottom offset in Construction; program format per CNC or drilling machine. All texts in en, fr, de, it.

### Licences
No new dependency. dxf-parser (MIT) is a dev dependency of the tests already present; fflate (MIT) is already in the bundle. ezdxf (MIT) and Playwright are used only at development time from the scratchpad, not in the repository.

## Risks / Trade-offs

- [The files have never been opened by woodWOP or bSolid] → warning in every file, the README, the menu and the preview; the design lists every assumption; the readers and renderings only prove internal consistency.
- [Reference corner and face conventions differ between workshops] → the frame is documented in the README and the preview; a later change can add a per-machine origin and face setting.
- [Hardware positions are sample values] → all are profile data with an editor; the sample profile says they are not validated.
- [Count changes shift production costs slightly] → engine 0.3.0, golden files reviewed, synthetic calibration actuals regenerated.

## Open Questions

- Which reference corner and which face up the first partner workshop uses on its machine.
- Whether partners want multi-spindle drilling blocks (one stroke for a system-32 row) instead of single bores.
