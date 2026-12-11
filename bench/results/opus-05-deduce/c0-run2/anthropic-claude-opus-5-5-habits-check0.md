# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:46:33.977Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 2 | 65.8 s | 42/108 (39 %) | 6 % | 67 % | 6/10 | 0/84 lines |
| **All** | 1/1 ok | 2 | 66 s | 42/108 (39 %) | 6 % | 67 % | 6/10 (60 %) | 0/1 equal |

## croquis-05

Model notes:
- Run split into 7 equal modules over 4388 minus two 19 end panels; the left tall unit is two modules wide.
- Top fascia thickness not written: tall units taken as 2279 high (2379 minus 100), plinth included.
- Base and wall unit heights and all depths are workshop habits or defaults, not written.
- Wall unit handles are centred at the bottom: possibly lift-up flaps; described as single doors hinged left.
- Adjustable shelf counts are assumed; none are drawn behind the doors.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.8.height`, `cabinets.6.depth`, `cabinets.7.depth`, `cabinets.8.depth`, `cabinets.0.columns.0.root.elements`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`

Wrong or missing fields:

- `cabinets.0.width`: expected 1200, got 1243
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
- `cabinets.1.depth`: expected 552, got 570
- `cabinets.1.columns.0.width`: expected 562, got 583
- `cabinets.1.columns.0.sections.0.height`: expected 724, got 707.7
- `cabinets.1.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.1.columns.0.sections.1.height`: expected 743, got 707.7
- `cabinets.1.columns.0.sections.2.height`: expected 656, got 707.6
- `cabinets.1.columns.0.sections.2.shelves`: expected 1, got 0
- `cabinets.2.width`: expected 600, got 621
- `cabinets.2.depth`: expected 552, got 570
- `cabinets.2.columns.0.width`: expected 562, got 583
- `cabinets.2.columns.0.sections.0.height`: expected 1505, got 1071
- `cabinets.2.columns.0.sections.0.door`: expected right, got left
- `cabinets.2.columns.0.sections.0.shelves`: expected 0, got 4
- `cabinets.2.columns.0.sections.1.height`: expected 637, got 1071
- `cabinets.2.columns.0.sections.1.door`: expected right, got left
- `cabinets.2.columns.0.sections.1.shelves`: expected 1, got 0
- `cabinets.3.width`: expected 600, got 621
- `cabinets.3.height`: expected 882, got 812
- `cabinets.3.depth`: expected 552, got 559
- `cabinets.3.columns.0.width`: expected 562, got 583
- `cabinets.3.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.3.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.4.width`: expected 600, got 621
- `cabinets.4.height`: expected 882, got 812
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.width`: expected 562, got 583
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 694
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.width`: expected 600, got 621
- `cabinets.5.height`: expected 882, got 812
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.columns.0.width`: expected 562, got 583
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 694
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
- `cabinets.8.width`: expected 600, got 621
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.depth`: expected 320, got 279
- `cabinets.8.columns.0.width`: expected 562, got 583
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.columns.0.sections.0.door`: expected right, got left

