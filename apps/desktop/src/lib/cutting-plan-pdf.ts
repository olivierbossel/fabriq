import type { Board, BoardNesting, Build, NestedSheet, NestingResult } from "@timbr/engine";
import type { PDFFont, PDFPage, RGB } from "pdf-lib";
import { materialName, type DecorName } from "./textures/decor";
import type { Messages } from "../i18n";
import { limitCost, limitText } from "./cutting";
import { area, pct } from "./format";
import { boardUsage, sheetGroups } from "./nesting";
import { REPLACE } from "./quote-pdf";
import { PAST_CUT, type FlatFill } from "./textures/flat";
import { pdfFills, type TileOf } from "./textures/pdf-fill";

export interface CuttingPlanDocument {
  /** The build whose cutting plan is printed (its plan computed). */
  build: Pick<Build, "parts"> & { nesting: NestingResult };
  /** The boards the parts were derived with: names, references and decor colours. */
  boards: readonly Board[];
  project: string;
  workshop: string;
  /** The date printed, ISO. */
  date: string;
  language: "en" | "fr" | "de" | "it";
  t: Messages;
  intl: string;
  /** Names a texture: boards cut in another one than their own have their own sheets. */
  decor?: DecorName | undefined;
  /** The textures and grain of the sheets, when they are shown: what a board's sheets are filled with, and the images. */
  textures?: { of: (b: Pick<BoardNesting, "boardId" | "decor">) => FlatFill; tile: TileOf } | undefined;
}

const MM = 72 / 25.4;
const PAGE = { w: 297 * MM, h: 210 * MM };
const MARGIN = 12 * MM;
/** Text and table sizes, pt. */
const ROW = 10.5;
const SIZE = 7.5;
const SLOT_MIN = 170;
const GAP = 6 * MM;

interface Table {
  title: string;
  head: string[];
  /** Column widths as shares of the slot, and their alignment. */
  cols: Array<{ share: number; align: "left" | "right" }>;
  rows: string[][];
}

/**
 * The cutting plan as an A4 landscape PDF for the workshop: a summary page with every board, then one page per
 * distinct sheet (identical consecutive sheets once, with how many to cut) with the sheet drawn to scale, its pieces
 * and its cuts numbered in cutting order. Standard fonts only; the same input gives the same bytes. pdf-lib is loaded
 * on first use.
 */
export async function cuttingPlanPdf(doc: CuttingPlanDocument): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
  const { t, intl } = doc;
  const { nesting } = doc.build;
  const c = t.cutPlan;
  const pdf = await PDFDocument.create();
  const subtitle = c.live;
  pdf.setTitle(`${c.title} · ${doc.project}`);
  pdf.setAuthor(doc.workshop);
  pdf.setCreator("Fabriq");
  pdf.setProducer("Fabriq");
  pdf.setLanguage(doc.language);
  pdf.setCreationDate(new Date(doc.date));
  pdf.setModificationDate(new Date(doc.date));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const charset = new Set(regular.getCharacterSet());
  const clean = (s: string) => [...s].map((ch) => REPLACE[ch] ?? ch).join("").split("").filter((ch) => charset.has(ch.codePointAt(0)!) || ch === " ").join("");

  const ink = rgb(0.086, 0.125, 0.2);
  const muted = rgb(0.325, 0.37, 0.45);
  const rule = rgb(0.8, 0.83, 0.88);
  const blue = rgb(0.012, 0.31, 0.765);
  const offcutFill = rgb(0.93, 0.945, 0.97);
  const white = rgb(1, 1, 1);

  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const date = new Date(doc.date).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric" });
  const boardOf = (id: string) => doc.boards.find((b) => b.id === id);
  const boardRef = (id: string) => {
    const b = boardOf(id);
    return b ? `${b.supplierRef ?? b.id} · ${fig(b.thickness)}` : id;
  };
  /** The board's name, with the texture its sheets are in. */
  const nameOf = (b: { boardId: string; decor?: string }) => materialName(boardOf(b.boardId)?.name ?? "", b.decor, doc.decor ?? ((id) => id));
  const partOf = (id: string) => doc.build.parts.find((p) => p.id === id);

  const left = MARGIN;
  const right = PAGE.w - MARGIN;
  const contentW = right - left;
  const bottom = PAGE.h - MARGIN - 10;

  let page!: PDFPage;
  const width = (s: string, size: number, font: PDFFont = regular) => font.widthOfTextAtSize(clean(s), size);
  /** Text with its top at `top` (pt from the page top). */
  const text = (s: string, x: number, top: number, size: number, o: { font?: PDFFont; color?: RGB; align?: "left" | "right" | "center"; max?: number } = {}) => {
    const font = o.font ?? regular;
    let str = clean(s);
    if (o.max !== undefined && font.widthOfTextAtSize(str, size) > o.max) {
      while (str.length > 1 && font.widthOfTextAtSize(`${str}…`, size) > o.max) str = str.slice(0, -1);
      str = `${str.trimEnd()}…`;
    }
    const w = font.widthOfTextAtSize(str, size);
    const dx = o.align === "right" ? -w : o.align === "center" ? -w / 2 : 0;
    page.drawText(str, { x: x + dx, y: PAGE.h - top - size * 0.78, size, font, color: o.color ?? ink });
  };
  const hline = (x1: number, x2: number, top: number, color: RGB = rule, thickness = 0.6) =>
    page.drawLine({ start: { x: x1, y: PAGE.h - top }, end: { x: x2, y: PAGE.h - top }, thickness, color });
  const hex = (h: string | undefined): RGB => {
    const n = h && /^#[0-9a-f]{6}$/i.test(h) ? parseInt(h.slice(1), 16) : 0xd6d2c9;
    return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  };
  const lightOn = (h: string | undefined) => {
    const n = h && /^#[0-9a-f]{6}$/i.test(h) ? parseInt(h.slice(1), 16) : 0xd6d2c9;
    const lin = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) <= 0.28;
  };

  /** A new page with the running head; returns the top of its content. */
  const newPage = (): number => {
    page = pdf.addPage([PAGE.w, PAGE.h]);
    text(`${c.title} · ${doc.project}`, left, MARGIN, 9, { font: bold, max: contentW * 0.6 });
    text(`${subtitle} · ${date}`, right, MARGIN + 0.5, 8, { color: muted, align: "right" });
    hline(left, right, MARGIN + 14, blue, 1);
    return MARGIN + 24;
  };

  /* Tables flowing through column slots ----------------------------------------------------------- */

  /** Lays tables out in the given slots; when they are used up, continues on new pages under `continued`. */
  const flow = (tables: Table[], slots: Array<{ x: number; w: number; top: number }>, continued: string) => {
    let s = 0;
    let y = slots[0]!.top;
    const nextSlot = () => {
      s++;
      if (s >= slots.length) {
        const top = newPage();
        text(`${continued} · ${c.continued}`, left, top, 10, { font: bold });
        const n = Math.max(1, Math.floor((contentW + GAP) / (SLOT_MIN + GAP)));
        const w = (contentW - GAP * (n - 1)) / n;
        slots = Array.from({ length: n }, (_, i) => ({ x: left + i * (w + GAP), w, top: top + 20 }));
        s = 0;
      }
      y = slots[s]!.top;
    };
    for (const table of tables) {
      if (table.rows.length === 0) continue;
      let i = 0;
      let first = true;
      while (i < table.rows.length) {
        if (y + 14 + ROW * 2 > bottom) nextSlot();
        const { x, w } = slots[s]!;
        text(first ? table.title : `${table.title} · ${c.continued}`, x, y, 8.5, { font: bold });
        y += 14;
        const xs: number[] = [];
        let acc = x;
        for (const col of table.cols) {
          xs.push(acc);
          acc += col.share * w;
        }
        const cell = (row: string[], font: PDFFont, color: RGB) =>
          row.forEach((v, j) => {
            const col = table.cols[j]!;
            const cw = col.share * w - 4;
            text(v, col.align === "right" ? xs[j]! + col.share * w - 2 : xs[j]!, y, SIZE, { font, color, align: col.align, max: cw });
          });
        cell(table.head, bold, muted);
        y += ROW;
        hline(x, x + w, y - 2);
        while (i < table.rows.length && y + ROW <= bottom) {
          cell(table.rows[i]!, regular, ink);
          y += ROW;
          i++;
        }
        first = false;
        y += 8;
      }
    }
  };

  /* Summary ---------------------------------------------------------------------------------------- */

  let y = newPage();
  text(c.title, left, y, 18, { font: bold });
  y += 26;
  text(doc.project, left, y, 12, { font: bold });
  y += 17;
  text(`${subtitle} · ${date} · ${doc.workshop}`, left, y, 9, { color: muted });
  y += 14;
  text(c.settings(fig(nesting.kerf), fig(nesting.minOffcutLength), fig(nesting.minOffcutWidth)), left, y, 9, { color: muted });
  y += 14;
  text(t.cutting.settings(limitText(t, nesting.maxRecuts), t.cutting.priorities[nesting.priority]), left, y, 9, { color: muted });
  y += 22;
  const k = c.col;
  const summary: Table = {
    title: c.summary,
    head: [k.board, k.name, k.sheet, k.trim, k.sheets, k.cuts, k.recuts, k.pieces, k.used, k.offcuts],
    cols: [
      { share: 0.13, align: "left" }, { share: 0.18, align: "left" }, { share: 0.12, align: "right" }, { share: 0.1, align: "right" },
      { share: 0.08, align: "right" }, { share: 0.07, align: "right" }, { share: 0.08, align: "right" }, { share: 0.06, align: "right" }, { share: 0.08, align: "right" }, { share: 0.1, align: "right" },
    ],
    rows: nesting.boards.map((b) => [
      boardRef(b.boardId), nameOf(b), `${fig(b.sheetLength)} × ${fig(b.sheetWidth)}`, fig(b.trim), String(b.sheets.length), String(b.cuts), String(b.recuts),
      String(b.sheets.reduce((n, s) => n + s.placements.length, 0)), pct(boardUsage(b), intl), fig(b.offcutArea),
    ]),
  };
  const notes = [
    ...nesting.boards.filter((b) => limitCost(b) > 0).map((b) => `${[boardRef(b.boardId), b.decor && nameOf(b)].filter(Boolean).join(" · ")}: ${t.cutting.cost(limitCost(b))}`),
    ...nesting.boards.filter((b) => b.unplaced.length).map((b) => `${[boardRef(b.boardId), b.decor && nameOf(b)].filter(Boolean).join(" · ")}: ${t.sheets.notPlaced([...new Set(b.unplaced.map((u) => u.partId))].join(", "))}`),
    c.positions,
    c.turned,
  ];
  const tableTop = y;
  flow([summary], [{ x: left, w: contentW, top: tableTop }], c.summary);
  y = tableTop + 14 + ROW * (summary.rows.length + 1) + 14;
  if (y + notes.length * 12 <= bottom) notes.forEach((n, i) => text(n, left, y + i * 12, 8, { color: muted, max: contentW }));

  const flat = doc.textures;
  const filler = flat && await pdfFills(pdf, flat.tile, nesting.boards.map((b) => flat.of(b)));

  /* One page per distinct sheet ------------------------------------------------------------------- */

  for (const b of nesting.boards) {
    const board = boardOf(b.boardId);
    for (const g of sheetGroups(b)) {
      const sheet = g.sheet;
      const name = g.count > 1 ? t.sheets.sheetRange(g.first, g.first + g.count - 1) : t.sheets.sheet(g.first);
      let top = newPage();
      page.drawRectangle({ x: left, y: PAGE.h - top - 10, width: 10, height: 10, color: hex(board?.color), borderColor: rule, borderWidth: 0.6 });
      text(boardRef(b.boardId), left + 16, top, 11, { font: bold });
      text(nameOf(b), left + 22 + width(boardRef(b.boardId), 11, bold), top + 1.5, 9, { color: muted });
      text(g.count > 1 ? `${name} · ${c.times(g.count)}` : name, right, top, 11, { font: bold, align: "right", color: g.count > 1 ? blue : ink });
      top += 17;
      const info = [`${fig(b.sheetLength)} × ${fig(b.sheetWidth)} mm`, t.sheets.used(pct(sheet.usage, intl)), t.sheets.pieces(sheet.placements.length)];
      if (sheet.offcuts.length) info.push(t.sheets.offcuts(area(sheet.offcutArea, intl)));
      text(info.join(" · "), left, top, 8.5, { color: muted });
      top += 18;

      // The drawing takes the left part, as large as the height allows, and leaves at least one table column.
      const maxW = Math.min(contentW - SLOT_MIN - GAP, contentW * 0.62);
      const maxH = bottom - top - 12;
      const scale = Math.min(maxW / b.sheetLength, maxH / b.sheetWidth);
      drawSheet(sheet, b, board, left, top, scale);
      text(`${c.turned}`, left, top + b.sheetWidth * scale + 5, 7, { color: muted, max: b.sheetLength * scale });

      const rx = left + b.sheetLength * scale + GAP;
      const rw = right - rx;
      const n = Math.max(1, Math.floor((rw + GAP) / (SLOT_MIN + GAP)));
      const sw = (rw - GAP * (n - 1)) / n;
      const slots = Array.from({ length: n }, (_, i) => ({ x: rx + i * (sw + GAP), w: sw, top }));
      flow([piecesTable(sheet), cutsTable(sheet)], slots, `${boardRef(b.boardId)} · ${name}`);
    }
  }

  function piecesTable(sheet: NestedSheet): Table {
    const lines = new Map<string, { n: number; rotated: boolean; length: number; width: number }>();
    for (const p of sheet.placements) {
      const l = lines.get(p.partId);
      if (l) {
        l.n++;
        l.rotated ||= p.rotated;
      } else lines.set(p.partId, { n: 1, rotated: p.rotated, length: p.rotated ? p.width : p.length, width: p.rotated ? p.length : p.width });
    }
    return {
      title: c.pieces,
      head: [k.part, k.role, k.size, k.qty],
      cols: [{ share: 0.2, align: "left" }, { share: 0.38, align: "left" }, { share: 0.3, align: "right" }, { share: 0.12, align: "right" }],
      rows: [...lines].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })).map(([id, l]) => {
        const part = partOf(id);
        // A part cut at an angle (under a sloped top) is nested as its rectangle: its angle says it is cut after.
        const angle = part?.cuts?.[0] ? ` · ${fig(part.cuts[0].angle)}°` : "";
        // A curved part (kerf-bent, rounded corners) is nested as its blank too: its shape is cut after.
        const curved = part && t.parts.curved(part);
        // Without its mark: the PDF's standard fonts have no ⌒.
        const shape = curved ? ` · ${curved.replace(/^⌒ /, "")}` : "";
        return [`${id}${l.rotated ? "*" : ""}`, part ? t.role[part.role] : "", `${fig(l.length)} × ${fig(l.width)}${angle}${shape}`, String(l.n)];
      }),
    };
  }

  function cutsTable(sheet: NestedSheet): Table {
    return {
      title: c.cuts,
      head: [k.no, "", k.stage, k.cut, k.at, k.length],
      cols: [{ share: 0.1, align: "right" }, { share: 0.06, align: "left" }, { share: 0.14, align: "left" }, { share: 0.26, align: "left" }, { share: 0.2, align: "right" }, { share: 0.24, align: "right" }],
      rows: sheet.cuts.map((cut, i) => [String(i + 1), "", String(cut.stage), cut.axis === "y" ? c.along : c.across, fig(cut.pos), fig(cut.to - cut.from)]),
    };
  }

  /** The sheet to scale, its top-left corner at (x, top): pieces in the decor colour, offcuts, numbered cuts. */
  function drawSheet(sheet: NestedSheet, b: BoardNesting, board: Board | undefined, x: number, top: number, s: number) {
    const X = (v: number) => x + v * s;
    const Y = (v: number) => PAGE.h - top - v * s;
    const rect = (rx: number, ry: number, rw: number, rh: number, o: { fill?: RGB; border?: RGB; borderWidth?: number; dash?: number[] }) =>
      page.drawRectangle({
        x: X(rx), y: Y(ry + rh), width: rw * s, height: rh * s,
        ...(o.fill ? { color: o.fill } : {}), ...(o.border ? { borderColor: o.border, borderWidth: o.borderWidth ?? 0.6 } : {}),
        ...(o.dash ? { borderDashArray: o.dash } : {}),
      });
    /** A centred label, turned when the rectangle is taller than wide and only fits that way; left out when it fits neither way. */
    const label = (lines: Array<{ s: string; size: number; font: PDFFont; color: RGB }>, rx: number, ry: number, rw: number, rh: number, plate = false): void => {
      const w = rw * s - 3;
      const h = rh * s - 2;
      const textW = Math.max(...lines.map((l) => width(l.s, l.size, l.font)));
      const textH = lines.reduce((n, l) => n + l.size * 1.15, 0);
      const flat = textW <= w && textH <= h;
      const turned = !flat && textW <= h && textH <= w;
      if (!flat && !turned) {
        if (lines.length > 1) label(lines.slice(0, 1), rx, ry, rw, rh, plate);
        return;
      }
      const cx = X(rx + rw / 2);
      const cy = Y(ry + rh / 2);
      // Over a texture the names sit on a plate.
      if (plate) {
        const [pw, ph] = flat ? [textW + 5, textH + 1.5] : [textH + 1.5, textW + 5];
        page.drawRectangle({ x: cx - pw / 2, y: cy - ph / 2, width: pw, height: ph, color: white, opacity: 0.88 });
      }
      let off = textH / 2;
      for (const l of lines) {
        const str = clean(l.s);
        const lw = l.font.widthOfTextAtSize(str, l.size);
        const base = off - l.size * 0.85;
        if (flat) page.drawText(str, { x: cx - lw / 2, y: cy + base, size: l.size, font: l.font, color: l.color });
        else page.drawText(str, { x: cx - base, y: cy - lw / 2, size: l.size, font: l.font, color: l.color, rotate: degrees(90) });
        off -= l.size * 1.15;
      }
    };

    rect(0, 0, b.sheetLength, b.sheetWidth, { fill: white, border: ink, borderWidth: 0.8 });
    if (b.trim > 0) rect(b.trim, b.trim, b.sheetLength - 2 * b.trim, b.sheetWidth - 2 * b.trim, { border: muted, borderWidth: 0.4, dash: [2, 2] });
    for (const o of sheet.offcuts) {
      rect(o.x, o.y, o.length, o.width, { fill: offcutFill, border: muted, borderWidth: 0.5, dash: [3, 2] });
      label([{ s: `${t.sheets.offcut} ${fig(o.length)} × ${fig(o.width)}`, size: 6.5, font: regular, color: muted }], o.x, o.y, o.length, o.width);
    }
    const fill = hex(board?.color);
    const over = flat?.of(b);
    // The texture runs over the whole sheet: the pieces are cut out of it.
    const textured = filler?.({ scale: s, x, top: PAGE.h - top });
    for (const p of sheet.placements) {
      const corners = [[p.x, p.y], [p.x + p.length, p.y], [p.x + p.length, p.y + p.width], [p.x, p.y + p.width]].map(([cx, cy]) => [X(cx!), Y(cy!)] as const);
      const plate = textured && over ? textured.fill(page, corners, over, PAST_CUT) : false;
      const on = plate || !lightOn(over?.color ?? board?.color) ? ink : white;
      rect(p.x, p.y, p.length, p.width, { ...(textured ? {} : { fill }), border: muted, borderWidth: 0.5 });
      const size = `${fig(p.rotated ? p.width : p.length)} × ${fig(p.rotated ? p.length : p.width)}`;
      label([{ s: `${p.partId}${p.rotated ? "*" : ""}`, size: 7.5, font: bold, color: on }, { s: size, size: 6, font: regular, color: on }], p.x, p.y, p.length, p.width, plate);
    }
    sheet.cuts.forEach((cut, i) => {
      const mid = cut.pos + nesting.kerf / 2;
      const [x1, y1, x2, y2] = cut.axis === "y" ? [cut.from, mid, cut.to, mid] : [mid, cut.from, mid, cut.to];
      page.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: 0.7, color: ink, dashArray: [3, 1.5] });
      const r = 4.6;
      const cx = cut.axis === "y" ? X(cut.from) + r * 1.4 : X(mid);
      const cy = cut.axis === "y" ? Y(mid) : Y(cut.from) - r * 1.4;
      page.drawCircle({ x: cx, y: cy, size: r, color: white, borderColor: ink, borderWidth: 0.6 });
      const no = String(i + 1);
      page.drawText(no, { x: cx - bold.widthOfTextAtSize(no, 5.5) / 2, y: cy - 2, size: 5.5, font: bold, color: ink });
    });
  }

  /* Page numbers ---------------------------------------------------------------------------------- */

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    page = p;
    text(doc.workshop, left, PAGE.h - MARGIN, 7, { color: muted });
    text(c.page(i + 1, pages.length), right, PAGE.h - MARGIN, 7, { color: muted, align: "right" });
  });
  return pdf.save({ useObjectStreams: false });
}
