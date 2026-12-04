import { readFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import type { DrawingImage } from "@timbr/ai";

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
