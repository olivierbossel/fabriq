import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { deflateSync } from "node:zlib";
import { getDocument, GlobalWorkerOptions, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { de } from "../i18n/de";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { sampleDesign } from "../sample-project";
import { clientSheetPdf, overallSize, sheetDecors, sheetMaterials, sheetRenders, type ClientSheetDocument, type SheetImage } from "./client-sheet-pdf";
import type { FlatView } from "./session";
import { flatFills } from "./textures/flat";
import { finishOfDesign } from "./textures/service";

GlobalWorkerOptions.workerSrc = new URL("../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).href;
const fonts = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).pathname;

const profile = parseProfile(sampleSwissWorkshop);
const build = createBuild(sampleDesign, profile);

/** A small valid RGB PNG of one colour. */
function png(width: number, height: number): SheetImage {
  const crc = (buf: Uint8Array) => {
    let c = ~0;
    for (const b of buf) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const raw = new Uint8Array(height * (1 + width * 3));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw.set([200, 170, 130], y * (1 + width * 3) + 1 + x * 3);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array())];
  const bytes = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    bytes.set(p, o);
    o += p.length;
  }
  return { bytes, mediaType: "image/png", width, height };
}

const base: ClientSheetDocument = {
  project: { name: "Living-room wall unit", customer: "Famille Rochat" }, workshop: profile, build,
  renders: [png(64, 36), png(64, 36), png(48, 48)], date: "2026-12-04T10:00:00.000Z", language: "en", t: en, intl: "en-GB",
};

async function read(bytes: Uint8Array): Promise<{ text: string[]; images: number[] }> {
  const doc = await getDocument({ data: bytes.slice(), standardFontDataUrl: fonts }).promise;
  const text: string[] = [];
  const images: number[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    text.push(content.items.map((x) => ("str" in x ? x.str : "")).join(" ").replace(/\s+/g, " "));
    const ops = await page.getOperatorList();
    images.push(ops.fnArray.filter((f) => f === OPS.paintImageXObject).length);
  }
  await doc.cleanup();
  return { text, images };
}

describe("client sheet PDF", () => {
  it("shows the workshop, the project, the renders, the front view and the materials", async () => {
    const { text, images } = await read(await clientSheetPdf(base));
    expect(text).toHaveLength(2);
    expect(images).toEqual([3, 0]);
    const all = text.join(" ");
    const size = overallSize(build);
    for (const s of ["Atelier Demo", "Rue de l'Atelier 12", "1003 Lausanne", "Client sheet", "Living-room wall unit", "Customer: Famille Rochat", "4 December 2026",
      "Front view, dimensions in mm", "Section through Wall unit", "Top view", `Overall ${size.width} × ${size.height} × ${size.depth} mm`, "Materials and colours", "Bardolino oak", "Carcass", "Fronts",
      "Page 1 of 2", "Page 2 of 2"]) {
      expect(all, s).toContain(s);
    }
  });

  it("names the decors with their manufacturer and reference", async () => {
    const parts = base.build.layout!.parts;
    const decors = sheetDecors(parts, (p) => (p.role === "door" ? { textureId: "tex_aaaaaaaaaaaa" } : undefined),
      (id) => (id === "tex_aaaaaaaaaaaa" ? { name: "Halifax Oak", source: { manufacturer: "Egger", productRef: "H1180 ST37" } } : null), (id) => `Board ${id}`);
    expect(decors).toHaveLength(1);
    expect(decors[0]).toMatchObject({ name: "Halifax Oak", manufacturer: "Egger", productRef: "H1180 ST37" });
    const all = (await read(await clientSheetPdf({ ...base, decors }))).text.join(" ");
    for (const w of ["Decor", "Halifax Oak", "Egger · H1180 ST37"]) expect(all).toContain(w);
  });

  it("carries no price", async () => {
    const all = (await read(await clientSheetPdf(base))).text.join(" ");
    for (const s of ["CHF", "VAT", "Total", "Price", "Amount"]) expect(all).not.toContain(s);
    for (const b of profile.boards) if (b.sheetPrice > 0) expect(all).not.toContain(b.sheetPrice.toFixed(2));
  });

  it("fits on one page without renders and writes the document language", async () => {
    const { text, images } = await read(await clientSheetPdf({ ...base, renders: [], language: "fr", t: fr, intl: "fr-CH" }));
    expect(text).toHaveLength(1);
    expect(images).toEqual([0]);
    for (const s of ["Fiche client", "Vue de face, cotes en mm", "Coupe sur Wall unit", "Vue de dessus", "Matériaux et couleurs", "Encombrement", "Page 1 sur 1"]) expect(text[0], s).toContain(s);
    const deText = (await read(await clientSheetPdf({ ...base, renders: [], language: "de", t: de, intl: "de-CH" }))).text[0]!;
    for (const s of ["Kundenblatt", "Frontansicht, Masse in mm", "Schnitt durch Wall unit", "Draufsicht", "Gesamtmasse", "Materialien und Farben"]) expect(deText, s).toContain(s);
  });

  it("numbers the cabinet cut and writes each depth from above when the cabinets differ; still on one page", async () => {
    const box = (id: string, name: string, more: object) => ({ id, name, width: 900, height: 870, depth: 560, columns: [{ id: "k", root: { id: "n", elements: [{ id: "s", type: "shelf" }] } }], ...more });
    const kitchen = createBuild(parseDesign({ schemaVersion: 2, cabinets: [
      box("w", "Wall", { depth: 320, height: 720, placement: { x: 0, y: 0, z: 1500 } }), box("a", "Sink", {}), box("b", "Bookcase", { height: 2100, depth: 300 }),
    ], trims: [{ id: "t", kind: "worktop", cabinets: ["a"], overhang: { front: 30, back: 0, left: 0, right: 0 } }] }), profile, { nesting: false });
    const { text } = await read(await clientSheetPdf({ ...base, build: kitchen, renders: [] }));
    expect(text).toHaveLength(1);
    for (const s of ["Section through 2 · Sink", "2 · Sink · 560", "3 · Bookcase · 300", "1 · Wall · 320"]) expect(text[0], s).toContain(s);
  });

  it("lists the boards with their colours and uses, the edge bands and the handles", () => {
    const m = sheetMaterials(build, profile);
    const boards = m.filter((x) => x.kind === "board");
    expect(boards.length).toBeGreaterThan(0);
    expect(boards.flatMap((b) => b.uses)).toEqual(expect.arrayContaining(["carcass", "fronts"]));
    for (const b of boards) expect(b.thickness).toBeGreaterThan(0);
    expect(m.some((x) => x.kind === "edge")).toBe(true);
    for (const h of m.filter((x) => x.kind === "handle")) expect(h.quantity).toBeGreaterThan(0);
  });

  it("puts the thumbnail render first, then the latest", () => {
    const r = (id: string, createdAt: string) => ({ id, createdAt });
    const list = [r("a", "2026-12-01"), r("b", "2026-12-03"), r("c", "2026-12-02"), r("d", "2026-12-04")];
    expect(sheetRenders(list, "a").map((x) => x.id)).toEqual(["a", "d", "b"]);
    expect(sheetRenders(list, null).map((x) => x.id)).toEqual(["d", "b", "c"]);
    expect(sheetRenders(list, "gone", 2).map((x) => x.id)).toEqual(["d", "b"]);
  });

  it("with textures, the front view has the grain of its pieces; without, it has none", async () => {
    const of = (b: ClientSheetDocument["build"], view: FlatView) => flatFills(b.layout, profile.boards, finishOfDesign(sampleDesign, profile), () => null, view);
    const raw = async (d: ClientSheetDocument) => Buffer.from(await (await import("pdf-lib")).PDFDocument.load(await clientSheetPdf(d)).then((p) => p.save({ useObjectStreams: false }))).toString("latin1");
    const shown = await raw({ ...base, textures: { of, tile: () => null } });
    // Upright on the doors, across on the drawers; then the fronts seen in the section, and from above.
    expect(shown.match(/\/PatternType 1/g)).toHaveLength(4);
    expect(await raw(base)).not.toContain("/PatternType");
    const { text } = await read(await clientSheetPdf({ ...base, meubles: [{ name: "One", build }, { name: "Two", build }], textures: { of, tile: () => null } }));
    expect(text.join(" ")).toContain("Two");
  });
});
