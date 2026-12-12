/**
 * Drawing intake benchmark.
 *
 *   pnpm bench:intake --provider ollama --model gemma3:12b [--base-url URL] [--only NAME] [--out DIR] [--repairs N]
 *                     [--examples DIR [--embed-model ID]]
 *
 * Or with env vars: BENCH_PROVIDER, BENCH_MODEL, BENCH_BASE_URL, BENCH_API_KEY (cloud providers).
 * Runs the intake pipeline on every bench/drawings/<name>.(png|jpg|jpeg|webp|pdf) that has a <name>.expected.json,
 * scores each proposal, and writes <out>/<provider>-<model>.md and .json.
 * With --examples, up to two past jobs from DIR (JSON files, see bench/library/) are shown to the model as examples,
 * picked for each drawing by meaning with --embed-model (same provider) or else by shared words; the report names end
 * in `-examples`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { embed, KINDS, MAX_EXAMPLES, PROVIDER_KINDS, runIntake, type IntakeExample, type HttpRequest, type IntakeResult, type ProviderConfig, type ProviderKind, type Transport } from "@timbr/ai";
import { deriveParts, designFeatures, designSimilarity, ENGINE_VERSION, parseProfile, sampleSwissWorkshop, type Design, type AnyDesignInput, type DesignV1Input } from "@timbr/engine";
import { designSummary, exampleOf, jobText, loadLibrary, pickExamples, queryOf, similarities, type LibraryJob } from "./examples.ts";
import { DRAWING_EXT, drawOverlay, drawReading, loadDrawing } from "./load.ts";
import { score, type Score } from "./score.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const { values } = parseArgs({
  options: {
    provider: { type: "string" },
    model: { type: "string" },
    "base-url": { type: "string" },
    only: { type: "string" },
    match: { type: "string" },
    learn: { type: "string" },
    check: { type: "string" },
    overlay: { type: "boolean" },
    effort: { type: "string" },
    "design-examples": { type: "string" },
    out: { type: "string" },
    repairs: { type: "string" },
    examples: { type: "string" },
    "embed-model": { type: "string" },
  },
});

const kind = (values.provider ?? process.env.BENCH_PROVIDER ?? "") as ProviderKind;
const model = values.model ?? process.env.BENCH_MODEL ?? "";
if (!PROVIDER_KINDS.includes(kind) || !model) {
  console.error(`Usage: pnpm bench:intake --provider <${PROVIDER_KINDS.join("|")}> --model <id> [--base-url URL] [--only NAME] [--out DIR] [--repairs N]`);
  process.exit(2);
}
const baseUrl = values["base-url"] ?? process.env.BENCH_BASE_URL ?? KINDS[kind].defaultBaseUrl;
const apiKey = process.env.BENCH_API_KEY ?? "";
const provider: ProviderConfig = { id: "bench", kind, name: KINDS[kind].name, baseUrl, checks: {} };

/** Node fetch transport; the key comes from BENCH_API_KEY only. */
const transport: Transport = async (req: HttpRequest) => {
  const auth: Record<string, string> =
    !apiKey ? {} : req.auth === "bearer" ? { authorization: `Bearer ${apiKey}` } : req.auth === "x-api-key" ? { "x-api-key": apiKey } : req.auth === "x-goog-api-key" ? { "x-goog-api-key": apiKey } : {};
  const res = await fetch(req.url, { method: req.method, headers: { ...req.headers, ...auth }, body: req.body ?? null, signal: AbortSignal.timeout(600_000) });
  return { status: res.status, body: await res.text() };
};

const library: LibraryJob[] | null = values.examples ? loadLibrary(resolve(process.env.INIT_CWD ?? process.cwd(), values.examples)) : null;
const embedModel = values["embed-model"] ?? "";
/** Job vectors, computed once when an embedding model is given. */
const jobVectors = library && embedModel ? await embed(transport, provider, embedModel, library.map(jobText)) : null;

async function examplesFor(name: string): Promise<LibraryJob[]> {
  if (!library) return [];
  const query = queryOf(name);
  if (!jobVectors) return pickExamples(query, library);
  const [q] = await embed(transport, provider, embedModel, [query]);
  return pickExamples(query, library, similarities([q!, ...jobVectors]));
}

interface Tokens { input: number; output: number; cacheWritten: number; cacheRead: number }
/** API prices in dollars per million tokens, for the cost estimate (cache writes 1.25×, reads 0.1× input). */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-fable-5-2": { input: 8, output: 40 },
};
function dollars(t: Tokens): number | null {
  const p = PRICES[model];
  if (!p) return null;
  const plain = t.input - t.cacheWritten - t.cacheRead;
  return (plain * p.input + t.cacheWritten * p.input * 1.25 + t.cacheRead * p.input * 0.1 + t.output * p.output) / 1e6;
}
const tokensText = (t: Tokens) => {
  const d = dollars(t);
  return `${t.input} in (${t.cacheRead} cached) / ${t.output} out tokens${d === null ? "" : ` ≈ $${d.toFixed(2)}`}`;
};

interface Row {
  name: string;
  file: string;
  status: IntakeResult["status"];
  attempts: number;
  seconds: number;
  tokens: Tokens;
  error?: string;
  problems?: string[];
  notes?: string[];
  uncertain?: string[];
  score: Score;
  proposal: AnyDesignInput | null;
  answers: string[];
  examples?: string[];
  /** The furniture's outline in the drawing as the model gave it (overlay check). */
  frame?: number[];
}

const dir = join(root, "drawings");
const files = readdirSync(dir).filter((f) => DRAWING_EXT.test(f)).sort();
const cases = files
  .map((file) => ({ file, name: file.replace(DRAWING_EXT, "") }))
  .filter((c) => existsSync(join(dir, `${c.name}.expected.json`)))
  .filter((c) => !values.only || c.name === values.only)
  .filter((c) => !values.match || c.name.startsWith(values.match));
if (cases.length === 0) {
  console.error(`No drawing with an expected design in ${dir}`);
  process.exit(1);
}

const profile = sampleSwissWorkshop;
const outDir = resolve(values.out ?? join(root, "results"));
mkdirSync(outDir, { recursive: true });
const rows: Row[] = [];
for (const c of cases) {
  const expected = JSON.parse(readFileSync(join(dir, `${c.name}.expected.json`), "utf8")) as DesignV1Input;
  const { image, width, height } = await loadDrawing(join(dir, c.file));
  process.stdout.write(`${c.name} (${width}×${height}) … `);
  const picked = await examplesFor(c.name);
  if (library) process.stdout.write(`examples: ${picked.map((j) => j.title).join(", ") || "none"} … `);
  const started = Date.now();
  let overlays = 0;
  // Leave-one-out: habits come from the other drawings' expected designs, never from the one being read.
  const learned = values.learn && c.name.startsWith(values.learn) ? readdirSync(dir).filter((f) => f.endsWith(".expected.json") && f.startsWith(values.learn!) && f !== `${c.name}.expected.json`).sort().map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as DesignV1Input) : [];
  const read = (examples: IntakeExample[]) => runIntake({
    transport, provider, model, image, profile,
    ...(learned.length ? { habits: learned } : {}),
    ...(examples.length ? { examples } : {}),
    ...(values.overlay ? {
      checks: Number(values.check ?? 1),
      overlay: {
        width, height,
        draw: async (d: Design, frame: [number, number, number, number]) => {
          const img = await drawOverlay(image, deriveParts(d, profile).cabinets, parseProfile(profile).boards, frame);
          if (img) writeFileSync(join(outDir, `${c.name}-overlay-${++overlays}.png`), Buffer.from(img.base64, "base64"));
          return img;
        },
      },
    } : values.check ? { checks: Number(values.check), drawReading: (d: Design) => drawReading(deriveParts(d, profile).cabinets, parseProfile(profile).boards) } : {}),
    ...(values.repairs !== undefined ? { maxRepairs: Number(values.repairs) } : {}),
    ...(values.effort ? { effort: values.effort as "high" } : {}),
    onProgress: (p) => p.attempt > 1 && process.stdout.write(`repair ${p.attempt - 1} … `),
  });
  let r = await read(picked.map(exampleOf));
  // Two passes: the first reading picks the most similar other designs (leave-one-out), shown as examples to a second.
  const prefix = values["design-examples"];
  let byDesign: string[] | undefined;
  if (prefix && c.name.startsWith(prefix) && r.status === "ok") {
    const first = designFeatures(r.design);
    const others = readdirSync(dir).filter((f) => f.endsWith(".expected.json") && f.startsWith(prefix) && f !== `${c.name}.expected.json`).sort()
      .map((f) => ({ name: f.replace(".expected.json", ""), design: JSON.parse(readFileSync(join(dir, f), "utf8")) as DesignV1Input }))
      .map((o) => ({ ...o, score: designSimilarity(first, designFeatures(o.design)).score }))
      .sort((a, b) => b.score - a.score).slice(0, MAX_EXAMPLES);
    byDesign = others.map((o) => o.name);
    process.stdout.write(`pass 2 with ${byDesign.join(", ")} … `);
    const firstAttempts = r.attempts.length;
    const second = await read(others.map((o) => ({ description: `Past job ${o.name}: ${designSummary(o.design)}`, design: o.design })));
    r = second.status === "ok" ? { ...second, attempts: [...r.attempts.slice(0, firstAttempts), ...second.attempts] } : r;
  }
  const proposal = r.status === "ok" ? r.design : null;
  const s = score(expected, proposal, profile);
  const row: Row = {
    name: c.name, file: c.file, status: r.status, attempts: r.attempts.length, seconds: Math.round((Date.now() - started) / 100) / 10,
    tokens: r.attempts.reduce((t, a) => ({
      input: t.input + (a.usage?.input ?? 0), output: t.output + (a.usage?.output ?? 0),
      cacheWritten: t.cacheWritten + (a.usage?.cacheWritten ?? 0), cacheRead: t.cacheRead + (a.usage?.cacheRead ?? 0),
    }), { input: 0, output: 0, cacheWritten: 0, cacheRead: 0 }),
    score: s, proposal, answers: r.attempts.map((a) => a.text),
    ...(library ? { examples: picked.map((j) => j.title) } : {}),
    ...(byDesign ? { examples: byDesign } : {}),
  };
  if (r.status === "ok") Object.assign(row, { notes: r.notes, uncertain: r.uncertain, ...(r.frame ? { frame: r.frame } : {}) });
  if (r.status === "invalid") row.problems = r.problems.map((p) => `${p.path} · ${p.code} · ${p.message}`);
  if (r.status === "provider_error") row.error = r.error;
  rows.push(row);
  console.log(`${r.status}, ${s.correct}/${s.total} fields, layout ${s.layout.matched}/${s.layout.expected}, parts ${s.partsEqual ? "equal" : `${s.partLines.matched}/${s.partLines.expected} lines`}, ${row.seconds} s, ${tokensText(row.tokens)}`);
}

const pct = (a: number, b: number) => (b === 0 ? "—" : `${Math.round((a / b) * 100)} %`);
const sum = (f: (r: Row) => number) => rows.reduce((t, r) => t + f(r), 0);
const total = { correct: sum((r) => r.score.correct), total: sum((r) => r.score.total) };
const dims = { correct: sum((r) => r.score.dimensions.correct), total: sum((r) => r.score.dimensions.total) };
const struct = { correct: sum((r) => r.score.structure.correct), total: sum((r) => r.score.structure.total) };
const layout = { matched: sum((r) => r.score.layout.matched), expected: sum((r) => r.score.layout.expected) };
const tokens: Tokens = { input: sum((r) => r.tokens.input), output: sum((r) => r.tokens.output), cacheWritten: sum((r) => r.tokens.cacheWritten), cacheRead: sum((r) => r.tokens.cacheRead) };
const date = new Date().toISOString();

const md = [
  `# Drawing intake benchmark: ${KINDS[kind].name} · \`${model}\``,
  "",
  `Run ${date} · engine ${ENGINE_VERSION} · profile ${profile.id} v${profile.version} · ${rows.length} drawings · tolerance max(5 mm, 1 %) · ${tokensText(tokens)}`,
  ...(library ? [`Examples: up to 2 of ${library.length} past jobs from \`${values.examples}\`, picked ${embedModel ? `by meaning with \`${embedModel}\`` : "by shared words"} from the drawing's name.`, ""] : []),
  "",
  "| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Layout | Parts list |",
  "|---|---|---:|---:|---:|---:|---:|---:|---|",
  ...rows.map((r) => `| ${r.name} | ${r.status} | ${r.attempts} | ${r.seconds} s | ${r.score.correct}/${r.score.total} (${pct(r.score.correct, r.score.total)}) | ${pct(r.score.dimensions.correct, r.score.dimensions.total)} | ${pct(r.score.structure.correct, r.score.structure.total)} | ${r.score.layout.matched}/${r.score.layout.expected} | ${r.score.partsEqual ? "equal" : `${r.score.partLines.matched}/${r.score.partLines.expected} lines`} |`),
  `| **All** | ${rows.filter((r) => r.status === "ok").length}/${rows.length} ok | ${sum((r) => r.attempts)} | ${Math.round(sum((r) => r.seconds))} s | ${total.correct}/${total.total} (${pct(total.correct, total.total)}) | ${pct(dims.correct, dims.total)} | ${pct(struct.correct, struct.total)} | ${layout.matched}/${layout.expected} (${pct(layout.matched, layout.expected)}) | ${rows.filter((r) => r.score.partsEqual).length}/${rows.length} equal |`,
  "",
  ...rows.flatMap((r) => [
    `## ${r.name}`,
    "",
    r.examples ? `Examples shown: ${r.examples.join(", ") || "none"}` : "",
    r.error ? `Provider error: ${r.error}` : "",
    r.problems?.length ? `Still rejected after ${r.attempts} attempts:\n${r.problems.map((p) => `- ${p}`).join("\n")}` : "",
    r.notes?.length ? `Model notes:\n${r.notes.map((n) => `- ${n}`).join("\n")}` : "",
    r.uncertain?.length ? `Marked uncertain: ${r.uncertain.map((u) => `\`${u}\``).join(", ")}` : "",
    "",
    "Wrong or missing fields:",
    "",
    ...(r.score.fields.filter((f) => !f.ok).map((f) => `- \`${f.path}\`: expected ${f.expected}, got ${f.got ?? "—"}`)),
    r.score.fields.every((f) => f.ok) ? "- none" : "",
    "",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "")),
].join("\n");

const base = join(outDir, `${kind}-${model.replace(/[^a-z0-9.-]+/gi, "_")}${library ? "-examples" : ""}${values.learn ? "-habits" : ""}${values["design-examples"] ? "-design-examples" : ""}${values.overlay ? `-overlay${values.check ?? 1}` : values.check ? `-check${values.check}` : ""}`);
writeFileSync(`${base}.md`, md + "\n");
writeFileSync(`${base}.json`, JSON.stringify({ date, provider: kind, model, baseUrl, engineVersion: ENGINE_VERSION, profile: `${profile.id} v${profile.version}`, examples: library ? { dir: values.examples, jobs: library.length, embedModel: embedModel || null } : null, summary: { fields: total, layout, tokens, dollars: dollars(tokens), dimensions: dims, structure: struct, partsEqual: rows.filter((r) => r.score.partsEqual).length, drawings: rows.length }, rows }, null, 2) + "\n");
console.log(`\nFields ${total.correct}/${total.total} (${pct(total.correct, total.total)}) · layout ${layout.matched}/${layout.expected} (${pct(layout.matched, layout.expected)}) · ${tokensText(tokens)} · report ${base}.md`);
