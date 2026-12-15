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
const SCHEMA_VERSION = 1;

interface VersionRow extends ProfileVersionSummary {
  profileJson: string;
}
interface Doc {
  schemaVersion: number;
  versions: VersionRow[];
  draft: { basedOn: number; updatedAt: string; profileJson: string } | null;
}

const toVersion = ({ profileJson, ...s }: VersionRow): ProfileVersion => ({ ...s, profile: JSON.parse(profileJson) as CompanyProfileInput });
const toSummary = ({ profileJson: _, ...s }: VersionRow): ProfileVersionSummary => s;

/** The profile store over one JSON document in a Storage (localStorage in the browser preview). */
export function localProfileStore(storage: Pick<Storage, "getItem" | "setItem">, now: () => Date = () => new Date()): ProfileStore {
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return { schemaVersion: SCHEMA_VERSION, versions: [], draft: null };
    const doc = JSON.parse(raw) as Doc;
    if (doc.schemaVersion > SCHEMA_VERSION) {
      throw new Error(`the profile was written by a newer version of Timbr (schema ${doc.schemaVersion}, this version knows ${SCHEMA_VERSION})`);
    }
    return doc;
  };
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  const insert = (doc: Doc, profile: CompanyProfileInput, note: string): VersionRow => {
    const { id, name } = identity(profile);
    const version = Math.max(0, ...doc.versions.map((v) => v.version)) + 1;
    const row: VersionRow = {
      version, profileId: id, name, publishedAt: now().toISOString(), note: note.trim(),
      profileJson: JSON.stringify({ ...profile, version }),
    };
    doc.versions.push(row);
    return row;
  };
  const latest = (doc: Doc) => doc.versions.reduce<VersionRow | null>((a, v) => (!a || v.version > a.version ? v : a), null);

  return {
    async seed(profile, note) {
      const doc = read();
      if (doc.versions.length) return null;
      const row = insert(doc, profile, note);
      write(doc);
      return toVersion(row);
    },
    async current() {
      const v = latest(read());
      return v && toVersion(v);
    },
    async versions() {
      return [...read().versions].sort((a, b) => b.version - a.version).map(toSummary);
    },
    async getVersion(version) {
      const v = read().versions.find((x) => x.version === version);
      return v ? toVersion(v) : null;
    },
    async getDraft() {
      const d = read().draft;
      return d && { basedOn: d.basedOn, updatedAt: d.updatedAt, profile: JSON.parse(d.profileJson) as CompanyProfileInput };
    },
    async saveDraft(profile, basedOn) {
      if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("profile is not an object");
      const doc = read();
      const profileJson = JSON.stringify(profile);
      doc.draft = { basedOn, updatedAt: now().toISOString(), profileJson };
      write(doc);
      return { basedOn, updatedAt: doc.draft.updatedAt, profile: JSON.parse(profileJson) as CompanyProfileInput };
    },
    async discardDraft() {
      const doc = read();
      doc.draft = null;
      write(doc);
    },
    async publish(profile, note) {
      const doc = read();
      const row = insert(doc, profile, note);
      doc.draft = null;
      write(doc);
      return toVersion(row);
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
