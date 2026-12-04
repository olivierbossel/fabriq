# Tasks

## 1. Intake pipeline

- [x] 1.1 `@timbr/ai` depends on `@timbr/engine`; `ProviderError` without a parameter property
- [x] 1.2 `intake.ts`: system and user prompt with the schema description, profile boards and answer format; answer extraction (design, notes, uncertain paths, ignored extras); engine validation with the profile (input issues and `dimensions_overflow`); repair loop with at most 2 repairs; progress, cancellation, provider errors
- [x] 1.3 Vitest with a fake transport: valid first answer; invalid then repaired; still invalid after the last attempt; non-JSON answer; extra fields such as price ignored; provider error; cancellation; schema snapshot and property coverage of the prompt
- [x] 1.4 Commit: `feat(ai): drawing intake pipeline with engine validation and repair loop`

## 2. Drawing files

- [x] 2.1 `pdfjs-dist` in the desktop app, loaded on demand; `lib/drawing-file.ts`: accepted types, image decode and downscale to 2000 px, PDF page count and page rendering
- [x] 2.2 Vitest for the size rule and file type detection
- [x] 2.3 Commit: `feat(desktop): load drawings from images and PDF pages`

## 3. Intake and review screens

- [x] 3.1 Read drawing button live in the project top bar; intake view in the Projects section; route check with translated reason and Open AI models
- [x] 3.2 Pick (file input, drop, PDF page choice), reading progress with attempt and cancel, failure state
- [x] 3.3 Review screen: scan viewer with zoom and pan, design editor on the proposal with guess marks, notes, engine elevation, parts/checks/price strip; Apply (confirmation when quotes exist), Create new project, Discard
- [x] 3.4 Translations in en, fr, de, it; DESIGN.md (guess mark, scan viewer, intake screen, Read drawing button)
- [x] 3.5 Verify in the browser preview with local `gemma3:12b` on a synthetic drawing: route reason, pick, progress, review, edit, apply with quotes, new project, discard; console clean; 849 and 960px
- [x] 3.6 Commit: `feat(desktop): read a drawing into a project with a review screen`

## 4. Benchmark

- [ ] 4.1 `bench/` workspace package: CLI `pnpm bench:intake`, drawing loading (images, PDF), scoring on resolved geometry and parts, Markdown and JSON report
- [ ] 4.2 Synthetic drawing generator and 3 seeded drawings (PNG and PDF) with expected designs; README with the folder convention, labelled synthetic
- [ ] 4.3 Vitest for the scoring
- [ ] 4.4 Run against local `gemma3:12b`; results in `bench/results/` and summarised in the README
- [ ] 4.5 Commit: `feat(bench): drawing intake benchmark with synthetic drawings`
