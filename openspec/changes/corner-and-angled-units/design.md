## Context

`shaped-units` added the pieces' outlines (`PlacedPart.outline` across one axis), angled cuts on part lines (`cuts`), shaped solids in the 3D view, renders and CAD files, and the elevation's polygons. It shaped pieces in elevation only (outlines across y). Corner units and angled ends are shaped in plan: their outlines run across z, and the editor needs a top-down view to show and edit them.

## Goals / Non-Goals

**Goals:** L-shaped and blind corner units and angled end panels a workshop can cut, drill, price and show; designs without them unchanged to the part.

**Non-Goals:** see the proposal.

## Decisions

### Two optional fields, no schema version
`corner` and `end` are optional on a version 2 cabinet (and on version 1 for intake), so older designs parse unchanged and older apps show a straight unit. The cabinet's width and depth stay the main leg's; the L leg's width and depth are its own.

### L unit as two legs
An L unit resolves to two legs sharing a corner post: the main leg as today, the second leg turned 90° about the corner. Each leg has its own columns (the second leg's from `leg.columns`, default one). Parts are derived per leg, then the corner post, a shared bottom and top as two parts joined at the corner (a mitre is a non-goal: the workshop cuts one part long). This reuses the straight unit's derivation for each leg and keeps the parts list readable.

### Blind corner as a straight unit
A blind unit is a straight unit whose `blind` width (behind the neighbour) has no front: a blind panel and a filler on the visible side, a corner front with its hinge on the filler. No new geometry beyond the filler.

### Angled ends in plan
An angled end cuts the unit's side in plan at `angle` (15°–75° between the front and the end). The side becomes a part bevelled on its front and back edges (`cuts` at "edge"), the top, bottom and shelves next to it become trapezoids in plan (face cuts). Outlines run across z (`outline.along = "z"`), which `shaped-piece.ts` already extrudes. The door on the angled face is hinged on the end.

### Machining
Joints at non-right angles are not drilled (an info message, as for the sloped top). Corner hinges (170° or bi-fold) come from the profile's hardware; if the profile has none, a check asks for one.

### Plan view
A top-down drawing of the selected unit beside the elevation (a tab with Interior, Fronts and Back), shown only for corner and angled units: the carcass outline with its dimensions, grips for the leg's width and depth, the blind width, and the end angles. The L unit's elevation shows its two faces side by side, unfolded at the corner.

### Exclusions
A corner unit or an angled end with a sloped top or column sizes is refused with a blocking check (each pair would multiply the shapes without a clear use).

## Risks / Trade-offs

- **Two legs vs one solid**: two parts joined at the corner are what most workshops cut; a mitred top is left out.
- **Plan view scope**: one unit only; a room-scale kitchen plan is a separate change.
