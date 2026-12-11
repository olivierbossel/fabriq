# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:50:49.281Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 3 | 109.5 s | 34/108 (31 %) | 0 % | 59 % | 4/10 | 0/84 lines |
| **All** | 1/1 ok | 3 | 110 s | 34/108 (31 %) | 0 % | 59 % | 4/10 (40 %) | 0/1 equal |

## croquis-05

Model notes:
- Only 4388 and 2379 are written; widths deduced as 7 equal modules after two 19 mm end panels (621.4 each, rounded).
- The right end strip looks wider than 19 mm; if it is a filler, the module widths shrink accordingly.
- Top fascia height not written; 150 mm assumed for tall unit height 2229.
- Wall units and the upper doors of c2/c3 have the handle at the bottom: probably lift-up flaps, entered as left-hinged doors.
- Adjustable shelf counts behind doors are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.5.width`, `cabinets.6.width`, `cabinets.7.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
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
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 691
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 691
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 691
- `cabinets.2.width`: expected 600, got 621
- `cabinets.2.height`: expected 2279, got 2229
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.width`: expected 562, got 583
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1046
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1046
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.3.width`: expected 600, got 1243
- `cabinets.3.height`: expected 882, got 812
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1205
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 621
- `cabinets.4.height`: expected 882, got 812
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 583
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.width`: expected 600, got 621
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 279
- `cabinets.5.columns.0.width`: expected 562, got 583
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.width`: expected 600, got 621
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.width`: expected 562, got 583
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.width`: expected 600, got 621
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.width`: expected 562, got 583
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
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

