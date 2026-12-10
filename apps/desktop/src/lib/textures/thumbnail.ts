import { extensionOf } from "./detect";

/** Media type of an image by its file name. */
export function imageMime(name: string): string {
  switch (extensionOf(name)) {
    case "jpg": case "jpeg": return "image/jpeg";
    case "webp": return "image/webp";
    case "tif": case "tiff": return "image/tiff";
    case "ktx2": return "image/ktx2";
    default: return "image/png";
  }
}

/** Decodes an image; rejects with `undecodable:` when this system cannot read the format (TIFF outside WebKit). */
export async function decodeImage(bytes: Uint8Array, name: string, maxSide?: number): Promise<ImageBitmap> {
  const blob = new Blob([bytes as BlobPart], { type: imageMime(name) });
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(blob);
  } catch {
    throw new Error(`undecodable: ${name}`);
  }
  if (!maxSide || Math.max(bmp.width, bmp.height) <= maxSide) return bmp;
  const k = maxSide / Math.max(bmp.width, bmp.height);
  const small = await createImageBitmap(bmp, { resizeWidth: Math.max(1, Math.round(bmp.width * k)), resizeHeight: Math.max(1, Math.round(bmp.height * k)), resizeQuality: "high" });
  bmp.close();
  return small;
}

/** A 256 px square thumbnail (centre crop) of an albedo map, as a JPEG data URL. */
export async function textureThumbnail(bytes: Uint8Array, name: string, side = 256): Promise<string> {
  const bmp = await decodeImage(bytes, name, 1024);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d")!;
  const s = Math.min(bmp.width, bmp.height);
  ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, side, side);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** Pixel size of an image, or null when it cannot be decoded. */
export async function imageSize(bytes: Uint8Array, name: string): Promise<{ width: number; height: number } | null> {
  try {
    const bmp = await decodeImage(bytes, name);
    const size = { width: bmp.width, height: bmp.height };
    bmp.close();
    return size;
  } catch {
    return null;
  }
}
