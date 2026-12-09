## 1. Transitions, click and drag

- [x] 1.1 Scene file: `OpenFrontSchema`, `openFronts` entries, bare paths read as fully open (tests)
- [x] 1.2 Resolver: amount caps, `amounts`, `customBase`, `toggleFront` / `setFrontAmount` on entries, `frontScene`, `frontRange`, `overlapAt` (tests)
- [x] 1.3 `front-transitions.ts`: spring, `planTransition`, `verifyPlan`, `FrontAnimator` (ordering, stagger, interruption, reduced motion, settle; tests)
- [x] 1.4 `front-drag.ts`: pointer to opening for doors, flaps and slides, clamped to the range (tests)
- [x] 1.5 `useFrontTransitions`: animator in the frame loop (on demand), click and drag, camera off while held, cursors
- [x] 1.6 Editor 3D view: transitions replace the old damping; click and drag while Open fronts is on
- [x] 1.7 Present: transitions, click and drag in every mode, partly-open label, InfoTip in en/fr/de/it, renders settle first, fronts locked during a render
- [x] 1.8 Captures (editor and Present: open all, one inner drawer, close all, drag a door and a drawer), motion and finish reviews, fixes
- [x] 1.9 DESIGN.md Motion section
- [x] 1.10 Commit: `feat(desktop): animate fronts, click and drag them open`
