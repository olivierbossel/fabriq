# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-11T17:53:28.967Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %)

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-05 | ok | 1 | 33.4 s | 60/108 (56 %) | 40 % | 69 % | 7/10 | 27/84 lines |
| **All** | 1/1 ok | 1 | 33 s | 60/108 (56 %) | 40 % | 69 % | 7/10 (70 %) | 0/1 equal |

## croquis-05

Model notes:
- Only the overall sizes 4388 × 2379 are written. The 4369 left after the end panel does not share into round sizes, so standard modules were used: 1200 + 4 × 600 for the floor run, and the 169 mm rest is placed in the right filler strip.
- The height of the tall units is not written. 2250 assumes a top fascia of about 129 mm; please check it, together with the plinth height.
- The base and wall unit heights are industry defaults (870 including the plinth, 720), because none are written.
- The left tall unit has the same door count either way, but it could also be two 600 units of one door each.
- The middle tall unit's open niche is read as 2 shelves, with fixed boards above and below the niche.
- The wall unit doors have centred horizontal handles, so their hinge side is guessed.
- The upper doors of the tall units are guessed as hinged left.
- Shelf counts behind the doors are assumed.
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.height`, `cabinets.4.height`, `cabinets.5.height`, `cabinets.6.height`, `cabinets.7.height`, `cabinets.8.height`, `cabinets.0.width`, `cabinets.0.columns.0.root.elements`, `cabinets.1.columns.0.root.split.children.2.front.kind`, `cabinets.2.columns.0.root.split.children.1.front.kind`, `cabinets.2.columns.0.root.split.children.0.elements`, `cabinets.6.columns.0.root.front.kind`, `cabinets.7.columns.0.root.front.kind`, `cabinets.8.columns.0.root.front.kind`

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
- `cabinets.4.height`: expected 882, got 870
- `cabinets.4.depth`: expected 552, got 559
- `cabinets.4.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.4.columns.0.sections.0.shelves`: expected 0, got 1
- `cabinets.5.height`: expected 882, got 870
- `cabinets.5.depth`: expected 552, got 559
- `cabinets.5.columns.0.sections.0.height`: expected 764, got 752
- `cabinets.5.columns.0.sections.0.shelves`: expected 2, got 1
- `cabinets.6.height`: expected 635, got 720
- `cabinets.6.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.7.height`: expected 635, got 720
- `cabinets.7.columns.0.sections.0.height`: expected 517, got 602
- `cabinets.8.height`: expected 635, got 720
- `cabinets.8.columns.0.sections.0.height`: expected 517, got 602

