## 1. Inner drawers stand on spacers

- [x] 1.1 Tests first: engine test for fronts and boxes narrowed by the spacer behind single and double hinged doors, inset doors, flaps and no door; the protrusion floor
- [x] 1.2 `construction.drawer.innerSpacer` (profile, sample 16 mm); `normalize` spacer and narrower inner fronts; `deriveParts` and `layoutParts` narrower boxes
- [x] 1.3 Profile editor field and label in en/fr/de/it
- [x] 1.4 Commit: `feat(engine): stand inner drawers behind doors on hinge spacers`

## 2. The user's last action is never undone

- [x] 2.1 Fixture of the "Inner drawers" test project; tests first: the reported scene (click and drag), every front from every mode, a door set ajar before the drawer, a drawer beside asked last, refusal with the lifted cap restored, property test
- [x] 2.2 Resolver: firm last action, lifted door caps, firm doors turn less only while the drawer clears them
- [x] 2.3 Drags planned by the resolver (`requestFront`, `FrontAnimator.head`, `meetsOthers`); `frontRange` and `COVER_TOLERANCE` removed
- [x] 2.4 Refusal: no-go cursor, toast, "Can't open" row mark with InfoTip; i18n en/fr/de/it
- [x] 2.5 Headless captures before and after (click, drag, release), editor 3D view, refusal EN and FR dark at 960; washed-out frame investigated
- [x] 2.6 Commit: `fix(desktop): never undo the user's last front action`
