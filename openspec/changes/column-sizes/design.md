## Context

A cabinet (caisson) has one `width`, `height` and `depth`. Its columns have an optional clear `width` and a compartment tree. `resolveCabinet` gives every column the cabinet's inner height and depth. `deriveCabinet` builds the carcass:
- two full-height sides;
- a top and a bottom between them;
- uprights between top and bottom;
- one back (inset in grooves, overlay, or none).

`layoutParts` places those pieces. `machineParts` finds joints by geometry (an end meeting a face) and puts the back grooves into the sides, top and bottom. Stored builds keep their resolved cabinets, so layout and machining must still work on snapshots of older engines.

## Goals / Non-Goals

**Goals:**
- each column can have its own height and depth;
- a construction a workshop would build, with the parts, layout, machining and checks to match;
- old designs give identical parts, proved against a frozen copy of the old engine;
- editing by drag, typed values and keys;
- intake can describe it.

**Non-Goals:** see the proposal.

## Decisions

### Optional fields, no version bump
`Column.height` and `Column.depth` are optional. They are **outside** sizes, like the cabinet's: the height from the floor with the base included, and the depth from the carcass front to the back face. Omitted means the cabinet's size.
- *Why outside sizes, when a column's width is a clear size*: the width is clear because neighbouring columns share the boards between them. Height and depth are what the customer measures and what a sloping ceiling or a window sill limits. The editor shows them next to the cabinet's outside sizes.
- *Why no `schemaVersion` bump*: every version 2 design without the fields reads, parses and derives unchanged. An older app reading a newer design drops the unknown fields and builds full-size columns. The migration is the identity. Property tests prove it:
  - random version 2 designs (the version 1 grid migrated, plus random top, back, base, fillers and double-sided options, under four profiles) give exactly the parts, hardware, messages, layout and machining programs of a frozen copy of the engine before this change (`test/legacy-v2`);
  - writing every column's size as the cabinet's gives the same result;
  - snapshots without the new resolved fields lay out the same.
- Version 1 gets the same two optional fields (drawing intake answers in version 1). `migrateDesign` and `downgradeDesign` carry them. `migrateDesignPath` and `downgradeDesignPath` map `columns.<j>.height|depth`.
- The engine version goes from 0.5.0 to 0.6.0: new designs derive new parts, and resolved columns carry `height`, `depth`, `sideDepth` and `innerDepth`. The golden files differ only by these fields and the version.

### The cabinet is the envelope
A column is never larger than its cabinet. A larger one gives a blocking `column_exceeds_cabinet` and is built at the cabinet's size. The edit operations keep the cabinet as high and as deep as its tallest and deepest column:
- `setColumnSize(design, ref, axis, value)` clamps to the cabinet. When no column is left at the cabinet's size, it lowers the cabinet to the largest column. Columns of the cabinet's size keep no field of their own.
- `setCabinetSize(design, id, axis, value)` keeps the columns' own sizes. A column whose own size is no longer smaller than the cabinet's drops it.
- So changing one column never changes another column's real size.

### Runs of columns, step uprights
Neighbouring columns of the same height and depth form a run (`columnRuns` in `carcass.ts`).
- **One run**: the cabinet's construction, unchanged. The sources stay `top`, `bottom` and `back`.
- **Several runs**: each run is built like a cabinet of its own and shares the board between two runs:
  - Each run has its own top, bottom and back, between the boards left and right of it. Their sources are `<cabinet>/top<i>`, `/bottom<i>` and `/back<i>`, where `i` is the run's first column. They are as wide as the run's clear span, and the top and bottom are as deep as the run's sides.
  - A **step upright** sits between two runs. Its source is still `/upright<i>`, so selection, hinge plates, shelf pins and cut-outs keep working. It stands on the base, like a side, and the bottoms of both runs sit between it and the next board. It rises to the taller run's top. It is joined to both runs' tops and bottoms like a side. It is as deep as the deeper run's uprights, so it ends in front of the deeper back.
  - The back of the **deeper** run passes behind the step upright and covers its whole thickness. When both runs are **as deep**, the two backs meet in the middle of the step upright: this is how long cabinets split their back behind an upright. The back of the **shallower** run goes into a groove on the step upright's face (inset back) or butts against that face (overlay back).
  - The sides are as tall and deep as the first and last runs. Fillers are as tall as the column beside them. The rear plinth stands under the back of the shallowest column. The front plinth and the feet are unchanged.
- *Alternatives rejected*:
  - *One continuous top with a lower top board in the low column*: that is a niche with a fixed shelf, not a lower column.
  - *Grooves on both faces of a step upright between runs of equal depth*: they leave 3 mm of a 19 mm board.
  - *One bottom for all runs*: a shallower column would leave the bottom sticking out behind it.
  - *Separate caissons*: two boards side by side, which the user wants to avoid.
- Uprights inside a run are unchanged: between the run's top and bottom, as deep as the run's uprights.

### Machining
Joints are placed by geometry, so the run boards and the step uprights get their cams, bolts and dowels from the same `joint()` calls the counts use.
- Back grooves go into the sides (first and last runs' depth) and into each run's top and bottom.
- A step upright next to a strictly shallower run with an inset back gets one groove. It is on the face towards that run, at that run's back position. It runs from the upright's foot and stops at the top edge of that back. `grooveAlong` gained an optional face and end for this.
- The parts list counts this groove (`grooves: 1` on that upright). The property tests check that every piece's operations give the parts-list counts.

### Checks
- `column_exceeds_cabinet` (blocking, during resolution, path `<cabinet>/<column>`, params `axis`, `size` and `max`).
- `column_sizes_with_overhang` (blocking, path `<cabinet>/top`): an overhanging top (worktop) lies on the sides across the whole cabinet and cannot follow the steps. The columns are then built at the cabinet's size.
- `column_depth_step_too_small` (blocking, path `<cabinet>/upright<i>`, params `step` and `min`): with an inset back, the shallower back's groove must end in front of the step upright's rear edge. The depths must differ by at least the back's thickness plus half the groove clearance (3.5 mm in the sample profile). Equal depths are fine.
- Existing checks cover the rest per column: slides that fit a shallower column (`no_slide_fits`), sizes that overflow a lower column (`dimensions_overflow`), and part sizes.

### Limits from the profile
`columnSizeRange(design, ref, axis, profile)` gives `{ min, max }`, both rounded up to the next whole mm. `max` is the cabinet's size.
- `min` height: the base, the bottom and the top, plus a clear height. The clear height is the largest of two carcass boards, the machines' smallest part width, and the heights given to the column's rows with the boards between them.
- `min` depth: what the back takes, plus a clear depth. The clear depth is the largest of two carcass boards, the machines' smallest part width and, with drawers or pull-out shelves, the shortest slide plus its rear clearance.
- The inspector fields and the elevation drag use this range.

### Editor
- **Column inspector**: Height and Depth fields (outside sizes) under the clear width, with the range above. A "Full size" button and ⇧E give the column back the cabinet's size. The cabinet's Dimensions panel sets the cabinet's height and depth through `setCabinetSize`.
- **Elevation**:
  - `elevationGeometry` and `editorTargets` draw the carcass by runs: sides, tops, bottoms, step uprights from the base, and backs in the Back tab.
  - A selected column (or anything inside it) shows a grip on the column's top edge. Dragging it sets the column's height, with a live label. It snaps to the other columns' heights and to the cabinet's height, and stops at the range. Holding Alt drags freely.
  - Chevrons beside the grip nudge the height by 1 mm (⇧: 10 mm).
  - A column of its own height shows its height over its top edge. Double-clicking it lets the user type the value. A column of its own depth shows its depth under its top edge.
- **Depth is typed, not dragged**: the front elevation has no depth axis, and a depth drag in the 3D view would compete with the orbit. The inspector field (with ↑/↓ steps), ⇧D to reach it, and the label on the elevation are enough.
- **3D**: the 3D view draws the engine's part layout, so it shows the stepped caisson as built. The 3D selection outline of a column follows its own size.
- Copy stays short: "Height" and "Depth" labels, with an InfoTip on outside sizes.

### Keys
All of them work in the Design step, outside text fields:
- ⇧H selects the selection's column and focuses its Height field.
- ⇧D does the same for its Depth field.
- ⇧E gives the column the cabinet's height and depth.
- ⇧↑ / ⇧↓ raise or lower the column's top by 10 mm.

H, D and E keep their own actions (divide the height, door, equal widths). ⌥↑ / ⌥↓ are reserved (text editing), so the shifted arrows are used. The keymap conflict and reserved-key tests cover them. Each key is in the command palette and in its button's tooltip.

### Intake
`DESIGN_DESCRIPTION` documents `columns[].height` and `columns[].depth` as optional outside sizes, given only when a column is visibly lower or shallower. A rule says the cabinet's size is its tallest and deepest column's. `validateProposal` treats `column_exceeds_cabinet` as a reading problem, at path `cabinets.<i>.columns.<j>.height|depth`, with a repair hint. The JSON Schema snapshot is updated.

## Risks / Trade-offs

- **Exposed board ends**: at a step, the top end of a step upright shows above the lower column, unbanded, like the top ends of the sides already do. The parts list does not add edge banding there.
- **Gaps behind the backs**: behind an inset back, at a step, the deeper run's top and bottom stop at the step upright, which ends at the back. A strip the size of the board thickness by the inset from the rear stays open. It is invisible against a wall.
- **Lift-up clearance**: the check still measures against the cabinet's height, not the column's.
