import type { DrawingImage } from "@timbr/ai";
import { openDrawing, pdfjs, type PreparedDrawing } from "../drawing-file";
import type { DocumentKind } from "./store";

/**
 * Documents of the library: what is accepted, how each format is read (PDF text with pdf.js, CSV, xlsx; images and
 * scanned PDF pages as images for a vision model) and which kind a new document gets. 3D models are stored only.
 */

export type DocumentFormat = "pdf" | "image" | "csv" | "xlsx" | "model" | "text";

const BY_EXT: Record<string, { format: DocumentFormat; mediaType: string }> = {
  pdf: { format: "pdf", mediaType: "application/pdf" },
  png: { format: "image", mediaType: "image/png" },
  jpg: { format: "image", mediaType: "image/jpeg" },
  jpeg: { format: "image", mediaType: "image/jpeg" },
  webp: { format: "image", mediaType: "image/webp" },
  csv: { format: "csv", mediaType: "text/csv" },
  txt: { format: "text", mediaType: "text/plain" },
  xlsx: { format: "xlsx", mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  gltf: { format: "model", mediaType: "model/gltf+json" },
  glb: { format: "model", mediaType: "model/gltf-binary" },
  step: { format: "model", mediaType: "model/step" },
  stp: { format: "model", mediaType: "model/step" },
  obj: { format: "model", mediaType: "model/obj" },
};

/** What the file inputs accept. */
export const LIBRARY_ACCEPT = Object.keys(BY_EXT).map((e) => `.${e}`).join(",");
export const PRICE_LIST_ACCEPT = ".pdf,.csv,.txt,.xlsx";

/** Format and MIME type of a file from its extension (dropped files often have no type). Null: not accepted. */
export function documentFormat(name: string): { format: DocumentFormat; mediaType: string } | null {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return (ext && BY_EXT[ext]) || null;
}

/** The kind a new document gets: PDFs are taken as quotes, images as drawings, 3D files as models. */
export function defaultKind(format: DocumentFormat): DocumentKind {
  return format === "pdf" ? "quote" : format === "image" ? "drawing" : format === "model" ? "model" : "other";
}

/** UTF-8 text, or Latin-1 when the bytes are not valid UTF-8 (older spreadsheet exports). */
export function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("latin1").decode(bytes);
  }
}

/** Spreadsheet rows as `;`-separated lines, empty rows dropped. */
export function rowsToText(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  return rows
    .map((r) => r.map((c) => (c === null || c === undefined ? "" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c).replace(/\s+/g, " ").trim())))
    .filter((r) => r.some((c) => c !== ""))
    .map((r) => r.join(";").replace(/;+$/, ""))
    .join("\n");
}

/** Text of one PDF page from pdf.js text items: items joined by spaces, line ends kept. */
export function pageText(items: ReadonlyArray<{ str?: string; hasEOL?: boolean }>): string {
  let out = "";
  for (const it of items) {
    if (typeof it.str !== "string") continue;
    out += it.str;
    out += it.hasEOL ? "\n" : it.str && !it.str.endsWith(" ") ? " " : "";
  }
  return out.replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
}

/** A PDF with less text than this per page on average is taken as a scan and read as an image. */
export const SCANNED_CHARS_PER_PAGE = 40;

export function isScanned(pages: readonly string[]): boolean {
  if (pages.length === 0) return true;
  const chars = pages.reduce((n, p) => n + p.replace(/\s/g, "").length, 0);
  return chars / pages.length < SCANNED_CHARS_PER_PAGE;
}

/** What reading a document gives: its text (if any) and, for drawings and scans, one image for a vision model. */
export interface ReadDocument {
  format: DocumentFormat;
  text: string | null;
  image: PreparedDrawing | null;
  pages?: number;
}

const toFile = (name: string, mediaType: string, bytes: Uint8Array) => new File([bytes as BlobPart], name, { type: mediaType });

async function pdfTexts(bytes: Uint8Array): Promise<string[]> {
  const lib = await pdfjs();
  const task = lib.getDocument({ data: bytes.slice() });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, 30); n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    pages.push(pageText(content.items as Array<{ str?: string; hasEOL?: boolean }>));
    page.cleanup();
  }
  await task.destroy();
  return pages;
}

/** Reads a document for extraction or preview. Throws when the file cannot be read. */
export async function readDocument(name: string, mediaType: string, bytes: Uint8Array, opts: { image?: boolean } = {}): Promise<ReadDocument> {
  const format = documentFormat(name)?.format ?? (mediaType === "application/pdf" ? "pdf" : mediaType.startsWith("image/") ? "image" : "text");
  const wantImage = opts.image ?? true;
  switch (format) {
    case "pdf": {
      const pages = await pdfTexts(bytes);
      const scanned = isScanned(pages);
      let image: PreparedDrawing | null = null;
      if (scanned && wantImage) {
        const o = await openDrawing(toFile(name, "application/pdf", bytes));
        image = o.kind === "pdf" ? await o.render(1) : o.prepared;
      }
      return { format, text: scanned ? null : pages.map((p, i) => (pages.length > 1 ? `[page ${i + 1}]\n${p}` : p)).join("\n\n"), image, pages: pages.length };
    }
    case "image": {
      if (!wantImage) return { format, text: null, image: null };
      const o = await openDrawing(toFile(name, mediaType, bytes));
      return { format, text: null, image: o.kind === "image" ? o.prepared : await o.render(1) };
    }
    case "csv":
    case "text":
      return { format, text: decodeText(bytes), image: null };
    case "xlsx": {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sheets = await readXlsxFile(new Blob([bytes as BlobPart]));
      const text = sheets.map((s) => `[${s.sheet}]\n${rowsToText(s.data as unknown[][])}`).join("\n\n");
      return { format, text, image: null };
    }
    case "model":
      return { format, text: null, image: null };
  }
}

/** The image of a read document, for the AI. */
export const imageOf = (d: ReadDocument): DrawingImage | null => d.image?.image ?? null;
