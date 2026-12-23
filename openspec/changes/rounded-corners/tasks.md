## 1. Engine and intake

- [x] 1.1 `Cabinet.corners`, `TopSpec.plan`, worktop `plan`, profile `construction.corners`; v1 `corners`, `planCorners`, worktop `plan`, migration, downgrade and path maps
- [x] 1.2 `corners.ts` (geometry, limits, strips, outlines) and the checks in `resolveCabinet` and the worktops
- [x] 1.3 Parts: shorter boards, blocks, shells, kerf-bent strips with bends, rounded backs and tops; not nested; joints at curves not drilled
- [x] 1.4 Layout outlines (front and plan), machining of strips (back groove, kerfs)
- [x] 1.5 Edits in `corner-edits.ts`; mirror, height, board removal
- [x] 1.6 Frozen 0.8 engine in `test/legacy-0.8/`, property and example tests (`test/corners.test.ts`); engine 0.9.0
- [x] 1.7 Intake: description, rules, repair hints; schema snapshot and prompt fixtures; message texts in en, fr, de, it

## 2. Desktop: drawing and files

- [x] 2.1 Mesh of non-convex outlines (3D, renders, thumbnails, STEP; there is no furniture glTF export)
- [x] 2.2 Elevation with outlines (the plan view is the 3D camera: no 2D plan pieces to change)
- [x] 2.3 Cut list "Shape" column, parts list and cutting plan notes; machining DXF of rounded outlines and kerfs

## 3. Editor

- [x] 3.1 Corner handles in the elevation (drag, snap, Alt, keys, Esc, undo)
- [x] 3.2 Corners section in the cabinet panel; plan corners in the Top and Worktop panels; Profile › Construction › Corners
- [x] 3.3 End-to-end test `e2e/tests/corners.spec.ts`, row in `e2e/README.md`, `docs/scope/editor-ux.md`, `DESIGN.md`
- [x] 3.4 Fronts follow the curve (`Front.followCurve`, default on): rounded leaves in parts, layout, 2D and DXF; "Follow the curve" in the door panel, "Follow / Unfollow curves" in the door menu; highlights clipped to the curves; blocked corners shown with their reason
- [x] 3.5 Square doors at any curve (overlay silent, inset warned); bottom curves on a plinth with the plinth boards and feet clear of them; niche outlines along the curve
- [x] 3.6 Hinges on the straight part of the hinge edge; the scene's bounds reach a cabinet's floor (feet counted)
