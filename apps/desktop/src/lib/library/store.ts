import { migrateDesign, migrateDesignPath, type AnyDesignInput, type DesignInput } from "@timbr/engine";

/**
 * The library of past jobs. On the desktop it lives in SQLite in the Rust shell (documents as files in the app data
 * folder, vectors ranked with sqlite-vec); in the browser preview in a localStorage document with the documents'
 * bytes in IndexedDB. Both behave the same: a document is stored once by its SHA-256, deleting a job deletes its
 * documents and vectors, and only the user's review makes a job `reviewed`.
 */

export type JobStatus = "draft" | "reviewed";
export const DOCUMENT_KINDS = ["quote", "drawing", "price_list", "model", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export interface LibraryFile {
  id: string;
  jobId: string;
  name: string;
  mediaType: string;
  size: number;
  sha256: string;
  kind: DocumentKind;
  /** Whether text was extracted and stored (read it with `fileText`). */
  hasText: boolean;
  createdAt: string;
}

/** What the engine said about the job's design when it was reviewed (or added from a quote). */
export interface JobEngine {
  engineVersion: string;
  profileId: string;
  profileVersion: number;
  market: string;
  channel: string;
  currency: string;
  costCurrency: string;
  partCount: number;
  partLines: number;
  totalCost: number;
  /** Net price excluding VAT in `currency`; null when the design could not be priced. */
  net: number | null;
  computedAt: string;
}

/** How the job was read, and the values still to be checked by the reviewer. */
export interface JobExtraction {
  status: "ok" | "invalid" | "provider_error" | "cancelled" | "no_route" | "manual";
  model?: string;
  provider?: string;
  at: string;
  attempts?: number;
  notes: string[];
  /** Problems of a proposed design that the engine never accepted (the design was dropped). */
  designProblems: Array<{ path: string; code: string; message: string; params?: Record<string, string | number | boolean> }>;
  error?: string;
  /** Unconfirmed guesses: job fields (`priceNet`…) and design paths (`cabinets.0.depth`). */
  guesses: { fields: string[]; design: string[] };
}

export interface JobInput {
  title: string;
  customer: string;
  /** YYYY-MM-DD or empty. */
  date: string;
  status: JobStatus;
  /** The current design version once loaded (see `currentJob`). */
  design: DesignInput | null;
  engine: JobEngine | null;
  /** Net price actually charged, excluding VAT, in `currency`. */
  actualPrice: number | null;
  actualCost: number | null;
  currency: string;
  notes: string;
  tags: string[];
  extraction: JobExtraction | null;
  sourceProjectId: string | null;
  sourceQuoteId: string | null;
}

export interface Job extends JobInput {
  id: string;
  createdAt: string;
  updatedAt: string;
  files: LibraryFile[];
}

export interface NewDocument {
  name: string;
  mediaType: string;
  kind: DocumentKind;
  bytes: Uint8Array;
}

export type FileAdded = { file: LibraryFile } | { duplicate: { jobId: string; jobTitle: string; fileId: string } };

export interface VectorHit {
  jobId: string;
  /** Cosine distance: 0 same direction, 1 unrelated. */
  distance: number;
}

export interface LibraryStore {
  /** Every job with its documents, newest job date first. */
  list(): Promise<Job[]>;
  get(id: string): Promise<Job | null>;
  create(input: JobInput): Promise<Job>;
  /** Replaces every editable field. */
  update(id: string, input: JobInput): Promise<Job>;
  /** Removes the job, its documents and vectors. */
  remove(id: string): Promise<boolean>;
  addFile(jobId: string, doc: NewDocument): Promise<FileAdded>;
  readFile(fileId: string): Promise<Uint8Array>;
  fileText(fileId: string): Promise<string | null>;
  setFileText(fileId: string, text: string | null): Promise<void>;
  removeFile(fileId: string): Promise<boolean>;
  setEmbedding(jobId: string, model: string, vector: number[], textHash: string): Promise<void>;
  /** Text hash of every job indexed with the model, by job id. */
  embeddingHashes(model: string): Promise<Record<string, string>>;
  vectorSearch(model: string, vector: number[], k: number): Promise<VectorHit[]>;
  /** Reviewed jobs with a design and an actual price or cost, oldest first: the set calibration compares with. */
  calibrationSet(): Promise<Job[]>;
}

/**
 * A stored job with its design in the current version: a version 1 design is migrated, and the design paths the
 * reading marked as guessed follow it.
 */
export function currentJob<J extends Pick<JobInput, "design" | "extraction">>(j: J): J {
  const d = j.design as AnyDesignInput | null;
  if (!d || d.schemaVersion !== 1) return j;
  const design = migrateDesign(d);
  const extraction = j.extraction && {
    ...j.extraction,
    guesses: { ...j.extraction.guesses, design: [...new Set(j.extraction.guesses.design.map((p) => migrateDesignPath(p, design)))] },
  };
  return { ...j, design, extraction };
}

export const emptyJob = (title: string): JobInput => ({
  title, customer: "", date: "", status: "draft", design: null, engine: null, actualPrice: null, actualCost: null,
  currency: "", notes: "", tags: [], extraction: null, sourceProjectId: null, sourceQuoteId: null,
});

/** The editable fields of a job (what `update` takes). */
export const jobInput = (j: Job): JobInput => ({
  title: j.title, customer: j.customer, date: j.date, status: j.status, design: j.design, engine: j.engine, actualPrice: j.actualPrice,
  actualCost: j.actualCost, currency: j.currency, notes: j.notes, tags: j.tags, extraction: j.extraction,
  sourceProjectId: j.sourceProjectId, sourceQuoteId: j.sourceQuoteId,
});

export const MAX_FILE_TEXT = 200_000;

/** Tags as stored: trimmed, lower case, without repeats. */
export const cleanTags = (tags: readonly string[]) => [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];

/** Checks a job's fields like the Rust store does; returns the trimmed title. */
export function checkJob(i: JobInput): string {
  const title = i.title.trim();
  if (!title) throw new Error("a job needs a title");
  if (i.status !== "draft" && i.status !== "reviewed") throw new Error(`unknown status ${String(i.status)}`);
  for (const v of [i.actualPrice, i.actualCost]) {
    if (v !== null && (!Number.isFinite(v) || v < 0)) throw new Error("prices must be positive numbers");
  }
  return title;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function cosineDistance(a: readonly number[], b: readonly number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na === 0 || nb === 0 ? 1 : 1 - dot / Math.sqrt(na * nb);
}

/** Order of the list: dated jobs first, newest date first, then the most recently changed. */
export function compareJobs(a: Pick<Job, "date" | "updatedAt">, b: Pick<Job, "date" | "updatedAt">): number {
  if (!a.date !== !b.date) return a.date ? -1 : 1;
  return b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt);
}

/* Browser preview ------------------------------------------------------------------------------ */

/** Bytes by SHA-256: IndexedDB in the browser, a Map in the tests. */
export interface BlobStore {
  get(hash: string): Promise<Uint8Array | null>;
  put(hash: string, bytes: Uint8Array): Promise<void>;
  delete(hash: string): Promise<void>;
}

export function memoryBlobStore(): BlobStore & { size(): number } {
  const m = new Map<string, Uint8Array>();
  return {
    async get(h) { return m.get(h) ?? null; },
    async put(h, b) { m.set(h, b.slice()); },
    async delete(h) { m.delete(h); },
    size: () => m.size,
  };
}

/** Bytes in IndexedDB (`timbr-library`, store `files`), for the browser preview. */
export function indexedDbBlobStore(name = "timbr-library"): BlobStore {
  let db: Promise<IDBDatabase> | null = null;
  const open = () => (db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
  const run = <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> =>
    open().then((d) => new Promise<T>((resolve, reject) => {
      const req = f(d.transaction("files", mode).objectStore("files"));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => reject(req.error);
    }));
  return {
    async get(h) {
      const v = await run<ArrayBuffer | Uint8Array | undefined>("readonly", (s) => s.get(h));
      return v ? new Uint8Array(v) : null;
    },
    async put(h, b) { await run("readwrite", (s) => s.put(b.slice(), h)); },
    async delete(h) { await run("readwrite", (s) => s.delete(h)); },
  };
}

const KEY = "timbr.library";
const SCHEMA_VERSION = 1;

type JobRow = Omit<Job, "files">;
type FileRow = Omit<LibraryFile, "hasText"> & { text: string | null };
interface EmbeddingRow {
  jobId: string;
  model: string;
  vector: number[];
  textHash: string;
}
interface Doc {
  schemaVersion: number;
  jobs: JobRow[];
  files: FileRow[];
  embeddings: EmbeddingRow[];
}

/** The library over one JSON document in a Storage (localStorage) and a BlobStore for the documents' bytes. */
export function localLibraryStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  blobs: BlobStore,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID().replace(/-/g, ""),
): LibraryStore {
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return { schemaVersion: SCHEMA_VERSION, jobs: [], files: [], embeddings: [] };
    const doc = JSON.parse(raw) as Doc;
    if (doc.schemaVersion > SCHEMA_VERSION) {
      throw new Error(`the library was written by a newer version of Fabriq (schema ${doc.schemaVersion}, this version knows ${SCHEMA_VERSION})`);
    }
    return doc;
  };
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  const toFile = ({ text, ...f }: FileRow): LibraryFile => ({ ...f, hasText: text !== null });
  const toJob = (doc: Doc, j: JobRow): Job => currentJob(structuredClone({ ...j, files: doc.files.filter((f) => f.jobId === j.id).map(toFile) }));
  const findJob = (doc: Doc, id: string) => {
    const j = doc.jobs.find((x) => x.id === id);
    if (!j) throw new Error(`no job ${id}`);
    return j;
  };
  const findFile = (doc: Doc, id: string) => {
    const f = doc.files.find((x) => x.id === id);
    if (!f) throw new Error(`no document ${id}`);
    return f;
  };
  const fields = (i: JobInput) => ({
    ...structuredClone(i), title: checkJob(i), customer: i.customer.trim(), date: i.date.trim(), currency: i.currency.trim().toUpperCase(), tags: cleanTags(i.tags),
  });
  const sorted = (doc: Doc, jobs: JobRow[]) =>
    jobs.map((j, i) => ({ j, i })).sort((a, b) => compareJobs(a.j, b.j) || b.i - a.i).map(({ j }) => toJob(doc, j));

  return {
    async list() {
      const doc = read();
      return sorted(doc, doc.jobs);
    },
    async get(id) {
      const doc = read();
      const j = doc.jobs.find((x) => x.id === id);
      return j ? toJob(doc, j) : null;
    },
    async create(input) {
      const doc = read();
      const at = now().toISOString();
      const row: JobRow = { ...fields(input), id: newId(), createdAt: at, updatedAt: at };
      doc.jobs.push(row);
      write(doc);
      return toJob(doc, row);
    },
    async update(id, input) {
      const doc = read();
      const j = findJob(doc, id);
      const row: JobRow = { ...fields(input), id, createdAt: j.createdAt, updatedAt: now().toISOString() };
      doc.jobs[doc.jobs.indexOf(j)] = row;
      write(doc);
      return toJob(doc, row);
    },
    async remove(id) {
      const doc = read();
      if (!doc.jobs.some((j) => j.id === id)) return false;
      const hashes = doc.files.filter((f) => f.jobId === id).map((f) => f.sha256);
      doc.jobs = doc.jobs.filter((j) => j.id !== id);
      doc.files = doc.files.filter((f) => f.jobId !== id);
      doc.embeddings = doc.embeddings.filter((e) => e.jobId !== id);
      write(doc);
      for (const h of hashes) await blobs.delete(h);
      return true;
    },
    async addFile(jobId, d) {
      const name = d.name.trim();
      if (!name) throw new Error("a document needs a name");
      if (!(DOCUMENT_KINDS as readonly string[]).includes(d.kind)) throw new Error(`unknown document kind ${d.kind}`);
      const sha256 = await sha256Hex(d.bytes);
      const doc = read();
      const job = findJob(doc, jobId);
      const existing = doc.files.find((f) => f.sha256 === sha256);
      if (existing) {
        const owner = findJob(doc, existing.jobId);
        return { duplicate: { jobId: owner.id, jobTitle: owner.title, fileId: existing.id } };
      }
      await blobs.put(sha256, d.bytes);
      const row: FileRow = { id: newId(), jobId, name, mediaType: d.mediaType, size: d.bytes.length, sha256, kind: d.kind, text: null, createdAt: now().toISOString() };
      doc.files.push(row);
      job.updatedAt = row.createdAt;
      write(doc);
      return { file: toFile(row) };
    },
    async readFile(fileId) {
      const f = findFile(read(), fileId);
      const bytes = await blobs.get(f.sha256);
      if (!bytes) throw new Error("the document's file cannot be read");
      return bytes;
    },
    async fileText(fileId) {
      return read().files.find((f) => f.id === fileId)?.text ?? null;
    },
    async setFileText(fileId, text) {
      const doc = read();
      findFile(doc, fileId).text = text === null ? null : text.slice(0, MAX_FILE_TEXT);
      write(doc);
    },
    async removeFile(fileId) {
      const doc = read();
      const f = doc.files.find((x) => x.id === fileId);
      if (!f) return false;
      doc.files = doc.files.filter((x) => x !== f);
      write(doc);
      await blobs.delete(f.sha256);
      return true;
    },
    async setEmbedding(jobId, model, vector, textHash) {
      if (!vector.length || !vector.every(Number.isFinite)) throw new Error("an embedding must be a non-empty list of numbers");
      const doc = read();
      findJob(doc, jobId);
      doc.embeddings = doc.embeddings.filter((e) => !(e.jobId === jobId && e.model === model));
      doc.embeddings.push({ jobId, model, vector: [...vector], textHash });
      write(doc);
    },
    async embeddingHashes(model) {
      return Object.fromEntries(read().embeddings.filter((e) => e.model === model).map((e) => [e.jobId, e.textHash]));
    },
    async vectorSearch(model, vector, k) {
      return read().embeddings
        .filter((e) => e.model === model && e.vector.length === vector.length)
        .map((e) => ({ jobId: e.jobId, distance: cosineDistance(e.vector, vector) }))
        .sort((a, b) => a.distance - b.distance || a.jobId.localeCompare(b.jobId))
        .slice(0, k);
    },
    async calibrationSet() {
      const doc = read();
      return doc.jobs
        .filter((j) => j.status === "reviewed" && j.design !== null && (j.actualPrice !== null || j.actualCost !== null))
        .map((j, i) => ({ j, i }))
        .sort((a, b) => a.j.date.localeCompare(b.j.date) || a.i - b.i)
        .map(({ j }) => toJob(doc, j));
    },
  };
}
