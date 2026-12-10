## Why

A caisson has one height and one depth today. Workshops often build units whose columns differ: a tall wardrobe column beside a lower chest of drawers, a shallow bookcase part beside a deep TV cabinet, a stepped wall unit under a sloping ceiling. Today they draw several caissons side by side, which doubles the boards between them and the cut list is wrong. Each column should have its own height and depth, built as one caisson with shared boards.

## What Changes

- **Design**: a column has an optional outside `height` (from the floor, base included) and `depth`, at most the caisson's. Omitted: the caisson's size. No schema version bump: designs without the fields read and derive exactly as before. Version 1 designs (drawing intake) get the same two optional fields, carried over by the migration and the downgrade.
- **Construction**: neighbouring columns of the same size form a run. One run is the caisson as today. With several runs, each run has its own top, bottom and back. The upright between two runs (a step upright) stands on the base and rises to the taller run's top. It is as deep as the deeper run's uprights. The deeper back passes behind it. A shallower run's back goes into a groove of the step upright (inset) or butts against it (overlay). Fronts stay aligned. Fillers are as tall as the column beside them. The rear plinth stands under the shallowest column.
- **Parts, layout and machining** follow the runs: tops, bottoms and backs per run (`top<i>`, `bottom<i>`, `back<i>`), joints of the step uprights like sides, back grooves per run, and a stopped groove on the step upright's face towards a shallower column.
- **Checks**: a column larger than its caisson (blocking), column sizes with an overhanging top (blocking), and a depth step too small for the back groove (blocking).
- **Limits**: the range of a column's height and depth from the profile (base, boards, machines, slides, back) and the caisson.
- **Editor**:
  - the column inspector gets Height and Depth fields;
  - in the elevation, the selected column has a grip on its top edge and nudge buttons;
  - the height and depth of columns of their own size are shown, and a double-click on a height lets the user type it;
  - the elevation, thumbnails, quote and client-sheet drawings and the 3D view show the stepped caisson.
- **Keys** (Design step): ⇧H column height, ⇧D column depth, ⇧E full size, ⇧↑ / ⇧↓ raise or lower the column's top by 10 mm.
- **Drawing intake**: the prompt describes a column's `height` and `depth`. A column larger than its caisson goes back to the model with a hint.

## Non-goals

- Columns taller or deeper than the caisson's envelope (the caisson is as high and deep as its tallest and deepest column).
- Columns raised off the floor, or columns standing back from the front (fronts stay aligned).
- Sloped or stepped tops inside one column, and L-shaped backs.
- An overhanging top (worktop) over columns of different sizes.
- Dragging a column's depth in the 3D view (the depth is typed, or nudged by keys in the field).

## Capabilities

### Modified Capabilities
- `furniture-design`: Cabinet structure. A column has an optional outside height and depth.
- `parts-derivation`: carcass by runs of columns of the same size.
- `part-layout`: placement of the run boards.
- `machining`: joints and back grooves of step uprights and run boards.
- `manufacturing-rules`: checks for column sizes.
- `design-editor`: column height and depth in the inspector and the elevation, with limits from the profile.
- `preview-3d`: stepped caissons in 3D.
- `drawing-intake`: column height and depth in the intake prompt.
- `keyboard-shortcuts`: column size shortcuts.

## Impact

- `packages/engine`:
  - `design.ts` and `design-v1.ts`: `Column.height` and `Column.depth`;
  - `migrate.ts`;
  - a new `carcass.ts` (`columnRuns`, `uprightOf`, `runBack`, `columnSize`);
  - `normalize.ts` (resolved columns get `height`, `depth`, `sideDepth` and `innerDepth`), `derive.ts`, `layout.ts`, `machining.ts`, `rules.ts`, `messages.ts`;
  - `limits.ts` (`columnSizeRange`) and `edit.ts` (`setColumnSize`, `setCabinetSize`; `addColumnAt` carries the size);
  - the engine version goes to 0.6.0;
  - the tests compare against a frozen copy of the engine before this change (`test/legacy-v2`), and the golden files gain the resolved column fields.
- `packages/ai`: `intake.ts` (prompt and rules, a repair hint for `column_exceeds_cabinet`), and the schema snapshot.
- `apps/desktop`:
  - `lib/elevation-geometry.ts`, `lib/editor/hits.ts`;
  - `components/editor/ElevationEditor.tsx`, `SidePanel.tsx`, `EditorWorkspace.tsx`;
  - the keymap, i18n (en, fr, de, it) and `DESIGN.md`.
- No storage migration: designs are JSON, and older apps drop the unknown fields.
