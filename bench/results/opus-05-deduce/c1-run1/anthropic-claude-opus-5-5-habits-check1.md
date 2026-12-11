# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:45:27.872Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 3 | 105.7 s | 23/108 (21 %) | 0 % | 40 % | 8/10 | 0/84 lines |
| **All** | 1/1 ok | 3 | 106 s | 23/108 (21 %) | 0 % | 40 % | 8/10 (80 %) | 0/1 equal |

## croquis-05

Model notes:
- I checked the previous reading against the drawing and found nothing to correct, so it is given again unchanged.
- Only the overall sizes 4388 × 2379 are written. All widths come from sharing the run equally between 7 module widths, after taking away a 19 mm end panel or filler at each end.
- The two left tall doors have their handles side by side, so they read as a double-door pair. I described them as two units of 621 rather than one unit of 1242, which would be over 1200.
- The upper doors of the 3rd and 4th tall units and of the wall units have horizontal handles. They may be lift-up flaps; I described them as hinged doors.
- Heights are assumed, not written: tall units at 2379 minus a fascia of about 150, base units 812 from the workshop habit, wall units 720 from the default.
- The numbers of adjustable shelves behind doors are assumed.
Marked uncertain: `cabinets.0.width`, `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.7.height`, `cabinets.0.columns.0.root.elements`, `cabinets.2.columns.0.root.split.children.2.front.kind`, `cabinets.3.columns.0.root.split.children.1.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`, `cabinets.9.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.length`: expected 9, got 10
- `cabinets.0.width`: expected 1200, got 621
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
- `cabinets.1.columns.0.sections.length`: expected 3, got 1
- `cabinets.1.columns.0.sections.0.height`: expected 724, got —
- `cabinets.1.columns.0.sections.0.kind`: expected door, got —
- `cabinets.1.columns.0.sections.0.door`: expected left, got —
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.1.columns.0.sections.1.height`: expected 743, got —
- `cabinets.1.columns.0.sections.1.kind`: expected open, got —
- `cabinets.1.columns.0.sections.1.shelves`: expected 2, got —
- `cabinets.1.columns.0.sections.2.height`: expected 656, got —
- `cabinets.1.columns.0.sections.2.kind`: expected door, got —
- `cabinets.1.columns.0.sections.2.door`: expected left, got —
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got —
- `cabinets.2.width`: expected 600, got 621
- `cabinets.2.height`: expected 2279, got 2229
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.width`: expected 562, got 583
- `cabinets.2.columns.0.sections.length`: expected 2, got 3
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got —
- `cabinets.2.columns.0.sections.0.kind`: expected door, got —
- `cabinets.2.columns.0.sections.0.door`: expected right, got —
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got —
- `cabinets.2.columns.0.sections.1.height`: expected 637, got —
- `cabinets.2.columns.0.sections.1.kind`: expected door, got —
- `cabinets.2.columns.0.sections.1.door`: expected right, got —
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got —
- `cabinets.3.width`: expected 600, got 621
- `cabinets.3.height`: expected 882, got 2229
- `cabinets.3.depth`: expected 552, got 570
- `cabinets.3.columns.0.width`: expected 562, got 583
- `cabinets.3.columns.0.sections.length`: expected 1, got 2
- `cabinets.3.columns.0.sections.0.height`: expected 764, got —
- `cabinets.3.columns.0.sections.0.kind`: expected door, got —
- `cabinets.3.columns.0.sections.0.door`: expected left, got —
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got —
- `cabinets.4.width`: expected 600, got 621
- `cabinets.4.height`: expected 882, got 812
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 583
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.4.columns.0.sections.0.door`: expected right, got left
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.width`: expected 600, got 621
- `cabinets.5.height`: expected 882, got 812
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.columns.0.width`: expected 562, got 583
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.width`: expected 600, got 621
- `cabinets.6.height`: expected 635, got 812
- `cabinets.6.depth`: expected 320, got 559
- `cabinets.6.columns.0.width`: expected 562, got 583
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 694
- `cabinets.6.columns.0.sections.0.door`: expected left, got right
- `cabinets.7.width`: expected 600, got 621
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.depth`: expected 320, got 279
- `cabinets.7.columns.0.width`: expected 562, got 583
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.width`: expected 600, got 621
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.columns.0.width`: expected 562, got 583
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

