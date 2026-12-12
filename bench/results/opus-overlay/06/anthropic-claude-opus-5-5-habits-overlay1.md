# Drawing intake benchmark: Anthropic · `claude-opus-5-5`

Run 2026-12-12T00:20:42.184Z · engine 0.7.0 · profile atelier-demo v1 · 1 drawings · tolerance max(5 mm, 1 %) · 18547 in (8064 cached) / 8422 out tokens ≈ $0.22

| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |
|---|---|---:|---:|---:|---:|---:|---:|---|
| croquis-06 | ok | 2 | 77.6 s | 33/64 (52 %) | 22 % | 93 % | 6/6 | 0/52 lines |
| **All** | 1/1 ok | 2 | 78 s | 33/64 (52 %) | 22 % | 93 % | 6/6 (100 %) | 0/1 equal |

## croquis-06

Model notes:
- The low fronts are drawn down to the floor with no recessed band, so the low units have no plinth (base none). The previous reading added a plinth line that is not on the drawing.
- The upper left column now starts at x 0. Its own 68 left filler puts its carcass at 68, over the left low unit, and the niche at 668.
- The narrow full-height strips at both ends (about 94 mm on the sketch) are read as fillers 68/69 (3137 − 3×1000). They may instead be thicker end panels.
- Low units: height taken from the 500 habit family (the sketch suggests about 520). Each is read as one wide drawer with a top horizontal handle. It could also be a flap opening downwards.
- The central niche is drawn as a framed open box with perspective corners. Its depth is assumed equal to the columns. Adjustable shelves in the tall doors are assumed (3).
Marked uncertain: `cabinets.0.height`, `cabinets.1.height`, `cabinets.2.height`, `cabinets.0.depth`, `cabinets.1.depth`, `cabinets.2.depth`, `cabinets.3.depth`, `cabinets.4.depth`, `cabinets.5.depth`, `cabinets.0.fillers.left`, `cabinets.2.fillers.right`, `cabinets.3.fillers.left`, `cabinets.5.fillers.right`, `cabinets.0.base.kind`, `cabinets.1.base.kind`, `cabinets.2.base.kind`, `cabinets.0.columns.0.root`, `cabinets.1.columns.0.root`, `cabinets.2.columns.0.root`, `cabinets.3.columns.0.root.elements`, `cabinets.5.columns.0.root.elements`

Wrong or missing fields:

- `cabinets.0.height`: expected 392, got 500
- `cabinets.0.depth`: expected 559, got 579
- `cabinets.0.fillers.left`: expected 75, got 68
- `cabinets.0.columns.0.sections.0.height`: expected 274, got 462
- `cabinets.1.height`: expected 392, got 500
- `cabinets.1.depth`: expected 559, got 579
- `cabinets.1.columns.0.sections.0.height`: expected 274, got 462
- `cabinets.2.height`: expected 392, got 500
- `cabinets.2.depth`: expected 559, got 579
- `cabinets.2.columns.0.sections.0.height`: expected 274, got 462
- `cabinets.3.width`: expected 442, got 600
- `cabinets.3.height`: expected 1797, got 1689
- `cabinets.3.depth`: expected 559, got 579
- `cabinets.3.placement.z`: expected 392, got 500
- `cabinets.3.fillers.left`: expected 75, got 68
- `cabinets.3.columns.0.width`: expected 404, got 562
- `cabinets.3.columns.0.sections.0.height`: expected 1759, got 1651
- `cabinets.3.columns.0.sections.0.shelves`: expected 5, got 3
- `cabinets.4.width`: expected 2106, got 1800
- `cabinets.4.height`: expected 1797, got 1689
- `cabinets.4.depth`: expected 600, got 579
- `cabinets.4.placement.z`: expected 392, got 500
- `cabinets.4.columns.0.width`: expected 2068, got 1762
- `cabinets.4.columns.0.sections.0.height`: expected 1759, got 1651
- `cabinets.5.width`: expected 441, got 600
- `cabinets.5.height`: expected 1797, got 1689
- `cabinets.5.depth`: expected 559, got 579
- `cabinets.5.placement.z`: expected 392, got 500
- `cabinets.5.columns.0.width`: expected 403, got 562
- `cabinets.5.columns.0.sections.0.height`: expected 1759, got 1651
- `cabinets.5.columns.0.sections.0.shelves`: expected 5, got 3

