# Drawing intake benchmark: Ollama · `gemma3:12b`

Run 2026-12-04T18:53:57.910Z · engine 0.1.0 · profile atelier-demo v1 · 3 drawings · tolerance max(5 mm, 1 %)

Examples: up to 2 of 5 past jobs from `bench/library`, picked by meaning with `bge-m3:latest` from the drawing's name.

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Parts list |
|---|---|---:|---:|---:|---:|---:|---|
| synthetic-sideboard | ok | 2 | 50.2 s | 16/22 (73 %) | 100 % | 54 % | 7/13 lines |
| synthetic-wall-unit | ok | 2 | 50.4 s | 4/31 (13 %) | 25 % | 5 % | 6/17 lines |
| synthetic-wardrobe | ok | 1 | 24.3 s | 4/20 (20 %) | 38 % | 8 % | 5/16 lines |
| **All** | 3/3 ok | 5 | 125 s | 24/73 (33 %) | 52 % | 20 % | 0/3 equal |

## synthetic-sideboard

Examples shown: Synthetic – white sideboard with drawers, Synthetic – oak sideboard, three doors

Model notes:
- The height includes the plinth.
- The drawing shows a front view and a side view. The side view confirms the depth.
- The 'clear widths between boards' are given, so I used them as column widths.

Wrong or missing fields:

- `cabinets.0.columns.0.sections.0.door`: expected left, got double
- `cabinets.0.columns.0.sections.0.shelves`: expected 1, got 0
- `cabinets.0.columns.1.sections.0.kind`: expected drawers, got open
- `cabinets.0.columns.1.sections.0.drawers`: expected 4, got —
- `cabinets.0.columns.2.sections.0.door`: expected right, got double
- `cabinets.0.columns.2.sections.0.shelves`: expected 1, got 0

## synthetic-wall-unit

Examples shown: none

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

Examples shown: Synthetic – hall wardrobe

Model notes:
- The 'clear height' of 690mm is the height of the door section. The drawers are below this.
- Assumed that the wardrobe has 3 drawers.
- The drawing does not specify the number of shelves, so I assumed none.
Marked uncertain: `cabinets.0.columns.0.sections.0.drawers`, `cabinets.0.columns.0.sections.1.shelves`

Wrong or missing fields:

- `cabinets.0.columns.length`: expected 2, got 1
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

