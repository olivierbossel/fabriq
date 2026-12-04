# Drawing intake benchmark

Measures how well an AI model reads drawings into a design (`DesignInput`), through the same pipeline as the app (`runIntake` in `@timbr/ai`: prompt, engine validation, repair loop) and the same image preparation (long side at most 2000 px, PDF page 1).

## Run

```
pnpm bench:intake --provider ollama --model gemma3:12b
pnpm bench:intake --provider anthropic --model <id>        # key in BENCH_API_KEY
pnpm bench:intake --provider lmstudio --model <id> --base-url http://10.0.0.5:1234/v1 --only synthetic-wardrobe
```

Options: `--provider` (one of the app's provider kinds), `--model`, `--base-url` (default: the kind's default), `--only <name>`, `--out <dir>` (default `bench/results`), `--repairs <n>` (default 2). The same values can come from `BENCH_PROVIDER`, `BENCH_MODEL`, `BENCH_BASE_URL`; cloud keys only from `BENCH_API_KEY`. The workshop profile is the sample Swiss workshop.

The report goes to `bench/results/<provider>-<model>.md` and `.json` (the JSON keeps every raw answer).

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
