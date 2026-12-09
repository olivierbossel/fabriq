import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyAdjustments, createQuote, sampleSwissWorkshop, type Adjustment, type CalibrationJob, type DesignV1Input } from "@timbr/engine";

/**
 * SYNTHETIC actual costs and prices for calibration. They are not real orders: they come from a deliberately different
 * "true workshop" (the sample profile with the changes below) plus seeded noise, so the calibration view has a known
 * answer to recover. `node src/calibration.ts` writes them into the jobs of `bench/library/` and `bench/calibration/`.
 */

/** What the "true workshop" does differently from the sample profile. */
export const TRUE_WORKSHOP: Adjustment[] = [
  { kind: "cost", category: "machine", factor: 1.25 },
  { kind: "cost", category: "material", factor: 1.1 },
  { kind: "channel", channel: "pro", factor: 1.7 / 1.8 },
];
/** Noise on the actual cost (± share) and on the price charged (± share, then rounded to CHF 10). */
export const NOISE = { cost: 0.02, price: 0.02 };

export interface SyntheticJob {
  title: string;
  customer: string;
  date: string;
  currency: string;
  actualPrice?: number | null;
  actualCost?: number | null;
  tags: string[];
  notes: string;
  design: DesignV1Input;
}

export interface SyntheticFile {
  dir: string;
  file: string;
  job: SyntheticJob;
}

/** mulberry32: a small seeded generator, so the synthetic data is the same on every run. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from the file name: each job keeps its noise when jobs are added. */
const seedOf = (name: string) => [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);

/** The job with its synthetic actual cost and price (pro channel, Swiss market). */
export function withActuals(name: string, job: SyntheticJob): SyntheticJob {
  const truth = applyAdjustments(sampleSwissWorkshop, TRUE_WORKSHOP);
  const q = createQuote(job.design, truth, { market: "CH", channel: "pro", now: new Date(0) });
  if (!q.price) throw new Error(`${name}: the design cannot be priced`);
  const rnd = random(seedOf(name));
  const noise = (share: number) => 1 + (rnd() * 2 - 1) * share;
  return {
    ...job,
    actualCost: Math.round(q.totalCost * noise(NOISE.cost)),
    actualPrice: Math.round((q.price.net * noise(NOISE.price)) / 10) * 10,
  };
}

export function loadSynthetic(dirs: readonly string[]): SyntheticFile[] {
  return dirs.flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((file) => ({ dir, file, job: JSON.parse(readFileSync(join(dir, file), "utf8")) as SyntheticJob })));
}

/** The jobs as calibration takes them (reviewed in CHF on the pro channel). */
export function calibrationJobs(files: readonly SyntheticFile[]): CalibrationJob[] {
  return files.map(({ file, job }) => ({
    id: file, title: job.title, date: job.date, tags: job.tags, design: job.design, currency: job.currency,
    actualCost: job.actualCost ?? null, actualPrice: job.actualPrice ?? null, market: "CH", channel: "pro",
  }));
}

const json = (job: SyntheticJob) => {
  const { title, customer, date, currency, actualPrice, actualCost, tags, notes, design } = job;
  return `${JSON.stringify({ title, customer, date, currency, actualPrice, actualCost, tags, notes, design }, null, 2)}\n`;
};

/** Writes the actual amounts into every job file; returns the files that changed. */
export function writeActuals(dirs: readonly string[]): string[] {
  const changed: string[] = [];
  for (const { dir, file, job } of loadSynthetic(dirs)) {
    const text = json(withActuals(file, job));
    if (readFileSync(join(dir, file), "utf8") !== text) {
      writeFileSync(join(dir, file), text);
      changed.push(file);
    }
  }
  return changed;
}

export const SYNTHETIC_DIRS = [new URL("../library", import.meta.url).pathname, new URL("../calibration", import.meta.url).pathname];

if (import.meta.url === `file://${process.argv[1]}`) {
  const changed = writeActuals(SYNTHETIC_DIRS);
  console.log(changed.length ? `updated ${changed.join(", ")}` : "every job is up to date");
}
