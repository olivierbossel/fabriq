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

## Workshop sketches (`croquis-*`)

Eight real hand sketches from the workshop (`croquis-01` … `croquis-09`, no 07), each with the STEP model of the furniture that was actually built (in `assets/sample-drawings/`, not in git: 150 MB). `reference/croquis-*.panels.json` keeps the boards of each STEP model (group, position, size; x left to right, y front to back, z up, mm from the left, front, floor corner), read with Open CASCADE (`occt-import-js`).

The expected designs were written from those boards, with these conventions:

- One cabinet per carcass of the STEP model (`u_…` base units, `h_…` tall units, `o_…` wall units, `Corps …`). Cabinets on the floor first, then raised ones, each group left to right: scoring pairs cabinets by order.
- Width: outside the carcass sides. Height: floor to the top of the carcass (plinth included). Depth: the sides, fronts excluded.
- Fixed boards split sections; boards set back from the front edge count as adjustable shelves. Shelves behind doors are not visible on the sketches; they are expected anyway (the STEP is the truth), and show how far a reading can get.
- The hinge side is not in the STEP: it is taken from the handle on the sketch (handle on the right → hinged on the left).

The intake format now says, and the answer keys give: plinths and feet (`base`, with the plinth's setback), a cabinet's own top overhanging its sides (`overhang`), what is behind a door (`inside`: inner drawers under shelves, a partial upright), wall units and units standing on others (`placement`), fillers, fascias and handle direction. Inner drawers sit in a part of their own with a board above it, where the STEP model often has none.

What it still cannot say, so a reading cannot match the STEP model there:

| Sketch | Not expressible |
|---|---|
| 01 | Visible end panels (19) on both ends, which make 1838 out of 2 × 900; the worktop in the sketch's 900 (the STEP stops at 880); drawer fronts of 124, 251 and 366 instead of equal ones |
| 02 | The desk top is 38 mm (the engine's top is a carcass board); end panels on both sides of the tall unit |
| 03 | The open niche between the lower drawer unit and the wall unit is made of loose panels, not a carcass; end panels |
| 04 | The shelving is built from loose panels, with uprights that do not line up with the base units (described as one cabinet on them) |
| 05 | Fridge housing; end panels |
| 06 | The niche frame is 36 mm |
| 08 | The leftmost door has no carcass behind it; doors run 40 mm above the carcasses (to 1981) |
| 09 | End panels; the drawer above the door has no fixed board under it (the worktop over several units is now `worktop`) |

### Results on the sketches (2026-12-11)

`--learn croquis` learns the workshop's habits (`habitsText` in `@timbr/ai`) from the other sketches' expected designs, never from the one being read (leave-one-out). `--design-examples croquis` reads twice: the first reading picks the two most similar other designs (engine `designSimilarity`), shown as examples to the second. Fields are the strict 1:1 score; layout counts expected columns found in order, whatever the split into cabinets.

| Run (`results/…`) | Model | Prompt | Sketch fields | Sketch layout | Synthetic fields |
|---|---|---|---:|---:|---:|
| `baseline` | gpt-5-mini | before this work | 11/431 (3 %) | 9/42 | 73/73 |
| `r2-defaults` | gpt-5-mini | + how furniture is built, industry defaults | 50/431 (12 %) | 9/42 | 73/73 |
| `r3-habits` | gpt-5-mini | + learned habits | 53/431 (12 %) | 12/42 | 44/73 † |
| `r4-survey` | gpt-5-mini | + unit survey before the design | 77/431 (18 %) | 18/42 | 24/73 |
| `r5-design-examples` | gpt-5-mini | + examples picked by design | 6 sketches only: OpenAI retired gpt-5-mini during the run | | |
| `m54-r4` | gpt-5.4-mini | as r4 | 44/431 (10 %) | 13/42 | 14/73 |
| `m54-r5` | gpt-5.4-mini | as r5 | 37/431 (9 %) | 10/42 | 32/73 |
| `m55-r4` | gpt-5.5 | as r4 | 116/431 (27 %) | 19/42 | 22/53 ‡ |
| `opus-r4` | claude-opus-5-5 | as r4 | 130/431 (30 %) | 19/42 | 71/73 |
| `opus-clean/run1`, `run2` | claude-opus-5-5 | + sizes written or deduced (never measured), round modules with the rest in fillers, habit families (neutral prompt examples) | 147, 146/431 | 15, 18/42 | |
| `opus-stack` | claude-opus-5-5 | + stacked units (a line across the run with different fronts) | 154/431 | 24/42 | |
| `opus-fascia` | claude-opus-5-5 | + fascia default (100); stacked only when the line crosses the whole run; families never override written sizes | 158/431 | 21/42 | |
| `opus-high`, `opus-high-2` | claude-opus-5-5 | as opus-fascia, effort high | **165, 163/431 (38 %)** | 23, 23/42 | **71/73** |
| `opus-high-check` | claude-opus-5-5 | + one draw-and-compare check | 162/431 | 22/42 | |
| `claude-sonnet-5-5-high` (+`-croquis-2`) | claude-sonnet-5-5 | as opus-high | 169, 168/431 (39 %) | 26, 26/42 | 41/73 § |
| `claude-fable-5-2-high` | claude-fable-5-2 | as opus-high | 170/431 (39 %) | 26/42 | |
| `opus-wall` (+`-synthetic`) | claude-opus-5-5 | + wall units (placement), fillers, fascia and handle direction in the design; split heights from aligned lines | 187/461 ¶ (on the old 431: 180) | **29/42** | 71/73 |
| `opus-flaps-05` | claude-opus-5-5 | + doors opening up (lift-up flaps); front plinth under the fillers; sketch 05 only | 05: all five upper fronts read as lift-up flaps; base units 1+2 read as one 1200 double-door unit this time, which shifts the per-index score (60/136) | 5/10 | |
| `opus-ratios-03` | claude-opus-5-5 | + sizes without a written value estimated from the proportions (not equal shares); a tall empty area is free space, not a section; door handles high up at the bottom, low down at the top; sketch 03 only | 03: 13/51 (was 10/46): the low drawer unit is its own cabinet (630, key 441, the drawing ~520), nothing above it, the top units raised | 2/4 (was 1/4) | |
| `opus-overlay` (`--check 1 --overlay`) | claude-opus-5-5 | as opus-ratios-03, + one overlay check: the model gives the furniture's outline box in the drawing, the reading is drawn over the drawing in red in that box and shown back; sketches 03, 05, 06 | no change: before → after the check 16 → 16/51, 77 → 77/136, 33 → 33/64. The boxes are within 2 px of the drawn outline; the readings already followed the pencil, and the model kept them ("the red overlay follows the pencil unit by unit"). What is still wrong is not visible on the sketches (real sizes off the sketch's proportions). ≈ +50 % cost ($0.22 against $0.15 a sketch) | 2/4, 7/10, 6/6 (unchanged) | |
| `opus-desktop-02` | claude-opus-5-5 | + how a top lying on the sides shows in a front view (a band across the unit above its fronts); sketch 02 only | 02: 22/30; the desk's top over its two drawers read as a top lying on the sides, overhanging 20 at the front (key 21) | 3/3 | |

¶ From `opus-wall` on, the score also checks where a raised unit hangs (`placement.z`), fascias, fillers and horizontal handles, wherever the STEP model has them (30 more fields). On 05 the reading now matches the sketch's structure: wall units hung under the fascia, the tall column split at the wall units' underside, horizontal handles, the right fillers. The values it misses are not on the drawing: the wall units' 635 (it takes the learned 812), the fascia's 110 (default 100), 06's base height 392.

‖ From the next run on, the keys also give bases (plinth or feet and their height), a cabinet's overhanging top, what is behind doors (`inside`) and the units standing on others in 04 and 09: 501 fields on the sketches. The `opus-wall` answers (read before the prompt described these), re-scored on them: 199/501, layout 29/42; every new field missed but 04's shelving height (80 mm default plinths, no overhang, nothing behind the doors, 09's niche on the floor).

§ Sonnet split the synthetic wall unit (one 2400 carcass, 3 columns) into six stacked units; Opus reads both.

Cost of one run of the 8 sketches, from the tokens the API reports (the report now gives tokens and an estimate): Opus 5.5 high about $0.50–0.67 (≈ 43k input, 23k output tokens; $0.49 when the prompt cache is warm), Sonnet 5.5 $0.22–0.31, Fable 5.2 $1.47; the check round doubles it.

† In r3 the synthetic drawings were also given the sketches' habits (another workshop); `--learn` now applies only to drawings with its prefix. ‡ One provider error.

Honest reading:
- One run each: the spread between runs of the same setting is large. Trends, not measurements.
- The prompt changes did most of the work on one model (3 % → 18 %). Learned habits fixed depths (450 → 552–570) but not the structure. Examples picked by design helped when the picked job was really similar (croquis-01: 0 → 13/19) and hurt otherwise.
- The unit survey makes models split runs into units; on the synthetic sideboard (one carcass with three columns) gpt models now split too, so its strict score fell. Opus keeps it whole.
- Claude Opus 5.5 reads best and is the fastest of the strong models (9–35 s a sketch, gpt-5.5 20–105 s).
- Later runs (opus-clean on): runs of the same setting now differ by 1–2 fields, so differences of 5+ are real.
- High effort helps Opus (158 → 163–165) for about the same cost; intake now asks for it by default. Claude 5 models also get 16k tokens on top of the answer for thinking: a 05 reading used 5,300 output tokens, above the old 4,096 cap.
- The draw-and-compare check round does not pay: no gain, twice the cost and time.
- Sonnet 5.5 and Fable 5.2 match each other on the sketches (169/170) and beat Opus by a little, but Sonnet fails a clean generic drawing that Opus reads. Opus 5.5 at high effort stays the recommended model; Sonnet 5.5 is the cheap choice for drawings like this workshop's.
- What stays wrong is mostly not in the sketch (exact depths and widths not dimensioned, shelves behind doors) or not expressible yet (see the table above).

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
