## Context

The report: in Present, a pair of doors over three inner drawers (column 1 of the "Inner drawers" test project, now `lib/editor/inner-drawers.fixture.ts`), both leaves open at about 90°, a drawer of column 2 half out. Dragging an inner drawer made it slide out, then back in at the release. Reproduced headless on that scene (`snapback/before-drag`): out while dragged, in at the release; a click did nothing.

Measured on the fixture (leaf 437.5 × 19 mm, hinge edges at x = 11 and 889, opening 19–881, inner fronts 22–878):
- A leaf at 90° occupies x 870–889 (right) and 11–30 (left): it reaches 11 mm into the opening, 8 mm over the drawer fronts. Between 90° and 110° the leaf's thick corner stays there, so the drawer front meets it early in its travel (10 % out) at every angle; at 110° the resolver only checks end poses and let it out.
- The bar handle faces away from the opening at 90° (box centre x = 906, in front of column 2). It is what hits the drawers of column 2 past 90°. The hypothesis "the handle sticks into the inner drawers' path" does not hold.
- The pivot is the leaf's outer front edge (confirmed).
- Drag range (`frontRange`) used a 6 mm tolerance between a drawer and the door in front of it; the resolver 0.5 mm. With the leaves at 90°, `frontRange` gave [0, 1], the release resolved to 0.
- The leaves were explicit entries at 0.818 (as shown); the drawer asked for after them could not lift that cap.

## Decisions

### 1. Spacers for inner drawers (engine)
- Real inner drawers behind doors run on spacers screwed to the sides, so that the box and front clear the hinge arms and the door's protrusion at 90°. The engine now does the same: `construction.drawer.innerSpacer` (profile, default 16 mm, sample 16 mm) on each side of an opening covered by a hinged door (single or pair). Fronts: `x = opening + spacer`, width `opening − 2 × spacer`. Boxes: width `opening − 2 × spacer − boxWidthDeduction`, centred. Flaps, panels and inner drawers with no door keep the 3 mm gap.
- The spacer is widened when the door would still reach the drawers: overlay leaf, protrusion = thickness − (carcass − gap) / 2; inset leaf, thickness + gap (its own thickness is always added to the profile's spacer). 1 mm kept clear. With the sample: 19 − 8 = 11 → 12 < 16, so 16.
- Stored on `ResolvedDrawers.spacer` (optional, only when > 0) and read by `deriveParts` and `layoutParts`; machining follows the placed parts. v1 designs have no inner drawers: the migration property test and the golden files are unchanged.
- Spacers are not cut-list parts: the workshop fits them (often offcuts or a bought strip). Left for a later change if asked.
- With 16 mm spacers, a leaf at 89° or more clears the inner drawers along their whole travel; the inner drawers and the drawers beside them can be out together (the old trade-off of `open-inner-drawers` §5 is gone).

### 2. Cup-hinge pivot: considered, not done
A pure rotation cannot model a cup hinge. With the pivot inside the leaf's thickness (to keep it out of the opening), its front corner swings past the hinge edge into the neighbouring front (2 × (thickness − offset) over a 3 mm gap); with the pivot behind the hinge edge, the back corner digs into the side. A real hinge also moves the leaf forward (four-bar linkage), which needs a translation in every pose function (`openPoint`, `poseOBB`, `motionAt`, the drag maths, the path tracer). The edge pivot's protrusion (thickness − overlay) is in the range of real hinges', and the spacers clear it, as in a real cabinet. Kept as is.

### 3. The user's last action is firm (resolver)
- The last entry of the list is the user's last action (click, drag, list switch). It and, when it is a drawer or pull-out, the doors in front of it are *firm*. In a conflict between a firm front and another, the other gives way: a door turns less, a drawer comes in, then it closes, whatever their kinds or ranks. A firm front is limited only by still obstacles (the carcass, closed fronts, walls, room objects, the floor), checked along its whole opening, or, for a drawer, by its own door turning no further.
- A door in front of a drawer asked for after it opens up to its hinge (its cap is lifted). If the drawer stays in anyway, the cap goes back to what the user set (one more pass, bounded by the number of doors).
- The firm doors of a firm drawer turn less for another front, step by step, but only down to the smallest opening the drawer still clears along its whole travel (computed once per resolve). So "drawer beside last" and "inner drawer last" both keep both out.
- Older rules stand for the other pairs (doors give way before drawers, a holding door does not turn less for a non-firm front). Open (`"all"`) has no last action: unchanged.
- Regression tests: the reported scene (leaves at 90°, drawer beside half out) for each inner drawer, click → 1 and drag at 0.15 / 0.4 / 0.73 / 1 → that amount; every front of the fixture from Custom-empty, Open, Open all and the shown list at 0.3 / 0.65 / 1 → that amount, no collision; a property test (80 random lists): the front asked last gets what it gets alone, and nothing collides.

### 4. Drags planned by the resolver
- `FrontInteraction.plan(source, k)` resolves the list the release would commit (`requestFront`: the base list with that front set to k, last). Present builds it from `customBase(placement, …)`, the editor from its own list: the same base their commit uses.
- At drag start the range is `[0, plan(source, 1)]` for that front. On each move: the opening under the pointer, `plan(source, k)`; the other fronts head for their planned openings at once on their springs (`FrontAnimator.head`, no choreography delay), the dragged front follows when `meetsOthers` (0.5 mm tolerance, the resolver's) finds nothing still in its way, re-tried every frame while it waits. The release commits `k`: the resolver gives back exactly what was shown, so nothing snaps.
- ~1 ms a resolve on the fixture (10 fronts), 2.7 ms for "all": fine per pointer move.

### 5. Refusal
- A click or switch that asks a front open, or a drag of a closed front whose range is 0, is checked with the plan first. When the plan keeps the front shut (`refusalOf`: "door" when its door cannot open far enough, else "blocked"), nothing is committed and nothing moves: the cursor turns `not-allowed` over that front until the pointer leaves it, and a toast names the front and the reason. In Present, its row in Custom shows "Can't open" (amber warning text, as the engine's warnings; destructive is reserved for alert dialogs) with an InfoTip until the fronts change.
- No shake: a shake that opens and shuts a closed front is the very motion the user complained about.
- Strings in en, fr, de, it (`present.room.cannotOpen`, `refused`, `refusedDoor`, `refusedBlocked`), French with a non-breaking space before the colon.

### 6. Washed-out frame in the door-drag capture
- The earlier `present-drag-door/video/f044` (~1600 ms) is a blend of two poses, the door both ajar and fully open, low contrast. It sits exactly where the capture script took a Playwright screenshot during the screencast (`…-released.png`).
- The Present preview has no accumulation and no exposure state to reset: a rasterised pass with GTAO (no temporal filtering) and a fixed grade; the pipeline is rebuilt only when the scene or camera object changes.
- Six new recordings of a door drag, three with the screenshot and three without: one grey frame (all 126) in a run with the screenshot, at the screenshot's time; none without. Frame bursts taken with screenshots (no video) of every scenario: luminance 113.3–113.8, no outlier frame (a frame far from both neighbours that are close to each other). Capture artefact; nothing to fix.

### Licences
No new dependency.

## Risks

- Inner drawers behind doors are 32 mm narrower than before in every design: their cut list and machining change. Intended (they could not open without it), noted in the roadmap.
- The firm rule changes Custom lists where the last front is a door or flap beside open drawers: those drawers now come in for it instead of the door opening less. That is what the user did last.
