import { migrateDesign, type DesignInput, type DesignV1Input, type Quote } from "@timbr/engine";

/**
 * Projects and their stored quotes. On the desktop they live in SQLite in the Rust shell;
 * in the browser preview in one localStorage document. Both behave the same:
 * a quote's JSON is kept exactly as stored and numbered within its project; it is never changed.
 */

/**
 * A stored design in the current version: an older one (version 1) is migrated when a project is loaded and saved
 * as version 2 with the next change. Migration is total, so a design that was being edited (possibly invalid) loads
 * too; the engine then names what to fix.
 */
export function currentDesign(stored: unknown): DesignInput {
  return (stored as { schemaVersion?: unknown } | null)?.schemaVersion === 1 ? migrateDesign(stored as DesignV1Input) : (stored as DesignInput);
}

export interface ProjectInput {
  name: string;
  customer: string;
  notes: string;
  /** Opaque to storage (the engine validates it when quoting); always the current version once loaded. */
  design: DesignInput;
}

export interface Project extends ProjectInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectPatch = Partial<ProjectInput>;

export interface ProjectSummary {
  id: string;
  name: string;
  customer: string;
  createdAt: string;
  updatedAt: string;
  quoteCount: number;
}

/** What the history lists, copied from the quote when it was stored. */
export interface QuoteSummary {
  id: string;
  projectId: string;
  number: number;
  createdAt: string;
  market: string;
  currency: string;
  channel: string;
  /** Total including VAT; null when the quote has no price. */
  gross: number | null;
  engineVersion: string;
  profileId: string;
  profileVersion: number;
}

export interface StoredQuote extends QuoteSummary {
  /** The snapshot exactly as stored, and its parsed form for display. */
  quoteJson: string;
  quote: Quote;
}

export interface ProjectStore {
  list(): Promise<ProjectSummary[]>;
  get(id: string): Promise<Project | null>;
  create(input: ProjectInput): Promise<Project>;
  update(id: string, patch: ProjectPatch): Promise<Project>;
  /** Removes the project and its quotes. */
  remove(id: string): Promise<boolean>;
  /** Copies customer, notes and design under a new name, without quotes. */
  duplicate(id: string, name: string): Promise<Project>;
  /** Adds the project only if the store was never seeded. */
  seed(input: ProjectInput): Promise<Project | null>;
  listQuotes(projectId: string): Promise<QuoteSummary[]>;
  getQuote(id: string): Promise<StoredQuote | null>;
  createQuote(projectId: string, quote: Quote): Promise<QuoteSummary>;
}

/** The summary fields a quote must carry; mirrors the Rust store. */
export function quoteFields(q: unknown): Omit<QuoteSummary, "id" | "projectId" | "number"> {
  const o = (q ?? {}) as Record<string, unknown>;
  const at = (path: string[]): unknown => path.reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined), o);
  const str = (...path: string[]) => {
    const v = at(path);
    if (typeof v !== "string") throw new Error(`not a quote: missing /${path.join("/")}`);
    return v;
  };
  if (!("price" in o)) throw new Error("not a quote: missing /price");
  const price = o.price as { gross?: unknown } | null;
  if (price !== null && typeof price?.gross !== "number") throw new Error("not a quote: missing /price/gross");
  if (!Number.isInteger(o.profileVersion)) throw new Error("not a quote: missing /profileVersion");
  return {
    createdAt: str("createdAt"),
    market: str("market", "code"),
    currency: str("market", "currency"),
    channel: str("channel"),
    gross: price === null ? null : (price.gross as number),
    engineVersion: str("engineVersion"),
    profileId: str("profileId"),
    profileVersion: o.profileVersion as number,
  };
}

const checkName = (name: string) => {
  const n = name.trim();
  if (!n) throw new Error("a project needs a name");
  return n;
};

/* Browser preview ------------------------------------------------------------------------------ */

const KEY = "timbr.projects";
const SCHEMA_VERSION = 1;

interface ProjectRow {
  id: string;
  name: string;
  customer: string;
  notes: string;
  designJson: string;
  createdAt: string;
  updatedAt: string;
}
type QuoteRow = QuoteSummary & { quoteJson: string };
interface Doc {
  schemaVersion: number;
  seeded: boolean;
  projects: ProjectRow[];
  quotes: QuoteRow[];
}

const toProject = (r: ProjectRow): Project => ({
  id: r.id, name: r.name, customer: r.customer, notes: r.notes,
  design: currentDesign(JSON.parse(r.designJson)), createdAt: r.createdAt, updatedAt: r.updatedAt,
});
const toSummary = ({ quoteJson: _, ...s }: QuoteRow): QuoteSummary => s;

/** The store over one JSON document in a Storage (localStorage in the browser preview). */
export function localProjectStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID().replace(/-/g, ""),
): ProjectStore {
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return { schemaVersion: SCHEMA_VERSION, seeded: false, projects: [], quotes: [] };
    const doc = JSON.parse(raw) as Doc;
    if (doc.schemaVersion > SCHEMA_VERSION) {
      throw new Error(`the projects were written by a newer version of timbr (schema ${doc.schemaVersion}, this version knows ${SCHEMA_VERSION})`);
    }
    return doc;
  };
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  const find = (doc: Doc, id: string) => {
    const p = doc.projects.find((x) => x.id === id);
    if (!p) throw new Error(`no project ${id}`);
    return p;
  };
  const insert = (doc: Doc, input: ProjectInput): ProjectRow => {
    const at = now().toISOString();
    const row = { id: newId(), name: checkName(input.name), customer: input.customer.trim(), notes: input.notes, designJson: JSON.stringify(input.design), createdAt: at, updatedAt: at };
    doc.projects.push(row);
    return row;
  };

  return {
    async list() {
      const doc = read();
      return doc.projects
        .map((p, i) => ({ p, i }))
        .sort((a, b) => b.p.updatedAt.localeCompare(a.p.updatedAt) || b.i - a.i)
        .map(({ p }) => ({
          id: p.id, name: p.name, customer: p.customer, createdAt: p.createdAt, updatedAt: p.updatedAt,
          quoteCount: doc.quotes.filter((q) => q.projectId === p.id).length,
        }));
    },
    async get(id) {
      const p = read().projects.find((x) => x.id === id);
      return p ? toProject(p) : null;
    },
    async create(input) {
      const doc = read();
      const row = insert(doc, input);
      write(doc);
      return toProject(row);
    },
    async update(id, patch) {
      const doc = read();
      const p = find(doc, id);
      const next: ProjectRow = {
        ...p,
        name: patch.name !== undefined ? checkName(patch.name) : p.name,
        customer: patch.customer !== undefined ? patch.customer.trim() : p.customer,
        notes: patch.notes ?? p.notes,
        designJson: patch.design !== undefined ? JSON.stringify(patch.design) : p.designJson,
        updatedAt: now().toISOString(),
      };
      doc.projects[doc.projects.indexOf(p)] = next;
      write(doc);
      return toProject(next);
    },
    async remove(id) {
      const doc = read();
      const before = doc.projects.length;
      doc.projects = doc.projects.filter((p) => p.id !== id);
      doc.quotes = doc.quotes.filter((q) => q.projectId !== id);
      write(doc);
      return doc.projects.length < before;
    },
    async duplicate(id, name) {
      const doc = read();
      const p = find(doc, id);
      const at = now().toISOString();
      const row = { ...p, id: newId(), name: checkName(name), createdAt: at, updatedAt: at };
      doc.projects.push(row);
      write(doc);
      return toProject(row);
    },
    async seed(input) {
      const doc = read();
      if (doc.seeded) return null;
      const row = insert(doc, input);
      doc.seeded = true;
      write(doc);
      return toProject(row);
    },
    async listQuotes(projectId) {
      return read().quotes.filter((q) => q.projectId === projectId).sort((a, b) => b.number - a.number).map(toSummary);
    },
    async getQuote(id) {
      const q = read().quotes.find((x) => x.id === id);
      return q ? { ...q, quote: JSON.parse(q.quoteJson) as Quote } : null;
    },
    async createQuote(projectId, quote) {
      const quoteJson = JSON.stringify(quote);
      const fields = quoteFields(JSON.parse(quoteJson));
      const doc = read();
      find(doc, projectId);
      const number = Math.max(0, ...doc.quotes.filter((q) => q.projectId === projectId).map((q) => q.number)) + 1;
      const row: QuoteRow = { id: newId(), projectId, number, ...fields, quoteJson };
      doc.quotes.push(row);
      write(doc);
      return toSummary(row);
    },
  };
}
