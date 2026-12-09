import type { Bore, Groove } from "@timbr/engine";
import type { MachiningFileLabels } from "./labels";
import { ascii, num, type ProgramFile } from "./programs";

/**
 * Homag woodWOP MPR 4.0 ("MPR format", text). Structure as in the sample programs Homag publishes with HOMAG Connect
 * (github.com/HomagGroup/HOMAG-Connect, ProductionManager samples, written by woodWOP 6.0): the `[H` header, the
 * `[001` variable block (L, B, D with their KM comments), a contour block `]1` (the panel outline), then the
 * workpiece `<100 \WerkStck\`, a comment `<101 \Kommentar\`, vertical bores `<102 \BohrVert\` (XA, YA, TI depth,
 * DU diameter, BM="LS"), horizontal bores `<103 \BohrHoriz\` (XA, YA, ZA height, BM = XP, XM, YP or YM the drilling
 * direction) and grooves `<109 \Nuten\` (XA, YA start, XE, YE end, NB width, TI depth), and `!` at the end. CRLF line
 * ends, ASCII text. Tool numbers (WW) are left to the machine's tool assignment.
 *
 * NOT VALIDATED with woodWOP or on a Homag machine: the reference corner and the meaning of a few parameters
 * (RK of grooves, ZA of horizontal bores) are assumptions to check on the machine.
 */
export function toMpr(file: ProgramFile, labels: MachiningFileLabels, project: string): string {
  const p = file.program;
  const L = p.length;
  const W = p.width;
  const T = p.thickness;
  const out: string[] = [];
  const kv = (k: string, v: string | number) => out.push(`${k}="${typeof v === "number" ? num(v) : ascii(v)}"`);
  const raw = (k: string, v: string | number) => out.push(`${k}=${typeof v === "number" ? v.toFixed(6) : v}`);

  out.push("[H");
  kv("VERSION", "4.0 Alpha");
  for (const [k, v] of Object.entries({ OP: "1", WRK2: "0", SCHN: "0", CVR: "0", HSP: "0", O2: "0", O4: "0", O3: "0", O5: "0", SR: "0", FM: "1", ML: "0", UF: "STANDARD", DN: "STANDARD", DST: "0", GP: "0", GY: "0", GXY: "0", NP: "1", NE: "0", NA: "0", BFS: "0", US: "0", CB: "0", UP: "0", DW: "0", MAT: "HOMAG", INCH: "0", VIEW: "NOMIRROR", ANZ: "1", BES: "0", ENT: "0" })) kv(k, v);
  kv("MATERIAL", p.boardId);
  kv("CUSTOMER", "");
  kv("ORDER", project);
  kv("ARTICLE", p.cabinetId);
  kv("PARTID", file.base);
  kv("PARTTYPE", file.title);
  kv("MPRCOUNT", "1");
  kv("MPRNUMBER", "1");
  kv("INFO1", labels.warning);
  kv("INFO2", file.face === 2 ? labels.face2 : "");
  raw("_BSX", L); raw("_BSY", W); raw("_BSZ", T);
  raw("_FNX", 0); raw("_FNY", 0); raw("_RNX", 0); raw("_RNY", 0); raw("_RNZ", 0);
  raw("_RX", L); raw("_RY", W);
  out.push("");

  out.push("[001");
  kv("L", L); kv("KM", "Length in X");
  kv("B", W); kv("KM", "Width in Y");
  kv("D", T); kv("KM", "Thickness in Z");
  out.push("");

  // Contour 1: the panel outline, counter-clockwise from the origin.
  out.push("]1");
  out.push("$E0", "KP ", "X=0", "Y=0", "Z=0", "KO=00", ".X=0.000000", ".Y=0.000000", ".Z=0.000000", ".KO=00", "");
  [[L, 0], [L, W], [0, W], [0, 0]].forEach(([x, y], i) => {
    out.push(`$E${i + 1}`, "KL ", `X=${num(x!)}`, `Y=${num(y!)}`, ".X=0.000000", ".Y=0.000000", ".Z=0.000000", ".WI=0.000000", ".WZ=0.000000", "");
  });

  out.push("<100 \\WerkStck\\");
  kv("LA", L); kv("BR", W); kv("DI", T);
  for (const k of ["FNX", "FNY", "RNX", "RNY", "RNZ", "AX", "AY"]) kv(k, 0);
  out.push("");

  out.push("<101 \\Kommentar\\");
  kv("KM", `${file.title} - ${labels.board} ${p.boardId} - ${labels.qty} ${p.quantity} - ${labels.cabinet} ${p.cabinetId}`);
  if (file.face === 2) kv("KM", labels.face2);
  kv("KM", labels.warning);
  kv("KAT", "Kommentar"); kv("MNM", "Kommentar");
  out.push("");

  for (const o of file.operations) {
    // Cut-outs go through the piece: they are cut with a contour of the operator's choice, not written here.
    if (o.kind === "cutout") continue;
    if (o.kind === "groove") groove(o);
    else if (o.side === "top") vertical(o);
    else horizontal(o);
  }
  out.push("!", "");
  return out.join("\r\n");

  function vertical(b: Bore) {
    out.push("<102 \\BohrVert\\");
    kv("XA", b.x); kv("YA", b.y); kv("BM", "LS"); kv("TI", b.depth); kv("DU", b.diameter);
    kv("AN", 1); kv("MI", 0); kv("S_", 1); kv("AB", 32); kv("WI", 0); kv("ZT", 0); kv("RM", 0); kv("VW", 0); kv("HP", 0); kv("SP", 0); kv("YVE", 0); kv("ASG", 2);
    kv("KAT", "Bohren vertikal"); kv("MNM", labels.purpose[b.purpose]); kv("KO", "00");
    out.push("");
  }

  function horizontal(b: Bore) {
    const bm = { x0: "XP", xL: "XM", y0: "YP", yW: "YM", top: "", bottom: "" }[b.side];
    out.push("<103 \\BohrHoriz\\");
    kv("XA", b.x); kv("YA", b.y); kv("ZA", b.z); kv("BM", bm); kv("TI", b.depth); kv("DU", b.diameter);
    kv("AN", 1); kv("MI", 0); kv("S_", 1); kv("AB", 0); kv("WI", 0); kv("ZT", 0); kv("RM", 0); kv("VW", 0); kv("HP", 0); kv("SP", 0); kv("YVE", 0); kv("ASG", 2);
    kv("KAT", "Horizontalbohren"); kv("MNM", labels.purpose[b.purpose]); kv("KO", "00");
    out.push("");
  }

  function groove(g: Groove) {
    out.push("<109 \\Nuten\\");
    kv("XA", g.x1); kv("YA", g.y1); kv("WI", 0); kv("XE", g.x2); kv("YE", g.y2); kv("NB", g.width);
    // Groove centred on the line (no correction to the left or right).
    kv("RK", "NOWRK"); kv("EM", "MOD0"); kv("AD", 0); kv("TI", g.depth); kv("TV", 0); kv("MV", "GL"); kv("MN", "GL"); kv("OP", 1); kv("AN", 0); kv("HP", 0); kv("SP", 0); kv("YVE", 0); kv("ASG", 2);
    kv("KAT", "Nuten"); kv("MNM", labels.purpose[`groove_${g.purpose}`]); kv("KO", "00");
    out.push("");
  }
}
