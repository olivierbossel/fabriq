# Tasks

## 1. Schemas and normalisation

- [x] 1.1 Finalise `design.ts` (schema version literal, door type required for door sections via refinement, drawer count required for drawer sections) and `profile.ts`; add JSON Schema export of the design; verify with unit tests for valid/invalid designs including the error path of a door section without door type
- [x] 1.2 Implement profile reference checks throwing `EngineInputError` naming the missing id; verify with a test using unknown board `B-404`
- [x] 1.3 Add the sample Swiss workshop profile with placeholder values; verify it validates in a test
- [x] 1.4 Implement `normalize` (equal sharing of omitted widths/heights, 0.1 mm rounding, remainder on the last element, `dimensions_overflow`); verify with the 1000 mm / 3 columns / 19 mm scenario and an overflow test
- [x] 1.5 Commit: `feat(engine): furniture design and company profile schemas with normalisation`

## 2. Parts derivation

- [x] 2.1 Derive carcass parts (sides, top, bottom, uprights, fixed shelves, back per back type, plinth/feet) with edge banding and operation counts; verify with the 600×800×560 plinth scenario and one test per back type
- [x] 2.2 Derive adjustable shelves, doors (single/double), drawer fronts and boxes with slide selection; verify with the door-size scenario (578×698) and the slide-selection scenario (500 mm)
- [x] 2.3 Derive the hardware list (hinge table, shelf pins, connectors, feet, handles, slides); verify with the 1700 mm door → 4 hinges scenario
- [x] 2.4 Merge identical parts with stable ordering and ids, keeping source paths; verify the 4-shelves → qty 4 scenario and a determinism test (derive twice, deep-equal)
- [x] 2.5 Expose `deriveParts(design, profile)` returning resolved design, parts, hardware, profile id/version, engine version; document the API in `packages/engine/README.md`; verify the README example runs as a test
- [ ] 2.6 Commit: `feat(engine): derive parts and hardware lists from design and construction standards`

## 3. Manufacturing rules

- [ ] 3.1 Implement message model (code union, level, params, cabinet/part refs) and the `manufacturable` flag; verify with a unit test
- [ ] 3.2 Implement limit rules (`part_exceeds_sheet` with grain-aware rotation, `part_exceeds_machine`, `part_too_small`, `invalid_dimension`); verify with the 2900 mm side scenario and a negative-width scenario
- [ ] 3.3 Implement construction rules (`shelf_span_exceeded`, `door_too_wide`, `door_too_tall`, `drawer_front_too_small`, `no_slide_fits`, `no_back_stability`); verify each with a dedicated scenario test
- [ ] 3.4 Add golden-file tests for 3 reference cabinets (bookcase, wardrobe with doors, chest of drawers) against the sample profile; verify `pnpm --filter @craft/engine test` passes
- [ ] 3.5 Commit: `feat(engine): manufacturing rules with levelled coded messages`
