import { isLibraryTextureId, type PlacedPart } from "@timbr/engine";
import { platform } from "../platform";
import { loadTexture, type FinishOf } from "../textures/service";
import { decodeImage } from "../textures/thumbnail";
import type { CadTextures, GlbImage, GlbTexture } from "./model";

/**
 * The library textures of an export, prepared for glTF in the browser: images at most 2048 px, JPEG and PNG kept as
 * they are when small enough, others re-encoded as PNG; DirectX normal maps flipped to OpenGL; roughness (or inverted
 * gloss) packed into the green channel of a metallic-roughness image. Textures that cannot be read are left out (their
 * parts keep the board colour).
 */
const MAX = 2048;

async function canvasPng(bitmap: ImageBitmap, f?: (px: Uint8ClampedArray) => void): Promise<GlbImage> {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: !!f })!;
  ctx.drawImage(bitmap, 0, 0);
  if (f) {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    f(data.data);
    ctx.putImageData(data, 0, 0);
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/png"));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), mimeType: "image/png" };
}

async function image(sha256: string, ext: string, f?: (px: Uint8ClampedArray) => void): Promise<GlbImage> {
  const bytes = await platform.textures.readMap(sha256);
  const bmp = await decodeImage(bytes, `m.${ext}`, MAX);
  const small = bmp.width <= MAX && bmp.height <= MAX;
  if (!f && small && (ext === "jpg" || ext === "png")) {
    const native = await decodeImage(bytes, `m.${ext}`);
    const same = native.width === bmp.width;
    native.close();
    if (same) {
      bmp.close();
      return { bytes, mimeType: ext === "jpg" ? "image/jpeg" : "image/png" };
    }
  }
  try {
    return await canvasPng(bmp, f);
  } finally {
    bmp.close();
  }
}

export async function prepareGlbTextures(parts: readonly PlacedPart[], finishOf: FinishOf): Promise<CadTextures> {
  const ids = new Set<string>();
  for (const p of parts) {
    const id = finishOf(p)?.textureId;
    if (id && isLibraryTextureId(id)) ids.add(id);
  }
  const textures = new Map<string, GlbTexture>();
  for (const id of ids) {
    const stored = await loadTexture(id);
    if (!stored) continue;
    const t = stored.texture;
    try {
      const baseColor = await image(t.maps.albedo.sha256, t.maps.albedo.ext);
      const normal = t.maps.normal
        ? await image(t.maps.normal.sha256, t.maps.normal.ext, t.normalConvention === "dx" ? (px) => { for (let i = 1; i < px.length; i += 4) px[i] = 255 - px[i]!; } : undefined)
        : undefined;
      const gloss = t.roughnessFrom === "gloss";
      const metallicRoughness = t.maps.roughness
        ? await image(t.maps.roughness.sha256, t.maps.roughness.ext, (px) => {
          for (let i = 0; i < px.length; i += 4) {
            const r = gloss ? 255 - px[i + 1]! : px[i + 1]!;
            px[i] = 255;
            px[i + 1] = r;
            px[i + 2] = 0;
            px[i + 3] = 255;
          }
        })
        : undefined;
      textures.set(id, { name: t.name, tile: t.tile, grain: t.grain, rotation: t.defaults.rotation, baseColor, normal, metallicRoughness, roughness: t.defaults.roughness, tint: t.defaults.tint });
    } catch {
      // unreadable maps: the parts keep the board colour
    }
  }
  return { finishOf, textures };
}
