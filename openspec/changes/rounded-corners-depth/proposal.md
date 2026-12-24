## Why

Rounded corners (`rounded-corners`) curve the four corners a cabinet shows from the front. Its depth stays square: a sideboard whose ends sweep round into its front, or a cabinet whose top rolls down over its doors, cannot be drawn. Only an overhanging top and a worktop can be round seen from above.

## What Changes

- **All twelve outer edges can be round.** `cabinet.planCorners` (`frontLeft`, `frontRight`, `backLeft`, `backRight`): seen from above, where a side meets the front or the back. `cabinet.sideCorners` (`topFront`, `topBack`, `bottomFront`, `bottomBack`): seen from the side, where the top or the bottom meets the front or the back. Each has a radius and a method (`block`, `kerf`, `bent`), as `corners`. No design version change. In version 1, where `planCorners` is the overhanging top's, the first is `verticalCorners`.
- **Everything follows the curve**: fronts and drawers start where it ends; a door or flap hinged there gets a post for its plates (`hinge_post`); handles, hinges, feet, plinth boards, shelves and their pins, the back and its groove, wall hangers, connectors and edge band keep to the straight parts. What cannot follow is a blocking message, never moved silently.
- **Handles stay on a door cut round at a curve**, holes included, also seen from the front.
- **Edge band** is counted along rounded edges, and not where a board is cut away behind a curve.
- **Editor**: the Corners panel (⇧K) has a Front / Top / Side switch, each view with a small drawing whose dots are dragged like those of the elevation.
- **Outputs**: 3D, elevation, renders, parts list, PDFs, DXF and CAD show the curves.
- **Intake** reads curves drawn in the top and side views.
- Engine 0.10.0. Designs without the new corners derive as with 0.9 (property tests against a frozen 0.9 engine), but for handles in a curve, the length of edge band round a curve, and three clashes now refused: a shelf whose pins would be in a curve, a divider only partly in one, and a door narrower than its curve.

## Non-goals

- Two curves of different views meeting at the same point (a piece of a sphere): refused with the reason `meets`.
- Bent doors and bent plinths. Edges softened by less than the board's thickness (edge profiles).
- The room plan and the worktop above keep their own outline: a worktop's corners are set on the worktop.

## Capabilities

### Modified Capabilities
- `furniture-design`, `parts-derivation`, `manufacturing-rules`, `design-editor`, `drawing-intake`.

## Impact

- `packages/engine`: new `depth-corners.ts`; `design.ts`, `design-v1.ts`, `migrate.ts`, `corners.ts`, `corner-edits.ts`, `normalize.ts`, `derive.ts`, `layout.ts`, `machining.ts`, `feet.ts`, `cost.ts`, `handle-place.ts`; `test/legacy-0.9/`, `test/depth-corners.test.ts`.
- `packages/ai`: `intake.ts`, its schema snapshot and prompt fixtures.
- `apps/desktop`: `CornerGrips.tsx`, `corner-grips.ts`, the Corners panel, elevation, 3D hardware, open fronts, objects, DXF contour, texts.
