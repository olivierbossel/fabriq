import type { Machining, Operation } from "@timbr/engine";

/**
 * DXF drawings of the machining programs, for CAM software that reads DXF by layer.
 *
 * Format: DXF R12 (AC1009) ASCII, CRLF, text in the Windows-1252 code page the header declares ($DWGCODEPAGE
 * ANSI_1252, as R12 files are: é, ü, à stay readable in every reader), characters outside it as \U+XXXX. R12 is the
 * version every CAM and nesting program still reads, needs no handles or object section, and has the closed POLYLINE
 * CAM tools expect.
 */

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

function tables(layers: ReadonlyArray<{ name: string; color: number }>): string[] {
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
 * One panel with its machining for CAM software that reads DXF by layer: the outline on the outline layer (its rounded
 * corners as short segments), every
 * vertical bore as a CIRCLE at its centre (true diameter) on a layer naming its diameter and depth, the bores of the
 * other face (seen through the panel, same X and Y) on their own layers, every horizontal bore as a LINE from its
 * entry point along its axis for its depth, every groove as a LINE on its centre line on a layer naming its width
 * and depth, and the part's description on layer TEXT.
 */
export function machiningDxf(file: { length: number; width: number; operations: Operation[]; texts: string[]; outline?: Array<[number, number]> }, layers: Machining["dxfLayers"]): string {
  const L = file.length;
  const W = file.width;
  const e: string[] = [];
  const g = (code: number, value: string | number) => e.push(String(code), typeof value === "number" ? fmt(value) : value);
  const used = new Map<string, number>();
  const outline = layerName(layers.outline, {});
  used.set(outline, 7);
  const colour = (o: Operation) => (o.kind === "cutout" ? 2 : o.kind === "groove" ? 4 : o.side === "top" ? 1 : o.side === "bottom" ? 6 : 3);

  g(0, "POLYLINE"); g(8, outline); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, 1);
  // A panel with rounded corners (rounded corners seen from above, a back following curves) has its contour as points.
  for (const [x, y] of file.outline ?? [[0, 0], [L, 0], [L, W], [0, W]]) {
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
