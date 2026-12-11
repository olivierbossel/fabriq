# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:41:53.047Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 1 | 33.8 s | 54/108 (50 %) | 26 % | 71 % | 6/10 | 14/84 lines |
| **All** | 1/1 ok | 1 | 34 s | 54/108 (50 %) | 26 % | 71 % | 6/10 (60 %) | 0/1 equal |

## croquis-05

Model notes:
- Only the overall sizes 4388 x 2379 are given; all unit widths and heights are measured from the sketch proportions.
- The tall units are taken as 2379 minus a fascia of about 140 mm across the top, plinth included in their height.
- The left double line is read as a 19 mm end panel. The narrow strip at the right end (about 89 mm) is read as a filler.
- The open niche in the second tall unit has 3 compartments; its boards are read as 2 adjustable shelves.
- The top doors of the tall and wall units have horizontal handles, which may mean lift-up flaps. They are described as hinged doors with an assumed hinge side.
- Base units use the default 870 mm height; the line on top of them is read as the worktop.
- Depths are not drawn; workshop habits are used (559 for base and tall units, 279 for wall units).
- Shelf counts behind the doors are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.0.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.1.width`, `cabinets.1.height`, `cabinets.1.depth`, `cabinets.1.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.1.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.1.columns.0.root.split.children.2.elements`, `cabinets.2.width`, `cabinets.2.height`, `cabinets.2.depth`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.1.elements`, `cabinets.3.width`, `cabinets.3.height`, `cabinets.3.depth`, `cabinets.3.columns.0.root.elements`, `cabinets.4.width`, `cabinets.4.height`, `cabinets.4.depth`, `cabinets.4.columns.0.root.elements`, `cabinets.5.width`, `cabinets.5.height`, `cabinets.5.depth`, `cabinets.5.columns.0.root.elements`, `cabinets.6.width`, `cabinets.6.height`, `cabinets.6.depth`, `cabinets.6.columns.0.root.front.kind`, `cabinets.6.columns.0.root.elements`, `cabinets.7.width`, `cabinets.7.height`, `cabinets.7.depth`, `cabinets.7.columns.0.root.front.kind`, `cabinets.7.columns.0.root.elements`, `cabinets.8.width`, `cabinets.8.height`, `cabinets.8.depth`, `cabinets.8.columns.0.root.front.kind`, `cabinets.8.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.height`: expected 2279, got 2239
- `cabinets.0.depth`: expected 552, got 559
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
- `cabinets.1.height`: expected 2279, got 2239
- `cabinets.1.depth`: expected 552, got 559
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 694.3
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 694.3
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 694.4
- `cabinets.2.height`: expected 2279, got 2239
- `cabinets.2.depth`: expected 552, got 559
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1051
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 3
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1051
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.3.height`: expected 882, got 870
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 680
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 642
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 600
- `cabinets.6.depth`: expected 320, got 279
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 482
- `cabinets.7.width`: expected 600, got 680
- `cabinets.7.height`: expected 635, got 600
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.width`: expected 562, got 642
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 482
- `cabinets.8.height`: expected 635, got 600
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 482
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

