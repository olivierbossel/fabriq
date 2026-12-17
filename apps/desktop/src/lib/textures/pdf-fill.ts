import type { PDFDocument, PDFPage, PDFRef } from "pdf-lib";
import { arrowIn, arrowStrokes, inkOn, type FlatFill, type FlatTexture } from "./flat";

/**
 * Textures and grain in the PDFs (cutting plan, client sheet), as on the screen's drawings: PDF tiling patterns at real
 * size, each image embedded once whatever the number of pieces. The images are given, so a PDF stays a function of its
 * input.
 */

/** The image of a texture as a JPEG, or null without one (its grain is then drawn as lines). */
export type TileOf = (t: Pick<FlatTexture, "id" | "tint">) => Uint8Array | null;

/** The images of the textures in `fills`, loaded once each. */
export async function loadTiles(fills: Iterable<FlatFill | null>, load: (t: FlatTexture) => Promise<{ jpeg: Uint8Array } | null>): Promise<TileOf> {
  const key = (t: Pick<FlatTexture, "id" | "tint">) => `${t.id}|${t.tint ?? ""}`;
  const wanted = new Map<string, FlatTexture>();
  for (const f of fills) if (f?.texture) wanted.set(key(f.texture), f.texture);
  const tiles = new Map(await Promise.all([...wanted].map(async ([k, t]) => [k, (await load(t))?.jpeg ?? null] as const)));
  return (t) => tiles.get(key(t)) ?? null;
}

export interface PdfFiller {
  /** Fills an outline (PDF points, y up) and draws the arrow in the box around it, `shift` further right. True when names over it need a plate. */
  fill: (page: PDFPage, outline: ReadonlyArray<readonly [number, number]>, f: FlatFill, shift?: number) => boolean;
}

/** Distance between two grain lines, pt, and their length: longer than any drawing, as viewers show the seams of tiles. */
const LINES = 4;
const LONG = 2000;

/** `scale`: points per mm; `x`, `top`: where the textures start (PDF points, y up). */
export async function pdfFills(pdf: PDFDocument, tileOf: TileOf, fills: Iterable<FlatFill | null>): Promise<(at: { scale: number; x: number; top: number }) => PdfFiller> {
  const { PDFDict, PDFName, PDFOperator, PDFOperatorNames: Op, PDFNumber, rgb, LineCapStyle } = await import("pdf-lib");
  const { context } = pdf;
  // Embedding is asynchronous: every image first, then the drawing.
  const images = new Map<string, PDFRef>();
  for (const f of fills) {
    const jpeg = f?.texture && tileOf(f.texture);
    const key = f?.texture && `${f.texture.id}|${f.texture.tint ?? ""}`;
    if (key && jpeg && !images.has(key)) images.set(key, (await pdf.embedJpg(jpeg)).ref);
  }
  const patterns = new Map<string, PDFRef>();
  const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;

  const pattern = (key: string, content: string, box: number[], matrix: number[], resources: Record<string, unknown>): PDFRef => {
    let ref = patterns.get(key);
    if (!ref) {
      ref = context.register(context.stream(content, {
        Type: "Pattern", PatternType: 1, PaintType: 1, TilingType: 1, BBox: box, XStep: box[2]!, YStep: box[3]!, Matrix: matrix, Resources: resources as never,
      }));
      patterns.set(key, ref);
    }
    return ref;
  };
  /** The name of a pattern in a page's resources. */
  const named = (page: PDFPage, ref: PDFRef) => {
    const { Resources } = page.node.normalizedEntries();
    const key = PDFName.of("Pattern");
    let dict = Resources.lookupMaybe(key, PDFDict);
    if (!dict) Resources.set(key, (dict = context.obj({})));
    const name = PDFName.of(`P${ref.objectNumber}`);
    dict.set(name, ref);
    return name;
  };

  return ({ scale, x, top }) => ({
    fill: (page, outline, f, shift) => {
      const t = f.texture;
      const image = t && images.get(`${t.id}|${t.tint ?? ""}`);
      let ref: PDFRef | null = null;
      if (t && image) {
        const [w, h] = [t.width * scale, t.height * scale];
        // The image is the unit square, upright; turned a quarter clockwise its width goes down.
        const matrix = t.turned ? [0, -w, h, 0, x, top] : [w, 0, 0, h, x, top - h];
        ref = pattern(`${t.id}|${t.tint ?? ""}|${matrix.join()}`, "/Im Do", [0, 0, 1, 1], matrix, { XObject: { Im: image } });
      } else if (f.grain) {
        const upright = f.grain === "vertical";
        const [w, h] = upright ? [LINES, LONG] : [LONG, LINES];
        const line = upright ? `${LINES / 2} 0 m ${LINES / 2} ${LONG} l S` : `0 ${LINES / 2} m ${LONG} ${LINES / 2} l S`;
        // Over the colour, in a thin mix of it and its ink.
        const ink = inkOn(f.color);
        const mixed = [1, 3, 5].map((i) => (part(f.color, i) * 0.76 + part(ink, i) * 0.24).toFixed(4)).join(" ");
        ref = pattern(`${f.color}|${f.grain}|${x}|${top}`, `${mixed} RG 0.5 w ${line}`, [0, 0, w, h], [1, 0, 0, 1, x, upright ? top - LONG : top], {});
      }
      const n = (v: number) => PDFNumber.of(Math.round(v * 1000) / 1000);
      const path = () => [
        ...outline.map(([px, py], i) => PDFOperator.of(i ? Op.LineTo : Op.MoveTo, [n(px), n(py)])),
        PDFOperator.of(Op.ClosePath),
        PDFOperator.of(Op.FillNonZero),
      ];
      page.pushOperators(
        PDFOperator.of(Op.PushGraphicsState),
        // The colour first: some viewers leave a hair's breadth between the tiles of a pattern.
        PDFOperator.of(Op.NonStrokingColorRgb, [1, 3, 5].map((i) => n(part(f.color, i)))), ...path(),
        ...(ref ? [PDFOperator.of(Op.NonStrokingColorspace, [PDFName.of("Pattern")]), PDFOperator.of(Op.NonStrokingColorN, [named(page, ref)]), ...path()] : []),
        PDFOperator.of(Op.PopGraphicsState),
      );
      const xs = outline.map((q) => q[0]);
      const ys = outline.map((q) => q[1]);
      const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
      // The arrow is laid out from the top down, half the screen's size.
      const at = f.arrow && f.grain ? arrowIn({ x: 0, y: 0, w: (Math.max(...xs) - x0) / ARROW_SCALE, h: (Math.max(...ys) - y0) / ARROW_SCALE }, f.grain, shift) : null;
      if (at) {
        const H = Math.max(...ys);
        for (const [color, thickness] of [[rgb(1, 1, 1), 2.2], [rgb(0.12, 0.14, 0.13), 0.8]] as const) {
          for (const [x1, y1, x2, y2] of arrowStrokes(at)) {
            page.drawLine({ start: { x: x0 + x1 * ARROW_SCALE, y: H - y1 * ARROW_SCALE }, end: { x: x0 + x2 * ARROW_SCALE, y: H - y2 * ARROW_SCALE }, thickness, color, lineCap: LineCapStyle.Round });
          }
        }
      }
      return ref !== null;
    },
  });
}

const ARROW_SCALE = 0.6;
