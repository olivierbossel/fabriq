## Why

With the fronts open, the drawers behind a door (inner drawers) stay in and are missing from the Custom list: a user asked to open the "tiroirs" like the doors, all at once or one by one. Pull-out shelves behind a door could be listed but never came out on their own, since their closed door stopped them.

## What Changes

- Inner drawers become moving fronts: they slide out by their runner length in the editor 3D view, in Present and in both renders.
- Each drawer or pull-out knows the doors and flaps in front of it (those in its sliding path). Asked for alone, it opens those doors too, just above itself in priority; the list shows those doors as open "For drawer". Closing such a door by hand puts the drawers behind it back in.
- The resolver: a drawer that meets its own door comes out less or stays in; a door with a drawer out behind it does not open less, the other front gives way; a door opened only for drawers that all stayed in closes again. A drawer kept in by its door is marked "Door in the way".
- Custom list: "Inner drawer 1…n" under their column; Open all and the Open mode include them.
- In the scene, clicks on the carcass no longer reach a drawer behind it; a click on an inner drawer or a drawer toggles it.
- i18n en/fr/de/it.

## Non-goals

- Clothes rails (fixed, fold-down, pull-out) have no 3D model yet, so they do not move.
- No new hinge types or spacers: an overlay door beside overlay drawers still has to choose between its drawers and its neighbour's (the last opened wins; in Open, the inner drawers win).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `preview-3d`: inner drawers open with the fronts; doors stay open enough for them.
- `scene-rendering`: inner drawers and pull-outs in the Custom list, opening their doors, with their marks.

## Impact

- `apps/desktop/src/lib/editor/motion.ts`, `open-fronts.ts` (+ tests).
- `apps/desktop/src/components/present/FrontsControl.tsx`, `FurnitureModel.tsx`, `PresentWorkspace.tsx`.
- `apps/desktop/src/i18n/present.{en,fr,de,it}.ts`.
- Scene file unchanged: `furniture.openFronts` lists stay valid; `null` (Open) now also opens inner drawers.
