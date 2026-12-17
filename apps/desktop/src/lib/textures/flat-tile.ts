import { isBuiltinTexture } from "@timbr/engine";
import { useSyncExternalStore } from "react";
import { platform } from "../platform";
import { textureUrl } from "../scene/presets";
import type { FlatTexture } from "./flat";
import { loadTexture } from "./service";
import { decodeImage } from "./thumbnail";

/**
 * The images of textures for flat drawings: the whole colour map, upright (the maps of the 3D views are flipped for the
 * GPU), small enough for a drawing, with the finish's tint applied as the 3D views do (multiplied).
 */

/** Longest side, px: a drawing shows a piece a few hundred pixels long. */
const SIDE = 1024;

export interface FlatTile {
  /** For the screen. */
  url: string;
  /** The same image for a PDF. */
  jpeg: Uint8Array;
}

const tiles = new Map<string, FlatTile | null>();
const loading = new Map<string, Promise<FlatTile | null>>();
let version = 0;
const listeners = new Set<() => void>();

export const tileKey = (t: Pick<FlatTexture, "id" | "tint">) => `${t.id}|${t.tint ?? ""}`;

async function albedo(id: string): Promise<ImageBitmap | null> {
  if (isBuiltinTexture(id)) {
    const r = await fetch(textureUrl(id, "diff"));
    return r.ok ? decodeImage(new Uint8Array(await r.arrayBuffer()), "diff.jpg", SIDE) : null;
  }
  const map = (await loadTexture(id))?.texture.maps.albedo;
  return map ? decodeImage(await platform.textures.readMap(map.sha256), `m.${map.ext}`, SIDE) : null;
}

async function make(t: Pick<FlatTexture, "id" | "tint">): Promise<FlatTile | null> {
  const bmp = await albedo(t.id);
  if (!bmp) return null;
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d")!;
  // A JPEG has no transparency: what is see-through in the image is white.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  if (t.tint) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = t.tint;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
  return blob && { url: URL.createObjectURL(blob), jpeg: new Uint8Array(await blob.arrayBuffer()) };
}

/** Loads an image (once); null when the texture is missing or this system cannot read it. */
export function loadFlatTile(t: Pick<FlatTexture, "id" | "tint">): Promise<FlatTile | null> {
  const key = tileKey(t);
  const known = tiles.get(key);
  if (known) return Promise.resolve(known);
  let p = loading.get(key);
  if (!p) {
    p = make(t).catch(() => null).then((tile) => {
      tiles.set(key, tile);
      loading.delete(key);
      version += 1;
      for (const l of listeners) l();
      return tile;
    });
    loading.set(key, p);
  }
  return p;
}

/** An image for the screen: undefined while it loads (asked for here), null when there is none. */
export function peekFlatTile(t: Pick<FlatTexture, "id" | "tint">): FlatTile | null | undefined {
  const tile = tiles.get(tileKey(t));
  if (tile === undefined) void loadFlatTile(t);
  return tile;
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

/** Changes whenever an image has loaded: drawings that read `peekFlatTile` depend on it. */
export const useFlatTilesVersion = (): number => useSyncExternalStore(subscribe, () => version);
