# Design

## Context

`packages/engine` has draft zod schemas (`src/design.ts`, `src/profile.ts`) and no logic. The engine must run unchanged in three places: the desktop UI (instant feedback), a future server (authoritative quotes) and AI tools (validation loop). See proposal.md for motivation and the specs for the behaviour.

## Goals / Non-Goals

**Goals:**
- A pure, synchronous, dependency-light library: zod is the only runtime dependency.
- Results explainable down to each part, so that support staff and joiners can check them by hand.

**Non-Goals:**
- Geometry or 3D placement. A later change adds a `layout` (part positions) on top of the same derivation.
- A rule DSL or a rules engine. Rules are plain TypeScript functions for now.

## Decisions

- **Pipeline `normalize → layout → derive → rules`**, with each step a pure function:
  1. `normalize` validates with zod, checks profile references and resolves omitted widths and heights into an explicit, fully-sized cabinet ("resolved design").
  2. `derive` emits raw parts (one per physical piece, with a source path such as `c1/col2/sec0/door`).
  3. A final step merges identical parts into lines with quantities.
  4. `rules` run over the resolved design plus parts.

  Keeping the resolved design in the output lets the UI show the computed column widths and section heights.
- **Units:** mm as numbers, rounded to 0.1 mm at the `normalize` and `derive` boundaries, never in between. This prevents floating-point noise from breaking the merging of identical parts.
- **Part identity:** `cabinetId + role + dimensions + board + edges` is the merge key. Identifiers are assigned after sorting (cabinet, role order, then size), so the output is stable regardless of traversal order.
- **Rules as a list of functions** `(ctx) => Message[]`, each in its own small module, with codes in a single exported union type. *Alternative:* GoRules ZEN decision tables. Kept for pricing policy (later), because geometric rules need loops over parts that decision tables express poorly.
- **Validation errors versus messages.** A design or profile that is *invalid* (schema or reference errors) throws a typed `EngineInputError` with paths. A design that is valid but *not manufacturable* returns messages. The UI handles the two differently: form errors versus a warnings panel.
- **The sample profile** lives in `src/samples/swiss-workshop.ts`, with every number commented as a placeholder to calibrate. It is used by tests and the demo UI.

## Risks / Trade-offs

- [Construction standards vary more than the profile can express (for example, top over the sides instead of between them)] → Model the variants as enums in `construction` when a real workshop needs them. Golden tests per variant prevent regressions.
- [Merging by dimensions hides which section a part belongs to] → Keep the list of source paths on each merged line.
- [Simplified drawer box model (one generic system)] → The deductions are profile parameters. Brand-specific box tables (Blum Tandem, Hettich) come with a hardware-catalogue change.

## Open Questions

- Default edge banding of fixed shelves and uprights: front edge only (current assumption), or also the top edge of uprights when there is no top? To be confirmed with Loic's construction standards. It does not change the API.
