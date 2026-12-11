# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:42:53.742Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 2 | 60.4 s | 56/108 (52 %) | 30 % | 71 % | 6/10 | 18/84 lines |
| **All** | 1/1 ok | 2 | 60 s | 56/108 (52 %) | 30 % | 71 % | 6/10 (60 %) | 0/1 equal |

## croquis-05

Model notes:
- Only the overall 4388 x 2379 is written; unit widths and heights are scaled from the sketch.
- The tall unit c3 has a long door at the bottom and a short door at the top aligned with the top doors of c2; section heights were scaled to show this proportion instead of equal halves.
- The top doors of c2 and c3 and the wall unit doors have horizontal handles at the bottom edge (possibly lift-up flaps); described as hinged doors.
- Depths are kitchen defaults (560 tall/base, 320 wall); no side view given.
- A fascia at the top, a plinth (150) at the bottom, a left end panel and a right filler of about 100 mm were assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.1.width`, `cabinets.2.width`, `cabinets.4.width`, `cabinets.7.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.8.height`, `cabinets.0.depth`, `cabinets.3.depth`, `cabinets.6.depth`, `cabinets.1.columns.0.root.split.children.0.size`, `cabinets.1.columns.0.root.split.children.1.size`, `cabinets.1.columns.0.root.split.children.2.size`, `cabinets.2.columns.0.root.split.children.0.size`, `cabinets.2.columns.0.root.split.children.1.size`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`, `cabinets.0.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.height`: expected 2279, got 2240
- `cabinets.0.depth`: expected 552, got 560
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
- `cabinets.1.width`: expected 600, got 620
- `cabinets.1.height`: expected 2279, got 2240
- `cabinets.1.depth`: expected 552, got 560
- `cabinets.1.columns.0.width`: expected 562, got 582
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 580
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 854
- `cabinets.2.height`: expected 2279, got 2240
- `cabinets.2.depth`: expected 552, got 560
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1450
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 653
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 560
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 650
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 560
- `cabinets.4.columns.0.width`: expected 562, got 612
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 560
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 600
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 482
- `cabinets.7.width`: expected 600, got 650
- `cabinets.7.height`: expected 635, got 600
- `cabinets.7.columns.0.width`: expected 562, got 612
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 482
- `cabinets.8.height`: expected 635, got 600
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 482
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

