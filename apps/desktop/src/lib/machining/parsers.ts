/**
 * Minimal readers of the MPR and CIX files this app writes, for the tests and the dev-time renderings: they read the
 * files back into plain operations (no woodWOP or bSolid involved). Not used by the app itself.
 */

export interface ReadOp {
  kind: "vertical" | "horizontal" | "groove";
  x: number;
  y: number;
  /** Horizontal bores: height of the axis; grooves: 0. */
  z: number;
  /** Horizontal bores: the side drilled from ("x0", "xL", "y0", "yW"). */
  side?: string;
  x2?: number;
  y2?: number;
  diameter: number;
  depth: number;
  name: string;
}

export interface ReadProgram {
  length: number;
  width: number;
  thickness: number;
  ops: ReadOp[];
  comments: string[];
}

const n = (v: string | undefined) => {
  const x = Number(v);
  if (v === undefined || Number.isNaN(x)) throw new Error(`not a number: ${v}`);
  return x;
};

/** woodWOP MPR: `[H`, `[001`, contours `]n`, blocks `<nnn \Name\` of KEY="value" lines, `!` at the end. */
export function parseMpr(text: string): ReadProgram & { header: Record<string, string>; vars: Record<string, string>; blocks: Array<{ code: string; name: string; params: Record<string, string> }> } {
  const lines = text.split("\r\n");
  if (lines[0] !== "[H") throw new Error("no [H header");
  if (!lines.some((l) => l === "!")) throw new Error("no ! terminator");
  const header: Record<string, string> = {};
  const vars: Record<string, string> = {};
  const blocks: Array<{ code: string; name: string; params: Record<string, string> }> = [];
  let mode: "header" | "vars" | "contour" | "block" | "end" = "header";
  const comments: string[] = [];
  for (const line of lines.slice(1)) {
    if (line === "") continue;
    if (line === "!") { mode = "end"; continue; }
    if (mode === "end") throw new Error(`text after !: ${line}`);
    if (line.startsWith("[001")) { mode = "vars"; continue; }
    if (/^\]\d+$/.test(line)) { mode = "contour"; continue; }
    const b = /^<(\d+) \\(.+)\\$/.exec(line);
    if (b) { blocks.push({ code: b[1]!, name: b[2]!, params: {} }); mode = "block"; continue; }
    if (mode === "contour") continue;
    const kv = /^([A-Za-z0-9_.]+)=(.*)$/.exec(line);
    if (!kv) throw new Error(`unreadable line: ${line}`);
    const key = kv[1]!;
    const value = kv[2]!.startsWith('"') ? kv[2]!.slice(1, -1) : kv[2]!;
    if (mode === "header") header[key] = value;
    else if (mode === "vars") { if (key !== "KM") vars[key] = value; }
    else {
      const blk = blocks[blocks.length - 1]!;
      if (key === "KM") comments.push(value);
      else blk.params[key] = value;
    }
  }
  const wp = blocks.find((x) => x.name === "WerkStck");
  if (!wp) throw new Error("no workpiece");
  const dir: Record<string, string> = { XP: "x0", XM: "xL", YP: "y0", YM: "yW" };
  const ops: ReadOp[] = [];
  for (const blk of blocks) {
    const p = blk.params;
    if (blk.name === "BohrVert") ops.push({ kind: "vertical", x: n(p.XA), y: n(p.YA), z: n(wp.params.DI), diameter: n(p.DU), depth: n(p.TI), name: p.MNM ?? "" });
    if (blk.name === "BohrHoriz") ops.push({ kind: "horizontal", side: dir[p.BM!], x: n(p.XA), y: n(p.YA), z: n(p.ZA), diameter: n(p.DU), depth: n(p.TI), name: p.MNM ?? "" });
    if (blk.name === "Nuten") ops.push({ kind: "groove", x: n(p.XA), y: n(p.YA), x2: n(p.XE), y2: n(p.YE), z: 0, diameter: n(p.NB), depth: n(p.TI), name: p.MNM ?? "" });
  }
  return { header, vars, blocks, length: n(wp.params.LA), width: n(wp.params.BR), thickness: n(wp.params.DI), ops, comments };
}

/** bSolid CIX: `BEGIN ID`, `BEGIN MAINDATA` (KEY=value), `BEGIN MACRO` with NAME= and PARAM,NAME=…,VALUE=… lines. */
export function parseCix(text: string): ReadProgram & { maindata: Record<string, string>; macros: Array<{ name: string; params: Record<string, string> }> } {
  const lines = text.split("\r\n").map((l) => l.trim());
  if (lines[0] !== "BEGIN ID CID3") throw new Error("no CID3 id");
  const maindata: Record<string, string> = {};
  const macros: Array<{ name: string; params: Record<string, string> }> = [];
  const comments: string[] = [];
  let section: string | null = null;
  for (const line of lines) {
    if (line === "") continue;
    const begin = /^BEGIN (\w+)/.exec(line);
    if (begin) {
      if (section) throw new Error(`BEGIN ${begin[1]} inside ${section}`);
      section = begin[1]!;
      if (section === "MACRO") macros.push({ name: "", params: {} });
      continue;
    }
    const end = /^END (\w+)$/.exec(line);
    if (end) {
      if (end[1] !== section) throw new Error(`END ${end[1]} closes ${section}`);
      section = null;
      continue;
    }
    if (section === "MAINDATA") {
      const kv = /^(\w+)=(.*)$/.exec(line);
      if (!kv) throw new Error(`unreadable MAINDATA line: ${line}`);
      maindata[kv[1]!] = kv[2]!.replace(/^"|"$/g, "");
    } else if (section === "MACRO") {
      const m = macros[macros.length - 1]!;
      const name = /^NAME=(\w+)$/.exec(line);
      const param = /^PARAM,NAME=(\w+),VALUE=(.*)$/.exec(line);
      if (name) m.name = name[1]!;
      else if (param) m.params[param[1]!] = param[2]!.replace(/^"|"$/g, "");
      else throw new Error(`unreadable MACRO line: ${line}`);
    } else if (section === "VB") {
      const vb = /^VBLINE="'\s?(.*)"$/.exec(line);
      if (vb) comments.push(vb[1]!);
    } else if (section !== "ID") throw new Error(`line outside a section: ${line}`);
  }
  if (section) throw new Error(`${section} not closed`);
  const side: Record<string, string> = { "1": "x0", "2": "y0", "3": "xL", "4": "yW" };
  const ops: ReadOp[] = [];
  const T = n(maindata.LPZ);
  for (let i = 0; i < macros.length; i++) {
    const { name, params: p } = macros[i]!;
    if (name === "BV") ops.push({ kind: "vertical", x: n(p.X), y: n(p.Y), z: T, diameter: n(p.DIA), depth: n(p.DP), name: p.ID ?? "" });
    if (name === "BH") {
      const s = side[p.SIDE!]!;
      const along = n(p.X);
      const x = s === "x0" ? 0 : s === "xL" ? n(maindata.LPX) : along;
      const y = s === "y0" ? 0 : s === "yW" ? n(maindata.LPY) : along;
      ops.push({ kind: "horizontal", side: s, x, y, z: n(p.Y), diameter: n(p.DIA), depth: n(p.DP), name: p.ID ?? "" });
    }
    if (name === "ROUT") {
      const start = macros[i + 1];
      const line = macros[i + 2];
      const stop = macros[i + 3];
      if (start?.name !== "START_POINT" || line?.name !== "LINE_EP" || stop?.name !== "ENDPATH") throw new Error("ROUT without its path");
      ops.push({ kind: "groove", x: n(start.params.X), y: n(start.params.Y), x2: n(line.params.XE), y2: n(line.params.YE), z: 0, diameter: n(p.DIA), depth: n(p.DP), name: p.ID ?? "" });
      i += 3;
    }
  }
  return { maindata, macros, length: n(maindata.LPX), width: n(maindata.LPY), thickness: T, ops, comments };
}

/** A read program drawn as SVG (panel outline, bores as circles, edge bores as lines along their depth, grooves). */
export function programSvg(p: ReadProgram, title: string): string {
  const pad = 40;
  const k = Math.min(1100 / p.length, 700 / p.width, 3);
  const w = p.length * k + 2 * pad;
  const h = p.width * k + 2 * pad + 30;
  const X = (x: number) => pad + x * k;
  const Y = (y: number) => pad + 30 + (p.width - y) * k;
  const parts: string[] = [];
  parts.push(`<rect x="${X(0)}" y="${Y(p.width)}" width="${p.length * k}" height="${p.width * k}" fill="#f3f1ea" stroke="#222" stroke-width="1.5"/>`);
  for (const o of p.ops) {
    if (o.kind === "vertical") parts.push(`<circle cx="${X(o.x)}" cy="${Y(o.y)}" r="${Math.max(1.5, (o.diameter / 2) * k)}" fill="${o.diameter >= 30 ? "#c0392b55" : "#c0392b"}" stroke="#7b1f16" stroke-width="0.8"/>`);
    if (o.kind === "horizontal") {
      const [dx, dy] = ({ x0: [1, 0], xL: [-1, 0], y0: [0, 1], yW: [0, -1] } as Record<string, [number, number]>)[o.side!]!;
      parts.push(`<line x1="${X(o.x)}" y1="${Y(o.y)}" x2="${X(o.x + dx * o.depth)}" y2="${Y(o.y + dy * o.depth)}" stroke="#1e8449" stroke-width="${Math.max(2, o.diameter * k)}" stroke-linecap="butt" opacity="0.8"/>`);
    }
    if (o.kind === "groove") parts.push(`<line x1="${X(o.x)}" y1="${Y(o.y)}" x2="${X(o.x2!)}" y2="${Y(o.y2!)}" stroke="#2471a3" stroke-width="${Math.max(2, o.diameter * k)}" opacity="0.7"/>`);
  }
  parts.push(`<text x="${pad}" y="24" font-family="sans-serif" font-size="16">${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")} — ${p.length} × ${p.width} × ${p.thickness} mm, ${p.ops.length} operations (Y up, origin bottom left)</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="white"/>${parts.join("")}</svg>`;
}
