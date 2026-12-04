/**
 * Drawing intake benchmark.
 *
 *   pnpm bench:intake --provider ollama --model gemma3:12b [--base-url URL] [--only NAME] [--out DIR] [--repairs N]
 *
 * Or with env vars: BENCH_PROVIDER, BENCH_MODEL, BENCH_BASE_URL, BENCH_API_KEY (cloud providers).
 * Runs the intake pipeline on every bench/drawings/<name>.(png|jpg|jpeg|webp|pdf) that has a <name>.expected.json,
 * scores each proposal, and writes <out>/<provider>-<model>.md and .json.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { KINDS, PROVIDER_KINDS, runIntake, type HttpRequest, type IntakeResult, type ProviderConfig, type ProviderKind, type Transport } from "@timbr/ai";
import { ENGINE_VERSION, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import { DRAWING_EXT, loadDrawing } from "./load.ts";
import { score, type Score } from "./score.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const { values } = parseArgs({
  options: {
    provider: { type: "string" },
    model: { type: "string" },
    "base-url": { type: "string" },
    only: { type: "string" },
    out: { type: "string" },
    repairs: { type: "string" },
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

interface Row {
  name: string;
  file: string;
  status: IntakeResult["status"];
  attempts: number;
  seconds: number;
  error?: string;
  problems?: string[];
  notes?: string[];
  uncertain?: string[];
  score: Score;
  proposal: DesignInput | null;
  answers: string[];
}

const dir = join(root, "drawings");
const files = readdirSync(dir).filter((f) => DRAWING_EXT.test(f)).sort();
const cases = files
  .map((file) => ({ file, name: file.replace(DRAWING_EXT, "") }))
  .filter((c) => existsSync(join(dir, `${c.name}.expected.json`)))
  .filter((c) => !values.only || c.name === values.only);
if (cases.length === 0) {
  console.error(`No drawing with an expected design in ${dir}`);
  process.exit(1);
}

const profile = sampleSwissWorkshop;
const rows: Row[] = [];
for (const c of cases) {
  const expected = JSON.parse(readFileSync(join(dir, `${c.name}.expected.json`), "utf8")) as DesignInput;
  const { image, width, height } = await loadDrawing(join(dir, c.file));
  process.stdout.write(`${c.name} (${width}×${height}) … `);
  const started = Date.now();
  const r = await runIntake({
    transport, provider, model, image, profile,
    ...(values.repairs !== undefined ? { maxRepairs: Number(values.repairs) } : {}),
    onProgress: (p) => p.attempt > 1 && process.stdout.write(`repair ${p.attempt - 1} … `),
  });
  const proposal = r.status === "ok" ? (r.design as DesignInput) : null;
  const s = score(expected, proposal, profile);
  const row: Row = {
    name: c.name, file: c.file, status: r.status, attempts: r.attempts.length, seconds: Math.round((Date.now() - started) / 100) / 10,
    score: s, proposal, answers: r.attempts.map((a) => a.text),
  };
  if (r.status === "ok") Object.assign(row, { notes: r.notes, uncertain: r.uncertain });
  if (r.status === "invalid") row.problems = r.problems.map((p) => `${p.path} · ${p.code} · ${p.message}`);
  if (r.status === "provider_error") row.error = r.error;
  rows.push(row);
  console.log(`${r.status}, ${s.correct}/${s.total} fields, parts ${s.partsEqual ? "equal" : `${s.partLines.matched}/${s.partLines.expected} lines`}, ${row.seconds} s`);
}

const pct = (a: number, b: number) => (b === 0 ? "—" : `${Math.round((a / b) * 100)} %`);
const sum = (f: (r: Row) => number) => rows.reduce((t, r) => t + f(r), 0);
const total = { correct: sum((r) => r.score.correct), total: sum((r) => r.score.total) };
const dims = { correct: sum((r) => r.score.dimensions.correct), total: sum((r) => r.score.dimensions.total) };
const struct = { correct: sum((r) => r.score.structure.correct), total: sum((r) => r.score.structure.total) };
const date = new Date().toISOString();

const md = [
  `# Drawing intake benchmark: ${KINDS[kind].name} · \`${model}\``,
  "",
  `Run ${date} · engine ${ENGINE_VERSION} · profile ${profile.id} v${profile.version} · ${rows.length} drawings · tolerance max(5 mm, 1 %)`,
  "",
  "| Drawing | Result | Attempts | Time | Fields | Dimensions | Structure | Parts list |",
  "|---|---|---:|---:|---:|---:|---:|---|",
  ...rows.map((r) => `| ${r.name} | ${r.status} | ${r.attempts} | ${r.seconds} s | ${r.score.correct}/${r.score.total} (${pct(r.score.correct, r.score.total)}) | ${pct(r.score.dimensions.correct, r.score.dimensions.total)} | ${pct(r.score.structure.correct, r.score.structure.total)} | ${r.score.partsEqual ? "equal" : `${r.score.partLines.matched}/${r.score.partLines.expected} lines`} |`),
  `| **All** | ${rows.filter((r) => r.status === "ok").length}/${rows.length} ok | ${sum((r) => r.attempts)} | ${Math.round(sum((r) => r.seconds))} s | ${total.correct}/${total.total} (${pct(total.correct, total.total)}) | ${pct(dims.correct, dims.total)} | ${pct(struct.correct, struct.total)} | ${rows.filter((r) => r.score.partsEqual).length}/${rows.length} equal |`,
  "",
  ...rows.flatMap((r) => [
    `## ${r.name}`,
    "",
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

const outDir = resolve(values.out ?? join(root, "results"));
mkdirSync(outDir, { recursive: true });
const base = join(outDir, `${kind}-${model.replace(/[^a-z0-9.-]+/gi, "_")}`);
writeFileSync(`${base}.md`, md + "\n");
writeFileSync(`${base}.json`, JSON.stringify({ date, provider: kind, model, baseUrl, engineVersion: ENGINE_VERSION, profile: `${profile.id} v${profile.version}`, summary: { fields: total, dimensions: dims, structure: struct, partsEqual: rows.filter((r) => r.score.partsEqual).length, drawings: rows.length }, rows }, null, 2) + "\n");
console.log(`\nFields ${total.correct}/${total.total} (${pct(total.correct, total.total)}) · report ${base}.md`);
