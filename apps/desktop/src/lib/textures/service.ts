import { isBuiltinTexture, isLibraryTextureId, parseDesign, partFinish, type CompanyProfile, type Design, type DesignInput, type Finish, type PlacedPart } from "@timbr/engine";
import { useMemo, useSyncExternalStore } from "react";
import { platform } from "../platform";
import { textureUrl } from "../scene/presets";
import { decodeImage } from "./thumbnail";
import type { StoredTexture } from "./store";

/**
 * The texture library as the interface sees it: records cached in memory (read synchronously by the 3D views once
 * loaded, with a version that changes on every load so that they draw again), the list for the Textures tab, and
 * decoded maps shared by every material kit (one decode per map, size and treatment).
 */

const records = new Map<string, StoredTexture | null>();
const loading = new Map<string, Promise<StoredTexture | null>>();
let list: StoredTexture[] | undefined;
let version = 0;
const listeners = new Set<() => void>();
const bump = () => {
  version += 1;
  for (const l of listeners) l();
};

/** A record already loaded: the texture, null when it is not in the library, undefined while not asked yet. */
export function peekTexture(id: string): StoredTexture | null | undefined {
  return records.get(id);
}

/** Loads a record (once). */
export function loadTexture(id: string): Promise<StoredTexture | null> {
  if (records.has(id)) return Promise.resolve(records.get(id)!);
  let p = loading.get(id);
  if (!p) {
    p = platform.textures.get(id).catch(() => null).then((r) => {
      records.set(id, r);
      loading.delete(id);
      bump();
      return r;
    });
    loading.set(id, p);
  }
  return p;
}

/** Reads the whole library again (after an import, a change or a delete). */
export async function refreshTextures(): Promise<StoredTexture[]> {
  const all = await platform.textures.list();
  records.clear();
  for (const t of all) records.set(t.texture.id, t);
  list = all;
  bump();
  return all;
}

/** Puts a changed record into the cache at once. */
export function rememberTexture(t: StoredTexture): void {
  records.set(t.texture.id, t);
  if (list) list = [t, ...list.filter((x) => x.texture.id !== t.texture.id)];
  bump();
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

/** Changes whenever a record is loaded or changed: views that read `peekTexture` depend on it. */
export function useTexturesVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** The library, newest first (undefined while loading). */
export function useTextureList(): StoredTexture[] | undefined {
  useTexturesVersion();
  if (list === undefined && !loading.has("*")) {
    const p = refreshTextures().catch(() => {
      list = [];
      bump();
      return [];
    }).finally(() => loading.delete("*"));
    loading.set("*", p as never);
  }
  return list;
}

/** The thumbnail of a finish's texture (library thumbnail, or the built-in set's colour map), if any. */
export function textureThumb(textureId: string | undefined): string | null {
  if (!textureId) return null;
  if (isBuiltinTexture(textureId)) return textureUrl(textureId, "diff");
  if (!isLibraryTextureId(textureId)) return null;
  const r = records.get(textureId);
  if (r === undefined) void loadTexture(textureId);
  return r?.thumbnail ?? null;
}

/** The name of a finish's texture. */
export function textureLabel(textureId: string | undefined, builtin: (id: "oak" | "walnut") => string): string | null {
  if (!textureId) return null;
  if (isBuiltinTexture(textureId)) return builtin(textureId);
  const r = records.get(textureId);
  if (r === undefined) void loadTexture(textureId);
  return r?.texture.name ?? null;
}

/* Maps ---------------------------------------------------------------------------------------------------------------- */

const bitmaps = new Map<string, Promise<ImageBitmap>>();

/**
 * A map decoded for the GPU: at most `maxSide` px, flipped like three.js's TextureLoader images (so UVs and normal
 * maps behave as with the built-in sets), inverted for gloss maps.
 */
export function mapBitmap(sha256: string, ext: string, { maxSide = 4096, invert = false } = {}): Promise<ImageBitmap> {
  const key = `${sha256}|${maxSide}|${invert ? "i" : ""}`;
  let p = bitmaps.get(key);
  if (!p) {
    p = (async () => {
      const bytes = await platform.textures.readMap(sha256);
      const decoded = await decodeImage(bytes, `m.${ext}`, maxSide);
      const canvas = document.createElement("canvas");
      canvas.width = decoded.width;
      canvas.height = decoded.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: invert })!;
      ctx.translate(0, decoded.height);
      ctx.scale(1, -1);
      ctx.drawImage(decoded, 0, 0);
      decoded.close();
      if (invert) {
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          px[i] = 255 - px[i]!;
          px[i + 1] = 255 - px[i + 1]!;
          px[i + 2] = 255 - px[i + 2]!;
        }
        ctx.putImageData(data, 0, 0);
      }
      return createImageBitmap(canvas);
    })();
    p.catch(() => bitmaps.delete(key));
    bitmaps.set(key, p);
  }
  return p;
}

/* Finishes of parts ------------------------------------------------------------------------------------------------- */

export type FinishOf = (part: Pick<PlacedPart, "source" | "role" | "boardId">) => Finish | undefined;

/** The finish of each placed part (design over profile board), cached per part kind. */
export function finishOfDesign(input: DesignInput | Design | null | undefined, profile: Pick<CompanyProfile, "construction" | "boards">): FinishOf {
  let design: Design | null;
  try {
    design = input ? parseDesign(input) : null;
  } catch {
    design = null;
  }
  const cache = new Map<string, Finish | undefined>();
  return (p) => {
    const key = `${p.source}|${p.role}|${p.boardId}`;
    if (!cache.has(key)) cache.set(key, design ? partFinish(design, profile, p) : profile.boards.find((b) => b.id === p.boardId)?.finish);
    return cache.get(key);
  };
}

/** The finish of each placed part (design over profile board), memoised per design and profile. */
export function useFinishOf(input: DesignInput | Design | null | undefined, profile: Pick<CompanyProfile, "construction" | "boards">): FinishOf {
  return useMemo(() => finishOfDesign(input, profile), [input, profile]);
}
