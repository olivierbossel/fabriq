## Context

`resolveOpenFronts` gives each moving front a collision-free pose; `motion.ts` gives its full motion (a turn about a hinge pivot or a slide). The editor's `Preview3D` already animated the fronts: one global progress, damped (λ 9 to open, 14 to close), applied to every front at once, so a door and its neighbouring drawer moved together and the inner drawers came out with their doors. Present (`FurnitureModel`) placed the fronts at their resolved pose with no motion; clicks in Custom toggled a front. Both canvases render on demand (`frameloop="demand"`). This change replaces the editor animation and adds the same one to Present.

## Decisions

### One parameter per front
- Each front has its opening `k` (0 closed, 1 its full hinge angle or runner length). The resolver now also returns `amounts` (k per front). A pose in between is `scaleMotion(full, k)`: a real turn or slide, so every intermediate pose is one the collision check understands.
- Stored openings are the same fraction, so a dragged door and a resolved door use one scale.

### Spring, not tween
- A critically damped spring per front (exact solution, stable for any dt): ease-out, no overshoot from rest, and a new target keeps the current speed, so interruptions never jump. ω = 7.43 / T, with T the time to 99.5 % of the travel: doors and flaps 0.45 s, drawers and pull-outs 0.36 s (the reviewer's range; tuned below). About 90 % of the travel is done at 0.52 T.
- A front never passes its target (snapped when it would cross) and stays between closed, its old target and its new one, so a pose is never beyond what the resolver checked.
- No bounce on drawers: a subtle overshoot would push a drawer front into the carcass when closing.

### Choreography (`planTransition`)
- Phases: 0 drawers and pull-outs going in, 1 doors and flaps (both ways), 2 drawers and pull-outs coming out. A phase starts when the last front of the previous one has run 60 % of its time (about 94 % of its travel): fluid, yet a door is past 100° before the drawer behind it starts, and a drawer is in before its door turns.
- Within a phase, fronts start 50 ms apart in list order (cabinet, column, from the top), at most 0.3 s in all. A single front starts at once.
- While waiting for its turn, a front keeps heading where it was going (no stop, no jump), then turns.
- `verifyPlan` simulates the plan at 60 steps a second and checks the moving fronts with `overlapAt` every other step. When two overlap, the later-starting one waits until the other has stopped (up to six rounds). Cheap: a few dozen checks of the open fronts' boxes.

### Live collision checks
- `frontScene` builds the still obstacles (parts, room, floor), each front's closed boxes and the covering doors once per design and room.
- `frontRange(scene, source, amounts)` walks from the front's opening up and down in 1° or 0.5 % steps until it meets a still part, the room or another front at its current pose: the drag range.
- The hinge turns about the door's outer edge, so a leaf open past 90° cuts 3–5 mm into the opening that a real cup hinge swings clear of. Between a drawer and the door in front of it, live checks allow 6 mm per side (`COVER_TOLERANCE`); otherwise an inner drawer could never be dragged out from behind its open door. The resolver keeps its own tolerance.

### Drag (`front-drag.ts`)
- On press, the hit point is taken back to the front's closed frame. While dragging, the opening chosen is the one that brings that point closest to the pointer on screen (96 samples of the range, then a golden-section refine), plus a small cost per step away from the current opening so an edge-on view does not flip. One formula for doors, flaps and slides, robust in any camera view, testable with a plain projection.
- A press on a front disables the camera controls (camera-controls cancels its own drag), restored on release. Past 4 px it is a drag: the front is set directly (no spring) and the range is computed once against the others' final poses. Released, the front stays: the list records it last, so it wins over the others. Under 4 px it is a click: open or shut.
- Still parts stop the press (so a press on the carcass never grabs a drawer behind it), as they stopped clicks.
- Editor: interactive only while Open fronts is on, since a click otherwise selects the piece to edit. The view keeps its list (`{source, amount}[]`) until Open is toggled again (or the Interior / Fronts tabs toggle it); it is not saved.
- Present: interactive in every mode; a click or drag switches to Custom from what is shown (`customBase`).

### Scene file
- `openFronts: (string | { source, amount })[] | null`: bare paths parse as `{ source, amount: 1 }`, so older scenes open unchanged; written back as entries. `null` is still all open. Order still sets priority.
- The resolver caps each front at its amount; status `open` means as asked, `limited` less. A design edit that makes a stored amount collide is re-resolved and marked as before.

### Renders and idle
- `render()` calls `settle()` first: every front jumps to its final pose and the groups are placed before the fast render or the path tracer's `setScene`, so no render can catch a front midway.
- During a render, the fronts are locked: the list, the mode, Open all / Close all, the O key and the scene clicks are disabled (a render already locks the camera). That matches the path tracer, which builds its scene once.
- `useFrontTransitions` steps the animator in `useFrame` and calls `invalidate` only while a front moves; idle, nothing renders.

### First frame and the base of a click
- Fronts seen for the first time (mount, a front added by a design edit) start at their asked pose (`FrontAnimator.seed`, during render): with rendering on demand, an `invalidate` from the first layout effect can be dropped, so the first frame drawn must already be right.
- A click or drag from "all open" starts from the fronts as shown (`shownEntries` of the resolved amounts), not from every front at 1: a front the resolver kept shut stays shut, one held ajar stays ajar, so shutting one door never makes another front open into the room it frees (motion review).
- Closing uses the same spring as opening (not a faster exit): fronts are physical objects and the choreography already shortens what the eye follows.

### Reduced motion
`prefers-reduced-motion` (followed live, `lib/use-reduced-motion.ts`) jumps every front to its end pose. There is no app-level motion setting.

### ⌘? dialog
The shortcut registry and dialog list keys only; pointer gestures are explained in the Fronts InfoTip instead. Not extended in this change.

### Licences
No new dependency.

## Risks

- Phases make Open all longer (doors, then drawers): about 0.45 × 0.6 + 0.36 s plus stagger, ≈ 0.9 s for the sample. Accepted for the sequence; the overlap keeps it fluid.
- The drag range uses the others' final poses: dragging during a transition may stop against where a front is going, not where it is.
