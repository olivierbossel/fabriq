import { parseTexture, textureMaps, type Texture } from "@timbr/engine";
import { sha256Hex } from "@timbr/project-file";
import type { BlobStore } from "../library/store";

/**
 * The texture library: records (validated with the engine's schema) and their maps' bytes by SHA-256. The desktop app
 * keeps them in SQLite and `<app data>/library/textures` (`src-tauri/src/textures.rs`); the browser preview keeps the
 * records in localStorage and the bytes (maps and thumbnails) in IndexedDB. Errors start with a code: `in_use:<board
 * names>` (delete refused while a profile board uses the texture), `missing_map:`, `invalid:`, `too_large:`.
 */
export interface StoredTexture {
  texture: Texture;
  /** 256 px thumbnail as a data URL. */
  thumbnail: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TextureStore {
  /** Newest first. */
  list(): Promise<StoredTexture[]>;
  get(id: string): Promise<StoredTexture | null>;
  /** Keeps a map's bytes; returns their SHA-256. */
  addMap(bytes: Uint8Array): Promise<string>;
  /** Adds or replaces a record; every map must have been added. The thumbnail is kept when omitted. */
  put(texture: Texture, thumbnail?: string | null): Promise<StoredTexture>;
  /** Removes a texture and the maps no other texture uses; refused with `in_use:` while a board uses it, unless forced. */
  remove(id: string, force?: boolean): Promise<boolean>;
  readMap(sha256: string): Promise<Uint8Array>;
}

/** A stored record as the Rust store returns it. */
export interface TextureRow {
  id: string;
  textureJson: string;
  thumbnail: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A row read back; a record that no longer validates is left out of lists. */
export function fromRow(row: TextureRow): StoredTexture | null {
  try {
    return { texture: parseTexture(JSON.parse(row.textureJson)), thumbnail: row.thumbnail, createdAt: row.createdAt, updatedAt: row.updatedAt };
  } catch {
    return null;
  }
}

/** Board names of a profile whose finish uses a texture. */
export function boardsUsingTexture(profile: { boards?: Array<{ id: string; name?: string; finish?: { textureId?: string } }> } | null | undefined, id: string): string[] {
  return (profile?.boards ?? []).filter((b) => b.finish?.textureId === id).map((b) => b.name || b.id);
}

const KEY = "timbr.textures";
const SCHEMA_VERSION = 1;
interface Doc {
  schemaVersion: number;
  rows: Array<{ texture: Texture; createdAt: string; updatedAt: string }>;
}
const THUMB = (id: string) => `thumb:${id}`;

/** The browser preview's library: one JSON document in a Storage and the bytes in a BlobStore. */
export function localTextureStore(
  storage: Pick<Storage, "getItem" | "setItem">,
  blobs: BlobStore,
  /** Board names of the published profile and the draft that use a texture. */
  boardsUsing: (id: string) => Promise<string[]>,
  now: () => Date = () => new Date(),
): TextureStore {
  const read = (): Doc => {
    const raw = storage.getItem(KEY);
    if (raw === null) return { schemaVersion: SCHEMA_VERSION, rows: [] };
    const doc = JSON.parse(raw) as Doc;
    if (doc.schemaVersion > SCHEMA_VERSION) throw new Error("the texture library was written by a newer version of Fabriq");
    return doc;
  };
  const write = (doc: Doc) => storage.setItem(KEY, JSON.stringify(doc));
  const thumbOf = async (id: string) => {
    const b = await blobs.get(THUMB(id));
    return b ? new TextDecoder().decode(b) : null;
  };
  const stored = async (r: Doc["rows"][number]): Promise<StoredTexture> => ({ ...r, thumbnail: await thumbOf(r.texture.id) });
  return {
    async list() {
      const rows = [...read().rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return Promise.all(rows.map(stored));
    },
    async get(id) {
      const r = read().rows.find((x) => x.texture.id === id);
      return r ? stored(r) : null;
    },
    async addMap(bytes) {
      if (bytes.length === 0) throw new Error("invalid: an empty map");
      const sha = await sha256Hex(bytes);
      if (!(await blobs.get(sha))) await blobs.put(sha, bytes);
      return sha;
    },
    async put(raw, thumbnail) {
      const texture = parseTexture(raw);
      for (const m of textureMaps(texture)) if (!(await blobs.get(m.sha256))) throw new Error(`missing_map: ${m.sha256}`);
      const doc = read();
      const at = now().toISOString();
      const old = doc.rows.find((x) => x.texture.id === texture.id);
      const row = { texture, createdAt: old?.createdAt ?? at, updatedAt: at };
      doc.rows = [row, ...doc.rows.filter((x) => x !== old)];
      write(doc);
      if (thumbnail) await blobs.put(THUMB(texture.id), new TextEncoder().encode(thumbnail));
      return stored(row);
    },
    async remove(id, force = false) {
      if (!force) {
        const names = await boardsUsing(id);
        if (names.length) throw new Error(`in_use:${[...new Set(names)].join(", ")}`);
      }
      const doc = read();
      const row = doc.rows.find((x) => x.texture.id === id);
      if (!row) return false;
      doc.rows = doc.rows.filter((x) => x !== row);
      write(doc);
      const kept = new Set(doc.rows.flatMap((r) => textureMaps(r.texture).map((m) => m.sha256)));
      for (const m of textureMaps(row.texture)) if (!kept.has(m.sha256)) await blobs.delete(m.sha256);
      await blobs.delete(THUMB(id));
      return true;
    },
    async readMap(sha) {
      const b = await blobs.get(sha);
      if (!b) throw new Error(`not_found: map ${sha}`);
      return b;
    },
  };
}
