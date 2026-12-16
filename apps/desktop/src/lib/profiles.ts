import { diffProfiles, type CompanyProfileInput } from "@timbr/engine";

/**
 * The workshop's company profile. The interface shows one profile, edited in place and put in use by `applyProfile`;
 * underneath, the store keeps each profile put in use as a snapshot that never changes (records point to it), and
 * the edits not yet put in use (with problems to fix, or not yet applied) as one draft.
 * On the desktop they live in SQLite in the Rust shell; in the browser preview in one localStorage document.
 * Publishing stores the draft as the next version (its `version` field set to that number) and removes the draft.
 */

export interface ProfileVersionSummary {
  version: number;
  profileId: string;
  name: string;
  publishedAt: string;
  note: string;
}

export interface ProfileVersion extends ProfileVersionSummary {
  profile: CompanyProfileInput;
}

export interface ProfileDraft {
  /** The published version the draft started from. */
  basedOn: number;
  updatedAt: string;
  /** May be invalid for the engine while it is edited. */
  profile: CompanyProfileInput;
}

export interface ProfileStore {
  /** Stores the profile as version 1 when no version exists yet. */
  seed(profile: CompanyProfileInput, note: string): Promise<ProfileVersion | null>;
  /** The latest published version. */
  current(): Promise<ProfileVersion | null>;
  /** Published versions, newest first. */
  versions(): Promise<ProfileVersionSummary[]>;
  getVersion(version: number): Promise<ProfileVersion | null>;
  getDraft(): Promise<ProfileDraft | null>;
  saveDraft(profile: CompanyProfileInput, basedOn: number): Promise<ProfileDraft>;
  discardDraft(): Promise<void>;
  publish(profile: CompanyProfileInput, note: string): Promise<ProfileVersion>;

  /** The profiles of this computer. Everything above is about the one in use. */
  slots(): Promise<ProfileSlot[]>;
  /** Adds a profile, not yet in use; one removed earlier (same id) comes back with this content. */
  createSlot(input: { id?: string; name: string; profile: CompanyProfileInput; note?: string; settings: unknown; shared: unknown }): Promise<ProfileSlot>;
  activateSlot(id: string): Promise<void>;
  updateSlot(id: string, patch: Partial<Pick<ProfileSlot, "name" | "settings" | "shared">>): Promise<void>;
  /** Takes a profile off this computer (not the one in use); its versions stay for the quotes that name them. */
  removeSlot(id: string): Promise<void>;
  /** The latest version of any profile of this computer. */
  slotProfile(id: string): Promise<ProfileVersion | null>;
}

/** A profile of this computer. `settings` and `shared` belong to `sharing/`. */
export interface ProfileSlot {
  id: string;
  name: string;
  createdAt: string;
  active: boolean;
  /** Its settings as they were when it was last left. */
  settings: unknown;
  /** Its link to the shared folder (`SharedLink`); null when it is not shared. */
  shared: unknown;
}

/** id and name, which the store copies into its version list; the rest of the schema is the engine's to check. */
function identity(profile: unknown): { id: string; name: string } {
  const p = profile as { id?: unknown; name?: unknown } | null;
  if (!p || typeof p !== "object" || Array.isArray(p)) throw new Error("profile is not an object");
  if (typeof p.id !== "string") throw new Error("not a profile: missing /id");
  if (typeof p.name !== "string") throw new Error("not a profile: missing /name");
  return { id: p.id, name: p.name };
}

/* Browser preview ------------------------------------------------------------------------------ */

const KEY = "timbr.profiles";
const SCHEMA_VERSION = 2;

interface VersionRow extends ProfileVersionSummary {
  profileJson: string;
  slot: string;
}
interface DraftRow { basedOn: number; updatedAt: string; profileJson: string }
type SlotRow = Omit<ProfileSlot, "active"> & { removed?: boolean };
interface Doc {
  schemaVersion: number;
  slots: SlotRow[];
  active: string;
  versions: VersionRow[];
  drafts: Record<string, DraftRow>;
}
/** Before several profiles: one draft, versions without a profile. */
interface DocV1 {
  schemaVersion: 1;
  versions: Array<Omit<VersionRow, "slot">>;
  draft: DraftRow | null;
}

const toSummary = ({ profileJson: _, slot: _slot, ...s }: VersionRow): ProfileVersionSummary => s;
const toVersion = (v: VersionRow): ProfileVersion => ({ ...toSummary(v), profile: JSON.parse(v.profileJson) as CompanyProfileInput });

/** The profile store over one JSON document in a Storage (localStorage in the browser preview). */
export function localProfileStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16),
): ProfileStore {
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  const first = (name: string, versions: DocV1["versions"] = [], draft: DraftRow | null = null): Doc => {
    const id = newId();
    const doc: Doc = {
      schemaVersion: SCHEMA_VERSION, active: id, slots: [{ id, name, createdAt: now().toISOString(), settings: {}, shared: null }],
      versions: versions.map((v) => ({ ...v, slot: id })), drafts: draft ? { [id]: draft } : {},
    };
    write(doc);
    return doc;
  };
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return first("");
    const doc = JSON.parse(raw) as Doc | DocV1;
    if (doc.schemaVersion > SCHEMA_VERSION) {
      throw new Error(`the profile was written by a newer version of Timbr (schema ${doc.schemaVersion}, this version knows ${SCHEMA_VERSION})`);
    }
    if (!("slots" in doc)) return first([...doc.versions].sort((a, b) => b.version - a.version)[0]?.name ?? "", doc.versions, doc.draft);
    return doc;
  };
  const insert = (doc: Doc, slot: string, profile: CompanyProfileInput, note: string): VersionRow => {
    const { id, name } = identity(profile);
    const version = Math.max(0, ...doc.versions.map((v) => v.version)) + 1;
    const row: VersionRow = {
      version, profileId: id, name, publishedAt: now().toISOString(), note: note.trim(),
      profileJson: JSON.stringify({ ...profile, version }), slot,
    };
    doc.versions.push(row);
    return row;
  };
  const latest = (doc: Doc, slot: string) => doc.versions.reduce<VersionRow | null>((a, v) => (v.slot === slot && (!a || v.version > a.version) ? v : a), null);
  const toDraft = (d: DraftRow | undefined): ProfileDraft | null => (d ? { basedOn: d.basedOn, updatedAt: d.updatedAt, profile: JSON.parse(d.profileJson) as CompanyProfileInput } : null);
  const slotOf = (doc: Doc, id: string): SlotRow => {
    const s = doc.slots.find((x) => x.id === id && !x.removed);
    if (!s) throw new Error(`not_found: no profile ${id}`);
    return s;
  };
  const toSlot = (doc: Doc, { removed: _, ...s }: SlotRow): ProfileSlot => ({ ...s, active: s.id === doc.active });

  return {
    async seed(profile, note) {
      const doc = read();
      if (doc.versions.length) return null;
      const row = insert(doc, doc.active, profile, note);
      const slot = slotOf(doc, doc.active);
      slot.name ||= row.name;
      write(doc);
      return toVersion(row);
    },
    async current() {
      const doc = read();
      const v = latest(doc, doc.active);
      return v && toVersion(v);
    },
    async versions() {
      const doc = read();
      return doc.versions.filter((v) => v.slot === doc.active).sort((a, b) => b.version - a.version).map(toSummary);
    },
    async getVersion(version) {
      const v = read().versions.find((x) => x.version === version);
      return v ? toVersion(v) : null;
    },
    async getDraft() {
      const doc = read();
      return toDraft(doc.drafts[doc.active]);
    },
    async saveDraft(profile, basedOn) {
      if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("profile is not an object");
      const doc = read();
      const draft = { basedOn, updatedAt: now().toISOString(), profileJson: JSON.stringify(profile) };
      doc.drafts[doc.active] = draft;
      write(doc);
      return toDraft(draft)!;
    },
    async discardDraft() {
      const doc = read();
      delete doc.drafts[doc.active];
      write(doc);
    },
    async publish(profile, note) {
      const doc = read();
      const row = insert(doc, doc.active, profile, note);
      delete doc.drafts[doc.active];
      write(doc);
      return toVersion(row);
    },
    async slots() {
      const doc = read();
      return doc.slots.filter((s) => !s.removed).map((s) => toSlot(doc, s));
    },
    async createSlot({ id = newId(), name, profile, note = "", settings, shared }) {
      const doc = read();
      if (doc.slots.some((s) => s.id === id && !s.removed)) throw new Error("exists: this profile is on this computer already");
      const row: SlotRow = { id, name: name.trim(), createdAt: now().toISOString(), settings, shared };
      doc.slots = [...doc.slots.filter((s) => s.id !== id), row];
      insert(doc, id, profile, note);
      write(doc);
      return toSlot(doc, row);
    },
    async activateSlot(id) {
      const doc = read();
      doc.active = slotOf(doc, id).id;
      write(doc);
    },
    async updateSlot(id, patch) {
      const doc = read();
      Object.assign(slotOf(doc, id), patch);
      write(doc);
    },
    async removeSlot(id) {
      const doc = read();
      if (id === doc.active) throw new Error("in_use: this profile is in use");
      slotOf(doc, id).removed = true;
      delete doc.drafts[id];
      write(doc);
    },
    async slotProfile(id) {
      const doc = read();
      const v = latest(doc, id);
      return v && toVersion(v);
    },
  };
}

/** A file name for an exported profile: `profile-atelier-demo.json`. */
export function exportName(profile: { id?: unknown }): string {
  const id = typeof profile.id === "string" && profile.id.trim() ? profile.id.trim() : "profile";
  return `profile-${id.replace(/[^\p{L}\p{N}._-]+/gu, "-")}.json`;
}

/**
 * Puts an edited profile in use. The interface has no versions: each profile put in use is still stored as the next
 * snapshot, because jobs, quotes and calibration runs point to the profile they were made with. Nothing is stored
 * when the profile is the one in use already (the leftover edits are dropped).
 */
export async function applyProfile(store: ProfileStore, profile: CompanyProfileInput): Promise<ProfileVersion | null> {
  const current = await store.current();
  if (current && diffProfiles(current.profile, profile).length === 0) {
    await store.discardDraft();
    return null;
  }
  return store.publish(profile, "");
}
