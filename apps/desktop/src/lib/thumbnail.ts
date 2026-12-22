import type { Board, CompanyProfile, DesignInput, ResolvedCabinet } from "@timbr/engine";
import { elevationGeometry, unitRuns } from "./elevation-geometry";
import { evaluate } from "./evaluate";

/**
 * The project thumbnail: the front elevation of every cabinet, side by side, drawn like the 2D view on a white sheet.
 * Explicit colours (ink lines, the boards' decor colours) so that it reads the same in light and dark and outside the
 * app (the `.timbr` file's `thumbnail.png`).
 */

/** The long side of the thumbnail; its shape follows the furniture, between 3:4 and 16:10. */
export const THUMBNAIL = { side: 640, minAspect: 0.75, maxAspect: 1.6 } as const;
/** Space between two cabinets, in mm. */
const GAP = 120;
const INK = "#3f4442";
const DIM = "#6c716e";
const FALLBACK = "#d6d2c9";

const n = (v: number) => (Math.round(v * 10) / 10).toString();

/**
 * The SVG of the cabinets' front elevations, scaled to fit the thumbnail; null when there is nothing to draw.
 * `side`: the long side in px (default the thumbnail's). `labels`: each cabinet's number and size under it
 * ("c1 · 900 × 880"), as drawing intake shows a reading back to the model to compare with the drawing.
 */
/**
 * Where each cabinet's front starts (x from the first one's left, z its bottom above the floor), as the 3D layout puts
 * it: a placed cabinet where it says, the others side by side, `GAP` apart when no cabinet is placed (a clearer
 * picture of separate units; `spaced` false: touching, as built). A raised cabinet (a wall unit) does not move the ones
 * after it.
 */
export function positions(cabinets: ResolvedCabinet[], spaced = true): Array<{ x: number; z: number }> {
  const gap = !spaced || cabinets.some((c) => c.placement) ? 0 : GAP;
  let cursor = 0;
  return cabinets.map((c) => {
    const z = c.placement?.z ?? 0;
    const x = c.placement ? c.placement.x : cursor + c.fillers.left;
    // As in frontEdges: a floor cabinet placed back in the row does not send the next ones back into it.
    if (!c.placement || ((c.placement.rotation ?? 0) === 0 && z === 0)) cursor = c.placement ? Math.max(cursor, x + c.width + c.fillers.right + gap) : x + c.width + c.fillers.right + gap;
    return { x, z };
  });
}

export function thumbnailSvg(cabinets: ResolvedCabinet[], boards: Board[], opts: { side?: number; labels?: boolean } = {}): { svg: string; width: number; height: number } | null {
  const drawn = cabinets.filter((c) => c.width > 0 && c.height > 0);
  if (drawn.length === 0) return null;
  const side = opts.side ?? THUMBNAIL.side;
  const at = positions(drawn);
  // A worktop overhangs the cabinets and stands on them.
  const left = Math.min(...drawn.map((c, i) => at[i]!.x + Math.min(-c.fillers.left, c.worktop?.x ?? 0)));
  const total = Math.max(...drawn.map((c, i) => at[i]!.x + Math.max(c.width + c.fillers.right, c.worktop ? c.worktop.x + c.worktop.length : 0))) - left;
  const tallest = Math.max(...drawn.map((c, i) => at[i]!.z + Math.max(c.height + (c.fascia ?? 0), c.worktop ? c.worktop.z + c.worktop.thickness : 0)));
  const aspect = Math.min(THUMBNAIL.maxAspect, Math.max(THUMBNAIL.minAspect, total / tallest));
  const W = Math.round(aspect >= 1 ? side : side * aspect);
  const H = Math.round(aspect >= 1 ? side / aspect : side);
  const pad = Math.round(Math.min(W, H) * 0.07);
  const s = Math.min((W - 2 * pad) / total, (H - 2 * pad) / tallest);
  const ox = (W - total * s) / 2;
  const floor = H - (H - tallest * s) / 2;
  const colour = (id: string | null) => boards.find((b) => b.id === id)?.color ?? FALLBACK;
  // Lines stay visible when the thumbnail is shown small (48 px in the project list).
  const stroke = Math.max(W, H) / (opts.labels ? 500 : 80);

  const out: string[] = [];
  for (const [i, c] of drawn.entries()) {
    const x0 = at[i]!.x - left;
    const z0 = at[i]!.z;
    const X = (x: number) => n(ox + (x0 + x) * s);
    const Y = (z: number) => n(floor - (z0 + z) * s);
    const rect = (x: number, z: number, w: number, h: number, attrs: string) =>
      `<rect x="${X(x)}" y="${Y(z + h)}" width="${n(Math.max(0, w * s))}" height="${n(Math.max(0, h * s))}" ${attrs}/>`;
    const g = elevationGeometry(c);
    // A piece cut along a sloped top is drawn as its outline.
    const piece = (r: { x: number; z: number; w: number; h: number; points?: Array<[number, number]> | undefined }, attrs: string) => (r.points
      ? `<polygon points="${r.points.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")}" ${attrs}/>`
      : rect(r.x, r.z, r.w, r.h, attrs));
    for (const r of [...g.carcass, ...unitRuns(c), ...g.inner]) out.push(piece(r, `fill="none" stroke="${INK}"`));
    for (const sh of g.shelves) {
      out.push(`<line x1="${X(sh.x1)}" x2="${X(sh.x2)}" y1="${Y(sh.z)}" y2="${Y(sh.z)}" stroke="${DIM}" stroke-width="${n(stroke * 0.6)}" stroke-dasharray="${sh.kind === "rail" ? "none" : `${n(stroke * 3)} ${n(stroke * 2)}`}"/>`);
    }
    for (const k of g.cutouts) {
      out.push(k.shape === "round"
        ? `<circle cx="${X(k.x + k.w / 2)}" cy="${Y(k.z + k.h / 2)}" r="${n(Math.max(1, (k.w / 2) * s))}" fill="none" stroke="${DIM}" stroke-width="${n(stroke * 0.6)}"/>`
        : rect(k.x, k.z, k.w, k.h, `fill="none" stroke="${DIM}"`));
    }
    for (const f of g.fronts) {
      out.push(piece(f, `fill="${colour(f.boardId)}" fill-opacity="${f.glass ? 0.45 : 1}" stroke="${INK}"`));
      if (f.handle) out.push(`<line x1="${X(f.handle.x1)}" x2="${X(f.handle.x2)}" y1="${Y(f.handle.z1)}" y2="${Y(f.handle.z2)}" stroke="${INK}" stroke-width="${n(stroke * 1.8)}" stroke-linecap="round"/>`);
    }
    if (opts.labels) {
      const size = Math.max(10, Math.min(Math.round(pad * 0.3), Math.round((c.width * s) / 5.5)));
      // A raised unit's label goes inside it, near its top: under it stand other units.
      const base = z0 > 0 ? floor - (z0 + c.height) * s + size * 0.2 : floor;
      const text = (line: string, dy: number) => `<text x="${X(c.width / 2)}" y="${n(base + size * dy)}" font-family="sans-serif" font-size="${size}" text-anchor="middle" fill="${INK}" stroke="none">${line}</text>`;
      out.push(text(`c${drawn.indexOf(c) + 1}`, 1.3), text(`${Math.round(c.width)} × ${Math.round(c.height)}`, 2.5));
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
    + `<rect width="${W}" height="${H}" fill="#ffffff"/>`
    + `<g stroke-width="${n(stroke)}" stroke-linejoin="round">${out.join("")}</g></svg>`;
  return { svg, width: W, height: H };
}

export interface Thumbnail {
  png: Uint8Array;
  dataUrl: string;
  width: number;
  height: number;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** A PNG data URL from PNG bytes (a thumbnail read from a project file). */
export const pngDataUrl = (png: Uint8Array) => `data:image/png;base64,${bytesToBase64(png)}`;

/** The PNG of a data URL, with its size from its header; null when it is not one. */
export function pngOf(dataUrl: string): { png: Uint8Array; width: number; height: number } | null {
  const b64 = /^data:image\/png;base64,(.+)$/.exec(dataUrl)?.[1];
  if (!b64) return null;
  try {
    const png = base64ToBytes(b64);
    const head = new DataView(png.buffer, png.byteOffset, png.byteLength);
    const [width, height] = [head.getUint32(16), head.getUint32(20)];
    return width > 0 && height > 0 ? { png, width, height } : null;
  } catch {
    return null;
  }
}

/** Draws the SVG onto a canvas and encodes it as PNG (browser only). */
export async function rasterise(svg: string, width: number, height: number): Promise<Thumbnail> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2D canvas");
  ctx.drawImage(img, 0, 0, width, height);
  const dataUrl = canvas.toDataURL("image/png");
  return { png: base64ToBytes(dataUrl.slice(dataUrl.indexOf(",") + 1)), dataUrl, width, height };
}

/** A thumbnail from an image (a render): its long side brought to the thumbnail's, as PNG (browser only). */
export async function imageThumbnail(bytes: Uint8Array, mediaType: string): Promise<Thumbnail> {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mediaType }));
  try {
    const k = THUMBNAIL.side / Math.max(bitmap.width, bitmap.height);
    const width = Math.max(1, Math.round(bitmap.width * k));
    const height = Math.max(1, Math.round(bitmap.height * k));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2D canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/png");
    return { png: base64ToBytes(dataUrl.slice(dataUrl.indexOf(",") + 1)), dataUrl, width, height };
  } finally {
    bitmap.close();
  }
}

/** The thumbnail of a design; null when the design is invalid or cannot be drawn. Never throws. */
export async function renderThumbnail(design: DesignInput, profile: CompanyProfile): Promise<Thumbnail | null> {
  try {
    const { build } = evaluate(design, profile, false);
    const drawing = build && thumbnailSvg(build.cabinets, profile.boards);
    return drawing ? await rasterise(drawing.svg, drawing.width, drawing.height) : null;
  } catch {
    return null;
  }
}
