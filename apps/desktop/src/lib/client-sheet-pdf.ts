import { hardwareOf, type Build, type CompanyProfile, type ResolvedCabinet } from "@timbr/engine";
import type { PDFFont, PDFImage, PDFPage, RGB } from "pdf-lib";
import type { Messages } from "../i18n";
import { elevationGeometry, outlineOf, unitRuns, type ElevationRect } from "./elevation-geometry";
import type { FlatView } from "./session";
import type { FlatFillOf } from "./textures/flat";
import { pdfFills, type TileOf } from "./textures/pdf-fill";
import { REPLACE } from "./quote-pdf";
import { depthsDiffer, extent, firstFloorCabinet, sideSection, topPlan, type SectionDim, type SectionGeometry } from "./section-geometry";

/**
 * The client sheet: an A4 PDF to show the furniture to the customer before the order. The workshop's letterhead, the
 * project and the customer, the chosen renders, the front view with its overall dimensions, a section and the
 * view from above, and the materials and colours. It carries no price: prices belong to the quote.
 */

export interface SheetImage {
  bytes: Uint8Array;
  mediaType: "image/png" | "image/jpeg";
  width: number;
  height: number;
}

export interface ClientSheetDocument {
  project: { name: string; customer: string };
  /** The profile in use: letterhead and the names and colours of boards, edge bands and handles. */
  workshop: CompanyProfile;
  build: Pick<Build, "cabinets" | "parts" | "hardware" | "layout">;
  /** The renders to show, the main one first (at most three are used). */
  renders: SheetImage[];
  /** ISO date printed on the sheet. */
  date: string;
  language: "en" | "fr" | "de" | "it";
  t: Messages;
  intl: string;
  /** The decors (library textures) the furniture is shown in, with their manufacturer and reference. */
  decors?: SheetDecor[] | undefined;
  /** The textures and grain of the drawings, when they are shown: what the pieces of a build are filled with in each view, and the images. */
  textures?: { of: (build: ClientSheetDocument["build"], view: FlatView) => FlatFillOf; tile: TileOf } | undefined;
  /**
   * The project's meubles, each with its own front view, size and materials (two or more: one section each; otherwise
   * `build` is the one furniture shown).
   */
  meubles?: Array<{ name: string; build: ClientSheetDocument["build"] }> | undefined;
  /** Prices to print (only while pricing is shown): one line per meuble, then the total, gross in `currency`. */
  prices?: { currency: string; lines: Array<{ name: string; gross: number | null }>; total: number | null } | undefined;
}

export interface SheetDecor {
  name: string;
  manufacturer?: string | undefined;
  productRef?: string | undefined;
  /** Names of the boards shown in it. */
  boards: string[];
}

/** The decors of the parts: each library texture once, with the boards shown in it, in parts order. */
export function sheetDecors(
  parts: ReadonlyArray<{ source: string; role: import("@timbr/engine").PartRole; boardId: string }>,
  finishOf: (p: { source: string; role: import("@timbr/engine").PartRole; boardId: string }) => { textureId?: string | undefined } | undefined,
  texture: (id: string) => { name: string; source: { manufacturer?: string | undefined; productRef?: string | undefined } } | null | undefined,
  boardName: (id: string) => string,
): SheetDecor[] {
  const out = new Map<string, SheetDecor>();
  for (const p of parts) {
    const id = finishOf(p)?.textureId;
    const tex = id ? texture(id) : null;
    if (!id || !tex) continue;
    let d = out.get(id);
    if (!d) out.set(id, (d = { name: tex.name, manufacturer: tex.source.manufacturer, productRef: tex.source.productRef, boards: [] }));
    const b = boardName(p.boardId);
    if (!d.boards.includes(b)) d.boards.push(b);
  }
  return [...out.values()];
}

/** The renders a sheet shows: the project's thumbnail render first, then the latest ones; three at most. */
export function sheetRenders<R extends { id: string; createdAt: string }>(renders: readonly R[], thumbnail: string | null, max = 3): R[] {
  const latest = [...renders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const first = latest.find((r) => r.id === thumbnail);
  return (first ? [first, ...latest.filter((r) => r !== first)] : latest).slice(0, max);
}

export interface MaterialLine {
  kind: "board" | "edge" | "handle";
  name: string;
  /** Board thickness in mm. */
  thickness?: number;
  /** Decor colour (#rrggbb) of a board. */
  color?: string;
  /** Where a board is used. */
  uses: Array<"carcass" | "fronts" | "back" | "other">;
  /** Number of handles. */
  quantity?: number;
}

/** The materials the furniture is made of, as the customer sees them: boards with their colour and use, edge bands, handles. */
export function sheetMaterials(build: ClientSheetDocument["build"], profile: CompanyProfile): MaterialLine[] {
  const out: MaterialLine[] = [];
  const parts = build.parts.filter((p) => p.quantity > 0);
  const frontBoards = new Set<string>();
  for (const cab of build.cabinets) {
    frontBoards.add(cab.frontBoardId);
    for (const f of elevationGeometry(cab).fronts) if (f.boardId) frontBoards.add(f.boardId);
  }
  for (const b of profile.boards) {
    if (!parts.some((p) => p.boardId === b.id)) continue;
    const uses: MaterialLine["uses"] = [];
    if (build.cabinets.some((c) => c.carcassBoardId === b.id)) uses.push("carcass");
    if (frontBoards.has(b.id)) uses.push("fronts");
    if (build.cabinets.some((c) => c.back.kind !== "none" && c.back.boardId === b.id)) uses.push("back");
    if (uses.length === 0) uses.push("other");
    out.push({ kind: "board", name: b.name, thickness: b.thickness, ...(b.color ? { color: b.color } : {}), uses });
  }
  const edges = new Set<string>();
  for (const p of parts) for (const id of Object.values(p.edges)) if (id) edges.add(id);
  for (const e of profile.edgeBands) if (edges.has(e.id)) out.push({ kind: "edge", name: e.name, uses: [] });
  const handles = new Map<string, number>();
  for (const h of build.hardware) if (h.kind === "handle") handles.set(h.hardwareId, (handles.get(h.hardwareId) ?? 0) + h.quantity);
  for (const [id, quantity] of handles) {
    const hw = hardwareOf(profile, id);
    out.push({ kind: "handle", name: hw?.name ?? id, uses: [], quantity });
  }
  return out;
}

/** Overall size of the furniture in mm: the extent of the cabinets as placed, seen from the front. */
export function overallSize(build: ClientSheetDocument["build"]): { width: number; height: number; depth: number } {
  const placed = frontPlacements(build);
  if (placed.length === 0) return { width: 0, height: 0, depth: 0 };
  const minX = Math.min(...placed.map((p) => p.x));
  const maxX = Math.max(...placed.map((p) => p.x + p.cab.width));
  return {
    width: maxX - minX,
    height: Math.max(...placed.map((p) => p.z + p.cab.height)),
    depth: Math.max(...build.cabinets.map((c) => c.depth)),
  };
}

/** Each cabinet's left edge and floor offset seen from the front: its place in the layout, or side by side. */
function frontPlacements(build: ClientSheetDocument["build"]): Array<{ cab: ResolvedCabinet; x: number; z: number }> {
  const byId = new Map(build.layout.cabinets.map((p) => [p.cabinetId, p]));
  const facing = build.cabinets.every((c) => (byId.get(c.id)?.rotation ?? 0) === 0);
  let next = 0;
  return build.cabinets.map((cab) => {
    const p = byId.get(cab.id);
    const x = facing && p ? p.x : next;
    next = x + cab.width;
    return { cab, x, z: facing && p ? p.z : 0 };
  });
}

const MM = 72 / 25.4;
const A4 = { w: 210 * MM, h: 297 * MM };
const MARGIN = 18 * MM;
const TOP = 15 * MM;

/** Writes the sheet; pdf-lib is loaded on first use. */
export async function clientSheetPdf(doc: ClientSheetDocument): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb, LineCapStyle, degrees } = await import("pdf-lib");
  const { t, intl } = doc;
  const s = t.present.sheet;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${s.title} · ${doc.project.name}`);
  pdf.setAuthor(doc.workshop.name);
  pdf.setCreator("Fabriq");
  pdf.setLanguage(doc.language);
  pdf.setCreationDate(new Date(doc.date));
  pdf.setModificationDate(new Date(doc.date));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const charset = new Set(regular.getCharacterSet());
  const clean = (v: string) => [...v].map((ch) => REPLACE[ch] ?? ch).join("").split("").filter((ch) => charset.has(ch.codePointAt(0)!) || ch === " ").join("");

  const ink = rgb(0.086, 0.125, 0.2);
  const muted = rgb(0.325, 0.37, 0.45);
  const rule = rgb(0.8, 0.83, 0.88);
  const blue = rgb(0.012, 0.31, 0.765);

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;
  const newPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    pages.push(page);
    y = TOP;
  };
  const bottom = MARGIN + 6 * MM;
  const need = (h: number) => {
    if (y + h > A4.h - bottom) newPage();
  };
  const width = (v: string, size: number, font: PDFFont = regular) => font.widthOfTextAtSize(clean(v), size);
  const text = (v: string, x: number, top: number, size: number, opts: { font?: PDFFont; color?: RGB; align?: "left" | "right" | "center"; on?: PDFPage } = {}) => {
    const font = opts.font ?? regular;
    const str = clean(v);
    const w = font.widthOfTextAtSize(str, size);
    const dx = opts.align === "right" ? -w : opts.align === "center" ? -w / 2 : 0;
    (opts.on ?? page).drawText(str, { x: x + dx, y: A4.h - top - size * 0.78, size, font, color: opts.color ?? ink });
  };
  const hline = (x1: number, x2: number, top: number, color: RGB = rule, thickness = 0.6) =>
    page.drawLine({ start: { x: x1, y: A4.h - top }, end: { x: x2, y: A4.h - top }, thickness, color });
  const left = MARGIN;
  const right = A4.w - MARGIN;
  const contentW = right - left;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const date = new Date(doc.date).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric" });

  /* Letterhead ---------------------------------------------------------------------------------- */
  newPage();
  const w = doc.workshop;
  const c = w.contact;
  text(w.name, left, y, 14, { font: bold });
  const address = [[c.street, c.buildingNumber].filter(Boolean).join(" "), [c.postalCode, c.town].filter(Boolean).join(" ")].filter((l) => l.trim());
  address.forEach((l, i) => text(l, left, y + 19 + i * 11.5, 8.5, { color: muted }));
  const contact = [c.phone, c.email, c.website].filter((l): l is string => !!l?.trim());
  contact.forEach((l, i) => text(l, right, y + 2 + i * 11.5, 8.5, { color: muted, align: "right" }));
  y += Math.max(19 + address.length * 11.5, 2 + contact.length * 11.5) + 5;
  hline(left, right, y, blue, 1.2);
  y += 14;

  /* Title -------------------------------------------------------------------------------------- */
  text(s.title, left, y, 8.5, { color: muted });
  text(date, right, y, 8.5, { color: muted, align: "right" });
  y += 13;
  text(doc.project.name, left, y, 20, { font: bold });
  y += 26;
  if (doc.project.customer.trim()) {
    text(`${s.customer}: ${doc.project.customer}`, left, y, 10.5);
    y += 18;
  }
  y += 4;

  /* Renders ------------------------------------------------------------------------------------ */
  const images: Array<{ img: PDFImage; r: SheetImage }> = [];
  for (const r of doc.renders.slice(0, 3)) {
    const img = r.mediaType === "image/png" ? await pdf.embedPng(r.bytes) : await pdf.embedJpg(r.bytes);
    images.push({ img, r });
  }
  const placeImage = (img: PDFImage, r: SheetImage, x: number, top: number, maxW: number, maxH: number) => {
    const k = Math.min(maxW / r.width, maxH / r.height);
    const iw = r.width * k;
    const ih = r.height * k;
    const ix = x + (maxW - iw) / 2;
    page.drawImage(img, { x: ix, y: A4.h - top - ih, width: iw, height: ih });
    return ih;
  };
  if (images.length > 0) {
    const [hero, ...rest] = images;
    y += placeImage(hero!.img, hero!.r, left, y, contentW, 125 * MM) + 6;
    if (rest.length > 0) {
      const gap = 6;
      const cellW = (contentW - gap * (rest.length - 1)) / rest.length;
      if (A4.h - bottom - y < 35 * MM) newPage();
      const cellH = Math.min(70 * MM, A4.h - bottom - y);
      let h = 0;
      rest.forEach(({ img, r }, i) => (h = Math.max(h, placeImage(img, r, left + i * (cellW + gap), y, cellW, cellH))));
      y += h + 6;
    }
    newPage();
  }

  /* One section per meuble: front view, overall size, materials and colours ------------------- */
  const sections = doc.meubles && doc.meubles.length > 1 ? doc.meubles : [{ name: "", build: doc.build }];
  const flat = doc.textures;
  const filler = flat && await pdfFills(pdf, flat.tile, sections.flatMap((m) => m.build.layout.parts.map((p) => flat.of(m.build, "front")(p.source, p.dx, p.dz))));
  sections.forEach((m, k) => {
    if (m.name) {
      if (k > 0) newPage();
      need(60 * MM);
      text(m.name, left, y, 15, { font: bold });
      y += 22;
    }
    meubleSection(m.build, k === 0 ? doc.decors : undefined);
  });

  /* Prices ------------------------------------------------------------------------------------ */
  if (doc.prices) {
    const money = (v: number | null) => (v === null ? "–" : `${doc.prices!.currency} ${new Intl.NumberFormat(intl, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`);
    need(40 + doc.prices.lines.length * 16);
    y += 10;
    text(s.prices, left, y, 11, { font: bold });
    y += 17;
    hline(left, right, y);
    y += 7;
    for (const l of doc.prices.lines) {
      need(16);
      text(l.name, left, y, 9.5);
      text(money(l.gross), right, y, 9.5, { align: "right" });
      y += 16;
    }
    hline(left, right, y);
    y += 7;
    text(s.total, left, y, 10.5, { font: bold });
    text(money(doc.prices.total), right, y, 10.5, { font: bold, align: "right" });
    y += 20;
  }

  /* Footer ------------------------------------------------------------------------------------- */
  pages.forEach((pg, i) => {
    const top = A4.h - MARGIN + 4;
    pg.drawLine({ start: { x: left, y: A4.h - top + 10 }, end: { x: right, y: A4.h - top + 10 }, thickness: 0.4, color: rule });
    text(`${w.name} · ${doc.project.name}`, left, top, 7.5, { color: muted, on: pg });
    text(s.page(i + 1, pages.length), right, top, 7.5, { color: muted, align: "right", on: pg });
  });

  return await pdf.save();

  /** A meuble's front view with its overall size, a section and the view from above, then its materials, decors, edge bands and handles. */
  function meubleSection(build: ClientSheetDocument["build"], decors: SheetDecor[] | undefined): void {
    /* Front view ---------------------------------------------------------------------------------- */
    const size = overallSize(build);
    const materials = sheetMaterials(build, doc.workshop);
    const lowerH = 48 * MM;
    // Without renders, everything stays on one page: the front view gives up the height the two others and the materials take.
    const listH = 28 + materials.filter((m) => m.kind === "board").length * 19 + (decors?.length ?? 0) * 18 + new Set(materials.filter((m) => m.kind !== "board").map((m) => m.kind)).size * 16;
    const drawH = Math.min(95 * MM, A4.h - bottom - y - listH - lowerH - 70);
    need(drawH + 30);
    text(s.front, left, y, 11, { font: bold });
    y += 18;
    y = drawFront(build, size, y, left, contentW, Math.max(drawH, 60 * MM)) + 4;
    text(s.overall(fig(size.width), fig(size.height), fig(size.depth)), left + contentW / 2, y, 9, { color: muted, align: "center" });
    y += 20;

    /* Section and view from above, side by side --------------------------------------------------- */
    const cut = firstFloorCabinet(build);
    const at = build.cabinets.findIndex((c) => c.id === cut);
    const name = build.cabinets[at]?.name || cut;
    const side = sideSection(build, cut);
    if (side) {
      const gap = 8 * MM;
      const sideW = contentW * 0.36;
      const topX = left + sideW + gap;
      need(lowerH + 30);
      text(fitted(t.views2d.sheet.side(build.cabinets.length > 1 ? t.editor.cabinetOption(at + 1, name) : name), 9.5, sideW, bold), left, y, 9.5, { font: bold });
      text(t.views2d.sheet.top, topX, y, 9.5, { font: bold });
      y += 15;
      drawSection(build, side, left, y, sideW, lowerH);
      drawSection(build, topPlan(build), topX, y, right - topX, lowerH);
      y += lowerH + 12;
    }

    /* Materials and colours --------------------------------------------------------------------- */
    need(40);
    text(s.materials, left, y, 11, { font: bold });
    y += 17;
    hline(left, right, y);
    y += 7;
    const row = (draw: () => void, h = 18) => {
      need(h);
      draw();
      y += h;
    };
    for (const m of materials.filter((x) => x.kind === "board")) {
      row(() => {
        const sw = 12;
        const fill = hexColor(m.color);
        page.drawRectangle({ x: left, y: A4.h - y - sw + 1, width: sw, height: sw, borderColor: rgb(0.55, 0.56, 0.55), borderWidth: 0.5, ...(fill ? { color: fill } : {}) });
        text(m.name, left + sw + 8, y, 9.5, { font: bold });
        const detail = `${fig(m.thickness ?? 0)} mm`;
        text(detail, left + sw + 8 + width(m.name, 9.5, bold) + 6, y + 0.8, 8.5, { color: muted });
        text(m.uses.map((u) => s.uses[u]).join(", "), right, y + 0.8, 8.5, { color: muted, align: "right" });
      }, 19);
    }
    const listed = (kind: MaterialLine["kind"], label: string) => {
      const items = materials.filter((x) => x.kind === kind);
      if (items.length === 0) return;
      row(() => {
        text(label, left, y, 9, { color: muted });
        text(items.map((m) => (m.quantity ? `${m.name} × ${m.quantity}` : m.name)).join(", "), left + 30 * MM, y, 9);
      }, 16);
    };
    for (const d of decors ?? []) {
      row(() => {
        text(s.decor, left, y, 9, { color: muted });
        text(d.name, left + 30 * MM, y, 9.5, { font: bold });
        const ref = [d.manufacturer, d.productRef].filter(Boolean).join(" · ");
        if (ref) text(ref, left + 30 * MM + width(d.name, 9.5, bold) + 6, y + 0.8, 8.5, { color: muted });
        text(d.boards.join(", "), right, y + 0.8, 8.5, { color: muted, align: "right" });
      }, 18);
    }
    y += 4;
    listed("edge", s.edgeBands);
    listed("handle", s.handles);
  }

  /** The front view of the furniture as placed, with its overall dimensions; returns the bottom of the drawing. */
  function drawFront(build: ClientSheetDocument["build"], size: { width: number; height: number }, top: number, boxX: number, boxW: number, height: number): number {
    const placed = frontPlacements(build);
    if (placed.length === 0) return top;
    const dimLeft = 9 * MM;
    const dimTop = placed.length > 1 ? 7 * MM : 2 * MM;
    const dimBottom = 9 * MM;
    const minX = Math.min(...placed.map((p) => p.x));
    const totalW = size.width;
    const maxH = size.height;
    const sc = Math.min((height - dimTop - dimBottom) / maxH, (boxW - dimLeft * 2) / totalW);
    const x0 = boxX + (boxW - totalW * sc) / 2;
    top += dimTop;
    const base = top + maxH * sc;
    const X = (x: number) => x0 + (x - minX) * sc;
    const Y = (z: number) => A4.h - (base - z * sc);
    const strokeC = rgb(0.25, 0.27, 0.26);
    const dimC = rgb(0.42, 0.44, 0.43);
    const boardOf = (id: string) => doc.workshop.boards.find((b) => b.id === id);
    const fillOf = flat?.of(build, "front");
    const textured = filler?.({ scale: sc, x: x0, top: Y(maxH) });
    for (const { cab, x: cx, z: cz } of placed) {
      const g = elevationGeometry(cab, doc.workshop.construction.doorGap);
      const box = (x: number, z: number, wd: number, h: number, fill?: RGB | null, thickness = 0.6) =>
        page.drawRectangle({ x: X(cx + x), y: Y(cz + z), width: Math.max(0, wd * sc), height: Math.max(0, h * sc), borderColor: strokeC, borderWidth: thickness, ...(fill ? { color: fill } : {}) });
      // A piece cut along a sloped top is drawn as its outline.
      const piece = (r: ElevationRect, colour?: RGB | null, glass = false) => {
        const f = glass ? null : fillOf?.(r.source, r.w, r.h) ?? null;
        if (f && textured) textured.fill(page, outlineOf(r).map(([x, z]) => [X(cx + x), Y(cz + z)] as const), f);
        outlined(r, f && textured ? null : colour);
      };
      const outlined = (r: ElevationRect, fill?: RGB | null) => (r.points
        ? page.drawSvgPath(r.points.map(([x, z], i) => `${i ? "L" : "M"}${X(cx + x)} ${A4.h - Y(cz + z)}`).join(" ") + " Z", { x: 0, y: A4.h, borderColor: strokeC, borderWidth: 0.6, ...(fill ? { color: fill } : {}) })
        : box(r.x, r.z, r.w, r.h, fill));
      const carcass = hexColor(boardOf(cab.carcassBoardId)?.color);
      // The unit's pieces (plinth boards, fillers, fascias) once each, whole, from the cabinet they start at.
      for (const r of [...g.carcass, ...unitRuns(cab)]) piece(r, carcass);
      for (const r of g.inner) piece(r, carcass);
      for (const sh of g.shelves) page.drawLine({ start: { x: X(cx + sh.x1), y: Y(cz + sh.z) }, end: { x: X(cx + sh.x2), y: Y(cz + sh.z) }, thickness: 0.5, color: dimC, dashArray: [2.5, 1.5] });
      for (const f of g.fronts) {
        piece(f, f.glass ? rgb(0.86, 0.91, 0.92) : hexColor(boardOf(f.boardId ?? cab.frontBoardId)?.color) ?? rgb(0.84, 0.82, 0.79), f.glass);
        if (f.handle) page.drawLine({ start: { x: X(cx + f.handle.x1), y: Y(cz + f.handle.z1) }, end: { x: X(cx + f.handle.x2), y: Y(cz + f.handle.z2) }, thickness: 1.3, color: strokeC, lineCap: LineCapStyle.Round });
      }
    }
    const tick = 2;
    const dimLine = (x1: number, y1: number, x2: number, y2: number) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.45, color: dimC });
    const hDim = (xa: number, xb: number, yy: number, label: string, fontSize: number, below: boolean) => {
      dimLine(xa, yy, xb, yy);
      dimLine(xa, yy - tick, xa, yy + tick);
      dimLine(xb, yy - tick, xb, yy + tick);
      if (width(label, fontSize) < xb - xa - 4) page.drawText(clean(label), { x: (xa + xb) / 2 - width(label, fontSize) / 2, y: below ? yy - fontSize - 2 : yy + 2.5, size: fontSize, font: regular, color: dimC });
    };
    // Overall width below, overall height on the left, each cabinet's width above when there are several.
    hDim(X(minX), X(minX + totalW), Y(0) - 10, fig(totalW), 7.5, true);
    const xl = X(minX) - 10;
    dimLine(xl, Y(0), xl, Y(maxH));
    dimLine(xl - tick, Y(0), xl + tick, Y(0));
    dimLine(xl - tick, Y(maxH), xl + tick, Y(maxH));
    const hLabel = fig(maxH);
    page.drawText(clean(hLabel), { x: xl - 3, y: (Y(0) + Y(maxH)) / 2 - width(hLabel, 7.5) / 2, size: 7.5, font: regular, color: dimC, rotate: degrees(90) });
    if (placed.length > 1) for (const { cab, x } of placed) hDim(X(x), X(x + cab.width), Y(maxH) + 8, fig(cab.width), 6.5, false);
    return base + dimBottom;
  }

  /** Text cut to a width, with an ellipsis. */
  function fitted(v: string, size: number, max: number, font: PDFFont = regular): string {
    if (width(v, size, font) <= max) return v;
    let n = v.length;
    while (n > 1 && width(`${v.slice(0, n)}…`, size, font) > max) n--;
    return `${v.slice(0, n).trimEnd()}…`;
  }

  /** A section, or the furniture from above, with its dimensions, in a box: as the 2D views draw them on screen. */
  function drawSection(build: ClientSheetDocument["build"], g: SectionGeometry, boxX: number, top: number, boxW: number, boxH: number): void {
    const side = g.view === "side";
    const strokeC = rgb(0.25, 0.27, 0.26);
    const dimC = rgb(0.42, 0.44, 0.43);
    const ROW = 11;
    const rowsOf = (s: SectionDim["side"]) => {
      const used = [...new Set(g.dims.filter((d) => d.side === s).map((d) => d.row))].sort((a, b) => a - b);
      return (d: SectionDim | null) => (d ? used.indexOf(d.row) : used.length);
    };
    const [above, below] = [rowsOf("top"), rowsOf("bottom")];
    const [padL, padT, padB] = [18, above(null) * ROW + 3, below(null) * ROW + 5];
    const [w, h] = [g.bounds.u1 - g.bounds.u0, g.bounds.v1 - g.bounds.v0];
    const sc = Math.min((boxW - padL * 2) / w, (boxH - padT - padB) / h);
    const x0 = boxX + (boxW - w * sc) / 2;
    const y1 = A4.h - top - padT;
    const X = (u: number) => x0 + (u - g.bounds.u0) * sc;
    const Y = (v: number) => y1 - (g.bounds.v1 - v) * sc;
    const line = (xa: number, ya: number, xb: number, yb: number, color = dimC, thickness = 0.45) => page.drawLine({ start: { x: xa, y: ya }, end: { x: xb, y: yb }, thickness, color });
    const fillOf = flat?.of(build, g.view);
    const textured = filler?.({ scale: sc, x: x0, top: y1 });
    for (const p of g.shapes) {
      const board = doc.workshop.boards.find((b) => b.id === p.boardId);
      if (p.round) {
        page.drawCircle({ x: X(p.round.u), y: Y(p.round.v), size: Math.max(1, p.round.r * sc), borderColor: strokeC, borderWidth: 0.5 });
        continue;
      }
      const e = extent(p.points);
      const glass = board?.kind === "glass";
      const f = p.kind === "beyond" && !glass && !p.holes?.length ? fillOf?.(p.source, e.u1 - e.u0, e.v1 - e.v0) ?? null : null;
      if (f && textured) textured.fill(page, p.points.map(([u, v]) => [X(u), Y(v)] as const), f);
      const filled = p.kind === "cut" || (p.kind === "beyond" && !side);
      const colour = f && textured || p.kind === "hidden" ? null : filled ? (glass ? rgb(0.86, 0.91, 0.92) : hexColor(board?.color) ?? rgb(0.84, 0.82, 0.79)) : rgb(1, 1, 1);
      const path = [p.points, ...(p.holes ?? [])].map((ring) => ring.map(([u, v], i) => `${i ? "L" : "M"}${X(u)} ${A4.h - Y(v)}`).join(" ") + " Z").join(" ");
      page.drawSvgPath(path, {
        x: 0, y: A4.h, borderColor: filled ? strokeC : dimC, borderWidth: filled ? 0.55 : 0.35, ...(colour && !(p.holes?.length) ? { color: colour } : {}),
        ...(p.kind === "hidden" ? { borderDashArray: [2.5, 1.5] } : {}),
      });
    }
    // The floor, or the wall.
    if (side) line(X(g.bounds.u0) - 6, Y(0), X(g.bounds.u1) + 6, Y(0));
    else line(X(g.bounds.u0) - 6, Y(g.bounds.v1) + 0.6, X(g.bounds.u1) + 6, Y(g.bounds.v1) + 0.6, dimC, 1.2);

    const deep = depthsDiffer(g);
    if (!side && (g.cabinets.length > 1 || deep)) {
      for (const c of g.cabinets) {
        const i = build.cabinets.findIndex((b) => b.id === c.id);
        const full = t.editor.cabinetOption(i + 1, build.cabinets[i]?.name || c.id);
        const room = c.w * sc - 6;
        const shares = g.cabinets.some((o) => o.over && o.id !== c.id && o.u < c.u + c.w && c.u < o.u + o.w);
        const short = width(full, 6.5) <= room ? full : room > 34 ? fitted(full, 6.5, room) : String(i + 1);
        const label = deep && width(`${short} · ${fig(c.h)}`, 6.5) <= room ? `${short} · ${fig(c.h)}` : short;
        const wd = width(label, 6.5);
        const [cx, cy] = [X(c.u + c.w / 2), Y(c.v + c.h * (c.over ? 0.68 : shares ? 0.24 : 0.5))];
        page.drawRectangle({ x: cx - wd / 2 - 2, y: cy - 4, width: wd + 4, height: 9, color: rgb(1, 1, 1), opacity: 0.88 });
        page.drawText(clean(label), { x: cx - wd / 2, y: cy - 1.8, size: 6.5, font: regular, color: ink });
      }
    }
    for (const d of g.dims) {
      const label = fig(Math.round((d.to - d.from) * 10) / 10);
      const lw = width(label, 6.5);
      if (d.side === "left") {
        const x = X(g.bounds.u0) - 9;
        line(x, Y(d.from), x, Y(d.to));
        for (const v of [d.from, d.to]) line(x - 2, Y(v), x + 2, Y(v));
        page.drawText(clean(label), { x: x - 3, y: (Y(d.from) + Y(d.to)) / 2 - lw / 2, size: 6.5, font: regular, color: dimC, rotate: degrees(90) });
        continue;
      }
      const yy = d.side === "bottom" ? Y(g.bounds.v0) - 10 - below(d) * ROW : Y(g.bounds.v1) + 5 + above(d) * ROW;
      const [a, b] = [X(d.from), X(d.to)];
      line(a, yy, b, yy);
      for (const x of [a, b]) line(x, yy - 2, x, yy + 2);
      const small = lw + 3 > b - a;
      const before = small && d.what === "overhang" && d.from < g.bounds.u0 + 1;
      page.drawText(clean(label), { x: small ? (before ? a - lw - 3 : b + 3) : (a + b) / 2 - lw / 2, y: small ? yy - 2.3 : yy + 2, size: 6.5, font: regular, color: dimC });
    }
  }

  function hexColor(hex: string | undefined): RGB | null {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
    const v = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
    return rgb(v(1), v(3), v(5));
  }
}
