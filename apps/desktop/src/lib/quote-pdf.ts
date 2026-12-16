import type { CompanyProfile, ProjectQuote, Quote, ResolvedCabinet } from "@timbr/engine";
import type { PDFFont, PDFPage, RGB } from "pdf-lib";
import type { Messages } from "../i18n";
import { elevationGeometry, resolvedRows, rowSummary } from "./elevation-geometry";
import { money, percent } from "./format";
import { billAddress, billAmount, billReference, qrBillFor, qrPayload, type QrBillData, type QrBillResult } from "./qrbill";

/**
 * The customer's quote as an A4 PDF (pdf-lib, vector only): letterhead, customer and project, description and
 * elevation of every cabinet, price lines for the customer, conditions, and a Swiss QR-bill at the bottom of the last
 * page. Everything about the furniture and the money comes from the quote snapshot; the letterhead, account and
 * conditions from the workshop's profile in use.
 */

export interface QuoteDocument {
  /** A quote of one design, or of a whole project with one line per meuble. */
  quote: Quote | ProjectQuote;
  quoteId: string;
  /** Quote number within its project. */
  number: number;
  projectId: string;
  project: { name: string; customer: string };
  /** The profile in use: letterhead, payment details, validity and conditions. */
  workshop: CompanyProfile;
  /** The profile version the quote was priced with: board names and decor colours. */
  priced: CompanyProfile;
  /** Document language: its texts, its language code (conditions) and its Intl tag (dates, lengths). */
  language: "en" | "fr" | "de" | "it";
  t: Messages;
  intl: string;
  /** The user wants a QR-bill (it is printed only when the data allows it). */
  qrBill: boolean;
}

/** `3F9A2C-2`: the project's first six id characters and the quote number. */
export const documentNumber = (projectId: string, number: number) => `${projectId.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase()}-${number}`;

/** The QR-bill the document would carry, or why not. */
export function documentQrBill(doc: Pick<QuoteDocument, "quote" | "quoteId" | "number" | "projectId" | "workshop" | "t">): QrBillResult {
  const no = documentNumber(doc.projectId, doc.number);
  return qrBillFor(doc.workshop, {
    price: doc.quote.price, quoteId: doc.quoteId, number: doc.number, documentNumber: no, message: doc.t.doc.message(no),
  });
}

const MM = 72 / 25.4;
const A4 = { w: 210 * MM, h: 297 * MM };
const MARGIN = 20 * MM;
const TOP = 15 * MM;
const BILL_H = 105 * MM;

/** Characters the standard fonts (WinAnsi) cannot show, mapped to ones they can; the rest is dropped. */
export const REPLACE: Record<string, string> = { " ": " ", " ": " ", "−": "-", "≤": "<=", "≥": ">=", "→": "->", "­": "" };

/**
 * Writes the document. Returns the PDF bytes and the QR-bill decision (printed or the reasons it is not).
 * pdf-lib and the QR code generator are loaded on first use.
 */
export async function quotePdf(doc: QuoteDocument): Promise<{ bytes: Uint8Array; qr: QrBillResult }> {
  const [{ PDFDocument, StandardFonts, rgb, LineCapStyle, degrees }, { default: qrcode }] = await Promise.all([import("pdf-lib"), import("qrcode-generator")]);
  const { quote, t, intl } = doc;
  const d = t.doc;
  const pdf = await PDFDocument.create();
  const no = documentNumber(doc.projectId, doc.number);
  pdf.setTitle(`${d.quote} ${no}`);
  pdf.setAuthor(doc.workshop.name);
  pdf.setCreator("Fabriq");
  pdf.setLanguage(doc.language);
  pdf.setCreationDate(new Date(quote.createdAt));
  pdf.setModificationDate(new Date(quote.createdAt));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const dingbats = await pdf.embedFont(StandardFonts.ZapfDingbats);
  const charset = new Set(regular.getCharacterSet());
  const clean = (s: string) => [...s].map((ch) => REPLACE[ch] ?? ch).join("").split("").filter((ch) => charset.has(ch.codePointAt(0)!) || ch === " " || ch === "\n").join("");

  const ink = rgb(0.12, 0.137, 0.133);
  const muted = rgb(0.36, 0.376, 0.365);
  const rule = rgb(0.82, 0.82, 0.8);
  const forest = rgb(0.125, 0.306, 0.22);
  const black = rgb(0, 0, 0);
  const white = rgb(1, 1, 1);

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  /** Distance from the top of the page to the next line's top, in pt. */
  let y = 0;
  const newPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    pages.push(page);
    y = TOP;
  };
  const bottom = MARGIN + 8 * MM;
  const need = (h: number) => {
    if (y + h > A4.h - bottom) newPage();
  };
  const width = (s: string, size: number, font: PDFFont = regular) => font.widthOfTextAtSize(clean(s).replace(/\n/g, " "), size);
  /** Text with its top at `top` (pt from the page top). */
  const text = (s: string, x: number, top: number, size: number, opts: { font?: PDFFont; color?: RGB; align?: "left" | "right" | "center"; on?: PDFPage } = {}) => {
    const font = opts.font ?? regular;
    const str = clean(s).replace(/\n/g, " ");
    const w = font.widthOfTextAtSize(str, size);
    const dx = opts.align === "right" ? -w : opts.align === "center" ? -w / 2 : 0;
    (opts.on ?? page).drawText(str, { x: x + dx, y: A4.h - top - size * 0.78, size, font, color: opts.color ?? ink });
  };
  const wrap = (s: string, size: number, max: number, font: PDFFont = regular): string[] => {
    const lines: string[] = [];
    for (const para of clean(s).split(/\n/)) {
      let line = "";
      for (const word of para.split(/ +/)) {
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= max || !line) line = next;
        else {
          lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    return lines;
  };
  const hline = (x1: number, x2: number, top: number, color: RGB = rule, thickness = 0.6) =>
    page.drawLine({ start: { x: x1, y: A4.h - top }, end: { x: x2, y: A4.h - top }, thickness, color });

  const left = MARGIN;
  const right = A4.w - MARGIN;
  const contentW = right - left;
  const date = (iso: string | Date) => new Date(iso).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric" });
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);

  /* Letterhead ---------------------------------------------------------------------------------- */
  newPage();
  const w = doc.workshop;
  const c = w.contact;
  text(w.name, left, y, 15, { font: bold });
  const address = [[c.street, c.buildingNumber].filter(Boolean).join(" "), [c.postalCode, c.town].filter(Boolean).join(" ")].filter((l) => l.trim());
  address.forEach((l, i) => text(l, left, y + 21 + i * 12, 9, { color: muted }));
  const contactLines = [c.phone, c.email, c.website, c.vatNumber ? d.vatNumber(c.vatNumber) : undefined].filter((l): l is string => !!l?.trim());
  contactLines.forEach((l, i) => text(l, right, y + 2 + i * 12, 9, { color: muted, align: "right" }));
  y += Math.max(21 + address.length * 12, 2 + contactLines.length * 12) + 6;
  hline(left, right, y, forest, 1.2);
  y += 16;

  /* Customer, title, facts ---------------------------------------------------------------------- */
  const validUntil = new Date(quote.createdAt);
  validUntil.setDate(validUntil.getDate() + w.documents.quoteValidityDays);
  const facts: Array<[string, string]> = [[d.number, no], [d.date, date(quote.createdAt)], [d.validUntil, date(validUntil)]];
  const factsX = left + contentW * 0.6;
  facts.forEach(([k, v], i) => {
    text(k, factsX, y + i * 14, 9, { color: muted });
    text(v, right, y + i * 14, 9, { align: "right" });
  });
  text(d.customer, left, y, 8, { color: muted });
  const customer = wrap(doc.project.customer || "—", 11, contentW * 0.55);
  customer.forEach((l, i) => text(l, left, y + 12 + i * 14, 11));
  y += Math.max(facts.length * 14, 12 + customer.length * 14) + 12;

  text(`${d.quote} ${no}`, left, y, 17, { font: bold });
  y += 23;
  text(d.pair(d.project, doc.project.name), left, y, 10, { color: muted });
  y += 22;

  /* Description ----------------------------------------------------------------------------------- */
  const boardOf = (id: string) => doc.priced.boards.find((b) => b.id === id);
  const boardText = (id: string) => {
    const b = boardOf(id);
    return d.board(b?.name ?? id, fig(b?.thickness ?? quote.parts.find((p) => p.boardId === id)?.thickness ?? 0));
  };
  // Description on the left, the elevations on the right; the taller of the two sets the height.
  const descW = contentW * 0.5;
  const drawX = left + descW + 8 * MM;
  const drawW = right - drawX;
  const drawH = 50 * MM;
  const startY = y;
  const descPage = page;
  text(d.description, left, y, 11, { font: bold });
  y += 17;
  quote.cabinets.forEach((cab, i) => {
    const lines: Array<{ s: string; bold?: boolean; indent?: number }> = [
      { s: `${d.cabinet(i + 1, cab.name ?? "")}`, bold: true },
      { s: d.dims(fig(cab.width), fig(cab.height), fig(cab.depth)) },
      ...cab.columns.map((col) => ({
        s: d.pair(d.column(col.index + 1, fig(col.width)), [...resolvedRows(col.root)].reverse().map((row) => {
          const r = rowSummary(row);
          return r.drawers ? d.drawers(r.drawers) : r.front ? d.door(r.front, r.shelves) : d.open(r.shelves);
        }).join(" · ")),
        indent: 8,
      })),
      { s: d.pair(d.carcass, boardText(cab.carcassBoardId)) },
      { s: d.pair(d.fronts, boardText(cab.frontBoardId)) },
    ];
    for (const l of lines) {
      const wrapped = wrap(l.s, 9, descW - (l.indent ?? 0), l.bold ? bold : regular);
      need(wrapped.length * 12);
      wrapped.forEach((s, k) => {
        text(s, left + (l.indent ?? 0) + (k > 0 ? 8 : 0), y, 9, l.bold ? { font: bold } : {});
        y += 12;
      });
    }
    y += 7;
  });
  {
    // The drawing sits beside the description, from its first line, with its caption under it.
    const endPage = page;
    page = descPage;
    const drawn = drawElevations(quote.cabinets, startY + 4, drawX, drawW, drawH);
    text(d.drawing, drawX + drawW / 2, drawn + 6, 7, { color: muted, align: "center" });
    page = endPage;
    if (page === descPage) y = Math.max(y, drawn + 18);
  }
  y += 10;

  /* Prices ------------------------------------------------------------------------------------- */
  if (quote.price) {
    const p = quote.price;
    // A project of several meubles: one net line per meuble, then VAT and the total.
    const lines = "lines" in quote && quote.lines.length > 1 ? quote.lines : null;
    const rows: Array<[string, string, boolean]> = [
      ...(lines
        ? lines.map((l): [string, string, boolean] => [l.name, l.price ? money(l.price.net, quote.market) : "–", false])
        : [[d.item(quote.cabinets.length), money(p.net, quote.market), false] as [string, string, boolean]]),
      [d.vat(percent(p.vatRate, intl)), money(p.vat, quote.market), false],
      [d.total, money(p.gross, quote.market), true],
    ];
    need(rows.length * 18 + 30);
    text(d.amount, right, y, 8, { color: muted, align: "right" });
    y += 12;
    hline(left, right, y);
    y += 6;
    const firstVat = rows.length - 2;
    rows.forEach(([k, v, strong], i) => {
      if (i === firstVat) {
        hline(left + contentW * 0.5, right, y - 3);
        y += 4;
      }
      if (strong) {
        hline(left + contentW * 0.5, right, y - 3, ink, 0.8);
        y += 4;
      }
      const size = strong ? 11 : 9.5;
      text(k, i < firstVat ? left : left + contentW * 0.5, y, size, strong ? { font: bold } : {});
      text(v, right, y, size, { align: "right", ...(strong ? { font: bold, color: forest } : {}) });
      y += strong ? 18 : 15;
    });
    y += 8;
  }

  /* Conditions --------------------------------------------------------------------------------- */
  const conditions = w.documents.conditions[doc.language] ?? "";
  if (conditions.trim()) {
    const lines = wrap(conditions, 8.5, contentW);
    need(16 + Math.min(lines.length, 3) * 11.5);
    text(d.conditions, left, y, 9, { font: bold });
    y += 14;
    for (const l of lines) {
      need(11.5);
      text(l, left, y, 8.5, { color: muted });
      y += 11.5;
    }
  }

  /* QR-bill ------------------------------------------------------------------------------------ */
  const qr = documentQrBill(doc);
  if (doc.qrBill && qr.ok) {
    if (y + 8 * MM > A4.h - BILL_H) newPage();
    drawBill(qr.data);
  }

  /* Footer: page numbers ------------------------------------------------------------------------ */
  pages.forEach((pg, i) => {
    const hasBill = doc.qrBill && qr.ok && i === pages.length - 1;
    const top = hasBill ? A4.h - BILL_H - 7 * MM : A4.h - MARGIN + 4;
    text(`${no} · ${d.page(i + 1, pages.length)}`, right, top, 7.5, { color: muted, align: "right", on: pg });
  });

  return { bytes: await pdf.save(), qr };

  /* Drawing helpers ------------------------------------------------------------------------------ */

  /** Draws the cabinets side by side in the box (pt, top from the page top); returns the bottom of the drawing. */
  function drawElevations(cabinets: ResolvedCabinet[], top: number, boxX: number, boxW: number, height: number): number {
    const gap = 10 * MM;
    const dimLeft = 6 * MM;
    const dimTop = 5 * MM;
    const dimBottom = 7 * MM;
    const totalW = cabinets.reduce((s, cab) => s + cab.width, 0);
    const maxH = Math.max(...cabinets.map((cab) => cab.height));
    const s = Math.min((height - dimTop - dimBottom) / maxH, (boxW - dimLeft * cabinets.length - gap * (cabinets.length - 1)) / totalW);
    const drawn = totalW * s + dimLeft * cabinets.length + gap * (cabinets.length - 1);
    let x0 = boxX + (boxW - drawn) / 2;
    top += dimTop;
    const strokeC = rgb(0.25, 0.27, 0.26);
    const dimC = rgb(0.42, 0.44, 0.43);
    for (const cab of cabinets) {
      x0 += dimLeft;
      const base = top + maxH * s; // floor line, pt from the page top
      const X = (x: number) => x0 + x * s;
      const Y = (z: number) => A4.h - (base - z * s);
      const g = elevationGeometry(cab, doc.priced.construction.doorGap);
      const box = (x: number, z: number, wd: number, h: number, fill?: RGB, thickness = 0.6) =>
        page.drawRectangle({ x: X(x), y: Y(z), width: Math.max(0, wd * s), height: Math.max(0, h * s), borderColor: strokeC, borderWidth: thickness, ...(fill ? { color: fill } : {}) });
      // A piece cut along a sloped top is drawn as its outline.
      const piece = (r: { x: number; z: number; w: number; h: number; points?: Array<[number, number]> | undefined }, fill?: RGB) => (r.points
        ? page.drawSvgPath(r.points.map(([x, z], i) => `${i ? "L" : "M"}${X(x)} ${A4.h - Y(z)}`).join(" ") + " Z", { x: 0, y: A4.h, borderColor: strokeC, borderWidth: 0.6, ...(fill ? { color: fill } : {}) })
        : box(r.x, r.z, r.w, r.h, fill));
      for (const r of [...g.carcass, ...g.unit, ...g.inner]) piece(r);
      for (const k of g.cutouts) box(k.x, k.z, k.w, k.h);
      for (const sh of g.shelves) page.drawLine({ start: { x: X(sh.x1), y: Y(sh.z) }, end: { x: X(sh.x2), y: Y(sh.z) }, thickness: 0.5, color: dimC, dashArray: [2.5, 1.5] });
      for (const f of g.fronts) {
        piece(f, hexColor(boardOf(f.boardId ?? cab.frontBoardId)?.color) ?? rgb(0.84, 0.82, 0.79));
        if (f.swing) {
          for (let k = 0; k < f.swing.length - 1; k++) {
            const [a, b] = [f.swing[k]!, f.swing[k + 1]!];
            page.drawLine({ start: { x: X(a[0]), y: Y(a[1]) }, end: { x: X(b[0]), y: Y(b[1]) }, thickness: 0.4, color: strokeC, dashArray: [3, 2], opacity: 0.6 });
          }
        }
        if (f.handle) page.drawLine({ start: { x: X(f.handle.x1), y: Y(f.handle.z1) }, end: { x: X(f.handle.x2), y: Y(f.handle.z2) }, thickness: 1.3, color: strokeC, lineCap: LineCapStyle.Round });
      }
      // Dimension lines: overall width below, height on the left, column widths above.
      const tick = 2;
      const dimLine = (x1: number, y1: number, x2: number, y2: number) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.4, color: dimC });
      const yb = Y(0) - 8;
      dimLine(X(0), yb, X(cab.width), yb);
      dimLine(X(0), yb - tick, X(0), yb + tick);
      dimLine(X(cab.width), yb - tick, X(cab.width), yb + tick);
      const wLabel = fig(cab.width);
      page.drawText(clean(wLabel), { x: (X(0) + X(cab.width)) / 2 - width(wLabel, 6.5) / 2, y: yb - 9, size: 6.5, font: regular, color: dimC });
      const xl = X(0) - 8;
      dimLine(xl, Y(0), xl, Y(cab.height));
      dimLine(xl - tick, Y(0), xl + tick, Y(0));
      dimLine(xl - tick, Y(cab.height), xl + tick, Y(cab.height));
      const hLabel = fig(cab.height);
      page.drawText(clean(hLabel), { x: xl - 3, y: (Y(0) + Y(cab.height)) / 2 - width(hLabel, 6.5) / 2, size: 6.5, font: regular, color: dimC, rotate: degrees(90) });
      const yt = Y(cab.height) + 6;
      for (const col of cab.columns) {
        dimLine(X(col.x), yt, X(col.x + col.width), yt);
        dimLine(X(col.x), yt - tick, X(col.x), yt + tick);
        dimLine(X(col.x + col.width), yt - tick, X(col.x + col.width), yt + tick);
        const l = fig(col.width);
        if (width(l, 6) < col.width * s - 4) page.drawText(clean(l), { x: (X(col.x) + X(col.x + col.width)) / 2 - width(l, 6) / 2, y: yt + 2.5, size: 6, font: regular, color: dimC });
      }
      x0 += cab.width * s + gap;
    }
    return top + maxH * s + dimBottom;
  }

  /** Receipt and payment part, 210 × 105 mm at the bottom of the page (Swiss Payment Standards style guide). */
  function drawBill(data: QrBillData) {
    const q = d.qr;
    const T = A4.h - BILL_H; // top of the bill, pt from the page top
    const at = (mm: number) => T + mm * MM;
    // Separation lines with scissors.
    page.drawLine({ start: { x: 0, y: BILL_H }, end: { x: A4.w, y: BILL_H }, thickness: 0.5, color: black, dashArray: [3, 2] });
    page.drawLine({ start: { x: 62 * MM, y: 0 }, end: { x: 62 * MM, y: BILL_H }, thickness: 0.5, color: black, dashArray: [3, 2] });
    page.drawText("✂", { x: 6 * MM, y: BILL_H - 3.4, size: 10, font: dingbats, color: black });
    page.drawText("✂", { x: 62 * MM - 3.4, y: BILL_H - 8 * MM, size: 10, font: dingbats, color: black, rotate: degrees(-90) });

    const block = (x: number, top: number, head: string, values: string[], hs: number, vs: number, lh: number) => {
      text(head, x, top, hs, { font: bold, color: black });
      let yy = top + lh;
      for (const v of values) {
        text(v, x, yy, vs, { color: black });
        yy += lh;
      }
      return yy + lh * 0.6;
    };
    const corners = (x: number, top: number, wmm: number, hmm: number) => {
      const len = 3 * MM;
      const [x1, x2, y1, y2] = [x, x + wmm * MM, A4.h - top, A4.h - top - hmm * MM];
      const seg = (ax: number, ay: number, bx: number, by: number) => page.drawLine({ start: { x: ax, y: ay }, end: { x: bx, y: by }, thickness: 0.75, color: black });
      seg(x1, y1, x1 + len, y1); seg(x1, y1, x1, y1 - len);
      seg(x2, y1, x2 - len, y1); seg(x2, y1, x2, y1 - len);
      seg(x1, y2, x1 + len, y2); seg(x1, y2, x1, y2 + len);
      seg(x2, y2, x2 - len, y2); seg(x2, y2, x2, y2 + len);
    };
    const account = [data.account.replace(/(.{4})(?=.)/g, "$1 "), ...billAddress(data.creditor)];
    const ref = billReference(data.reference);
    const amount = data.amount === null ? "" : billAmount(data.amount);

    // Receipt: 62 mm, headings 6 pt, values 8 pt, line spacing 9 pt.
    const rx = 5 * MM;
    text(q.receipt, rx, at(5), 11, { font: bold, color: black });
    let ry = at(12);
    ry = block(rx, ry, q.account, account, 6, 8, 9);
    if (ref) ry = block(rx, ry, q.reference, [ref], 6, 8, 9);
    text(q.payableByBlank, rx, ry, 6, { font: bold, color: black });
    corners(rx, ry + 9, 52, 20);
    text(q.currency, rx, at(68), 6, { font: bold, color: black });
    text(data.currency, rx, at(68) + 9, 8, { color: black });
    text(q.amount, rx + 12 * MM, at(68), 6, { font: bold, color: black });
    if (amount) text(amount, rx + 12 * MM, at(68) + 9, 8, { color: black });
    else corners(rx + 22 * MM, at(68) + 2, 30, 10);
    text(q.acceptance, 57 * MM, at(82), 6, { font: bold, color: black, align: "right" });

    // Payment part: 148 mm; QR code 46 × 46 mm; headings 8 pt, values 10 pt, line spacing 11 pt.
    const px = 67 * MM;
    text(q.paymentPart, px, at(5), 11, { font: bold, color: black });
    drawQr(qrPayload(data), px, at(17), 46 * MM);
    text(q.currency, px, at(68), 8, { font: bold, color: black });
    text(data.currency, px, at(68) + 11, 10, { color: black });
    text(q.amount, px + 14 * MM, at(68), 8, { font: bold, color: black });
    if (amount) text(amount, px + 14 * MM, at(68) + 11, 10, { color: black });
    else corners(px + 11 * MM, at(68) + 13, 40, 15);
    const ix = 118 * MM;
    let iy = at(5);
    iy = block(ix, iy, q.account, account, 8, 10, 11);
    if (ref) iy = block(ix, iy, q.reference, [ref], 8, 10, 11);
    if (data.message) iy = block(ix, iy, q.additional, wrap(data.message, 10, 87 * MM - 5 * MM), 8, 10, 11);
    text(q.payableByBlank, ix, iy, 8, { font: bold, color: black });
    corners(ix, iy + 11, 65, 25);
  }

  /** The QR code as vector squares (rows of dark modules merged), with the Swiss cross in its centre. */
  function drawQr(payload: string, x: number, top: number, size: number) {
    const code = qrcode(0, "M");
    // Byte mode with UTF-8: the generator takes one character per byte.
    code.addData(String.fromCharCode(...new TextEncoder().encode(payload)), "Byte");
    code.make();
    const n = code.getModuleCount();
    const m = size / n;
    const yTop = A4.h - top;
    for (let r = 0; r < n; r++) {
      let c0 = -1;
      for (let col = 0; col <= n; col++) {
        const dark = col < n && code.isDark(r, col);
        if (dark && c0 < 0) c0 = col;
        if (!dark && c0 >= 0) {
          page.drawRectangle({ x: x + c0 * m, y: yTop - (r + 1) * m, width: (col - c0) * m + 0.01, height: m + 0.01, color: black });
          c0 = -1;
        }
      }
    }
    // Swiss cross, 7 × 7 mm: white border, black square, white cross (proportions of the official graphic, 19.8 units).
    const u = (7 * MM) / 19.8;
    const cx = x + size / 2 - 9.9 * u;
    const cy = yTop - size / 2 - 9.9 * u;
    page.drawRectangle({ x: cx, y: cy, width: 19.8 * u, height: 19.8 * u, color: white });
    page.drawRectangle({ x: cx + 0.7 * u, y: cy + 0.7 * u, width: 18.4 * u, height: 18.4 * u, color: black });
    page.drawRectangle({ x: cx + 8.25 * u, y: cy + 4.4 * u, width: 3.3 * u, height: 11 * u, color: white });
    page.drawRectangle({ x: cx + 4.4 * u, y: cy + 8.25 * u, width: 11 * u, height: 3.3 * u, color: white });
  }

  function hexColor(hex: string | undefined): RGB | null {
    if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return null;
    const v = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
    return rgb(v(1), v(3), v(5));
  }
}
