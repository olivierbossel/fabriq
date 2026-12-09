## Why

With the fronts open, a hinged door swings through the drawer pulled out next to it and its bar handle passes through the neighbouring parts. In a client render this looks broken. Present mode also opens every front or none, while a good picture usually shows one door and one drawer open.

## What Changes

- A pure resolver computes collision-free open poses for every moving front: hinged doors (single and double), flaps, lift-ups, drawers and pull-out shelves. Each front is modelled with its parts, its handle and its hinge pivot, as oriented boxes. The resolver checks them against the carcass, the closed fronts, the floor and, in Present mode, the walls, the ceiling and the room objects. It checks every step of the opening animation, not only the end pose.
- Real limits: hinge angle from the design (standard 110°, wide 165°), drawer and pull-out extension equal to the runner length.
- Order of resolution: first reduce a door or flap angle, down to 60°. Then shorten a drawer or pull-out, down to 40 % of its runner. If both still collide, close the front with the lower priority. Priority: the last front the user opened, then doors and flaps, then drawers, then a fixed order.
- The editor's 3D preview uses the resolved poses when it opens the fronts.
- In Present mode the Doors open switch becomes a **Fronts** control: Closed, Open or Custom. Custom lists the fronts by cabinet and column ("Door", "Drawer 1"…), each with its own switch, and fronts can also be toggled by clicking them in the scene.
- The open set is saved in `scene.json` (`furniture.openFronts`, default `null`), so older scenes and `.timbr` files open unchanged and renders reproduce the set. Path-traced and fast renders use the resolved poses.
- i18n in en, fr, de and it.

## Non-goals

- No physics engine and no continuous collision detection: the sweep is sampled in six steps, which is enough at furniture scale.
- No per-front opening angle chosen by the user.
- No keyboard shortcut yet: the Render step of `keyboard-first-layout` has no shortcut wiring to join (see design.md).

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `preview-3d`: the open fronts never collide with each other or with the furniture.
- `scene-rendering`: choose which fronts are open, saved with the scene; the open poses are collision-free in the room.

## Impact

- `apps/desktop/src/lib/editor/motion.ts` (design angles and runner lengths), new `lib/editor/open-fronts.ts` (resolver and front labels) with tests.
- `components/Preview3D.tsx`, `components/present/FurnitureModel.tsx`, `Viewport.tsx`, new `present/FrontsControl.tsx`, one line in `PresentWorkspace.tsx`.
- `lib/scene/room.ts`: the footprints of the room objects (obstacles).
- `packages/project-file/src/scene.ts`: `furniture.openFronts` (additive, defaults to `null`).
- `fast-check` added as a dev dependency of the desktop app (MIT).
