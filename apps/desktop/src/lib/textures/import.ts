import { textureIdOf, type MapRole, type Texture } from "@timbr/engine";
import { sha256Hex } from "@timbr/project-file";
import { isZip, readTextureArchive, type FileEntry } from "./archive";
import { baseName, detectMaps, extensionOf, isImageName, isModelName, parseTileSize, textureName, tileFromMetadata, METADATA_EXTENSIONS } from "./detect";
import { mapsFromGltf } from "./gltf-maps";
import type { StoredTexture, TextureStore } from "./store";

/**
 * From files to a library texture: what was given (a zip, loose images, a glTF model) becomes a draft the import dialog
 * shows and lets the user correct (maps, name, size, grain, source), then the maps and the record go into the store.
 */

export interface ImportDraft {
  name: string;
  maps: Partial<Record<MapRole, FileEntry>>;
  normalConvention: Texture["normalConvention"];
  roughnessFrom: Texture["roughnessFrom"];
  /** Images that are no map. */
  unused: string[];
  /** Size found in a name or a metadata file; null: the dialog asks. */
  tile: { width: number; height: number } | null;
  /** Every image given, to reassign maps in the dialog. */
  images: FileEntry[];
}

/** Expands zips (with the archive limits) into their entries; other files stay as they are. */
export function expandFiles(files: readonly FileEntry[]): FileEntry[] {
  return files.flatMap((f) => (extensionOf(f.name) === "zip" || isZip(f.bytes) ? readTextureArchive(f.bytes) : [f]));
}

/** The draft of the given files (already expanded); `label` names the archive or the download. */
export function draftFromFiles(files: readonly FileEntry[], label?: string): ImportDraft {
  const images = files.filter((f) => isImageName(f.name));
  const model = files.find((f) => isModelName(f.name));
  const detected = detectMaps(images.map((f) => f.name));
  const maps: ImportDraft["maps"] = {};
  for (const [role, name] of Object.entries(detected.maps) as Array<[MapRole, string]>) {
    const f = images.find((x) => x.name === name);
    if (f) maps[role] = f;
  }
  let name = textureName(label ?? maps.albedo?.name ?? "", "");
  let normalConvention = detected.normalConvention;
  let roughnessFrom = detected.roughnessFrom;
  let unused = detected.unused;
  if (!maps.albedo && model) {
    const g = mapsFromGltf(model, files);
    Object.assign(maps, g.maps);
    normalConvention = "gl";
    roughnessFrom = "roughness";
    unused = images.filter((f) => !Object.values(g.maps).includes(f)).map((f) => f.name);
    name ||= g.name ?? textureName(model.name, "");
  }
  if (!name) name = textureName(maps.albedo?.name ?? label ?? "", "Texture");
  const named = [label, ...Object.values(maps).map((f) => f?.name), ...files.map((f) => f.name)].filter((x): x is string => !!x);
  let tile: ImportDraft["tile"] = null;
  for (const n of named) tile ??= parseTileSize(baseName(n));
  if (!tile) {
    for (const f of files) {
      if (!(METADATA_EXTENSIONS as readonly string[]).includes(extensionOf(f.name)) || f.bytes.length > 1024 * 1024) continue;
      tile = tileFromMetadata(new TextDecoder().decode(f.bytes));
      if (tile) break;
    }
  }
  return { name, maps, normalConvention, roughnessFrom, unused, tile, images: [...images, ...Object.values(maps).filter((f): f is FileEntry => !!f && !images.includes(f))] };
}

/** What the user confirmed in the import dialog. */
export interface ImportChoices {
  name: string;
  maps: Partial<Record<MapRole, FileEntry>>;
  normalConvention: Texture["normalConvention"];
  roughnessFrom: Texture["roughnessFrom"];
  tile: { width: number; height: number };
  grain: Texture["grain"];
  source: Texture["source"];
  defaults?: Texture["defaults"];
}

const mapExt = (name: string) => {
  const e = extensionOf(name);
  return e === "jpeg" ? "jpg" : e === "tiff" ? "tif" : /^[a-z0-9]{1,5}$/.test(e) ? e : "png";
};

/** The record of an import, with the SHA-256 of each map; pure apart from hashing. */
export async function textureRecord(c: ImportChoices, now = new Date()): Promise<Texture> {
  if (!c.maps.albedo) throw new Error("invalid: a texture needs an albedo map");
  const maps: Record<string, { sha256: string; ext: string }> = {};
  for (const [role, f] of Object.entries(c.maps)) if (f) maps[role] = { sha256: await sha256Hex(f.bytes), ext: mapExt(f.name) };
  return {
    id: textureIdOf(maps.albedo!.sha256),
    name: c.name.trim() || "Texture",
    maps: maps as Texture["maps"],
    normalConvention: c.normalConvention,
    roughnessFrom: c.roughnessFrom,
    tile: c.tile,
    grain: c.grain,
    defaults: c.defaults ?? {},
    source: c.source,
    importedAt: now.toISOString(),
  };
}

/**
 * Stores the maps and the record (replacing a texture with the same albedo, whose creation date is kept). The
 * thumbnail is made first: a colour map that cannot be decoded stops the import before anything is stored.
 */
export async function commitImport(c: ImportChoices, store: TextureStore, thumbnail: (albedo: FileEntry) => Promise<string | null>, now = new Date()): Promise<StoredTexture> {
  const record = await textureRecord(c, now);
  const thumb = await thumbnail(c.maps.albedo!);
  for (const f of Object.values(c.maps)) if (f) await store.addMap(f.bytes);
  return store.put(record, thumb);
}

/**
 * Copies a texture of a connected folder into the library. The same colour image already there is used as it is, with
 * the settings the workshop gave it. `tile` is what the user typed; otherwise a size in the files wins over `fallback`.
 */
export async function importFromFolder(c: {
  files: readonly FileEntry[];
  name: string;
  tile: { width: number; height: number } | null;
  fallback: { width: number; height: number };
  source: Texture["source"];
}, store: TextureStore, thumbnail: (albedo: FileEntry) => Promise<string | null>): Promise<{ stored: StoredTexture; reused: boolean }> {
  const draft = draftFromFiles(expandFiles(c.files), c.files.length === 1 ? c.files[0]!.name : undefined);
  const albedo = draft.maps.albedo;
  if (!albedo) throw new Error("no_image: no colour image in the files");
  const known = await store.get(textureIdOf(await sha256Hex(albedo.bytes)));
  if (known) return { stored: known, reused: true };
  const stored = await commitImport({
    name: c.name, maps: draft.maps, normalConvention: draft.normalConvention, roughnessFrom: draft.roughnessFrom,
    tile: c.tile ?? draft.tile ?? c.fallback, grain: "horizontal", source: c.source,
  }, store, thumbnail);
  return { stored, reused: false };
}
