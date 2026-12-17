import { flattenProject, isProjectDesign, migrateDesign, migrateProjectDesign, type DesignInput, type DesignV1Input, type ProjectDesignInput, type Quote } from "@timbr/engine";
import { defaultScene, parseScene, type ProfileLink, type ProjectRef, type Scene } from "@timbr/project-file";
import { stable } from "./workspace/settings";

/**
 * Projects and their stored quotes. On the desktop they live in SQLite in the Rust shell;
 * in the browser preview in one localStorage document. Both behave the same:
 * a quote's JSON is kept exactly as stored and numbered within its project; it is never changed.
 */

/**
 * A stored project design in the current version (3, meubles): an older one (version 1 or 2) becomes one meuble named
 * after the project when the project is loaded, and is saved as version 3 with the next change. Migration is total, so
 * a design that was being edited (possibly invalid) loads too; the engine then names what to fix.
 */
export function currentDesign(stored: unknown, projectName: string): ProjectDesignInput {
  return migrateProjectDesign(stored, projectName);
}

/**
 * A stored design as one meuble's version 2 design (library jobs, quotes): version 1 is migrated, a whole project
 * (version 3) is flattened (its meubles side by side).
 */
export function currentMeubleDesign(stored: unknown): DesignInput {
  if (isProjectDesign(stored)) return flattenProject(stored);
  return (stored as { schemaVersion?: unknown } | null)?.schemaVersion === 1 ? migrateDesign(stored as DesignV1Input) : (stored as DesignInput);
}

export interface ProjectInput {
  name: string;
  customer: string;
  notes: string;
  /** Opaque to storage (the engine validates it when building); always the current version (3) once loaded. */
  design: ProjectDesignInput;
}

export interface Project extends ProjectInput {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** The `.timbr` file the project is saved to, when it is outside the workspace (desktop only); null for one of the workspace. */
  filePath: string | null;
  /** PNG data URL of the front elevation. */
  thumbnail: string | null;
  /** The project of a workspace that file was made from. */
  origin: ProjectRef | null;
  /** The file's modification time (ms since the epoch) as last read or written. */
  modified: string | null;
  /** The presentation scene (the default scene until Present mode is used). */
  scene: Scene;
  /** The profile it was made with; null for a project from before several profiles. */
  profileLink: ProfileLink | null;
  /** It has changes since it was last saved: they are kept on this computer only. */
  unsaved: boolean;
}

export type ProjectPatch = Partial<ProjectInput> & {
  thumbnail?: string;
  scene?: Scene;
  profileLink?: ProfileLink;
  /** All of it is a change to save, also the customer and the notes, which are otherwise saved at once. */
  draft?: boolean;
};

/** The file of a project outside the workspace. `createdAt`: when the project was created, as the file says. */
export interface FileLink {
  path: string;
  modified: string | null;
  createdAt: string;
  origin: ProjectRef | null;
}

/** A stored scene (JSON text or nothing) as a scene. */
export const storedScene = (json: string | null | undefined): Scene => (json ? parseScene(JSON.parse(json)) : defaultScene());

export interface ProjectSummary {
  id: string;
  name: string;
  customer: string;
  createdAt: string;
  updatedAt: string;
  quoteCount: number;
  filePath: string | null;
  thumbnail: string | null;
  /** The project has a file and it is not there any more. */
  fileMissing: boolean;
  /** It has changes since it was last saved. */
  unsaved: boolean;
}

export type AssetRole = "source" | "texture" | "render" | "other";

/** An asset of a project (a source drawing for now), stored once per SHA-256. */
export interface ProjectAsset {
  sha256: string;
  name: string;
  mediaType: string;
  size: number;
  role: AssetRole;
  addedAt: string;
  /** The meuble a source drawing belongs to; null for the whole project (and assets kept before meubles). */
  meubleId?: string | null;
}

export interface AssetInput {
  name: string;
  mediaType: string;
  role: AssetRole;
  bytes: Uint8Array;
  /** The meuble a source drawing belongs to. */
  meubleId?: string | null | undefined;
}

/**
 * The source drawing of a meuble: the one it names, else one linked to it, else (a project of one meuble) the first
 * source of the project.
 */
export function meubleSource(assets: readonly ProjectAsset[], meuble: { id: string; sourceAssetSha?: string | undefined } | null, only: boolean): ProjectAsset | null {
  const sources = assets.filter((a) => a.role === "source");
  if (!meuble) return sources[0] ?? null;
  return sources.find((a) => a.sha256 === meuble.sourceAssetSha)
    ?? sources.find((a) => a.meubleId === meuble.id)
    ?? (only ? sources.find((a) => !a.meubleId) ?? sources[0] ?? null : null);
}

/** Bytes by SHA-256 (IndexedDB in the browser preview, memory in tests). */
export interface AssetBlobs {
  get(sha256: string): Promise<Uint8Array | null>;
  put(sha256: string, bytes: Uint8Array): Promise<void>;
  delete(sha256: string): Promise<void>;
}

export function memoryAssetBlobs(): AssetBlobs {
  const m = new Map<string, Uint8Array>();
  return {
    async get(h) { return m.get(h) ?? null; },
    async put(h, b) { m.set(h, b.slice()); },
    async delete(h) { m.delete(h); },
  };
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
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

/**
 * A change of a project (its design, its scene, its assets) is stored at once as a draft: the project `unsaved`, until
 * `save` or `discard`, or until it is again as it was. A new project, and a new name, customer or notes, are saved at
 * once. `src-tauri/src/project_saved.rs`.
 */
export interface ProjectStore {
  list(): Promise<ProjectSummary[]>;
  get(id: string): Promise<Project | null>;
  /** `file`: a project outside the workspace, in this file (another one that had it goes). */
  create(input: ProjectInput, file?: FileLink): Promise<Project>;
  update(id: string, patch: ProjectPatch): Promise<Project>;
  /** The project counts as it is now. */
  save(id: string): Promise<Project>;
  /** The project is again as it was last saved. */
  discard(id: string): Promise<Project>;
  /** Removes the project, its quotes and its assets (never a project file). */
  remove(id: string): Promise<boolean>;
  /** Copies customer, notes, design, thumbnail and assets under a new name, without quotes and without a file. */
  duplicate(id: string, name: string): Promise<Project>;
  /** The project saved to this file, if one is. */
  findByFile(path: string): Promise<Project | null>;
  /** A project outside the workspace is in this file from now on; another one that had it goes. */
  linkFile(id: string, path: string, modified: string | null): Promise<Project>;
  /**
   * A project outside the workspace becomes one of it; its file stays, as a copy. `asNew`: it is not the project the
   * file was made from any more, and is dated from now.
   */
  toWorkspace(id: string, asNew: boolean): Promise<Project>;
  /** Keeps an asset; the same bytes twice in one project are one asset. */
  addAsset(projectId: string, asset: AssetInput): Promise<ProjectAsset>;
  /** Links an asset to a meuble (null: the whole project). */
  setAssetMeuble(projectId: string, sha256: string, meubleId: string | null): Promise<boolean>;
  /** Removes an asset of the project (its bytes go when no project uses them). */
  removeAsset(projectId: string, sha256: string): Promise<boolean>;
  listAssets(projectId: string): Promise<ProjectAsset[]>;
  readAsset(projectId: string, sha256: string): Promise<Uint8Array>;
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
  /** Absent in documents written before project files. */
  thumbnail?: string | null;
  /** Absent before presentation scenes. */
  sceneJson?: string | null;
  /** Absent before several profiles. */
  profileLink?: ProfileLink | null;
  /** Outside the workspace only. */
  filePath?: string | null;
  modified?: string | null;
  origin?: ProjectRef | null;
}
type QuoteRow = QuoteSummary & { quoteJson: string };
type AssetRow = ProjectAsset & { projectId: string };
interface Doc {
  schemaVersion: number;
  seeded: boolean;
  projects: ProjectRow[];
  quotes: QuoteRow[];
  /** Absent in documents written before project files. */
  assets?: AssetRow[];
  /** The projects with unsaved changes as they were last saved. */
  saved?: Record<string, SavedCopy>;
}
export interface SavedCopy {
  project: ProjectRow;
  assets: AssetRow[];
}

/** What a project says, to compare: not its thumbnail, its dates and the profile it was opened with. */
function substance(p: ProjectRow, assets: AssetRow[]): string {
  return stable([
    p.name, p.customer, p.notes, JSON.parse(p.designJson), p.sceneJson ? JSON.parse(p.sceneJson) : null,
    assets.map((a) => [a.sha256, a.name, a.mediaType, a.role, a.meubleId ?? null]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);
}

const toProject = (r: ProjectRow, unsaved: boolean): Project => ({
  id: r.id, name: r.name, customer: r.customer, notes: r.notes,
  design: currentDesign(JSON.parse(r.designJson), r.name), createdAt: r.createdAt, updatedAt: r.updatedAt,
  filePath: r.filePath ?? null, origin: r.origin ?? null, thumbnail: r.thumbnail ?? null, modified: r.modified ?? null, scene: storedScene(r.sceneJson), profileLink: r.profileLink ?? null, unsaved,
});
const toAsset = ({ projectId: _, ...a }: AssetRow): ProjectAsset => ({ ...a, meubleId: a.meubleId ?? null });
const toSummary = ({ quoteJson: _, ...s }: QuoteRow): QuoteSummary => s;

/** The store over one JSON document in a Storage (localStorage in the browser preview). */
export function localProjectStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID().replace(/-/g, ""),
  blobs: AssetBlobs = memoryAssetBlobs(),
): ProjectStore {
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return { schemaVersion: SCHEMA_VERSION, seeded: false, projects: [], quotes: [] };
    const doc = JSON.parse(raw) as Doc;
    if (doc.schemaVersion > SCHEMA_VERSION) {
      throw new Error(`the projects were written by a newer version of Fabriq (schema ${doc.schemaVersion}, this version knows ${SCHEMA_VERSION})`);
    }
    return doc;
  };
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  const find = (doc: Doc, id: string) => {
    const p = doc.projects.find((x) => x.id === id);
    if (!p) throw new Error(`no project ${id}`);
    return p;
  };
  const ownAssets = (doc: Doc, id: string) => (doc.assets ?? []).filter((a) => a.projectId === id);
  const isDraft = (doc: Doc, id: string) => !!doc.saved?.[id];
  const dropUnused = async (doc: Doc, shas: string[]) => {
    const used = new Set([...(doc.assets ?? []), ...Object.values(doc.saved ?? {}).flatMap((c) => c.assets)].map((a) => a.sha256));
    for (const h of new Set(shas)) if (!used.has(h)) await blobs.delete(h);
  };
  const putBack = (doc: Doc, id: string): string[] => {
    const copy = doc.saved?.[id];
    if (!copy) return [];
    const gone = ownAssets(doc, id).map((a) => a.sha256);
    doc.projects = doc.projects.map((p) => (p.id === id ? copy.project : p));
    doc.assets = [...(doc.assets ?? []).filter((a) => a.projectId !== id), ...copy.assets];
    delete doc.saved![id];
    return gone;
  };
  /** Makes a change of the project a draft, or ends it when the project is again as it was saved. */
  const draft = async (doc: Doc, id: string, change: () => void) => {
    doc.saved ??= {};
    doc.saved[id] ??= structuredClone({ project: find(doc, id), assets: ownAssets(doc, id) });
    const copy = doc.saved[id]!;
    change();
    const same = substance(copy.project, copy.assets) === substance(find(doc, id), ownAssets(doc, id));
    const gone = same ? putBack(doc, id) : [];
    write(doc);
    await dropUnused(doc, gone);
  };
  const insert = (doc: Doc, input: ProjectInput): ProjectRow => {
    const at = now().toISOString();
    const row = { id: newId(), name: checkName(input.name), customer: input.customer.trim(), notes: input.notes, designJson: JSON.stringify(input.design), createdAt: at, updatedAt: at };
    doc.projects.push(row);
    return row;
  };

  const remove = async (id: string): Promise<boolean> => {
    const doc = read();
    const before = doc.projects.length;
    doc.projects = doc.projects.filter((p) => p.id !== id);
    doc.quotes = doc.quotes.filter((q) => q.projectId !== id);
    const gone = [...ownAssets(doc, id), ...(doc.saved?.[id]?.assets ?? [])].map((a) => a.sha256);
    doc.assets = (doc.assets ?? []).filter((a) => a.projectId !== id);
    if (doc.saved) delete doc.saved[id];
    write(doc);
    await dropUnused(doc, gone);
    return doc.projects.length < before;
  };
  /** A file has one project: another one that had it was a copy of what the file was. */
  const dropFileOf = async (path: string, but?: string) => {
    const p = read().projects.find((x) => x.filePath === path && x.id !== but);
    if (p) await remove(p.id);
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
          filePath: p.filePath ?? null, thumbnail: p.thumbnail ?? null, fileMissing: false, unsaved: isDraft(doc, p.id),
        }));
    },
    async get(id) {
      const doc = read();
      const p = doc.projects.find((x) => x.id === id);
      return p ? toProject(p, isDraft(doc, id)) : null;
    },
    async create(input, file) {
      if (file) await dropFileOf(file.path);
      const doc = read();
      const row = insert(doc, input);
      if (file) Object.assign(row, { filePath: file.path, modified: file.modified, origin: file.origin, createdAt: file.createdAt });
      write(doc);
      return toProject(row, false);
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
        thumbnail: patch.thumbnail ?? p.thumbnail ?? null,
        sceneJson: patch.scene !== undefined ? JSON.stringify(patch.scene) : p.sceneJson ?? null,
        profileLink: patch.profileLink ?? p.profileLink ?? null,
        // The profile it was opened with is not a change of the project.
        updatedAt: Object.keys(patch).every((k) => k === "profileLink") ? p.updatedAt : now().toISOString(),
      };
      const put = () => void (doc.projects[doc.projects.indexOf(p)] = next);
      if (patch.draft || patch.design !== undefined || patch.scene !== undefined) await draft(doc, id, put);
      else put();
      // Saved at once, the rest of the draft is not.
      const copy = doc.saved?.[id];
      if (copy && !patch.draft) copy.project = { ...copy.project, ...(patch.name !== undefined ? { name: next.name } : {}), ...(patch.customer !== undefined ? { customer: next.customer } : {}), ...(patch.notes !== undefined ? { notes: next.notes } : {}) };
      write(doc);
      return toProject(find(doc, id), isDraft(doc, id));
    },
    async save(id) {
      const doc = read();
      const p = find(doc, id);
      const before = doc.saved?.[id];
      if (before) {
        delete doc.saved![id];
        write(doc);
        await dropUnused(doc, before.assets.map((a) => a.sha256));
      }
      return toProject(p, false);
    },
    async discard(id) {
      const doc = read();
      find(doc, id);
      const gone = putBack(doc, id);
      write(doc);
      await dropUnused(doc, gone);
      return toProject(find(doc, id), false);
    },
    remove,
    async duplicate(id, name) {
      const doc = read();
      const p = find(doc, id);
      const at = now().toISOString();
      const row = { ...p, id: newId(), name: checkName(name), createdAt: at, updatedAt: at, filePath: null, modified: null, origin: null };
      doc.projects.push(row);
      doc.assets = [...(doc.assets ?? []), ...(doc.assets ?? []).filter((a) => a.projectId === id).map((a) => ({ ...a, projectId: row.id }))];
      write(doc);
      return toProject(row, false);
    },
    async findByFile(path) {
      const doc = read();
      const p = doc.projects.find((x) => x.filePath === path);
      return p ? toProject(p, isDraft(doc, p.id)) : null;
    },
    async linkFile(id, path, modified) {
      await dropFileOf(path, id);
      const doc = read();
      Object.assign(find(doc, id), { filePath: path, modified });
      write(doc);
      return toProject(find(doc, id), isDraft(doc, id));
    },
    async toWorkspace(id, asNew) {
      const doc = read();
      Object.assign(find(doc, id), { filePath: null, modified: null, origin: null, ...(asNew ? { createdAt: now().toISOString() } : {}) });
      write(doc);
      return toProject(find(doc, id), isDraft(doc, id));
    },
    async addAsset(projectId, a) {
      const sha256 = await sha256Hex(a.bytes);
      const doc = read();
      find(doc, projectId);
      doc.assets ??= [];
      const existing = doc.assets.find((x) => x.projectId === projectId && x.sha256 === sha256);
      if (existing) {
        if (a.meubleId && !existing.meubleId) await draft(doc, projectId, () => void (existing.meubleId = a.meubleId!));
        return toAsset(existing);
      }
      await blobs.put(sha256, a.bytes);
      const row: AssetRow = { projectId, sha256, name: a.name.trim(), mediaType: a.mediaType, size: a.bytes.length, role: a.role, addedAt: now().toISOString(), meubleId: a.meubleId ?? null };
      await draft(doc, projectId, () => void doc.assets!.push(row));
      return toAsset(row);
    },
    async setAssetMeuble(projectId, sha256, meubleId) {
      const doc = read();
      const row = (doc.assets ?? []).find((a) => a.projectId === projectId && a.sha256 === sha256);
      if (!row) return false;
      await draft(doc, projectId, () => void (row.meubleId = meubleId));
      return true;
    },
    async removeAsset(projectId, sha256) {
      const doc = read();
      const mine = (a: AssetRow) => a.projectId === projectId && a.sha256 === sha256;
      if (!(doc.assets ?? []).some(mine)) return false;
      await draft(doc, projectId, () => void (doc.assets = doc.assets!.filter((a) => !mine(a))));
      await dropUnused(doc, [sha256]);
      return true;
    },
    async listAssets(projectId) {
      return (read().assets ?? []).filter((a) => a.projectId === projectId).map(toAsset);
    },
    async readAsset(projectId, sha256) {
      if (!(read().assets ?? []).some((a) => a.projectId === projectId && a.sha256 === sha256)) throw new Error(`no asset ${sha256} in project ${projectId}`);
      const bytes = await blobs.get(sha256);
      if (!bytes) throw new Error("the asset's bytes are missing");
      return bytes;
    },
    async seed(input) {
      const doc = read();
      if (doc.seeded) return null;
      const row = insert(doc, input);
      doc.seeded = true;
      write(doc);
      return toProject(row, false);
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
