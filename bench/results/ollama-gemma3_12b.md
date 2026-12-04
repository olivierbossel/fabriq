# Drawing intake benchmark: Ollama · `gemma3:12b`

Run 2026-12-04T18:51:44.432Z · engine 0.1.0 · profile atelier-demo v1 · 3 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Parts list |
|---|---|---:|---:|---:|---:|---:|---|
| synthetic-sideboard | ok | 2 | 42.6 s | 8/22 (36 %) | 67 % | 15 % | 7/13 lines |
| synthetic-wall-unit | ok | 2 | 52.1 s | 4/31 (13 %) | 25 % | 5 % | 6/17 lines |
| synthetic-wardrobe | invalid | 3 | 58.8 s | 0/20 (0 %) | 0 % | 0 % | 0/16 lines |
| **All** | 2/3 ok | 7 | 154 s | 12/73 (16 %) | 31 % | 7 % | 0/3 equal |

## synthetic-sideboard

Model notes:
- Height includes the plinth.
- The drawing shows a side view with the depth.
- The 'clear widths between boards' are used for the column widths.
- Assumed two drawers per column.

Wrong or missing fields:

- `cabinets.0.columns.0.sections.length`: expected 1, got 2
- `cabinets.0.columns.0.sections.0.height`: expected 732, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.0.columns.1.sections.length`: expected 1, got 2
- `cabinets.0.columns.1.sections.0.height`: expected 732, got —
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.0.drawers`: expected 4, got —
- `cabinets.0.columns.2.sections.length`: expected 1, got 2
- `cabinets.0.columns.2.sections.0.height`: expected 732, got —
- `cabinets.0.columns.2.sections.0.kind`: expected door, got —
- `cabinets.0.columns.2.sections.0.door`: expected right, got —
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got —

## synthetic-wall-unit

Model notes:
- The drawing shows a single cabinet, split into two columns.
- The 'open' sections are assumed to be shelves.
- The base/plinth height is 80mm, included in the overall height.

Wrong or missing fields:

- `cabinets.0.columns.length`: expected 3, got 2
- `cabinets.0.columns.0.width`: expected 774.7, got —
- `cabinets.0.columns.0.sections.length`: expected 2, got —
- `cabinets.0.columns.0.sections.0.height`: expected 720, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected double, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got —
- `cabinets.0.columns.0.sections.1.height`: expected 1143, got —
- `cabinets.0.columns.0.sections.1.kind`: expected open, got —
- `cabinets.0.columns.0.sections.1.shelves`: expected 2, got —
- `cabinets.0.columns.1.width`: expected 774.7, got —
- `cabinets.0.columns.1.sections.length`: expected 2, got —
- `cabinets.0.columns.1.sections.0.height`: expected 720, got —
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.0.drawers`: expected 3, got —
- `cabinets.0.columns.1.sections.1.height`: expected 1143, got —
- `cabinets.0.columns.1.sections.1.kind`: expected open, got —
- `cabinets.0.columns.1.sections.1.shelves`: expected 2, got —
- `cabinets.0.columns.2.width`: expected 774.6, got —
- `cabinets.0.columns.2.sections.length`: expected 2, got —
- `cabinets.0.columns.2.sections.0.height`: expected 720, got —
- `cabinets.0.columns.2.sections.0.kind`: expected door, got —
- `cabinets.0.columns.2.sections.0.door`: expected double, got —
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got —
- `cabinets.0.columns.2.sections.1.height`: expected 1143, got —
- `cabinets.0.columns.2.sections.1.kind`: expected open, got —
- `cabinets.0.columns.2.sections.1.shelves`: expected 2, got —

## synthetic-wardrobe

Still rejected after 3 attempts:
- cabinets.0.columns · dimensions_overflow · the given widths do not fit: only 962 mm are available inside (boards subtracted); omit or reduce sizes

Wrong or missing fields:

- `cabinets.length`: expected 1, got —
- `cabinets.0.width`: expected 1000, got —
- `cabinets.0.height`: expected 2200, got —
- `cabinets.0.depth`: expected 600, got —
- `cabinets.0.columns.length`: expected 2, got —
- `cabinets.0.columns.0.width`: expected 471.5, got —
- `cabinets.0.columns.0.sections.length`: expected 1, got —
- `cabinets.0.columns.0.sections.0.height`: expected 2082, got —
- `cabinets.0.columns.0.sections.0.kind`: expected door, got —
- `cabinets.0.columns.0.sections.0.door`: expected left, got —
- `cabinets.0.columns.0.sections.0.shelves`: expected 4, got —
- `cabinets.0.columns.1.width`: expected 471.5, got —
- `cabinets.0.columns.1.sections.length`: expected 2, got —
- `cabinets.0.columns.1.sections.0.height`: expected 600, got —
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got —
- `cabinets.0.columns.1.sections.0.drawers`: expected 3, got —
- `cabinets.0.columns.1.sections.1.height`: expected 1463, got —
- `cabinets.0.columns.1.sections.1.kind`: expected door, got —
- `cabinets.0.columns.1.sections.1.door`: expected right, got —
- `cabinets.0.columns.1.sections.1.shelves`: expected 2, got —

