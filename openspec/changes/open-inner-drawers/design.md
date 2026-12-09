## Context

`open-fronts` resolves collision-free poses for doors, flaps, drawers and pull-outs, keyed by part source. Inner drawers had no motion: `frontMotions` read fronts from the elevation, which does not draw inner drawers (their door is drawn instead).

## Decisions

1. **Inner drawers from the layout.** `frontMotions` adds every `drawer_front` part not yet moving (slide = drawer side length) — that is the inner drawers. `frontList` lists them as kind `inner`, sorted from the top in their column by the part's top.
2. **Covering doors from geometry, not from the tree.** `frontCovers` sweeps each slide's closed boxes along its full travel and keeps the turning fronts whose closed boxes it meets. Works for inner drawers, pull-outs behind a door and any later case, and agrees with the collision test by construction. `FrontInfo.behind` carries it.
3. **Auto-opening the doors.** The user asked for the drawer, so its doors open (preferred over a "Door closed" refusal). They are not stored in `openFronts`: the request stays what the user chose, and `resolveOpenFronts` adds the doors with the drawer's rank + 0.5. `ResolvedFronts.auto` lists them, the list shows them switched on with "For drawer" / "For pull-out". Switching such a door off (or clicking it) removes the drawers behind it from the list (`toggleFront(..., fronts)`), so it closes as asked.
4. **Resolver rules.**
   - A drawer that collides with its own covering door comes out less, then stays in (the door never closes on it).
   - A door with an open slide behind it ("holding") is not opened less in a conflict with another front; the other one gives way, or the lower-priority front closes as before.
   - After a round, an auto door whose drawers all stayed in is closed (another round). Rounds stay bounded: the closed set only grows.
   - `byDoor`: a requested slide that stays in while one of its doors is not fully open → "Door in the way".
5. **Open mode trade-off.** In the user's layout the right leaf needs ≥ 95° for the inner drawers (the leaf at 90° covers the drawer front's edge) and ≤ 90° for the overlay drawers beside it: both cannot be out. In Open, doors outrank drawers and a holding door does not give way, so inner drawers come out and the neighbouring drawers stay in. In Custom, the last opened wins.
6. **Picking.** R3F raycasts only objects with handlers; still parts had none, so a click on the carcass could reach a drawer behind it. Still parts (not glass) now stop the click when fronts are clickable. With the door open, the drawer front is the nearest hit.
7. **Compatibility.** `openFronts: null` means all, which now includes inner drawers; saved lists never named inner drawers, so they stay in. No schema change.
8. **Right side of the screenshot.** The resolver reported no intersection for the door beside the overlay drawers (door at 90°, its leaf within its own column); the overlap was a perspective effect. Checked again on headless screenshots.

## Risks

- More fronts make the resolver slower on large designs (pairs grow quadratically). Measured negligible on the sample and the property test.
