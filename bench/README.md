# Drawing intake benchmark

Measures how well an AI model reads drawings into a design (`DesignInput`), through the same pipeline as the app (`runIntake` in `@timbr/ai`: prompt, engine validation, repair loop) and the same image preparation (long side at most 2000 px, PDF page 1).

## Run

```
pnpm bench:intake --provider ollama --model gemma3:12b
pnpm bench:intake --provider anthropic --model <id>        # key in BENCH_API_KEY
pnpm bench:intake --provider lmstudio --model <id> --base-url http://10.0.0.5:1234/v1 --only synthetic-wardrobe
```

With examples from past jobs (as the app does when "Use similar past jobs as examples" is on):

```
pnpm bench:intake --provider ollama --model gemma3:12b --examples bench/library --embed-model bge-m3:latest
```

Options: `--provider` (one of the app's provider kinds), `--model`, `--base-url` (default: the kind's default), `--only <name>`, `--out <dir>` (default `bench/results`), `--repairs <n>` (default 2). The same values can come from `BENCH_PROVIDER`, `BENCH_MODEL`, `BENCH_BASE_URL`; cloud keys only from `BENCH_API_KEY`. The workshop profile is the sample Swiss workshop.

`--examples <dir>` shows the model up to two past jobs from `<dir>` (one JSON file per job: title, customer, tags, notes, design) before each drawing, picked from the drawing's name without `synthetic-` ("wall unit"), by meaning with `--embed-model <id>` (same provider; similarity ≥ 0.55) or else by shared words; nothing matches → no examples.

The report goes to `bench/results/<provider>-<model>.md` and `.json` (the JSON keeps every raw answer); with `--examples` the names end in `-examples`.

## Synthetic past jobs

**The five `bench/library/synthetic-*.json` jobs are invented, not real orders** (titles start with "Synthetic", tag `synthetic`, customers "Synthetic customer A…D"). They are deliberately different from the bench drawings (other sizes and layouts: a 1600 mm three-door sideboard, a 2000 mm sideboard with three drawers, a 1200 mm hall wardrobe, a bookcase, a TV lowboard), so an example can teach the answer format and typical structure but never gives the drawing's answer away. The app's browser preview was checked with the same five jobs.

## Synthetic actual costs and prices (calibration)

**Every actual cost and price in `bench/library/` and `bench/calibration/` is synthetic.** The ten `bench/calibration/synthetic-*.json` jobs (kitchen units, pantry, pedestal, wardrobe, vanity, media wall…) are invented like the five library jobs, and kept apart so the intake examples above do not change. `pnpm --filter @timbr/bench calibration:synthetic` (`src/calibration.ts`) writes their amounts from a deliberately different "true workshop": the sample profile with machine times × 1.25 and material × 1.10, priced on the pro channel with a coefficient of 1.7 instead of 1.8, plus seeded noise (± 2 % on cost; ± 2 % on price, then rounded to CHF 10). The amounts of the five library jobs changed accordingly (they were round invented prices before).

`test/calibration.test.ts` checks that the files match the generator and that calibration under the sample profile recovers the change. Measured: before, the engine is 9.9 % off on cost (mean absolute error, always below) and 4.6 % on price; the suggestions are material × 1.10, machine time × 1.21, hardware × 1.08 and pro 1.70; applied, the error falls to 0.8 % on cost and 1.4 % on price. Hardware is not in the true change: drawers bring both hardware and machine time, so with 15 jobs and 2 % noise the fit trades a little machine time for hardware. This is why the app asks for about two jobs per fitted factor and shows every suggestion's effect before it goes into the draft.

## Adding drawings

Put each drawing in `bench/drawings/`:

- `<name>.png`, `.jpg`, `.jpeg`, `.webp` or `.pdf` (page 1 is read);
- `<name>.expected.json`: the design the drawing describes, as a `DesignInput` (schema version 1). Give a column width or section height only where the drawing states it; the engine shares the rest, and scoring compares resolved sizes anyway.

Drawings without an expected design are skipped. The workshop's real drawings (10 to 20, with the parts lists actually produced) go here when they arrive; name them without `synthetic-`.

## Scoring

Both designs go through the engine; fields are compared on the **resolved** geometry, so an omitted width and the same width written out score the same.

- **Dimensions:** cabinet width, height, depth, every column width and section height, right within **max(5 mm, 1 %)**.
- **Structure:** cabinet, column and section counts; section kind; door type; drawer count; shelf count (exact).
- Fields under a column or section list whose count is wrong score as wrong.
- **Parts list:** equal when every line (role, board, length, width, quantity) matches; otherwise the number of expected lines found.
- A proposal the engine still rejects after the repairs scores nothing.

## Synthetic drawings

**The three `synthetic-*` drawings are computer-generated, not real scans.** `synthetic/generate.ts` draws each known design as a clean joinery drawing (front elevation with dimension chains, side view for the depth, title block) and renders it with headless Chrome: `synthetic-sideboard.png`, `synthetic-wardrobe.png`, `synthetic-wall-unit.pdf`. They test the harness and the pipeline; good scores on them say little about real, hand-drawn or photographed drawings.

```
node bench/synthetic/generate.ts          # CHROME=/path/to/chrome if Chrome is elsewhere
```

## Results so far

See `results/`. First run, local `gemma3:12b` on Ollama (Apple silicon), 3 synthetic drawings:

| Drawing | Result | Attempts | Time | Fields right | Dimensions | Structure | Parts list |
|---|---|---:|---:|---:|---:|---:|---|
| synthetic-sideboard | accepted | 2 | 37 s | 15/22 (68 %) | 100 % | 46 % | 7/13 lines |
| synthetic-wall-unit | accepted | 2 | 50 s | 4/31 (13 %) | 25 % | 5 % | 6/17 lines |
| synthetic-wardrobe | rejected after 3 | 3 | 49 s | 0/20 | — | — | — |
| **All** | 2/3 accepted | 7 | 136 s | **19/73 (26 %)** | 41 % | 16 % | 0/3 equal |

Honest reading:
- `gemma3:12b` reads the **outside dimensions** well (width, height, depth right on every accepted drawing) and the dimension chains when they are given.
- It gets the **structure** wrong: doors read as drawers, wrong drawer counts, a 3-column wall unit read as 2 columns, shelves behind doors missed. No parts list matched.
- It often writes the outside width into a column width; the engine rejects the overflow and the repair loop fixes it in one repair in most cases (wardrobe: not in this run).
- Repairs run at temperature 0.3, so runs vary: an earlier run of the same model on the same drawings gave 3/3 accepted and 16/73 fields (22 %). Before the repair hints were added, the model repeated its rejected answer word for word and 0/3 were accepted.
- About 40–50 s per drawing on this machine.

A 12B local model is not good enough to trust without review; the review screen is where these errors get caught. Larger local or cloud vision models should be run through this harness once the real drawings are in.

### With and without examples (2026-12-04)

Same model (`gemma3:12b`, Ollama), same three synthetic drawings, run once each way; examples picked by meaning with `bge-m3`:

| Run | Accepted | Attempts | Time | Fields right | Dimensions | Structure | Parts lists equal |
|---|---|---:|---:|---:|---:|---:|---|
| Without examples | 2/3 | 7 | 154 s | 12/73 (16 %) | 31 % | 7 % | 0/3 |
| With examples | 3/3 | 5 | 125 s | 24/73 (33 %) | 52 % | 20 % | 0/3 |

| Drawing | Examples shown | Without | With |
|---|---|---:|---:|
| synthetic-sideboard | white sideboard with drawers, oak sideboard | 8/22 | 16/22 |
| synthetic-wall-unit | none (no job scored ≥ 0.55 for "wall unit") | 4/31 | 4/31 |
| synthetic-wardrobe | hall wardrobe | rejected (0/20) | 4/20 |

Honest reading:
- One run each way, three synthetic drawings, temperature 0.3 on repairs: the spread between runs of the same setting is large (the sideboard alone scored 15/22 and 8/22 without examples in two runs). This is a hint, not a measurement.
- Where examples were shown, the answers were better formed: the wardrobe was accepted at the first attempt instead of failing three times, and the sideboard kept its outside dimensions. The structure is still mostly wrong (no parts list equal).
- The wall unit got no example and the same score, as expected.
- Examples cost prompt length (two design JSONs) but saved repairs here, so the run was faster overall.
- Real drawings and real past jobs are needed before turning the setting on by default; it stays off.
