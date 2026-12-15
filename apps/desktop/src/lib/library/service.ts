import {
  embed, MAX_EXAMPLES, resolveRoute, runJobExtraction, type AiSettings, type IntakeProgress, type JobExtractionResult, type ProviderConfig, type Route, type RouteStatus,
} from "@timbr/ai";
import type { AnyDesignInput, CompanyProfile, Quote } from "@timbr/engine";
import { useCallback, useEffect, useState } from "react";
import { baseName } from "../drawing-file";
import { defaultChannel } from "../evaluate";
import { platform } from "../platform";
import { defaultKind, documentFormat, imageOf, readDocument } from "./documents";
import { currentMeubleDesign, type StoredQuote } from "../projects";
import { engineOfQuote, jobEngine, jobText, textHash } from "./job-text";
import { searchJobs, SEARCH_MIN_VECTOR, similarJobs } from "./rank";
import { cleanTags, emptyJob, jobInput, type Job, type JobExtraction, type JobInput, type LibraryFile } from "./store";

/**
 * What the library screens do with the platform and the AI routes: add documents, read them with a model, index jobs
 * for vector search, find similar jobs. The decisions (ranking, sanity) are pure functions in `rank.ts`.
 */

/* ---------- change notifications ---------- */

const listeners = new Set<() => void>();
/** Tells every open library view that jobs changed. */
export const libraryChanged = () => {
  indexing.clear();
  listeners.forEach((l) => l());
};

/** Every job of the library, reloaded when it changes. */
export function useLibraryJobs() {
  const [jobs, setJobs] = useState<Job[] | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setJobs(await platform.library.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void reload();
    listeners.add(reload);
    return () => void listeners.delete(reload);
  }, [reload]);
  return { jobs, error, reload };
}

/* ---------- adding documents ---------- */

export interface AddResult {
  job: Job;
  added: LibraryFile[];
  duplicates: Array<{ name: string; jobId: string; jobTitle: string }>;
  refused: string[];
}

/** Stores files for a job (a new draft job named after the first file when `jobId` is null) and their text. */
export async function addDocuments(jobId: string | null, files: readonly File[]): Promise<AddResult> {
  const accepted = files.filter((f) => documentFormat(f.name));
  const refused = files.filter((f) => !documentFormat(f.name)).map((f) => f.name);
  if (!accepted.length) throw Object.assign(new Error("unsupported"), { refused });
  let job = jobId ? await platform.library.get(jobId) : await platform.library.create(emptyJob(baseName(accepted[0]!.name)));
  if (!job) throw new Error(`no job ${jobId}`);
  const added: LibraryFile[] = [];
  const duplicates: AddResult["duplicates"] = [];
  for (const f of accepted) {
    const { format, mediaType } = documentFormat(f.name)!;
    const bytes = new Uint8Array(await f.arrayBuffer());
    const r = await platform.library.addFile(job.id, { name: f.name, mediaType: f.type || mediaType, kind: defaultKind(format), bytes });
    if ("duplicate" in r) {
      duplicates.push({ name: f.name, jobId: r.duplicate.jobId, jobTitle: r.duplicate.jobTitle });
      continue;
    }
    added.push(r.file);
    if (format !== "model" && format !== "image") {
      try {
        const d = await readDocument(f.name, mediaType, bytes, { image: false });
        if (d.text) await platform.library.setFileText(r.file.id, d.text);
      } catch {
        // Unreadable text: the file is kept; the extraction will try the image or say why.
      }
    }
  }
  // A new job whose every file was a duplicate is removed again: nothing new was stored.
  if (!jobId && added.length === 0) {
    await platform.library.remove(job.id);
  } else {
    job = (await platform.library.get(job.id))!;
  }
  libraryChanged();
  return { job, added, duplicates, refused };
}

/* ---------- reading a job with a model ---------- */

export type ExtractionRoute = { route: Route; provider: ProviderConfig; vision: boolean };

/**
 * Which route reads a job: with an image (drawing, scan), the drawing intake route (vision) with the text alongside;
 * text only, the extraction route; a vision route also reads text when no extraction route is usable.
 */
export function chooseRoute(
  settings: AiSettings, hasKey: (id: string) => boolean, docs: { image: boolean; text: boolean },
): { ok: true; value: ExtractionRoute } | { ok: false; status: Extract<RouteStatus, { ok: false }>; task: "drawing_intake" | "extraction" } {
  const vision = resolveRoute(settings, "drawing_intake", hasKey);
  const text = resolveRoute(settings, "extraction", hasKey);
  if (docs.image && vision.ok) return { ok: true, value: { route: vision.route, provider: vision.provider, vision: true } };
  if (docs.text && text.ok) return { ok: true, value: { route: text.route, provider: text.provider, vision: false } };
  if (docs.text && vision.ok) return { ok: true, value: { route: vision.route, provider: vision.provider, vision: true } };
  // With no extraction route set, a text document waits for the drawing intake model (the one the settings offer).
  const task = docs.image || !text.ok && text.reason === "no_route" ? "drawing_intake" : "extraction";
  return { ok: false, status: (task === "drawing_intake" ? vision : text) as Extract<RouteStatus, { ok: false }>, task };
}

/** Text and first image of a job's documents (3D models skipped). */
export async function jobDocuments(job: Job): Promise<{ text: string; images: NonNullable<ReturnType<typeof imageOf>>[]; names: string[] }> {
  const texts: string[] = [];
  const images: NonNullable<ReturnType<typeof imageOf>>[] = [];
  for (const f of job.files) {
    if (f.kind === "model") continue;
    const stored = f.hasText ? await platform.library.fileText(f.id) : null;
    if (stored) {
      texts.push(`[${f.name}]\n${stored}`);
      continue;
    }
    if (images.length) continue;
    try {
      const d = await readDocument(f.name, f.mediaType, await platform.library.readFile(f.id));
      if (d.text) texts.push(`[${f.name}]\n${d.text}`);
      const img = imageOf(d);
      if (img) images.push(img);
    } catch {
      // Skipped: the review shows the document as it is.
    }
  }
  return { text: texts.join("\n\n"), images, names: job.files.filter((f) => f.kind !== "model").map((f) => f.name) };
}

/** Net from a gross amount with the VAT of the profile's market in that currency (null when none matches). */
export function netOfGross(gross: number, currency: string | null, profile: CompanyProfile): number | null {
  const m = profile.pricing.markets.find((x) => x.currency === (currency ?? profile.pricing.costCurrency));
  return m ? Math.round((gross / (1 + m.vatRate)) * 100) / 100 : null;
}

/** The job's fields after an extraction: proposed values fill the job, guesses are recorded for the review. */
export function applyExtraction(job: Job, r: JobExtractionResult, meta: { model: string; provider: string; at: string }, profile: CompanyProfile): JobInput {
  const base = jobInput(job);
  if (r.status !== "ok") {
    const extraction: JobExtraction = {
      status: r.status, model: meta.model, provider: meta.provider, at: meta.at, attempts: r.attempts.length, notes: [], designProblems: r.status === "invalid" ? r.problems : [],
      ...(r.status === "provider_error" ? { error: r.error } : {}),
      guesses: job.extraction?.guesses ?? { fields: [], design: [] },
    };
    return { ...base, extraction };
  }
  const p = r.job;
  const fields = new Set<string>(r.uncertainFields.map((f) => (f === "priceNet" || f === "priceGross" ? "actualPrice" : f === "cost" ? "actualCost" : f)));
  let actualPrice = p.priceNet;
  if (actualPrice === null && p.priceGross !== null) {
    actualPrice = netOfGross(p.priceGross, p.currency, profile);
    if (actualPrice !== null) fields.add("actualPrice");
  }
  const design = r.design ?? base.design;
  const set = <K extends keyof JobInput>(k: K, v: JobInput[K] | null | undefined, field: string) => {
    if (v === null || v === undefined || v === "") fields.delete(field);
    return v === null || v === undefined || v === "" ? base[k] : v;
  };
  const out: JobInput = {
    ...base,
    title: set("title", p.title, "title"),
    customer: set("customer", p.customer, "customer"),
    date: set("date", p.date, "date"),
    currency: set("currency", p.currency, "currency") || profile.pricing.markets[0]!.currency,
    actualPrice: set("actualPrice", actualPrice, "actualPrice"),
    actualCost: set("actualCost", p.cost, "actualCost"),
    tags: cleanTags([...base.tags, ...p.tags]),
    design,
    extraction: {
      status: "ok", model: meta.model, provider: meta.provider, at: meta.at, attempts: r.attempts.length, notes: r.notes, designProblems: r.designProblems,
      guesses: { fields: [...fields].filter((f) => ["title", "customer", "date", "currency", "actualPrice", "actualCost"].includes(f)), design: r.design ? r.uncertainDesign : [] },
    },
  };
  return out;
}

/** Reads a job's documents with the routed model and stores the proposal in the job (still a draft). */
export async function extractJob(o: {
  job: Job;
  settings: AiSettings;
  hasKey: (id: string) => boolean;
  profile: CompanyProfile;
  signal?: AbortSignal;
  onProgress?: (p: IntakeProgress) => void;
}): Promise<{ job: Job; result: JobExtractionResult } | { noRoute: Extract<ReturnType<typeof chooseRoute>, { ok: false }> } | { nothing: true }> {
  const docs = await jobDocuments(o.job);
  if (!docs.text && !docs.images.length) return { nothing: true };
  const route = chooseRoute(o.settings, o.hasKey, { image: docs.images.length > 0, text: docs.text !== "" });
  if (!route.ok) return { noRoute: route };
  const { provider, route: r, vision } = route.value;
  const result = await runJobExtraction({
    transport: platform.transport, provider, model: r.model, profile: o.profile, fileNames: docs.names,
    text: docs.text, images: vision ? docs.images : [],
    ...(o.signal ? { signal: o.signal } : {}), ...(o.onProgress ? { onProgress: o.onProgress } : {}),
  });
  if (result.status === "cancelled") return { job: o.job, result };
  const latest = (await platform.library.get(o.job.id)) ?? o.job;
  const input = applyExtraction(latest, result, { model: r.model, provider: provider.name, at: new Date().toISOString() }, o.profile);
  const job = await platform.library.update(o.job.id, input);
  libraryChanged();
  return { job, result };
}

/* ---------- review ---------- */

/** Marks a job reviewed: stores the engine result for its design under the published profile. */
export async function markReviewed(job: Job, input: JobInput, profile: CompanyProfile): Promise<Job> {
  const market = profile.pricing.markets.find((m) => m.currency === input.currency) ?? profile.pricing.markets[0]!;
  const engine = input.design ? jobEngine(input.design, profile, market.code, defaultChannel(profile), new Date()) : null;
  const saved = await platform.library.update(job.id, { ...input, status: "reviewed", engine: engine ?? input.engine });
  libraryChanged();
  return saved;
}

/* ---------- embeddings ---------- */

export type EmbeddingRoute = { provider: ProviderConfig; model: string };

export function embeddingRoute(settings: AiSettings, hasKey: (id: string) => boolean): EmbeddingRoute | null {
  const r = resolveRoute(settings, "embedding", hasKey);
  return r.ok ? { provider: r.provider, model: r.route.model } : null;
}

/** The text embedded for a stored job, with its documents' text. */
export async function storedJobText(job: Job): Promise<string> {
  const first = job.files.find((f) => f.hasText);
  const doc = first ? ((await platform.library.fileText(first.id)) ?? "") : "";
  return jobText(job, doc);
}

/** Computes missing or outdated vectors for the given jobs; returns how many jobs are indexed for the model. */
export async function indexJobs(route: EmbeddingRoute, jobs: readonly Job[], onProgress?: (done: number, total: number) => void): Promise<number> {
  const hashes = await platform.library.embeddingHashes(route.model);
  const todo: Array<{ job: Job; text: string; hash: string }> = [];
  for (const job of jobs) {
    const text = await storedJobText(job);
    const hash = textHash(text);
    if (hashes[job.id] !== hash) todo.push({ job, text, hash });
  }
  let done = 0;
  onProgress?.(done, todo.length);
  for (let i = 0; i < todo.length; i += 8) {
    const batch = todo.slice(i, i + 8);
    const vectors = await embed(platform.transport, route.provider, route.model, batch.map((b) => b.text));
    for (let k = 0; k < batch.length; k++) await platform.library.setEmbedding(batch[k]!.job.id, route.model, vectors[k]!, batch[k]!.hash);
    done += batch.length;
    onProgress?.(done, todo.length);
  }
  return Object.keys(await platform.library.embeddingHashes(route.model)).filter((id) => jobs.some((j) => j.id === id)).length;
}

/** Indexing runs once per model until the library changes again. */
const indexing = new Map<string, Promise<number>>();
function ensureIndexed(route: EmbeddingRoute): Promise<number> {
  const key = `${route.provider.id}\u0000${route.model}`;
  let p = indexing.get(key);
  if (!p) {
    p = platform.library.list().then((jobs) => indexJobs(route, jobs));
    p.catch(() => indexing.delete(key));
    indexing.set(key, p);
  }
  return p;
}

/** Similarity (1 − cosine distance) of every indexed job to a text, by job id. Indexes missing jobs first. */
export async function vectorSimilarities(route: EmbeddingRoute, text: string, k = 50): Promise<Map<string, number>> {
  await ensureIndexed(route);
  const [vector] = await embed(platform.transport, route.provider, route.model, [text]);
  const hits = await platform.library.vectorSearch(route.model, vector!, k);
  return new Map(hits.map((h) => [h.jobId, 1 - h.distance]));
}

/* ---------- from projects and quotes ---------- */

/** A draft job from a project's design: the price actually charged is left to enter. */
export async function addProjectToLibrary(o: { projectId: string; name: string; customer: string; design: AnyDesignInput; quote: Quote | null; notes: string }): Promise<Job> {
  const job = await platform.library.create({
    ...emptyJob(o.name), customer: o.customer, design: currentMeubleDesign(o.design), currency: o.quote?.market.currency ?? "", engine: o.quote ? engineOfQuote(o.quote) : null,
    notes: o.notes, sourceProjectId: o.projectId,
  });
  libraryChanged();
  return job;
}

/** A draft job from a stored quote: its net starts as the actual price, marked to check. */
export async function addQuoteToLibrary(o: { projectId: string; name: string; customer: string; stored: StoredQuote; notes: string }): Promise<Job> {
  const q = o.stored.quote;
  const job = await platform.library.create({
    ...emptyJob(o.name), customer: o.customer, date: o.stored.createdAt.slice(0, 10), design: currentMeubleDesign(q.design), currency: q.market.currency,
    actualPrice: q.price?.net ?? null, engine: engineOfQuote(q), notes: o.notes, sourceProjectId: o.projectId, sourceQuoteId: o.stored.id,
    extraction: { status: "manual", at: new Date().toISOString(), notes: [], designProblems: [], guesses: { fields: ["actualPrice"], design: [] } },
  });
  libraryChanged();
  return job;
}

/* ---------- drawing intake examples ---------- */

/**
 * Up to two reviewed jobs to show the intake model as examples, for a query (project name, customer, notes, file
 * name): by meaning when an embedding model is routed, else by words. None when nothing matches.
 */
/** Designs of the workshop's reviewed past jobs: drawing intake learns the workshop's habits from them (`habitsText`). */
export async function workshopDesigns(): Promise<NonNullable<Job["design"]>[]> {
  return (await platform.library.list()).flatMap((j) => (j.status === "reviewed" && j.design ? [j.design] : []));
}

export async function pickExamples(settings: AiSettings, hasKey: (id: string) => boolean, query: string): Promise<Job[]> {
  const reviewed = (await platform.library.list()).filter((j) => j.status === "reviewed" && j.design);
  if (!reviewed.length || !query.trim()) return [];
  const route = embeddingRoute(settings, hasKey);
  if (route) {
    try {
      const vectors = await vectorSimilarities(route, query);
      const hits = similarJobs({ jobs: reviewed, vectors, min: SEARCH_MIN_VECTOR, max: MAX_EXAMPLES });
      if (hits.length) return hits.map((r) => r.job);
    } catch {
      // Words below.
    }
  }
  return searchJobs(query, reviewed).filter((r) => (r.words ?? 0) > 0).slice(0, MAX_EXAMPLES).map((r) => r.job);
}
