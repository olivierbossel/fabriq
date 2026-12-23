## Why

Workshops build consoles, benches and shelves whose top curves down into their sides, and tops and worktops with rounded corners. Today every Fabriq cabinet is a box with square corners: these jobs are drawn and worked out by hand, and a drawing with curves is read as square.

## What Changes

- **Rounded corners seen from the front**: `cabinet.corners` holds a curve per corner (`topLeft`, `topRight`, `bottomLeft`, `bottomRight`): its outside radius and how it is made, `block` (a solid block glued between the boards), `kerf` (the board bent with saw kerfs, so the boards are one flat piece) or `bent` (a bent plywood shell). A missing method takes the workshop's (`construction.corners`, block by default). Design version 2 without a version change; version 1 gets the same `corners`.
- **Rounded corners seen from above**: `top.plan` on a top lying on the sides, and `plan` on a worktop, round its corners (cut on the CNC). Version 1: `planCorners` and `worktop.plan`.
- **Parts**: the boards stop where a curve starts; a block per block corner (a bar as deep as the cabinet), a shell per bent corner, one flat piece per run of kerf-bent boards with its bends (where, how long, kerfs, spacing, depth). Blocks and shells are not nested on sheets. The back follows corners that are round inside. Joints at a curve are not drilled (info message).
- **Layout and machining**: every curved piece carries its outline (arcs sampled every 3°); kerf-bent pieces are machined flat with their back groove and kerfs.
- **Checks**: corners on a plinth, with an overhang, a slope, column sizes, a board taken out, boards of different thickness (kerf, bent), four kerf-bent corners, a radius out of range, and anything standing in a corner round inside are refused with coded blocking messages; a tight kerf bend is a warning.
- **Editor**: in the 2D elevation, a Figma-like handle inside each corner of the selected cabinet sets its radius by dragging; a Corners section in the cabinet panel sets radius and method; the Top and Worktop panels set the corners seen from above. Removing a board squares its corners; mirroring swaps them.
- **Outputs**: 3D, elevation, renders, PDFs and CAD files draw the curves; the cut list names the bends and the curved pieces.
- **Intake**: the drawing reading knows the corners and repairs the ones that cannot be built.
- Engine version 0.9.0. Designs without corners give exactly the same results as 0.8 (property tests against a frozen 0.8 engine).

## Non-goals

- Curves at any angle other than 90°, or along a board's edge (edge profiles).
- Rounded corners inside a cabinet (between uprights and shelves).
- Nesting of curved outlines (the cutting plan nests the blanks).

## Capabilities

### Modified Capabilities
- `furniture-design`, `parts-derivation`, `part-layout`, `machining`, `manufacturing-rules`, `drawing-intake`, `design-editor`, `preview-3d`, `cad-export`, `cutlist-export`.

## Impact

- `packages/engine`: `design.ts`, `design-v1.ts`, `migrate.ts`, `profile.ts`, new `corners.ts` and `corner-edits.ts`, `normalize.ts`, `engine.ts`, `derive.ts`, `parts.ts`, `edging.ts`, `grain.ts`, `layout.ts`, `machining.ts`, `nesting.ts`, `messages.ts`, `edit.ts`, `boards.ts`; `test/legacy-0.8/`, `test/corners.test.ts`.
- `packages/ai`: `intake.ts`, its schema snapshot and prompt fixtures.
- `apps/desktop`: mesh of non-convex outlines, elevation, CAD and machining exports, cut list, editor handles and panels, i18n.
