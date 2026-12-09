import { designFeatures, designSimilarity, type CompanyProfile, type AnyDesignInput } from "@timbr/engine";
import type { Job, JobStatus } from "./store";

/**
 * Ranking of past jobs. Deterministic for the same data: ties fall back to the list order (newest first).
 *
 * - Similar to a project: structural similarity `s` (engine `designSimilarity`) and vector similarity `v`
 *   (1 − cosine distance of the jobs' embeddings and the project's): `0.6·s + 0.4·v` when both exist, else the one that
 *   exists. Reviewed jobs only; shown from 0.5, best five.
 * - Search box: word score `w` (share of query words found in the job's title, customer, tags, notes, file names)
 *   and `v`: `0.5·w + 0.5·v`, or `w` alone without vectors; a job is kept when `w > 0` or `v ≥ 0.55`.
 */
export const HYBRID_WEIGHTS = { structure: 0.6, vector: 0.4 } as const;
export const SEARCH_WEIGHTS = { words: 0.5, vector: 0.5 } as const;
export const SEARCH_MIN_VECTOR = 0.55;
export const SIMILAR_MIN = 0.5;
export const SIMILAR_MAX = 5;

/** Comparable jobs for the price sanity note: score at least 0.6 with a structural part, at least two of them. */
export const COMPARABLE_MIN = 0.6;
export const SANITY_MIN_JOBS = 2;
/** The note shows from 25 % above or below the comparable jobs. */
export const SANITY_THRESHOLD = 0.25;

export interface Ranked {
  job: Job;
  score: number;
  structure: number | null;
  vector: number | null;
  words: number | null;
}

const round = (x: number) => Math.round(x * 1e4) / 1e4;

/** Lower-case words without accents, two characters or more. */
export function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
}

/** Share of the query's words found in the job (prefix match on the job's words). */
export function wordScore(query: readonly string[], job: Job): number {
  if (!query.length) return 0;
  const hay = new Set(words([job.title, job.customer, job.tags.join(" "), job.notes, job.files.map((f) => f.name).join(" ")].join(" ")));
  const list = [...hay];
  const found = query.filter((q) => hay.has(q) || list.some((w) => w.startsWith(q))).length;
  return found / query.length;
}

/** Reviewed past jobs similar to a design and/or an embedding, best first. `vectors` holds similarity (1 − distance) by job id. */
export function similarJobs(o: {
  jobs: readonly Job[];
  design?: AnyDesignInput | null;
  vectors?: ReadonlyMap<string, number>;
  profile?: Pick<CompanyProfile, "construction">;
  exclude?: ReadonlySet<string>;
  min?: number;
  max?: number;
}): Ranked[] {
  const q = o.design ? designFeatures(o.design, o.profile) : null;
  const out: Ranked[] = [];
  for (const job of o.jobs) {
    if (job.status !== "reviewed" || o.exclude?.has(job.id)) continue;
    const structure = q && job.design ? designSimilarity(q, designFeatures(job.design, o.profile)).score : null;
    const vector = o.vectors?.has(job.id) ? Math.max(0, Math.min(1, o.vectors.get(job.id)!)) : null;
    if (structure === null && vector === null) continue;
    const score = structure !== null && vector !== null ? HYBRID_WEIGHTS.structure * structure + HYBRID_WEIGHTS.vector * vector : (structure ?? vector)!;
    out.push({ job, score: round(score), structure, vector: vector === null ? null : round(vector), words: null });
  }
  return out
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r.score - a.r.score || a.i - b.i)
    .map(({ r }) => r)
    .filter((r) => r.score >= (o.min ?? SIMILAR_MIN))
    .slice(0, o.max ?? SIMILAR_MAX);
}

/** Jobs for the search box, best first; every job in list order when the query is empty. */
export function searchJobs(query: string, jobs: readonly Job[], vectors?: ReadonlyMap<string, number>): Ranked[] {
  const q = words(query);
  if (!q.length) return jobs.map((job) => ({ job, score: 0, structure: null, vector: null, words: null }));
  const out: Array<Ranked & { i: number }> = [];
  jobs.forEach((job, i) => {
    const w = wordScore(q, job);
    const v = vectors?.get(job.id);
    const vector = v === undefined ? null : Math.max(0, Math.min(1, v));
    if (w === 0 && (vector === null || vector < SEARCH_MIN_VECTOR)) return;
    const score = vectors && vectors.size ? SEARCH_WEIGHTS.words * w + SEARCH_WEIGHTS.vector * (vector ?? 0) : w;
    out.push({ job, score: round(score), structure: null, vector: vector === null ? null : round(vector), words: round(w), i });
  });
  return out.sort((a, b) => b.score - a.score || a.i - b.i).map(({ i: _, ...r }) => r);
}

export interface JobFilter {
  status: JobStatus | "all";
  tag: string | null;
  /** Jobs dated on or after this day (YYYY-MM-DD); null for any date. Undated jobs only show without a date filter. */
  since: string | null;
}

export function filterJobs(jobs: readonly Job[], f: JobFilter): Job[] {
  return jobs.filter((j) => (f.status === "all" || j.status === f.status) && (!f.tag || j.tags.includes(f.tag)) && (!f.since || (j.date !== "" && j.date >= f.since)));
}

/** Every tag in use, sorted. */
export const allTags = (jobs: readonly Job[]) => [...new Set(jobs.flatMap((j) => j.tags))].sort((a, b) => a.localeCompare(b));

export interface PriceSanity {
  /** Net ÷ expected − 1: 0.32 = 32 % above. */
  deviation: number;
  /** Expected net for this front area from the comparable jobs' median price per m². */
  expected: number;
  jobs: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const frontArea = (d: AnyDesignInput) => designFeatures(d).frontArea;

/**
 * Whether a quote's net price is far from comparable past jobs, by price per m² of front area.
 * Null when there are fewer than two comparable jobs or the price is within the threshold.
 */
export function priceSanity(quote: { net: number; currency: string; design: AnyDesignInput }, similar: readonly Ranked[]): PriceSanity | null {
  const area = frontArea(quote.design);
  if (area <= 0) return null;
  const rates = similar
    .filter((r) => r.structure !== null && r.score >= COMPARABLE_MIN && r.job.actualPrice !== null && r.job.currency === quote.currency && r.job.design)
    .map((r) => ({ price: r.job.actualPrice!, area: frontArea(r.job.design!) }))
    .filter((x) => x.area > 0)
    .map((x) => x.price / x.area);
  if (rates.length < SANITY_MIN_JOBS) return null;
  const expected = median(rates) * area;
  const deviation = quote.net / expected - 1;
  if (Math.abs(deviation) < SANITY_THRESHOLD) return null;
  return { deviation: round(deviation), expected: Math.round(expected * 100) / 100, jobs: rates.length };
}
