## Why

In Present, with a pair of doors over three inner drawers and drawers in the next column, the user opened an inner drawer by dragging it: it slid out, then slid back in when let go. A click did nothing. The reported scene had both leaves at about 90° (held there by the drawer beside them, half out) and the user's last action was silently undone.

Root causes, checked against the code and the exact layout:
- **Geometry.** The engine made inner drawer fronts as wide as the opening less 3 mm. The 3D view turns a leaf about its outer front edge, so a leaf at 90° or more reaches 11 mm (its 19 mm thickness less its 8 mm overlay) into the opening: the drawer front passed through the leaf on its way out at any angle, and the resolver only let it out with the leaves past about 95°, which the drawer beside them forbids. Real inner drawers stand on spacers for the hinges; ours did not. (The hypothesis that the bar handle faces the opening is wrong: at 90° the handle faces away, into the next column, which is why the leaf cannot pass 90° there.)
- **Two different checks.** The drag range allowed 6 mm of overlap between a drawer and the door in front of it (`COVER_TOLERANCE`); the resolver allows 0.5 mm. The drag let the drawer out, the release resolved it shut: snap-back.
- **The last action was not firm.** A leaf the user had set (or that "all open" left at 90°) was capped at that amount even when the user then asked for a drawer behind it, and in a conflict a higher-priority door gave way to a lower-priority drawer.

## What Changes

- **Engine:** inner drawers behind hinged doors stand on spacers: fronts and boxes are narrowed by `construction.drawer.innerSpacer` on each side (profile, default 16 mm), widened when the door's protrusion at 90° needs more; inset doors add their thickness. Editable in the profile's Drawers group.
- **Resolver:** the user's last action is firm. The fronts in its way give way (turn less, come in, or close), whatever their kind; the doors in front of a drawer asked for last open as far as their hinge allows (a cap set earlier is lifted, and restored if the drawer stays in anyway), and turn less for another front only while that drawer still clears them. Only a still obstacle (the carcass, a closed front, a wall, a room object) or its own door turning no further can limit it.
- **Drag:** planned by the resolver. Its range is the opening the resolver gives the front as the last action; while dragging, the fronts in its way move aside on their springs and the dragged front waits while one is still in its way; the release commits exactly what was planned. `frontRange` and `COVER_TOLERANCE` are gone.
- **Refusal:** a front asked open (click, drag, list switch) that cannot open at all, even with every other front out of its way, does not move: a no-go cursor, a toast with the reason ("The door in front of it can't open far enough." / "Something is in its way…") in four languages, and its row is marked "Can't open" with an InfoTip until the fronts change.
- Investigation: the washed-out frame of the earlier door-drag capture is a capture artefact (a Playwright screenshot taken during the screencast), not a rendering glitch.

## Non-goals

- No cup-hinge kinematics: a leaf still turns about its outer front edge (a pure rotation cannot clear both the opening and the neighbouring front; see design.md).
- No spacer parts in the cut list: the spacer is a fitting the workshop adds; only the drawer sizes change.
- No pre-emptive no-go cursor on hover for fronts that cannot open.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `parts-derivation`: inner drawers behind hinged doors keep clear of the hinges.
- `preview-3d`: the user's last action on a front is firm; drags planned by the resolver; refused fronts do not move.
- `scene-rendering`: refused fronts give feedback in Present (toast, row mark).

## Impact

- `packages/engine`: `profile.ts` (`drawer.innerSpacer`), `normalize.ts` (spacer, narrower inner fronts), `derive.ts` and `layout.ts` (narrower boxes), sample profile; test in `design-v2.test.ts`.
- `apps/desktop/src/lib/editor/open-fronts.ts` (firm last action, lifted caps, `requestFront`, `refusalOf`, `meetsOthers`), `front-transitions.ts` (`head`), `front-drag.ts`; `inner-drawers.fixture.ts` (the test project); tests.
- `components/three/useFrontTransitions.ts`, `Preview3D.tsx`, `present/Viewport.tsx`, `present/PresentWorkspace.tsx`, `present/FrontsControl.tsx`, `profile/sections.tsx`, `lib/profile-labels.ts`; i18n en/fr/de/it.
- No new dependency. No schema version change (the profile field has a default).
