## Why

Opening and closing fronts jumps or moves all at once: in the editor every front damps from closed to fully open together (a door and the drawer beside it swing through each other on the way), and in Present the fronts snap to their new pose. The user asked for transitions when doors and drawers open or close, then for direct control: click a front to open or shut it, drag it to set how far it opens, to show the client how the furniture works and to keep a door ajar in the renders.

## What Changes

- Every front moves between its poses with a critically damped spring on its own opening (hinge angle or runner extension), never on matrices: doors and flaps about their hinge, drawers and pull-outs along their runners. Doors about 0.45 s, drawers 0.36 s, natural ease-out, no bounce.
- Choreography: drawers and pull-outs going in move first, then doors and flaps, then drawers and pull-outs coming out (a door opens before the drawers behind it; they go in before it closes). Fronts of one phase start 50 ms apart (at most 0.3 s in all). The plan is simulated against the collision check and a front that would pass through another waits until that one has stopped.
- A new target during a transition continues from the current pose and speed: no jumps. `prefers-reduced-motion` jumps to the end pose. Frames are asked for only while something moves.
- Click a front to open or shut it; press and drag to set how far it opens (a door follows the pointer about its hinge, a drawer along its runners, a flap about its edge), stopping against whatever is in its way given the other fronts' poses. A 4 px threshold separates a click from a drag; the camera does not orbit while a front is held; grab and grabbing cursors.
  - Editor 3D view: while Open fronts is on (a click on a front no longer selects it then); the view keeps its own choice until Open is toggled.
  - Present: in every mode (a click or drag switches to Custom from what is shown); not while a render runs.
- Scene file: `furniture.openFronts` stores `{ source, amount }` entries (0–1 of the full opening). Older bare paths read as fully open; `null` still means all open.
- Custom list: a front set partly open shows "45 % open". Open all, Close all and the O key animate from the current poses. The Fronts InfoTip explains click and drag in four languages.
- Renders (fast and path-traced) settle every front at its resolved pose before they start; fronts cannot be changed while a render runs (list, mode, O key, scene clicks).

## Non-goals

- No hover highlight or handles for dragging; no pointer-gesture rows in the ⌘? dialog (the shortcut registry lists keys only).
- The editor does not save its own open set (it never stored one).
- No physics: fronts do not push each other; a drag stops at the first obstacle.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `preview-3d`: animated, choreographed front transitions; click and drag fronts while open.
- `scene-rendering`: per-front open amounts in the scene, click and drag in Present, renders at the settled poses, fronts locked during a render.

## Impact

- `apps/desktop/src/lib/editor/front-transitions.ts` (new: spring, plan, animator), `front-drag.ts` (new: pointer to opening), `open-fronts.ts` (amount caps, `amounts`, `frontScene`, `frontRange`, `overlapAt`, entry helpers), tests.
- `apps/desktop/src/components/three/useFrontTransitions.ts` (new), `Preview3D.tsx`, `present/Viewport.tsx`, `present/FurnitureModel.tsx`, `present/PresentWorkspace.tsx`, `present/FrontsControl.tsx`, `Field.tsx` (Segmented `disabled`), `lib/use-reduced-motion.ts`.
- `packages/project-file/src/scene.ts`: `OpenFrontSchema`, `openFronts` entries with migration of bare paths (+ tests).
- i18n `present.{en,fr,de,it}.ts`; `apps/desktop/DESIGN.md` Motion section.
- No new dependency.
