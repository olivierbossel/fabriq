import { hardwareOf, type Build, type CompanyProfile, type ResolvedCabinet } from "@timbr/engine";
import type { PDFFont, PDFImage, PDFPage, RGB } from "pdf-lib";
import type { Messages } from "../i18n";
import { elevationGeometry, outlineOf, unitRuns, type ElevationRect } from "./elevation-geometry";
import type { FlatFillOf } from "./textures/flat";
import { pdfFills, type TileOf } from "./textures/pdf-fill";
import { REPLACE } from "./quote-pdf";

/**
 * The client sheet: an A4 PDF to show the furniture to the customer before the order. The workshop's letterhead, the
 * project and the customer, the chosen renders, the front view with its overall dimensions and the materials and
 * colours. It carries no price: prices belong to the quote.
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
  /** The textures and grain of the front views, when they are shown: what the pieces of a build are filled with, and the images. */
  textures?: { of: (build: ClientSheetDocument["build"]) => FlatFillOf; tile: TileOf } | undefined;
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
  const filler = flat && await pdfFills(pdf, flat.tile, sections.flatMap((m) => m.build.layout.parts.map((p) => flat.of(m.build)(p.source, p.dx, p.dz))));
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

  /** A meuble's front view with its overall size, then its materials, decors, edge bands and handles. */
  function meubleSection(build: ClientSheetDocument["build"], decors: SheetDecor[] | undefined): void {
    /* Front view ---------------------------------------------------------------------------------- */
    const size = overallSize(build);
    const drawH = Math.min(95 * MM, A4.h - bottom - y - 60 * MM);
    need(drawH + 30);
    text(s.front, left, y, 11, { font: bold });
    y += 18;
    y = drawFront(build, size, y, left, contentW, Math.max(drawH, 60 * MM)) + 4;
    text(s.overall(fig(size.width), fig(size.height), fig(size.depth)), left + contentW / 2, y, 9, { color: muted, align: "center" });
    y += 24;

    /* Materials and colours --------------------------------------------------------------------- */
    const materials = sheetMaterials(build, doc.workshop);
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
    const fillOf = flat?.of(build);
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

  function hexColor(hex: string | undefined): RGB | null {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
    const v = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
    return rgb(v(1), v(3), v(5));
  }
}
