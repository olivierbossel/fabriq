import { zipSync } from "fflate";
import type { AngledCut, Board, PartLine } from "@timbr/engine";
import { slug } from "../cutlist";
import type { Machining, Operation } from "@timbr/engine";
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
 * along each banded side with the band code and the side's name in the interface language: L1 at y = 0, L2 at y = width,
 * W1 at x = 0, W2 at x = length; French l1/l2, German B1/B2, Italian La1/La2 for the width sides), TEXT (part,
 * role, board, thickness, size, quantity, cabinet, operation counts and angled cuts). Holes and grooves are not drawn
 * yet: their counts are text until the machine exporters place them.
 *
 * A part cut at an angle across its face (a trapezoid under a sloped top) is drawn at its true outline, in one
 * orientation: an end cut at X = length with the full length along Y = 0, an edge cut along Y = width with the full
 * width at X = 0 (a mirrored piece is the same panel turned over). A bevel (cut through the thickness) keeps the
 * rectangle of its long point; the text says the angle.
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
  /** Names of the four edges as the interface writes them (FR: L1, L2, l1, l2; DE: L1, L2, B1, B2). */
  sides: { length1: string; length2: string; width1: string; width2: string };
  /** An angled cut in words ("Bevel 26.6°, one end, short side 1320"). */
  cut?: (c: AngledCut) => string;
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

  // Outline: closed polyline, counter-clockwise; a trapezoid when the part is cut at an angle across its face.
  const face = line.cuts?.find((c) => c.kind === "face");
  const outline: ReadonlyArray<readonly [number, number]> = face?.at === "end" ? [[0, 0], [L, 0], [face.short, W], [0, W]]
    : face?.at === "edge" ? [[0, 0], [L, 0], [L, face.short], [0, W]]
    : [[0, 0], [L, 0], [L, W], [0, W]];
  g(0, "POLYLINE"); g(8, "OUTLINE"); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 1);
  for (const [x, y] of outline) {
    g(0, "VERTEX"); g(8, "OUTLINE"); g(10, x); g(20, y); g(30, 0);
  }
  g(0, "SEQEND"); g(8, "OUTLINE");

  // Edge-band marks: a line inside each banded side and the band code beside it.
  const inset = clamp(Math.min(L, W) / 12, 1, 6);
  const eh = clamp(Math.min(L, W) / 14, 1.5, 8);
  const bands = line.edges;
  if (bands.length1) { lineTo("EDGES", inset, inset, L - inset, inset); text("EDGES", L / 2, inset * 1.6, eh, `${lab.sides.length1} ${bands.length1}`); }
  if (bands.length2) { lineTo("EDGES", inset, W - inset, L - inset, W - inset); text("EDGES", L / 2, W - inset * 1.6 - eh, eh, `${lab.sides.length2} ${bands.length2}`); }
  if (bands.width1) { lineTo("EDGES", inset, inset, inset, W - inset); text("EDGES", inset * 1.6 + eh, W / 2, eh, `${lab.sides.width1} ${bands.width1}`, 90); }
  if (bands.width2) { lineTo("EDGES", L - inset, inset, L - inset, W - inset); text("EDGES", L - inset * 1.6, W / 2, eh, `${lab.sides.width2} ${bands.width2}`, 90); }

  // Text block: part, board, size, cabinet, operations.
  const ops = line.operations;
  const rows = [
    info.name,
    `${lab.board} ${line.boardId}${info.board ? ` ${info.board.name}` : ""}`,
    `${fmt(L)} x ${fmt(W)} mm, ${lab.thickness} ${fmt(line.thickness)} mm, ${lab.qty} ${line.quantity}`,
    `${lab.cabinet} ${info.cabinet}`,
    `${lab.holes} ${ops.holes}, ${lab.hingeCups} ${ops.hingeCups}, ${lab.grooves} ${ops.grooves}`,
    ...(lab.cut ? (line.cuts ?? []).map(lab.cut) : []),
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

function header(L: number, W: number, yMin = 0): string[] {
  const v = (name: string, ...groups: Array<[number, string | number]>) => ["9", name, ...groups.flatMap(([c, x]) => [String(c), typeof x === "number" ? fmt(x) : x])];
  return [
    "0", "SECTION", "2", "HEADER",
    ...v("$ACADVER", [1, "AC1009"]),
    ...v("$DWGCODEPAGE", [3, "ANSI_1252"]),
    ...v("$INSBASE", [10, 0], [20, 0], [30, 0]),
    ...v("$EXTMIN", [10, 0], [20, yMin], [30, 0]),
    ...v("$EXTMAX", [10, L], [20, W], [30, 0]),
    ...v("$LIMMIN", [10, 0], [20, 0]),
    ...v("$LIMMAX", [10, L], [20, W]),
    // Millimetres: drawing units (read by most CAM tools even in R12 files) and metric measurement.
    ...v("$INSUNITS", [70, 4]),
    ...v("$MEASUREMENT", [70, 1]),
    "0", "ENDSEC",
  ];
}

function tables(layers: ReadonlyArray<{ name: string; color: number }> = LAYERS): string[] {
  const out = ["0", "SECTION", "2", "TABLES"];
  out.push("0", "TABLE", "2", "LTYPE", "70", "1");
  out.push("0", "LTYPE", "2", "CONTINUOUS", "70", "0", "3", "Solid line", "72", "65", "73", "0", "40", "0.0");
  out.push("0", "ENDTAB");
  out.push("0", "TABLE", "2", "LAYER", "70", String(layers.length + 1));
  for (const { name, color } of [{ name: "0", color: 7 }, ...layers]) out.push("0", "LAYER", "2", name, "70", "0", "62", String(color), "6", "CONTINUOUS");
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

/* Machining layers ----------------------------------------------------------------------------------------------- */

/** A number in a layer name: at most 2 decimals, the decimal point as "p" (R12 layer names: letters, digits, _ - $). */
const layerNum = (n: number) => fmt(Math.round(n * 100) / 100).replace(".", "p");

/** A layer name from the profile's convention: {d} diameter, {t} depth, {w} width, {edge} X0, XL, Y0 or YW. */
export function layerName(template: string, v: { d?: number; t?: number; w?: number; edge?: string }): string {
  const name = template
    .replace(/\{d\}/g, v.d === undefined ? "" : layerNum(v.d))
    .replace(/\{t\}/g, v.t === undefined ? "" : layerNum(v.t))
    .replace(/\{w\}/g, v.w === undefined ? "" : layerNum(v.w))
    .replace(/\{edge\}/g, v.edge ?? "");
  return name.toUpperCase().replace(/[^A-Z0-9_$-]/g, "_") || "MACHINING";
}

/** The layer of one operation under the profile's convention. */
export function operationLayer(o: Operation, layers: Machining["dxfLayers"]): string {
  if (o.kind === "cutout") return "CUTOUT";
  if (o.kind === "groove") return layerName(o.side === "top" ? layers.groove : layers.grooveBack, { w: o.width, t: o.depth });
  if (o.side === "top") return layerName(layers.bore, { d: o.diameter, t: o.depth });
  if (o.side === "bottom") return layerName(layers.boreBack, { d: o.diameter, t: o.depth });
  return layerName(layers.edgeBore, { d: o.diameter, t: o.depth, edge: o.side.toUpperCase() });
}

/**
 * One panel with its machining for CAM software that reads DXF by layer: the outline on the outline layer, every
 * vertical bore as a CIRCLE at its centre (true diameter) on a layer naming its diameter and depth, the bores of the
 * other face (seen through the panel, same X and Y) on their own layers, every horizontal bore as a LINE from its
 * entry point along its axis for its depth, every groove as a LINE on its centre line on a layer naming its width
 * and depth, and the part's description on layer TEXT. Same format as `panelDxf` (R12, Windows-1252, millimetres).
 */
export function machiningDxf(file: { length: number; width: number; operations: Operation[]; texts: string[] }, layers: Machining["dxfLayers"]): string {
  const L = file.length;
  const W = file.width;
  const e: string[] = [];
  const g = (code: number, value: string | number) => e.push(String(code), typeof value === "number" ? fmt(value) : value);
  const used = new Map<string, number>();
  const outline = layerName(layers.outline, {});
  used.set(outline, 7);
  const colour = (o: Operation) => (o.kind === "cutout" ? 2 : o.kind === "groove" ? 4 : o.side === "top" ? 1 : o.side === "bottom" ? 6 : 3);

  g(0, "POLYLINE"); g(8, outline); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 1);
  for (const [x, y] of [[0, 0], [L, 0], [L, W], [0, W]] as const) {
    g(0, "VERTEX"); g(8, outline); g(10, x); g(20, y); g(30, 0);
  }
  g(0, "SEQEND"); g(8, outline);

  for (const o of file.operations) {
    const layer = operationLayer(o, layers);
    if (!used.has(layer)) used.set(layer, colour(o));
    if (o.kind === "cutout") {
      // A through cut-out: its outline (a circle, or a closed rectangle).
      if (o.shape === "round") {
        g(0, "CIRCLE"); g(8, layer); g(10, o.x); g(20, o.y); g(30, 0); g(40, o.width / 2);
      } else {
        const [x0, y0, x1, y1] = [o.x - o.width / 2, o.y - o.height / 2, o.x + o.width / 2, o.y + o.height / 2];
        g(0, "POLYLINE"); g(8, layer); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 1);
        for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const) {
          g(0, "VERTEX"); g(8, layer); g(10, x); g(20, y); g(30, 0);
        }
        g(0, "SEQEND"); g(8, layer);
      }
    } else if (o.kind === "groove") {
      g(0, "LINE"); g(8, layer); g(10, o.x1); g(20, o.y1); g(30, 0); g(11, o.x2); g(21, o.y2); g(31, 0);
    } else if (o.side === "top" || o.side === "bottom") {
      g(0, "CIRCLE"); g(8, layer); g(10, o.x); g(20, o.y); g(30, 0); g(40, o.diameter / 2);
    } else {
      const [dx, dy] = { x0: [1, 0], xL: [-1, 0], y0: [0, 1], yW: [0, -1] }[o.side];
      g(0, "LINE"); g(8, layer); g(10, o.x); g(20, o.y); g(30, 0); g(11, o.x + dx * o.depth); g(21, o.y + dy * o.depth); g(31, 0);
    }
  }

  const h = clamp(Math.min(L, W) / 25, 1.5, 12);
  if (!used.has("TEXT")) used.set("TEXT", 5);
  file.texts.forEach((txt, i) => {
    g(0, "TEXT"); g(8, "TEXT"); g(10, 0); g(20, -(i + 1) * 1.6 * h); g(30, 0); g(40, h); g(1, escape(txt));
  });

  const layerList = [...used.entries()].map(([name, color]) => ({ name, color }));
  const yMin = -(file.texts.length + 0.5) * 1.6 * h;
  return [...header(L, W, yMin), ...tables(layerList), "0", "SECTION", "2", "BLOCKS", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES", ...e, "0", "ENDSEC", "0", "EOF", ""].join("\r\n");
}
