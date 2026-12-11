# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:40:09.981Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 1 | 33.9 s | 55/108 (51 %) | 32 % | 67 % | 6/10 | 20/84 lines |
| **All** | 1/1 ok | 1 | 34 s | 55/108 (51 %) | 32 % | 67 % | 6/10 (60 %) | 0/1 equal |

## croquis-05

Model notes:
- Only the overall sizes 4388 x 2379 are dimensioned; all unit widths are scaled from the sketch and rounded (1200, 600, 600 for the tall units; 600, 700, 600 for base and wall units).
- Tall unit height 2250 assumed: overall 2379 minus a top fascia of about 130 mm; plinth (about 150) included in the unit heights.
- Base units 870 high scaled from the sketch (matches the kitchen default); no separate worktop is drawn, the double line on top may be a worktop.
- Depths not given: 570 for tall units, 559 for base units (workshop habits), 320 for wall units (default).
- Wall unit doors have centred handles at the bottom; they may be lift-up flaps. Hinge sides chosen from handle positions where visible, otherwise guessed.
- In the niche unit, the two lines inside the open niche are read as adjustable shelves; the top doors of the tall units align with the wall units.
- Adjustable shelf counts behind doors are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.depth`, `cabinets.4.width`, `cabinets.5.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.7.width`, `cabinets.8.width`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`, `cabinets.1.columns.0.root.split.children.0.front.kind`, `cabinets.2.columns.0.root.split.children.0.front.kind`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.1.elements`

Wrong or missing fields:

- `cabinets.0.height`: expected 2279, got 2250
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
- `cabinets.1.height`: expected 2279, got 2250
- `cabinets.1.depth`: expected 552, got 570
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 698
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 698
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 698
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.height`: expected 2279, got 2250
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1056.5
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1056.5
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 700
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 662
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.width`: expected 600, got 700
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.width`: expected 562, got 662
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.columns.0.sections.0.door`: expected left, got right
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602

