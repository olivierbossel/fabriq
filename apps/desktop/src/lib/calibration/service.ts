import {
  applyAdjustments, calibrateJobs, ENGINE_VERSION, gapMetrics, gapPairs, outlierFlags, parseProfile, suggestCalibration,
  type Adjustment, type CabinetType, type CalibrationJob, type CalibrationResult, type CalibrationSuggestions, type CompanyProfileInput, type CostCategory,
  type GapMetrics, type Measure,
} from "@timbr/engine";
import { defaultChannel } from "../evaluate";
import type { Job } from "../library/store";
import type { ProfileStore } from "../profiles";
import type { CalibrationRun, CalibrationRunInput, CalibrationStore, ProfileSource } from "./store";

/**
 * What the Calibration view does around the engine's pure functions: turn library jobs into calibration inputs, run
 * and store a calibration, filter a run, follow the error across runs, measure the effect of suggestions and put the
 * chosen ones into the profile draft.
 */

/** A library job as calibration prices it: in the market and channel it was reviewed in. */
export function calibrationJob(job: Job): CalibrationJob | null {
  if (!job.design) return null;
  return {
    id: job.id, title: job.title, date: job.date, tags: [...job.tags], design: job.design, currency: job.currency,
    actualCost: job.actualCost, actualPrice: job.actualPrice,
    ...(job.engine?.market ? { market: job.engine.market } : {}), ...(job.engine?.channel ? { channel: job.engine.channel } : {}),
  };
}

/** Re-prices the calibration set under a profile, in the same order (pure apart from `now`). */
export function priceRun(o: { source: ProfileSource; version: number; profile: CompanyProfileInput; jobs: readonly Job[]; now: Date }): CalibrationRunInput {
  const parsed = parseProfile(o.profile);
  const jobs = o.jobs.map(calibrationJob).filter((j): j is CalibrationJob => j !== null);
  return {
    profileSource: o.source, profileVersion: o.version, engineVersion: ENGINE_VERSION, profileId: parsed.id, profileName: parsed.name,
    profile: o.profile, jobs, results: calibrateJobs(jobs, parsed, { now: o.now, defaultChannel: defaultChannel(parsed) }),
  };
}

export async function runCalibration(store: CalibrationStore, o: Parameters<typeof priceRun>[0]): Promise<CalibrationRun> {
  return store.create(priceRun(o));
}

/* ---------- filters ---------- */

export interface RunFilter {
  tag: string | null;
  /** YYYY-MM-DD: jobs dated on or after it (undated jobs are left out). */
  since: string | null;
  type: CabinetType | null;
}

export const NO_FILTER: RunFilter = { tag: null, since: null, type: null };

export const matches = (r: CalibrationResult, f: RunFilter) =>
  (!f.tag || r.tags.includes(f.tag)) && (!f.since || (r.date !== "" && r.date >= f.since)) && (!f.type || r.cabinetType === f.type);

/** The results of a run that pass the filter, in the run's order. */
export const filtered = (run: Pick<CalibrationRun, "results">, f: RunFilter) => run.results.filter((r) => matches(r, f));

/** Tags of every job of the runs, sorted. */
export const runTags = (runs: readonly CalibrationRun[]) => [...new Set(runs.flatMap((r) => r.results.flatMap((x) => x.tags)))].sort();

/* ---------- rows, metrics, trend ---------- */

export interface GapRow {
  result: CalibrationResult;
  computed: number;
  actual: number;
  gap: number;
  pct: number;
  outlier: boolean;
}

/** The compared jobs of a measure, with their gap and outlier flag. */
export function gapRows(results: readonly CalibrationResult[], measure: Measure): GapRow[] {
  const pairs = gapPairs(results, measure);
  const flags = outlierFlags(pairs);
  return pairs.map((p, i) => ({
    result: results[p.index]!, computed: p.computed, actual: p.actual, gap: p.computed - p.actual, pct: (p.computed - p.actual) / p.actual, outlier: flags[i]!,
  }));
}

export const metricsOf = (results: readonly CalibrationResult[], measure: Measure): GapMetrics | null => gapMetrics(gapPairs(results, measure));

export interface TrendPoint {
  run: CalibrationRun;
  metrics: GapMetrics | null;
}

/** The error of every run under the same measure and filter, oldest first. */
export function trend(runs: readonly CalibrationRun[], measure: Measure, f: RunFilter): TrendPoint[] {
  return [...runs].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((run) => ({ run, metrics: metricsOf(filtered(run, f), measure) }));
}

/* ---------- suggestions ---------- */

export type MachineTarget = "time" | "rate";

/** A suggestion's key in the selection: `cost:machine`, `channel:pro`. */
export type SuggestionKey = `cost:${CostCategory}` | `channel:${string}`;

/** Suggestions for the filtered results, the channel coefficients fitted with the selected cost factors applied. */
export function suggestionsFor(results: readonly CalibrationResult[], selected: ReadonlySet<SuggestionKey>): CalibrationSuggestions {
  const all = suggestCalibration(results);
  const applied = all.cost.map((c) => c.category).filter((c) => selected.has(`cost:${c}`));
  return { ...all, channels: suggestCalibration(results, { applied }).channels };
}

/** The selected suggestions as profile adjustments. */
export function adjustmentsOf(s: CalibrationSuggestions, selected: ReadonlySet<SuggestionKey>, machine: MachineTarget): Adjustment[] {
  return [
    ...s.cost.filter((c) => selected.has(`cost:${c.category}`))
      .map((c): Adjustment => ({ kind: "cost", category: c.category, factor: c.factor, ...(c.category === "machine" ? { target: machine } : {}) })),
    ...s.channels.filter((c) => selected.has(`channel:${c.channel}`))
      .map((c): Adjustment => ({ kind: "channel", channel: c.channel, factor: c.proposed / c.coefficient })),
  ];
}

export interface Effect {
  before: Record<Measure, GapMetrics | null>;
  after: Record<Measure, GapMetrics | null>;
}

/** Measured effect: the run's filtered jobs re-priced with its profile plus the adjustments. */
export function effectOf(run: CalibrationRun, f: RunFilter, adjustments: readonly Adjustment[]): Effect {
  const results = filtered(run, f);
  const ids = new Set(results.map((r) => r.jobId));
  const jobs = run.jobs.filter((j) => ids.has(j.id));
  const profile = parseProfile(applyAdjustments(run.profile, adjustments));
  const after = calibrateJobs(jobs, profile, { now: run.createdAt, defaultChannel: defaultChannel(profile) });
  return {
    before: { cost: metricsOf(results, "cost"), price: metricsOf(results, "price") },
    after: { cost: metricsOf(after, "cost"), price: metricsOf(after, "price") },
  };
}

/** The profile the adjustments go into: the draft when there is one, else the latest published version. */
export async function draftBase(profiles: ProfileStore): Promise<{ profile: CompanyProfileInput; basedOn: number; draft: boolean }> {
  const draft = await profiles.getDraft();
  if (draft) return { profile: draft.profile, basedOn: draft.basedOn, draft: true };
  const current = await profiles.current();
  if (!current) throw new Error("no published profile");
  return { profile: current.profile, basedOn: current.version, draft: false };
}

/** Applies the adjustments to the draft (created from the latest version when there is none). Never publishes. */
export async function addToDraft(profiles: ProfileStore, adjustments: readonly Adjustment[]): Promise<{ basedOn: number; created: boolean }> {
  const base = await draftBase(profiles);
  await profiles.saveDraft(applyAdjustments(base.profile, adjustments), base.basedOn);
  return { basedOn: base.basedOn, created: !base.draft };
}
