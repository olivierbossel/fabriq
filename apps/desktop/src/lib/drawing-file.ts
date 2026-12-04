import type { DrawingImage } from "@timbr/ai";

/**
 * Drawing files for intake: PNG, JPEG, WebP images and PDF pages, turned into one image for the model.
 * Large scans are reduced so that their long side is at most `MAX_SIDE` px: dimension figures on an A3 scan stay
 * legible, and local vision models get an image they can handle.
 */

export const MAX_SIDE = 2000;

export type DrawingKind = "png" | "jpeg" | "webp" | "pdf";

const BY_TYPE: Record<string, DrawingKind> = { "image/png": "png", "image/jpeg": "jpeg", "image/webp": "webp", "application/pdf": "pdf" };
const BY_EXT: Record<string, DrawingKind> = { png: "png", jpg: "jpeg", jpeg: "jpeg", webp: "webp", pdf: "pdf" };

/** The kind of a file from its MIME type, or from its extension when the type is empty (some drops). Null: not accepted. */
export function drawingKind(name: string, type: string): DrawingKind | null {
  if (type && BY_TYPE[type]) return BY_TYPE[type];
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return (!type || type === "application/octet-stream") && ext ? (BY_EXT[ext] ?? null) : null;
}

/** Size that fits within `max` on the long side, keeping the ratio; never enlarges. */
export function fitWithin(width: number, height: number, max = MAX_SIDE): { width: number; height: number; scaled: boolean } {
  const long = Math.max(width, height);
  if (long <= max) return { width, height, scaled: false };
  const k = max / long;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), scaled: true };
}

/** File name without its extension, for naming a project after a drawing. */
export const baseName = (name: string) => name.replace(/\.[^.]+$/, "").trim() || name;

/** The image sent to the model, and what the screen shows. */
export interface PreparedDrawing {
  image: DrawingImage;
  /** data: URL of the same image, for display. */
  url: string;
  width: number;
  height: number;
  fileName: string;
  /** 1-based page of a PDF. */
  page?: number;
}

/** A chosen file: an image is prepared at once; a PDF reports its page count and renders the page asked for. */
export type OpenedDrawing =
  | { kind: "image"; fileName: string; prepared: PreparedDrawing }
  | { kind: "pdf"; fileName: string; pages: number; render: (page: number) => Promise<PreparedDrawing> };

export class DrawingFileError extends Error {
  constructor(readonly code: "unsupported" | "unreadable", message: string) {
    super(message);
    this.name = "DrawingFileError";
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new DrawingFileError("unreadable", "no 2D canvas");
  // Transparent areas become paper white, not black, once encoded as JPEG or read by a model.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  return { canvas, ctx };
}

function fromCanvas(canvas: HTMLCanvasElement, mediaType: DrawingImage["mediaType"], fileName: string, page?: number): PreparedDrawing {
  const url = canvas.toDataURL(mediaType, mediaType === "image/jpeg" ? 0.9 : undefined);
  const base64 = url.slice(url.indexOf(",") + 1);
  return { image: { type: "image", mediaType, base64 }, url, width: canvas.width, height: canvas.height, fileName, ...(page ? { page } : {}) };
}

async function prepareImage(file: File, kind: Exclude<DrawingKind, "pdf">): Promise<PreparedDrawing> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (e) {
    throw new DrawingFileError("unreadable", e instanceof Error ? e.message : String(e));
  }
  const fit = fitWithin(bitmap.width, bitmap.height);
  const mediaType: DrawingImage["mediaType"] = kind === "png" ? "image/png" : kind === "jpeg" ? "image/jpeg" : "image/webp";
  if (!fit.scaled) {
    // Small enough: send the file as it is.
    const base64 = bytesToBase64(new Uint8Array(await file.arrayBuffer()));
    bitmap.close();
    return { image: { type: "image", mediaType, base64 }, url: `data:${mediaType};base64,${base64}`, width: fit.width, height: fit.height, fileName: file.name };
  }
  const { canvas, ctx } = canvasOf(fit.width, fit.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, fit.width, fit.height);
  bitmap.close();
  // Line art stays sharp as PNG; photos and scans are smaller as JPEG.
  return fromCanvas(canvas, kind === "png" ? "image/png" : "image/jpeg", file.name);
}

/**
 * The fonts pdf.js substitutes for the standard PDF fonts (Helvetica, ZapfDingbats…) when a file does not embed them,
 * as quote documents do. Bundled as assets and fetched only when a document needs one.
 */
const STANDARD_FONTS = import.meta.glob("../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}", { query: "?url", import: "default" }) as Record<string, () => Promise<string>>;

/** pdf.js's binary data factory, reading the standard fonts from the bundled assets. */
export class BundledFontData {
  constructor(_: unknown) {}
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const load = kind === "standardFontDataUrl" ? Object.entries(STANDARD_FONTS).find(([path]) => path.endsWith(`/${filename}`))?.[1] : undefined;
    if (!load) throw new Error(`no ${kind} data for ${filename}`);
    return new Uint8Array(await (await fetch(await load())).arrayBuffer());
  }
}

/** pdf.js, loaded the first time a PDF is opened so that it is not part of the start-up bundle. */
export async function pdfjs() {
  const [lib, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  return lib;
}

async function openPdf(file: File): Promise<OpenedDrawing> {
  const lib = await pdfjs();
  let doc: Awaited<ReturnType<typeof lib.getDocument>["promise"]>;
  try {
    doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch (e) {
    throw new DrawingFileError("unreadable", e instanceof Error ? e.message : String(e));
  }
  return {
    kind: "pdf",
    fileName: file.name,
    pages: doc.numPages,
    render: async (n) => {
      const page = await doc.getPage(Math.min(Math.max(1, n), doc.numPages));
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: MAX_SIDE / Math.max(base.width, base.height) });
      const { canvas } = canvasOf(Math.round(viewport.width), Math.round(viewport.height));
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      page.cleanup();
      return fromCanvas(canvas, "image/png", file.name, n);
    },
  };
}

/** Opens a picked or dropped file. Throws `DrawingFileError` for a file type that is not accepted or cannot be read. */
export async function openDrawing(file: File): Promise<OpenedDrawing> {
  const kind = drawingKind(file.name, file.type);
  if (!kind) throw new DrawingFileError("unsupported", file.name);
  if (kind === "pdf") return openPdf(file);
  return { kind: "image", fileName: file.name, prepared: await prepareImage(file, kind) };
}

/** What the file input accepts. */
export const ACCEPT = "image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf";
