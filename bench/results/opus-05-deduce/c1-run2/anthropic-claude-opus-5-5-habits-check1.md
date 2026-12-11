# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:47:46.234Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 2 | 71.9 s | 27/108 (25 %) | 2 % | 45 % | 3/10 | 0/84 lines |
| **All** | 1/1 ok | 2 | 72 s | 27/108 (25 %) | 2 % | 45 % | 3/10 (30 %) | 0/1 equal |

## croquis-05

Model notes:
- Only 4388 (width) and 2379 (height) are written; module widths are the width minus two 19 mm end panels shared over 7 equal door modules.
- Top fascia thickness (~150) is assumed; tall-unit height 2229 depends on it.
- Corrected: the bottom doors of c2 and the tall door of c3 have their handle at the right edge, so they are hinged on the left.
- Corrected: the top doors of c2 and c3 line up with the wall units, so their top section is short (clear 682 deduced from the 720 wall-unit default), not half the unit.
- Top doors of c2/c3 and the wall doors have horizontal handles at the bottom edge; they may be lift-up flaps; hinge side assumed.
- The three wall doors may also be three single units; read as double + single to match the base units below.
- Shelf counts behind doors are assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.1.columns.0.root.split.children.2.size`, `cabinets.2.columns.0.root.split.children.1.size`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.6.columns.0.root.front.kind`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.2.columns.0.root.split.children.0.elements`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 7
- `cabinets.0.width`: expected 1200, got 1243
- `cabinets.0.height`: expected 2279, got 2229
- `cabinets.0.depth`: expected 552, got 570
- `cabinets.0.columns.length`: expected 2, got 1
- `cabinets.0.columns.0.width`: expected 571.5, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 2161, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 6, got —
- `cabinets.0.columns.1.width`: expected 571.5, got —
- `cabinets.0.columns.1.sections.length`: expected 1, got —
- `cabinets.0.columns.1.sections.0.height`: expected 2161, got —
- `cabinets.0.columns.1.sections.0.kind`: expected door, got —
- `cabinets.0.columns.1.sections.0.door`: expected right, got —
- `cabinets.0.columns.1.sections.0.shelves`: expected 6, got —
- `cabinets.1.width`: expected 600, got 621
- `cabinets.1.height`: expected 2279, got 2229
- `cabinets.1.depth`: expected 552, got 570
- `cabinets.1.columns.0.width`: expected 562, got 583
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 695.5
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 0
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 695.5
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 682
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.width`: expected 600, got 621
- `cabinets.2.height`: expected 2279, got 2229
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.width`: expected 562, got 583
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1410
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 682
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 600, got 1243
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1205
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 621
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 583
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.width`: expected 600, got 1243
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 320
- `cabinets.5.columns.0.width`: expected 562, got 1205
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.door`: expected right, got double
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.width`: expected 600, got 621
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.width`: expected 562, got 583
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.6.columns.0.sections.0.door`: expected left, got right
- `cabinets.7.width`: expected 600, got —
- `cabinets.7.height`: expected 635, got —
- `cabinets.7.depth`: expected 320, got —
- `cabinets.7.columns.length`: expected 1, got —
- `cabinets.7.columns.0.width`: expected 562, got —
- `cabinets.7.columns.0.sections.length`: expected 1, got —
- `cabinets.7.columns.0.sections.0.height`: expected 517, got —
- `cabinets.7.columns.0.sections.0.kind`: expected door, got —
- `cabinets.7.columns.0.sections.0.door`: expected left, got —
- `cabinets.7.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.8.width`: expected 600, got —
- `cabinets.8.height`: expected 635, got —
- `cabinets.8.depth`: expected 320, got —
- `cabinets.8.columns.length`: expected 1, got —
- `cabinets.8.columns.0.width`: expected 562, got —
- `cabinets.8.columns.0.sections.length`: expected 1, got —
- `cabinets.8.columns.0.sections.0.height`: expected 517, got —
- `cabinets.8.columns.0.sections.0.kind`: expected door, got —
- `cabinets.8.columns.0.sections.0.door`: expected right, got —
- `cabinets.8.columns.0.sections.0.shelves`: expected 1, got —

