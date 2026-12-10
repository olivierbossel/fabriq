# Tasks

Groups 1–3 do not depend on `multi-furniture`. Groups 4–7 start after `multi-furniture` is archived.

## 1. Engine: design diff and v1 paths

- [x] 1.1 `packages/engine/src/diff.ts`: `diffDesigns(a, b)` on v2 designs (cabinets by id, then index; columns and sections by index; changed, added and removed leaves), exported from `index.ts`; tests in `test/diff.test.ts` (same design → empty; drawer count change; column added; cabinet removed)
- [x] 1.2 `migrate.ts`: `downgradeDesignPath(path, design)`, the inverse of `migrateDesignPath`; round-trip tests against `migrateDesignPath` on the golden designs
- [x] 1.3 Commit: `feat(engine): design diff and version 1 paths`

## 2. AI: rework rounds

- [x] 2.1 `intake.ts`: pull the attempt, validation and repair loop into `askDesign`; existing `runIntake` tests pass unchanged
- [x] 2.2 `reworkText(current, feedback, pointed, locked, earlier)` and `runRework` (v1 shape with v1 paths, v2 fallback; locks written back and checked again; `conflicts`); tests with a fake transport: request content, lock kept and reported, non-JSON repaired, cancel, v2 fallback accepted
- [x] 2.3 Commit: `feat(ai): rework a drawing intake with feedback`

## 3. Drop routing with a fallback zone

- [x] 3.1 `dropped-files.ts`: `dropTarget` with an optional fallback (zone under the point, then fallback when it accepts, then the single-zone rule); tests for each order and for a DXF not accepted
- [x] 3.2 `use-file-drop.ts`: `fallback: { accept }` option; `hooks/use-global-drawing-drop.ts` (native fallback on `document.body`, HTML5 window listeners in the browser preview, `over` for the veil); `.timbr` still left to the window; unit test of the accept function
- [x] 3.3 Commit: `feat(desktop): route dropped drawings outside drop areas to a fallback`

## 4. Conversion session and record (after multi-furniture)

- [x] 4.1 `lib/conversion/session.ts`: reducer (open, reading, version from AI, edit version, open version, compare, point and unpoint, draft, discard, start over) with locks from `diffDesigns`; tests for each transition, including inherited locks and "based on an earlier version"
- [x] 4.2 `lib/conversion/record.ts`: zod schema v1, `toRecord(session, kept)`, `sessionFromRecord(record, drawing, currentDesign)` (adds an edit version when the design changed); tests, including an unknown schema → `null`
- [ ] 4.3 `lib/conversion/commit.ts`: add to a project as a new meuble, update a meuble, new project; source and record assets with `meubleId`; previous record replaced; assets removed on failure; tests with the in-memory store and `memoryAssetBlobs`
- [ ] 4.4 Commit: `feat(desktop): conversion sessions, records and commit to a project`

## 5. Conversion workspace and validate dialog

- [ ] 5.1 Move `Reading`, `Failed`, `Notes`, `FileFacts` and `NoModel` from `IntakeScreen.tsx` to `components/conversion/`
- [ ] 5.2 `ConversionProvider` + `ConversionWorkspace` layer in `App.tsx`: top bar (file, version chips ⌥←/⌥→, Compare C, Discard, Validate ⌘↵), drawing pane with the PDF page select, centre 3D/Front (V) with point mode (P, ⌥-click) and compare highlights with the list of changes, rail Rework (thread + composer ↵/⇧↵, progress, Cancel) and Values (`DesignEditor`, guesses, parts and checks); reading on open; `pickExamples` kept
- [ ] 5.3 `useGlobalDrawingDrop` mounted in `RestoredShell`, veil, the "Start over with <file>?" AlertDialog; Convert a drawing… (⌘⇧O) in the File menu (`menu.rs` item + i18n) and the palette
- [ ] 5.4 `ValidateDialog`: meuble name, Add to open project / another project (searchable `Command` list) / New project (name, customer) / Update <meuble>; commit, navigate to Design on the new meuble, toast
- [ ] 5.5 Keymap entries (no conflicts: the keymap conflict test passes) and the en/fr/de/it strings
- [ ] 5.6 Commit: `feat(desktop): drop a drawing anywhere to convert it in an interactive workspace`

## 6. Drawing step

- [ ] 6.1 `DrawingStep` rewritten: the meuble's drawing, a small front view, the record timeline, values to check, Edited since; Rework with AI (R), Replace drawing…, Open in Design; compact hint without a drawing; check in the app with a converted meuble and a hand-made one
- [ ] 6.2 Design step: marks from the kept version's to-check paths in `DesignEditor` (`guesses`) and the top-bar count; edit or confirm removes the mark and rewrites the record asset; test of the record update (`record.ts`: `withConfirmed`) and check in the app
- [ ] 6.3 Remove the `reading` state, `IntakeFrame`, the `intake` callback in `ProjectHost`, and `IntakeScreen.tsx`; typecheck and tests pass
- [ ] 6.4 Commit: `feat(desktop): Drawing step shows the meuble's drawing and conversion record; guesses stay marked in Design`

## 7. Docs and verification

- [ ] 7.1 DESIGN.md: Conversion workspace, Drop anywhere, the drop-area rule, the Project screen's Drawing step; ROADMAP `drop-intake` row
- [ ] 7.2 Manual checks from the plan in the desktop app (drop on welcome, each step and the overlay; PDF; text, pointed and hand-edit rounds; lock conflict; compare; validate into the open project, another project, a new project and as an update; Drawing step record after a `.timbr` round trip; no model); screenshots light/dark, EN/FR
- [ ] 7.3 Commit: `docs(desktop): drop-intake in DESIGN.md and the roadmap`
