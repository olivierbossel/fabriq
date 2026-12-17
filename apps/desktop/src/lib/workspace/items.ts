import { textureMaps, type Texture } from "@timbr/engine";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { indexedDbBlobStore } from "../library/store";
import type { Kind } from "./files";
import { previewName, previewStorage } from "./registry";
import { stable } from "./settings";

/**
 * The items of the open workspace on this computer, and where each stands with the folder
 * (`src-tauri/src/workspace_items.rs`). An item travels as its rows, by table; the only thing read in them is a
 * project's name and the ids of its quotes, to keep a copy of it.
 */
export type Changes = number | string;

export interface LocalItem {
  kind: Kind;
  id: string;
  /** The state of its content, given back with what was read. */
  changes: Changes;
  /** Not in the folder as it is. */
  changed: boolean;
  /** Its number in the folder when it was last sent or received; 0: never. */
  number: number;
  /** Deleted here. */
  gone: boolean;
  /** A project with unsaved changes: the rest is said of it as last saved. */
  draft?: boolean;
}

export interface ItemContent {
  data: unknown;
  /** The SHA-256 of the files it needs. */
  files: string[];
  changes: Changes;
}

/** For `mark`: it still has to be sent. */
export const UNSENT = -1;

export interface ItemStore {
  list(): Promise<LocalItem[]>;
  /** A project is read as last saved, or with its unsaved changes (`draft`). */
  read(kind: Kind, id: string, draft?: boolean): Promise<ItemContent | null>;
  /** Puts an item here as its version `number` (null: deleted). `busy:` when it changed since `changes`. */
  write(kind: Kind, id: string, data: unknown, number: number, changes: Changes, base?: string | null): Promise<void>;
  /** It is in the folder as `number`, as it was at `changes`. */
  mark(kind: Kind, id: string, number: number, changes: Changes, base?: string | null): Promise<void>;
  /** The keys changed. */
  touch(kind: "keys"): Promise<void>;
  base(kind: Kind, id: string): Promise<string | null>;
  /** The files named but not here. */
  missingFiles(): Promise<string[]>;
  readFile(sha256: string): Promise<Uint8Array>;
  writeFile(sha256: string, bytes: Uint8Array): Promise<void>;
}

const tauri: ItemStore = {
  list: () => invoke("workspace_items"),
  read: (kind, id, draft = false) => invoke("workspace_item_read", { kind, id, draft }),
  write: (kind, id, data, number, changes, base) => invoke("workspace_item_write", { kind, id, data, number, changes, base: base ?? null }),
  mark: (kind, id, number, changes, base) => invoke("workspace_item_mark", { kind, id, number, changes, base: base ?? null }),
  touch: (kind) => invoke("workspace_item_touch", { kind }),
  base: (kind, id) => invoke("workspace_item_base", { kind, id }),
  missingFiles: () => invoke("workspace_files_missing"),
  readFile: async (sha256) => new Uint8Array(await invoke<ArrayBuffer>("workspace_file_read", { sha256 })),
  writeFile: (sha256, bytes) => invoke("workspace_file_write", bytes, { headers: { "x-sha256": sha256 } }),
};

/* Browser preview ------------------------------------------------------------------------------ */

type Row = Record<string, unknown>;
interface Blobs { get(k: string): Promise<Uint8Array | null>; put(k: string, b: Uint8Array): Promise<void> }
interface Sync { number: number; synced: Changes | null; base: string | null; gone?: boolean; touched?: number }

/** A short name for a content; only compared with others on the same computer. */
function digest(v: unknown): string {
  const s = stable(v);
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `${s.length}.${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/**
 * The same over the preview's documents (`localProjectStore`, `localTextureStore`, `localProfileStore`). Nothing counts
 * changes there: the content itself is compared. Past jobs and calibration runs do not travel from the preview.
 */
export function previewItems(storage: Pick<Storage, "getItem" | "setItem">, assets: Blobs, textures: Blobs): ItemStore {
  const doc = <T>(key: string, none: T): T => {
    const raw = storage.getItem(key);
    return raw === null ? none : (JSON.parse(raw) as T);
  };
  const put = (key: string, v: unknown) => storage.setItem(key, JSON.stringify(v));
  type Projects = { schemaVersion: number; seeded: boolean; projects: Row[]; quotes: Row[]; assets?: Row[]; saved?: Record<string, { project: Row; assets: Row[] }> };
  type Textures = { schemaVersion: number; rows: Array<{ texture: Texture; createdAt: string; updatedAt: string }> };
  const projects = () => doc<Projects>("timbr.projects", { schemaVersion: 1, seeded: false, projects: [], quotes: [], assets: [] });
  const library = () => doc<Textures>("timbr.textures", { schemaVersion: 1, rows: [] });
  const syncs = () => doc<Record<string, Sync>>("timbr.sync", {});
  const profileJson = (): string | null => {
    const d = doc<{ versions: Array<{ version: number; profileJson: string }> } | null>("timbr.profiles", null);
    return d?.versions.reduce<{ version: number; profileJson: string } | null>((a, v) => (a && a.version > v.version ? a : v), null)?.profileJson ?? null;
  };

  const content = (kind: Kind, id: string, draft: boolean): { data: unknown; files: string[] } | null => {
    if (kind === "profile") {
      const profile = profileJson();
      return profile === null ? null : { data: { profile }, files: [] };
    }
    if (kind === "project") {
      const d = projects();
      const saved = draft ? undefined : d.saved?.[id];
      const p = saved?.project ?? d.projects.find((x) => x.id === id);
      if (!p) return null;
      if (p.filePath) return null; // outside the workspace
      const own = saved?.assets ?? (d.assets ?? []).filter((a) => a.projectId === id);
      return { data: { projects: [p], project_assets: own, quotes: d.quotes.filter((q) => q.projectId === id) }, files: own.map((a) => a.sha256 as string) };
    }
    if (kind === "texture") {
      const r = library().rows.find((x) => x.texture.id === id);
      return r ? { data: { textures: [r] }, files: textureMaps(r.texture).map((m) => m.sha256) } : null;
    }
    return null;
  };
  const changesOf = (kind: Kind, id: string, draft = false): Changes => {
    if (kind === "keys" || kind === "settings") return syncs()[`${kind}.${id}`]?.touched ?? 0;
    const c = content(kind, id, draft);
    return c ? digest(c.data) : "gone";
  };
  const patch = (kind: Kind, id: string, p: Partial<Sync>) => {
    const all = syncs();
    const fresh: Sync = { number: 0, synced: null, base: null };
    all[`${kind}.${id}`] = { ...fresh, ...all[`${kind}.${id}`], ...p };
    put("timbr.sync", all);
  };
  const wanted = () => [
    ...[...(projects().assets ?? []), ...Object.values(projects().saved ?? {}).flatMap((c) => c.assets)].map((a) => ({ sha: a.sha256 as string, in: assets })),
    ...library().rows.flatMap((r) => textureMaps(r.texture).map((m) => ({ sha: m.sha256, in: textures }))),
  ];

  return {
    async list() {
      const known = syncs();
      const keys = new Set([
        ...Object.keys(known), ...projects().projects.filter((p) => !p.filePath).map((p) => `project.${String(p.id)}`), ...library().rows.map((r) => `texture.${r.texture.id}`),
        ...(profileJson() === null ? [] : ["profile.main"]),
      ]);
      return [...keys].map((k) => {
        const [kind, id] = [k.slice(0, k.indexOf(".")) as Kind, k.slice(k.indexOf(".") + 1)];
        const changes = changesOf(kind, id);
        return { kind, id, changes, changed: changes !== (known[k]?.synced ?? null), number: known[k]?.number ?? 0, gone: changes === "gone", draft: kind === "project" && !!projects().saved?.[id] };
      });
    },
    async read(kind, id, draft = false) {
      const c = content(kind, id, draft);
      return c && { ...c, changes: changesOf(kind, id, draft) };
    },
    async write(kind, id, data, number, changes, base = null) {
      const now = changesOf(kind, id, true);
      if (now !== changes && !(now === "gone" && changes === 0)) throw new Error("busy: it was changed here in the meantime");
      if (kind === "project") {
        const d = projects();
        const rows = data as { projects: Row[]; project_assets: Row[]; quotes: Row[] } | null;
        d.seeded = true;
        d.projects = [...d.projects.filter((p) => p.id !== id), ...(rows ? [{ ...rows.projects[0], id }] : [])];
        d.assets = [...(d.assets ?? []).filter((a) => a.projectId !== id), ...(rows?.project_assets ?? []).map((a) => ({ ...a, projectId: id }))];
        if (d.saved) delete d.saved[id];
        d.quotes = [...d.quotes.filter((q) => q.projectId !== id), ...(rows?.quotes ?? []).map((q) => ({ ...q, projectId: id }))];
        put("timbr.projects", d);
      } else if (kind === "texture") {
        const d = library();
        d.rows = [...((data as { textures: Textures["rows"] } | null)?.textures ?? []), ...d.rows.filter((r) => r.texture.id !== id)];
        put("timbr.textures", d);
      } else if (kind === "profile") {
        const d = doc<{ active: string; versions: Array<Record<string, unknown> & { version: number }> } & Row>("timbr.profiles", { schemaVersion: 2, active: "main", slots: [{ id: "main", name: "", createdAt: "", settings: {}, shared: null }], versions: [], drafts: {} });
        const version = Math.max(0, ...d.versions.map((v) => v.version)) + 1;
        const profile = JSON.parse((data as { profile: string }).profile) as Row;
        d.versions.push({ version, profileId: profile.id, name: profile.name, publishedAt: new Date().toISOString(), note: "", profileJson: JSON.stringify({ ...profile, version }), slot: d.active });
        put("timbr.profiles", d);
      }
      patch(kind, id, { number, synced: changesOf(kind, id), base });
    },
    async mark(kind, id, number, changes, base = null) {
      patch(kind, id, { number, synced: changes === UNSENT ? null : changes, base });
    },
    async touch(kind) {
      patch(kind, "main", { touched: Number(changesOf(kind, "main")) + 1 });
    },
    async base(kind, id) {
      return syncs()[`${kind}.${id}`]?.base ?? null;
    },
    async missingFiles() {
      const out = new Set<string>();
      for (const w of wanted()) if (!(await w.in.get(w.sha))) out.add(w.sha);
      return [...out];
    },
    async readFile(sha) {
      const b = (await assets.get(sha)) ?? (await textures.get(sha));
      if (!b) throw new Error(`not_found: no file ${sha}`);
      return b;
    },
    async writeFile(sha, bytes) {
      for (const w of wanted()) if (w.sha === sha) await w.in.put(sha, bytes);
    },
  };
}

export const items: ItemStore = isTauri() ? tauri : previewItems(previewStorage, indexedDbBlobStore(previewName("timbr-assets")), indexedDbBlobStore(previewName("timbr-textures")));
