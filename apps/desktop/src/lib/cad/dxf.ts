import { zipSync } from "fflate";
import type { Board, PartLine } from "@timbr/engine";
import { slug } from "../cutlist";
import { cadModel, type CadSource } from "./model";

/**
 * One DXF drawing per part line, for nesting and CAM software: the panel at true size in millimetres, seen from its
 * face, X along the length (the grain), Y along the width, lower-left corner at 0,0.
 *
 * Format: DXF R12 (AC1009) ASCII, CRLF, text in the Windows-1252 code page the header declares ($DWGCODEPAGE
 * ANSI_1252, as R12 files are: é, ü, à stay readable in every reader), characters outside it as \U+XXXX. R12 is the
 * version every CAM and nesting program still reads, needs no handles or object section, and has the closed POLYLINE
 * CAM tools expect.
 *
 * Layers: OUTLINE (the closed contour), GRAIN (arrow along the length, only when the board has a grain), EDGES (a mark
 * along each banded side with the band code: L1 at y = 0, L2 at y = width, W1 at x = 0, W2 at x = length), TEXT (part,
 * role, board, thickness, size, quantity, cabinet and operation counts). Holes and grooves are not drawn yet: their
 * counts are text until the machine exporters place them.
 */

export interface DxfLabels {
  board: string;
  thickness: string;
  qty: string;
  cabinet: string;
  holes: string;
  hingeCups: string;
  grooves: string;
  grain: string;
}

export interface DxfOptions {
  labels: DxfLabels;
  /** Modification time of the files in the zip; injectable for reproducible archives. */
  timestamp: Date;
}

export interface DxfFile {
  name: string;
  /** The drawing as text (characters outside Windows-1252 already escaped). */
  text: string;
  /** The file: `text` in Windows-1252. */
  bytes: Uint8Array;
}

/** The DXF drawings of every part line, in parts-list order. */
export function panelDxfFiles(src: CadSource, labels: DxfLabels): DxfFile[] {
  const model = cadModel(src);
  return model.cabinets.flatMap((cab) =>
    cab.parts.map((part) => {
      const text = panelDxf(part.line, { name: part.name, board: part.board, cabinet: cab.name, labels });
      return { name: `${part.line.id}-${slug(src.roleName(part.line.role))}.dxf`, text, bytes: cp1252(text) };
    }),
  );
}

/** The DXF drawings in one zip archive. */
export function toDxfZip(src: CadSource, opts: DxfOptions): Uint8Array {
  const files: Record<string, [Uint8Array, { mtime: Date }]> = {};
  for (const f of panelDxfFiles(src, opts.labels)) files[f.name] = [f.bytes, { mtime: opts.timestamp }];
  return zipSync(files, { level: 6 });
}

const LAYERS = [
  { name: "OUTLINE", color: 7 },
  { name: "GRAIN", color: 3 },
  { name: "EDGES", color: 1 },
  { name: "TEXT", color: 5 },
] as const;
type Layer = (typeof LAYERS)[number]["name"];

/** The drawing of one part line. */
export function panelDxf(line: PartLine, info: { name: string; board: Board | undefined; cabinet: string; labels: DxfLabels }): string {
  const L = line.length;
  const W = line.width;
  const lab = info.labels;
  const e: string[] = [];
  const g = (code: number, value: string | number) => e.push(String(code), typeof value === "number" ? fmt(value) : value);

  const lineTo = (layer: Layer, x1: number, y1: number, x2: number, y2: number) => {
    g(0, "LINE"); g(8, layer); g(10, x1); g(20, y1); g(30, 0); g(11, x2); g(21, y2); g(31, 0);
  };
  const text = (layer: Layer, x: number, y: number, h: number, value: string, rotation = 0) => {
    g(0, "TEXT"); g(8, layer); g(10, x); g(20, y); g(30, 0); g(40, h); g(1, escape(value));
    if (rotation) g(50, rotation);
  };

  // Outline: closed polyline, counter-clockwise.
  g(0, "POLYLINE"); g(8, "OUTLINE"); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 1);
  for (const [x, y] of [[0, 0], [L, 0], [L, W], [0, W]] as const) {
    g(0, "VERTEX"); g(8, "OUTLINE"); g(10, x); g(20, y); g(30, 0);
  }
  g(0, "SEQEND"); g(8, "OUTLINE");

  // Edge-band marks: a line inside each banded side and the band code beside it.
  const inset = clamp(Math.min(L, W) / 12, 1, 6);
  const eh = clamp(Math.min(L, W) / 14, 1.5, 8);
  const bands = line.edges;
  if (bands.length1) { lineTo("EDGES", inset, inset, L - inset, inset); text("EDGES", L / 2, inset * 1.6, eh, `L1 ${bands.length1}`); }
  if (bands.length2) { lineTo("EDGES", inset, W - inset, L - inset, W - inset); text("EDGES", L / 2, W - inset * 1.6 - eh, eh, `L2 ${bands.length2}`); }
  if (bands.width1) { lineTo("EDGES", inset, inset, inset, W - inset); text("EDGES", inset * 1.6 + eh, W / 2, eh, `W1 ${bands.width1}`, 90); }
  if (bands.width2) { lineTo("EDGES", L - inset, inset, L - inset, W - inset); text("EDGES", L - inset * 1.6, W / 2, eh, `W2 ${bands.width2}`, 90); }

  // Text block: part, board, size, cabinet, operations.
  const ops = line.operations;
  const rows = [
    info.name,
    `${lab.board} ${line.boardId}${info.board ? ` ${info.board.name}` : ""}`,
    `${fmt(L)} x ${fmt(W)} mm, ${lab.thickness} ${fmt(line.thickness)} mm, ${lab.qty} ${line.quantity}`,
    `${lab.cabinet} ${info.cabinet}`,
    `${lab.holes} ${ops.holes}, ${lab.hingeCups} ${ops.hingeCups}, ${lab.grooves} ${ops.grooves}`,
  ];
  const longest = Math.max(...rows.map((r) => r.length));
  const grain = !!info.board?.grain && line.grain === "length";
  // Rows 1.6 text heights apart; the grain arrow gets a band of 2.4 under them. The block is centred in the panel.
  const lines = rows.length * 1.6 + (grain ? 2.4 : 0);
  const margin = inset * 2 + eh * 1.5;
  const h = clamp(Math.min((W - 2 * margin) / (lines + 0.6), (L - 2 * margin) / (longest * 0.7)), 1, 20);
  const x0 = margin;
  const bottom = W / 2 - (lines * h) / 2;
  const top = bottom + lines * h;
  rows.forEach((r, i) => text("TEXT", x0, top - (i + 1) * 1.6 * h + 0.4 * h, h, r));

  // Grain arrow along the length, under the text.
  if (grain) {
    const y = bottom + 0.7 * h;
    const x1 = x0;
    const x2 = Math.max(x1 + 2 * h, Math.min(L - margin, x0 + longest * 0.6 * h));
    const head = h;
    lineTo("GRAIN", x1, y, x2, y);
    lineTo("GRAIN", x2, y, x2 - head, y + head / 2);
    lineTo("GRAIN", x2, y, x2 - head, y - head / 2);
    text("GRAIN", x1, y + 0.4 * h, 0.8 * h, lab.grain);
  }

  return [...header(L, W), ...tables(), "0", "SECTION", "2", "BLOCKS", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES", ...e, "0", "ENDSEC", "0", "EOF", ""].join("\r\n");
}

function header(L: number, W: number): string[] {
  const v = (name: string, ...groups: Array<[number, string | number]>) => ["9", name, ...groups.flatMap(([c, x]) => [String(c), typeof x === "number" ? fmt(x) : x])];
  return [
    "0", "SECTION", "2", "HEADER",
    ...v("$ACADVER", [1, "AC1009"]),
    ...v("$DWGCODEPAGE", [3, "ANSI_1252"]),
    ...v("$INSBASE", [10, 0], [20, 0], [30, 0]),
    ...v("$EXTMIN", [10, 0], [20, 0], [30, 0]),
    ...v("$EXTMAX", [10, L], [20, W], [30, 0]),
    ...v("$LIMMIN", [10, 0], [20, 0]),
    ...v("$LIMMAX", [10, L], [20, W]),
    // Millimetres: drawing units (read by most CAM tools even in R12 files) and metric measurement.
    ...v("$INSUNITS", [70, 4]),
    ...v("$MEASUREMENT", [70, 1]),
    "0", "ENDSEC",
  ];
}

function tables(): string[] {
  const out = ["0", "SECTION", "2", "TABLES"];
  out.push("0", "TABLE", "2", "LTYPE", "70", "1");
  out.push("0", "LTYPE", "2", "CONTINUOUS", "70", "0", "3", "Solid line", "72", "65", "73", "0", "40", "0.0");
  out.push("0", "ENDTAB");
  out.push("0", "TABLE", "2", "LAYER", "70", String(LAYERS.length + 1));
  for (const { name, color } of [{ name: "0", color: 7 }, ...LAYERS]) out.push("0", "LAYER", "2", name, "70", "0", "62", String(color), "6", "CONTINUOUS");
  out.push("0", "ENDTAB");
  out.push("0", "TABLE", "2", "STYLE", "70", "1");
  out.push("0", "STYLE", "2", "STANDARD", "70", "0", "40", "0.0", "41", "1.0", "50", "0.0", "71", "0", "42", "2.5", "3", "txt", "4", "");
  out.push("0", "ENDTAB");
  out.push("0", "ENDSEC");
  return out;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Numbers with at most 3 decimals, a point, no exponent. */
function fmt(n: number): string {
  const v = Math.round(n * 1000) / 1000;
  return Object.is(v, -0) ? "0" : String(v);
}

/** Windows-1252 bytes 0x80–0x9F (the rest of 0xA0–0xFF is Latin-1). */
const CP1252_HIGH = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";

const cp1252Byte = (code: number): number | null => {
  if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) return code;
  const i = CP1252_HIGH.indexOf(String.fromCharCode(code));
  return i >= 0 && !"\u0081\u008D\u008F\u0090\u009D".includes(String.fromCharCode(code)) ? 0x80 + i : null;
};

/** Text for a DXF string: control characters as spaces, characters outside Windows-1252 as \U+XXXX. */
export function escape(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (code < 0x20 || code === 0x7f) out += " ";
    else if (cp1252Byte(code) !== null) out += ch;
    else if (code > 0xffff) out += "?";
    else out += `\\U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
  }
  return out;
}

/** Encodes escaped DXF text in Windows-1252. */
export function cp1252(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = cp1252Byte(text.charCodeAt(i)) ?? 0x3f;
  return out;
}
