# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:52:44.210Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 1 | 33.4 s | 46/108 (43 %) | 26 % | 57 % | 5/10 | 14/84 lines |
| **All** | 1/1 ok | 1 | 33 s | 46/108 (43 %) | 26 % | 57 % | 5/10 (50 %) | 0/1 equal |

## croquis-05

Model notes:
- Only the overall sizes 4388 × 2379 are written; 4388 − 19 = 4369 does not split into round units, so standard modules were used (tall 1200 + 600 + 600, base 1200 + 600, wall 3 × 600) with a filler of about 169 mm at the right end.
- Tall unit height assumes a 150 mm top fascia: 2379 − 150 = 2229, plinth included. Check the fascia height.
- Base units use the 870 default with plinth; wall units use the 720 default and are taken as aligned with the top of the tall units.
- Depths come from the workshop habits (tall 570, base 559, wall 279), as no depth is written.
- The niche in the second tall unit is read as one open section with 2 shelves. Adjustable shelf counts are assumed.
- Hinge sides were deduced from the handle positions where a handle is drawn near a door edge. For the wall units the handles are centred, so the hinge sides are guessed.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.5.columns.0.root.front.kind`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 8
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
- `cabinets.1.height`: expected 2279, got 2229
- `cabinets.1.depth`: expected 552, got 570
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 691
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 691
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 691
- `cabinets.2.height`: expected 2279, got 2229
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1046
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1046
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.3.width`: expected 600, got 1200
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 1162
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.door`: expected left, got double
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 720
- `cabinets.5.depth`: expected 552, got 279
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 602
- `cabinets.5.columns.0.sections.0.door`: expected right, got left
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.columns.0.sections.0.door`: expected left, got right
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

