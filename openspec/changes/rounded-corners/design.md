## Context

The sloped top (`shaped-units`) brought the first non-rectangular pieces: `PlacedPart.outline`, a polygon extruded along one axis, with the box as its bounding box. Rounded corners reuse it: an arc is a polygon sampled every 3°.

## Decisions

### Model
- `Cabinet.corners?: Partial<Record<"topLeft" | "topRight" | "bottomLeft" | "bottomRight", { radius, method? }>>`. The radius is the outside radius (what a client measures). The method is `block`, `kerf` or `bent`; omitted, the profile's `construction.corners.method`.
- `TopSpec.plan` and the worktop's `plan`: radii per plan corner (`frontLeft`, `frontRight`, `backLeft`, `backRight`).
- No schema version bump: older apps drop the fields and show square corners.

### Geometry (`corners.ts`)
- A corner's centre is `radius` in from both outer faces. A top or bottom stops at `radius` from the side's outer face (instead of the side's thickness), a side at `radius` from the top's or bottom's outer face.
- Block: the section is the r × r square with its outer corner rounded and its inner corner rebated to the boards' inner faces, so the inside of the cabinet stays square.
- Bent shell: a quarter ring, radius r outside and r − t inside.
- Kerf: the loop bottom → left side → top → right side is walked; boards joined by kerf-bent corners form one strip, named after its top (else its bottom). Its flat length is the boards' straight parts plus π/2 · (r − t/2) per bend (the neutral axis). Kerfs: ⌈bend / spacing⌉ + 1 across the bend, `t − skin` deep.
- Plan corners: a rounded rectangle in the piece's frame (`Rounded`: `x0y0`, `xLy0`, `x0yW`, `xLyW`), turned with the grain.

### Limits
- A radius is at least the thickness of the two boards, and leaves the board across and the side at least the machines' shortest part (`minPartLength`, at least the thickness) of straight board.
- A plan radius is at most half the board's shorter side.

### Parts and machining
- Blocks (`corner_block`: length = depth, width = thickness = r, the profile's `blockBoardId` or the sides' board) and shells (`bent_corner`: length = the bend, width = depth) are listed but not nested.
- A block is square inside (rebated to the boards' inner faces) while the rebate's corner stays at least t/2 inside its round face (`blockSquareInside`: r − (r − t)·√2 ≥ t/2, about r ≤ 2.2 t). A larger block would be cut through there, so it is round inside too, t thick like the boards it joins (a solid ring cut from its r × r blank), and nothing may stand in its curve either (`roundInside`).
- Joints between two boards that meet in a curve, and every joint with a kerf-bent strip, are glued or fixed by hand (`corner_joints`, info). Machining skips them likewise; a strip is machined flat (`stripOperations`): its back groove along it and its kerfs across it (`kerf` grooves), so its counts match its line.
- The cabinet back follows corners round inside: radius r − t + groove depth in a groove, r nailed on.

### Checks
`corner_unsupported` with `with` = `overhang`, `no_top`, `slope`, `column_sizes`, `removed`, `thickness`, `closed`, `between` (plan corners on a top between the sides); `corner_radius` with its range; `corner_clash` for a shelf, upright, divider, drawers or back element in the square of a corner round inside; `kerf_radius_tight` (warning) under 4 × t inside. A refused corner stays square so the rest derives.

**Fronts follow the curve.** A door, flap or panel leaf that reaches a rounded corner gets that corner cut round (`ResolvedLeaf.corners`, part `rounded`, outline in layout and the elevation): an overlay leaf to the cabinet's outer radius less its distance from the corner, an inset leaf to the inner radius, only where the corner is round inside. `Front.followCurve: false` keeps it square: overlay without a word, inset at a corner round inside with the warning `front_in_curve`. Fronts are never a `corner_clash`.

**Plinth and feet.** Bottom corners may be round on a plinth (`corner_unsupported` no longer has `plinth`): the plinth front (alone or at the ends of its run, where no filler stands) and the rear board start `r` in from a rounded side (`bottomInset`), and feet (`plinthFeet`, `baseFeet` in feet.ts) stand at least `FOOT_INSET + r` from it. Hinges (`hingeClear`, `hingeCentres` with `clear`) are spread over the straight part of the hinge edge. Drawer fronts are not rounded (still a clash); hinges on a rounded edge are not checked.

### Edits (`corner-edits.ts`)
`cornerRadiusRange`, `setCorner` (clamped; 0 or null squares), `setPlanCorner` (one corner or all), `cornersWithout` (removing a board), `mirroredCorners`/`mirroredPlan`, `cornersFitHeight` (a lower cabinet).

### Editor
Figma's corner radius: a dot inside each corner of the selected cabinet in the elevation, `max(r, 10 px)` in along the diagonal; dragging along the diagonal sets the radius (live "R 60" label, snapping to 0, the thickness and the other corners' radii); Alt drags the corner on the other side too; Esc cancels; one undo step. The handle is a focusable button; arrow keys change the radius by 5 mm (Shift: 50 mm).

## Risks

- Kerf-bent strips can be longer than a sheet: the existing `part_exceeds_sheet` check says so.
- Holes in a kerf-bent strip (shelf pins of its side) are not in its program: they are drilled by hand once bent, and the joints message says so.
