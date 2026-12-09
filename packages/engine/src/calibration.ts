import type { CostCategory } from "./cost.ts";
import type { AnyDesignInput } from "./design.ts";
import { EngineInputError } from "./errors.ts";
import { parseProfile } from "./normalize.ts";
import {
  BoardSchema, HardwareSchema, MachineSchema, NestingSchema, PricingSchema,
  type CompanyProfile, type CompanyProfileInput, type Market,
} from "./profile.ts";
import { createQuote } from "./quote.ts";
import { designFeatures } from "./similarity.ts";

/**
 * Calibration: re-price past jobs with the engine, measure the gap with what they really cost and sold for, and
 * propose profile changes that would close it. Pure and deterministic: the same jobs and profile give the same
 * results, metrics and suggestions. Nothing here changes a profile by itself: `applyAdjustments` returns a new one.
 *
 * Sign convention: gap = computed − actual. A positive gap means the engine is above what really happened.
 */

export const COST_CATEGORIES = ["material", "edging", "machine", "hardware", "fixed"] as const satisfies readonly CostCategory[];
export type CategoryCosts = Record<CostCategory, number>;

/** Fewer jobs than this: results are shown with a warning that they are not reliable. */
export const RELIABLE_JOBS = 5;
/** Fewer jobs than this: no suggestion at all. */
export const MIN_FIT_JOBS = 3;

/** What the fronts of a design are: only open sections, doors, drawers, or doors and drawers. */
export type CabinetType = "open" | "doors" | "drawers" | "mixed";

export function cabinetType(design: AnyDesignInput): CabinetType {
  const f = designFeatures(design);
  if (f.doors > 0 && f.drawers > 0) return "mixed";
  if (f.drawers > 0) return "drawers";
  if (f.doors > 0) return "doors";
  return "open";
}

/** A past job as calibration prices it. Amounts are in `currency`; the actual price is net, excluding VAT. */
export interface CalibrationJob {
  id: string;
  title: string;
  /** YYYY-MM-DD or empty. */
  date: string;
  tags: string[];
  design: AnyDesignInput;
  currency: string;
  actualCost: number | null;
  actualPrice: number | null;
  /** Market and channel the job was priced in (from its review); missing or unknown ones are chosen as described below. */
  market?: string;
  channel?: string;
}

export type CalibrationStatus = "ok" | "invalid_design" | "not_manufacturable" | "no_market";

/** One job re-priced. Computed amounts are in the job's currency (cost × the market's explicit rate). */
export interface CalibrationResult {
  jobId: string;
  title: string;
  date: string;
  tags: string[];
  cabinetType: CabinetType | null;
  currency: string;
  market: string | null;
  channel: string | null;
  coefficient: number | null;
  status: CalibrationStatus;
  /** Production cost by category; null when the job could not be priced. */
  costs: CategoryCosts | null;
  cost: number | null;
  net: number | null;
  actualCost: number | null;
  actualPrice: number | null;
}

const round2 = (v: number) => Math.round(v * 100 + (v >= 0 ? 1e-9 : -1e-9)) / 100;
const emptyCosts = (): CategoryCosts => ({ material: 0, edging: 0, machine: 0, hardware: 0, fixed: 0 });

/**
 * The market a job is compared in: its own when the profile still has it in the job's currency, else the first market
 * in the job's currency, else (no currency on the job) the first market; null when no market uses the job's currency.
 */
export function calibrationMarket(profile: Pick<CompanyProfile, "pricing">, job: Pick<CalibrationJob, "market" | "currency">): Market | null {
  const markets = profile.pricing.markets;
  const currency = job.currency.trim().toUpperCase();
  const own = markets.find((m) => m.code === job.market);
  if (own && (!currency || own.currency === currency)) return own;
  if (!currency) return markets[0] ?? null;
  return markets.find((m) => m.currency === currency) ?? null;
}

/** Re-prices every job under the profile, in the given order. */
export function calibrateJobs(
  jobs: readonly CalibrationJob[],
  profileInput: CompanyProfileInput | CompanyProfile,
  opts: { now: Date | string; defaultChannel?: string },
): CalibrationResult[] {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const channels = Object.keys(profile.pricing.channels);
  const fallbackChannel = opts.defaultChannel && channels.includes(opts.defaultChannel) ? opts.defaultChannel : channels[0]!;
  return jobs.map((job) => {
    const base: CalibrationResult = {
      jobId: job.id, title: job.title, date: job.date, tags: [...job.tags], cabinetType: null, currency: job.currency, market: null, channel: null,
      coefficient: null, status: "ok", costs: null, cost: null, net: null, actualCost: job.actualCost, actualPrice: job.actualPrice,
    };
    try {
      base.cabinetType = cabinetType(job.design);
    } catch {
      return { ...base, status: "invalid_design" };
    }
    const market = calibrationMarket(profile, job);
    if (!market) return { ...base, status: "no_market" };
    const channel = job.channel && channels.includes(job.channel) ? job.channel : fallbackChannel;
    let quote;
    try {
      quote = createQuote(job.design, profile, { market: market.code, channel, now: opts.now });
    } catch (e) {
      if (e instanceof EngineInputError) return { ...base, market: market.code, channel, status: "invalid_design" };
      throw e;
    }
    const at = { ...base, market: market.code, channel, coefficient: quote.coefficient, currency: market.currency };
    if (!quote.manufacturable || !quote.price) return { ...at, status: "not_manufacturable" };
    const costs = emptyCosts();
    for (const l of quote.costLines) costs[l.category] += l.total * market.fxFromCost;
    for (const c of COST_CATEGORIES) costs[c] = round2(costs[c]);
    return { ...at, costs, cost: round2(quote.totalCost * market.fxFromCost), net: quote.price.net };
  });
}

/* ---------- gaps and metrics ---------- */

export type Measure = "cost" | "price";

export interface GapPair {
  computed: number;
  actual: number;
}

/** Computed vs actual for the jobs that have both, for one measure; `index` points back into `results`. */
export function gapPairs(results: readonly CalibrationResult[], measure: Measure): Array<GapPair & { index: number }> {
  const out: Array<GapPair & { index: number }> = [];
  results.forEach((r, index) => {
    if (r.status !== "ok") return;
    const computed = measure === "cost" ? r.cost : r.net;
    const actual = measure === "cost" ? r.actualCost : r.actualPrice;
    if (computed === null || actual === null || !(actual > 0)) return;
    out.push({ computed, actual, index });
  });
  return out;
}

export interface GapMetrics {
  n: number;
  /** Mean and median of computed − actual, in money. */
  meanGap: number;
  medianGap: number;
  /** Mean of (computed − actual) ÷ actual: the systematic part of the error. */
  bias: number;
  medianPct: number;
  /** Mean absolute % error: mean of |computed − actual| ÷ actual. */
  mape: number;
  /** Sample standard deviation of the % gap (0 with one job): the scatter around the bias. */
  spread: number;
  minPct: number;
  maxPct: number;
}

const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;
function median(v: readonly number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export const pctGap = (p: GapPair) => (p.computed - p.actual) / p.actual;

/** Summary of the gaps; null without any pair. */
export function gapMetrics(pairs: readonly GapPair[]): GapMetrics | null {
  const valid = pairs.filter((p) => p.actual > 0 && Number.isFinite(p.computed));
  if (!valid.length) return null;
  const gaps = valid.map((p) => p.computed - p.actual);
  const pcts = valid.map(pctGap);
  const bias = mean(pcts);
  const spread = pcts.length > 1 ? Math.sqrt(pcts.reduce((s, x) => s + (x - bias) ** 2, 0) / (pcts.length - 1)) : 0;
  return {
    n: valid.length,
    meanGap: mean(gaps),
    medianGap: median(gaps),
    bias,
    medianPct: median(pcts),
    mape: mean(pcts.map(Math.abs)),
    spread,
    minPct: Math.min(...pcts),
    maxPct: Math.max(...pcts),
  };
}

/** Linear-interpolation quantile of sorted values (q in 0..1). */
function quantile(sorted: readonly number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/**
 * Jobs whose % gap lies outside Tukey's fences (below Q1 − 1.5 IQR or above Q3 + 1.5 IQR); none with fewer than
 * RELIABLE_JOBS jobs, where quartiles mean little. Robust: one wild job does not move the fences much, unlike a
 * mean ± 2 SD rule.
 */
export function outlierFlags(pairs: readonly GapPair[]): boolean[] {
  if (pairs.length < RELIABLE_JOBS) return pairs.map(() => false);
  const pcts = pairs.map(pctGap);
  const sorted = [...pcts].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  // A floor of 2 points keeps near-identical gaps from flagging small differences.
  const fence = Math.max(1.5 * iqr, 0.02);
  return pcts.map((p) => p < q1 - fence || p > q3 + fence);
}

/* ---------- fits ---------- */

/** Solves A x = b (square, small) by Gaussian elimination with partial pivoting; null when singular. */
function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (Math.abs(M[p]![c]!) < 1e-12) return null;
    [M[c], M[p]] = [M[p]!, M[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / M[c]![c]!;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!;
    }
  }
  return M.map((row, i) => row[n]! / row[i]!);
}

export interface CategoryFitRow {
  /** Computed cost of each category for the job. */
  costs: CategoryCosts;
  /** What the job really cost. */
  actual: number;
}

export interface CategoryFitOptions {
  /** Ridge weight pulling each factor towards 1 (unitless: residuals are relative). Default 0.0005. */
  ridge?: number;
  /** A category whose share of the computed cost over all rows is below this keeps factor 1 (its effect on the total is lost in the noise). Default 0.05. */
  minShare?: number;
  /** Factors are kept within these bounds. Default 0.2 and 5. */
  bounds?: [number, number];
}

export interface CategoryFit {
  /** Factor per category: the computed cost of the category should be multiplied by it. 1 for categories not fitted. */
  factors: CategoryCosts;
  /** Categories that were fitted (enough share of the cost). */
  fitted: CostCategory[];
  /** Share of each category in the computed cost over all rows. */
  shares: CategoryCosts;
  n: number;
}

/**
 * One factor per cost category such that Σ factor × computed cost ≈ actual cost, by least squares on the relative
 * residuals (each job counts by its % error, so large jobs do not dominate), with a light ridge towards 1 so a category
 * that the jobs barely tell apart stays close to the current profile. Null with fewer than MIN_FIT_JOBS rows.
 */
export function fitCategoryFactors(rows: readonly CategoryFitRow[], o: CategoryFitOptions = {}): CategoryFit | null {
  const valid = rows.filter((r) => r.actual > 0);
  if (valid.length < MIN_FIT_JOBS) return null;
  const ridge = o.ridge ?? 0.0005;
  const minShare = o.minShare ?? 0.05;
  const [lo, hi] = o.bounds ?? [0.2, 5];
  const totals = emptyCosts();
  for (const r of valid) for (const c of COST_CATEGORIES) totals[c] += r.costs[c];
  const all = COST_CATEGORIES.reduce((s, c) => s + totals[c], 0);
  const shares = emptyCosts();
  for (const c of COST_CATEGORIES) shares[c] = all > 0 ? totals[c] / all : 0;
  const fitted = COST_CATEGORIES.filter((c) => shares[c] >= minShare && totals[c] > 0);
  const factors: CategoryCosts = { material: 1, edging: 1, machine: 1, hardware: 1, fixed: 1 };
  if (!fitted.length) return { factors, fitted, shares, n: valid.length };
  // Rows a_j = costs / actual (fitted categories), target 1 − the share of the categories kept at 1.
  const p = fitted.length;
  const AtA = fitted.map(() => new Array<number>(p).fill(0));
  const Atb = new Array<number>(p).fill(0);
  for (const r of valid) {
    const a = fitted.map((c) => r.costs[c] / r.actual);
    const b = 1 - COST_CATEGORIES.filter((c) => !fitted.includes(c)).reduce((s, c) => s + r.costs[c] / r.actual, 0);
    for (let i = 0; i < p; i++) {
      Atb[i]! += a[i]! * b;
      for (let k = 0; k < p; k++) AtA[i]![k]! += a[i]! * a[k]!;
    }
  }
  for (let i = 0; i < p; i++) {
    AtA[i]![i]! += ridge;
    Atb[i]! += ridge;
  }
  const k = solve(AtA, Atb);
  if (!k) return { factors, fitted: [], shares, n: valid.length };
  fitted.forEach((c, i) => (factors[c] = Math.min(hi, Math.max(lo, k[i]!))));
  return { factors, fitted, shares, n: valid.length };
}

/** The single factor k minimising Σ ((k × computed − actual) ÷ actual)²; null without a pair. */
export function fitScale(pairs: readonly GapPair[]): number | null {
  let num = 0;
  let den = 0;
  for (const p of pairs) {
    if (!(p.actual > 0)) continue;
    const a = p.computed / p.actual;
    num += a;
    den += a * a;
  }
  return den > 0 ? num / den : null;
}

/* ---------- suggestions ---------- */

export interface CostSuggestion {
  category: CostCategory;
  factor: number;
  /** Share of the category in the computed cost of the jobs used. */
  share: number;
}

export interface ChannelSuggestion {
  channel: string;
  factor: number;
  coefficient: number;
  proposed: number;
  jobs: number;
}

export interface CalibrationSuggestions {
  /** Jobs with an actual cost / an actual price that the fits used. */
  costJobs: number;
  priceJobs: number;
  /** Categories fitted (a suggestion is listed only when its factor differs enough from 1). */
  fittedCategories: CostCategory[];
  cost: CostSuggestion[];
  channels: ChannelSuggestion[];
}

export interface SuggestOptions extends CategoryFitOptions {
  /**
   * Cost categories whose factor is assumed applied when the channel coefficients are fitted (the price follows the
   * cost). Default: every listed cost suggestion.
   */
  applied?: readonly CostCategory[];
  /** Factors closer to 1 than this are not suggested. Default 0.02. */
  minChange?: number;
}

/**
 * Suggestions from a run: cost factors by category (from jobs with an actual cost), then one coefficient factor per
 * sales channel (from jobs with an actual price), fitted on the net the engine would give with the applied cost
 * factors (cost scales linearly with them and the net follows the cost).
 */
export function suggestCalibration(results: readonly CalibrationResult[], o: SuggestOptions = {}): CalibrationSuggestions {
  const minChange = o.minChange ?? 0.02;
  const costRows = gapPairs(results, "cost").map((p) => ({ costs: results[p.index]!.costs!, actual: p.actual }));
  const fit = fitCategoryFactors(costRows, o);
  const cost: CostSuggestion[] = fit
    ? fit.fitted.filter((c) => Math.abs(fit.factors[c] - 1) >= minChange).map((c) => ({ category: c, factor: fit.factors[c], share: fit.shares[c] }))
    : [];
  const applied = new Set(o.applied ?? cost.map((s) => s.category));
  const factorOf = (c: CostCategory) => (applied.has(c) ? (cost.find((s) => s.category === c)?.factor ?? 1) : 1);

  const priced = gapPairs(results, "price");
  const byChannel = new Map<string, Array<GapPair>>();
  for (const p of priced) {
    const r = results[p.index]!;
    const scale = r.cost! > 0 ? COST_CATEGORIES.reduce((s, c) => s + factorOf(c) * r.costs![c], 0) / r.cost! : 1;
    const list = byChannel.get(r.channel!) ?? [];
    list.push({ computed: p.computed * scale, actual: p.actual });
    byChannel.set(r.channel!, list);
  }
  const channels: ChannelSuggestion[] = [];
  for (const [channel, pairs] of [...byChannel].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (pairs.length < MIN_FIT_JOBS) continue;
    const k = fitScale(pairs);
    const coefficient = results.find((r) => r.channel === channel && r.coefficient !== null)!.coefficient!;
    if (k === null || Math.abs(k - 1) < minChange) continue;
    channels.push({ channel, factor: k, coefficient, proposed: Math.round(coefficient * k * 100) / 100, jobs: pairs.length });
  }
  return { costJobs: costRows.length, priceJobs: priced.length, fittedCategories: fit?.fitted ?? [], cost, channels };
}

/* ---------- adjustments ---------- */

/**
 * A change to apply to a profile:
 * - material: in area mode, boards charged by area get a waste factor such that (1 + waste) is multiplied by the factor
 *   (sheet prices when that would make the waste negative); boards charged by the sheet, and every board in optimised
 *   mode (material from the cutting plan), get their sheet price multiplied;
 * - edging: edge band prices per metre;
 * - machine: `time` multiplies every machine's time factors and the hardware mounting times (all of machine time),
 *   `rate` every machine's hourly rate;
 * - hardware: hardware unit prices;
 * - fixed: per-order and per-cabinet fixed costs;
 * - channel: the channel's coefficient.
 */
export type Adjustment =
  | { kind: "cost"; category: CostCategory; factor: number; target?: "time" | "rate" }
  | { kind: "channel"; channel: string; factor: number };

/** Rounded to a step (0.01, 0.001), without binary noise. */
const r = (v: number, step: number) => Number((Math.round(v / step + 1e-9) * step).toFixed(6));
const money2 = (v: number) => r(v, 0.01);
const minutes = (v: number) => r(v, 0.001);

/** The profile with the adjustments applied; the input is not changed. Values are rounded to sensible steps. */
export function applyAdjustments(input: CompanyProfileInput, adjustments: readonly Adjustment[]): CompanyProfileInput {
  const p = JSON.parse(JSON.stringify(input)) as CompanyProfileInput;
  const def = <T>(schema: { parse(v: unknown): T }) => schema.parse(undefined);
  const mode = (p.nesting?.mode ?? def(NestingSchema.shape.mode)) as "area" | "optimised";
  for (const a of adjustments) {
    if (!(a.factor > 0) || !Number.isFinite(a.factor)) continue;
    const k = a.factor;
    if (a.kind === "channel") {
      const ch = p.pricing.channels[a.channel];
      if (ch !== undefined) p.pricing.channels[a.channel] = money2(ch * k);
      continue;
    }
    switch (a.category) {
      case "material":
        for (const b of p.boards) {
          const full = b.chargeFullSheets ?? def(BoardSchema.shape.chargeFullSheets);
          const waste = b.wasteFactor ?? def(BoardSchema.shape.wasteFactor);
          const next = (1 + waste) * k - 1;
          if (mode === "area" && !full && next >= 0) b.wasteFactor = r(next, 0.001);
          else b.sheetPrice = money2(b.sheetPrice * k);
        }
        break;
      case "edging":
        for (const e of p.edgeBands) e.pricePerMeter = r(e.pricePerMeter * k, 0.001);
        break;
      case "machine":
        if (a.target === "rate") {
          for (const m of p.machines) m.hourlyRate = money2(m.hourlyRate * k);
        } else {
          for (const m of p.machines) {
            m.perPartMin = minutes((m.perPartMin ?? def(MachineSchema.shape.perPartMin)) * k);
            m.perMeterMin = minutes((m.perMeterMin ?? def(MachineSchema.shape.perMeterMin)) * k);
            m.perOperationMin = minutes((m.perOperationMin ?? def(MachineSchema.shape.perOperationMin)) * k);
          }
          for (const h of p.hardware) {
            const mount = h.mountMin ?? def(HardwareSchema.shape.mountMin);
            if (mount > 0) h.mountMin = minutes(mount * k);
          }
        }
        break;
      case "hardware":
        for (const h of p.hardware) h.unitPrice = money2(h.unitPrice * k);
        break;
      case "fixed": {
        const pr = p.pricing;
        const order = pr.perOrderFixed ?? def(PricingSchema.shape.perOrderFixed);
        const cabinet = pr.perCabinetFixed ?? def(PricingSchema.shape.perCabinetFixed);
        if (order > 0) pr.perOrderFixed = money2(order * k);
        if (cabinet > 0) pr.perCabinetFixed = money2(cabinet * k);
        break;
      }
    }
  }
  return p;
}
