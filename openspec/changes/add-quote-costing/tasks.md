# Tasks

## 1. Costing

- [x] 1.1 Add money helpers (integer minor units, half-up rounding, rounding to step); verify with unit tests including 0.05 steps
- [x] 1.2 Implement board material lines (area + waste, whole-sheet charging, sheet count); verify with the 29.76 and whole-sheet scenarios
- [x] 1.3 Implement edge banding lines and machine time lines per machine kind; verify with the 11.16 and saw 8 min / 12.00 scenarios
- [x] 1.4 Implement hardware and fixed lines, traceability ids, and weight; verify with the two-cabinet (70) and 6.2 kg scenarios, and a test that total = sum of lines
- [x] 1.5 Commit: `feat(engine): traceable production cost lines and weight`

## 2. Pricing and quote snapshot

- [x] 2.1 Implement price computation (channel coefficient, conversion rate, VAT, rounding, VAT = gross − net) and errors for unknown market/channel; verify with the Swiss scenario (742.27 / 802.40 / 60.13)
- [x] 2.2 Implement `createQuote` returning the immutable snapshot, with no price and `requiresReview` for blocking designs; verify with snapshot and blocking-design tests
- [x] 2.3 Add property tests with fast-check (determinism, wider-is-not-cheaper, adding-a-shelf) over generated manufacturable cabinets; verify `pnpm --filter @craft/engine test` passes
- [x] 2.4 Document cost model, pricing and calibration caveat in `packages/engine/README.md`; verify the documented example runs as a test
- [x] 2.5 Commit: `feat(engine): market pricing and immutable quote snapshots`
