import { readFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { DrawingImage } from "@timbr/ai";
import { thumbnailSvg } from "../../apps/desktop/src/lib/thumbnail.ts";

/** Long side limit, the same rule as the desktop app (apps/desktop/src/lib/drawing-file.ts). */
export const MAX_SIDE = 2000;

const TYPES: Record<string, DrawingImage["mediaType"] | "pdf"> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", pdf: "pdf" };

export const DRAWING_EXT = /\.(png|jpe?g|webp|pdf)$/i;

function fit(w: number, h: number) {
  const long = Math.max(w, h);
  if (long <= MAX_SIDE) return { w, h, scaled: false };
  const k = MAX_SIDE / long;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), scaled: true };
}

/** A drawing file as the image sent to the model: images downscaled to 2000 px, PDF page 1 rendered at 2000 px. */
export async function loadDrawing(path: string): Promise<{ image: DrawingImage; width: number; height: number }> {
  const ext = /\.([a-z]+)$/i.exec(path)?.[1]?.toLowerCase() ?? "";
  const type = TYPES[ext];
  if (!type) throw new Error(`not a drawing file: ${path}`);
  const bytes = readFileSync(path);
  if (type === "pdf") return renderPdf(bytes);
  const img = await loadImage(bytes);
  const f = fit(img.width, img.height);
  if (!f.scaled) return { image: { type: "image", mediaType: type, base64: bytes.toString("base64") }, width: f.w, height: f.h };
  const canvas = createCanvas(f.w, f.h);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, f.w, f.h);
  ctx.drawImage(img, 0, 0, f.w, f.h);
  const png = type === "image/png";
  const out = png ? canvas.toBuffer("image/png") : canvas.toBuffer("image/jpeg", 90);
  return { image: { type: "image", mediaType: png ? "image/png" : "image/jpeg", base64: out.toString("base64") }, width: f.w, height: f.h };
}

async function renderPdf(bytes: Buffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
  const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas: canvas as never, canvasContext: ctx as never, viewport }).promise;
  await doc.cleanup();
  return { image: { type: "image" as const, mediaType: "image/png" as const, base64: canvas.toBuffer("image/png").toString("base64") }, width: canvas.width, height: canvas.height };
}

/**
 * A reading drawn as the app draws it (front views side by side, labelled c1, c2… with their sizes), as PNG: what the
 * draw-and-compare check shows the model next to the drawing. Uses the desktop's `thumbnailSvg`, larger and labelled.
 */
export async function drawReading(cabinets: Parameters<typeof thumbnailSvg>[0], boards: Parameters<typeof thumbnailSvg>[1]): Promise<DrawingImage | null> {
  const drawing = thumbnailSvg(cabinets, boards, { side: 1600, labels: true });
  if (!drawing) return null;
  const img = await loadImage(Buffer.from(drawing.svg));
  const canvas = createCanvas(drawing.width, drawing.height);
  canvas.getContext("2d").drawImage(img, 0, 0, drawing.width, drawing.height);
  return { type: "image", mediaType: "image/png", base64: canvas.toBuffer("image/png").toString("base64") };
}

/**
 * A reading laid over the drawing, as the overlay check shows it to the model: the front views (as `drawReading`,
 * without labels) in red, stretched so that their outer outline fills `frame` ([left, top, right, bottom], pixels of
 * the drawing), over the drawing itself.
 */
export async function drawOverlay(drawing: DrawingImage, cabinets: Parameters<typeof thumbnailSvg>[0], boards: Parameters<typeof thumbnailSvg>[1], frame: [number, number, number, number]): Promise<DrawingImage | null> {
  // Labelled for its fine lines (unlabelled thumbnails have icon-thick ones), without the labels' text.
  const svg = thumbnailSvg(cabinets, boards, { side: 1600, labels: true });
  if (!svg) return null;
  const base = await loadImage(Buffer.from(drawing.base64, "base64"));
  const reading = await loadImage(Buffer.from(svg.svg.replace(/<text\b[^>]*>[\s\S]*?<\/text>/g, "")));
  const rc = createCanvas(svg.width, svg.height);
  const rx = rc.getContext("2d");
  rx.fillStyle = "#ffffff";
  rx.fillRect(0, 0, svg.width, svg.height);
  rx.drawImage(reading, 0, 0, svg.width, svg.height);
  // The reading's ink: red, as opaque as it is dark (light front fills nearly vanish); its box is the outline.
  const px = rx.getImageData(0, 0, svg.width, svg.height);
  let x0 = svg.width, y0 = svg.height, x1 = -1, y1 = -1;
  for (let y = 0; y < svg.height; y++) {
    for (let x = 0; x < svg.width; x++) {
      const i = (y * svg.width + x) * 4;
      const dark = 255 - (px.data[i]! * 0.3 + px.data[i + 1]! * 0.59 + px.data[i + 2]! * 0.11);
      const a = dark < 40 ? 0 : Math.min(255, dark * 1.6);
      px.data[i] = 230; px.data[i + 1] = 20; px.data[i + 2] = 20; px.data[i + 3] = a;
      if (a > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    }
  }
  if (x1 < x0 || y1 < y0) return null;
  rx.putImageData(px, 0, 0);
  const out = createCanvas(base.width, base.height);
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, base.width, base.height);
  ctx.drawImage(base, 0, 0);
  ctx.globalAlpha = 0.8;
  const [l, t, r, b] = frame;
  ctx.drawImage(rc, x0, y0, x1 - x0 + 1, y1 - y0 + 1, l, t, r - l, b - t);
  return { type: "image", mediaType: "image/png", base64: out.toBuffer("image/png").toString("base64") };
}
