import type { Bore, Groove } from "@timbr/engine";
import type { MachiningFileLabels } from "./labels";
import { ascii, num, type ProgramFile } from "./programs";

/**
 * Biesse bSolid CIX (text). Structure from public CIX files and libraries that read and write them (BppLib by
 * viachpaliy on GitHub, its CixParser tests; sample files of a VS Code CIX extension; Biesse post-processors of CAM
 * vendors): `BEGIN ID CID3` with REL=5.0, `BEGIN MAINDATA` with the panel size LPX, LPY, LPZ, then one
 * `BEGIN MACRO … END MACRO` per operation with `PARAM,NAME=…,VALUE=…` lines: BV (vertical bore: SIDE 0, X, Y, DP depth,
 * DIA diameter), BH (horizontal bore: SIDE 1 to 4, X along the side, Y height of its axis), ROUT followed by a path
 * START_POINT, LINE_EP, ENDPATH for a groove (DIA the groove width, DP its depth). Notes go in the VB section as
 * comment lines. Faces as assumed here: 0 top, 1 the
 * side at X = 0, 2 Y = 0, 3 X = length, 4 Y = width. Reference corner CRN "1" (X = 0, Y = 0). Tab-indented, CRLF.
 *
 * NOT VALIDATED with bSolid or on a Biesse machine: the face numbering, the meaning of Y on side faces and the groove
 * macro are assumptions to check on the machine.
 */
export const CIX_SIDE = { top: 0, x0: 1, y0: 2, xL: 3, yW: 4 } as const;

export function toCix(file: ProgramFile, labels: MachiningFileLabels): string {
  const p = file.program;
  const out: string[] = [];
  out.push("BEGIN ID CID3", "\tREL=5.0", "END ID", "");
  out.push("BEGIN MAINDATA");
  out.push(`\tLPX=${num(p.length)}`, `\tLPY=${num(p.width)}`, `\tLPZ=${num(p.thickness)}`);
  out.push('\tORLST="1"', "\tSIMMETRY=1", "\tTLCHK=0", '\tTOOLING=""', '\tCUSTSTR=""', "\tFCN=1.000000", "\tXCUT=0", "\tYCUT=0");
  out.push(`\tMATERIAL="${ascii(p.boardId)}"`, "\tENABLELABEL=0");
  out.push("END MAINDATA", "");

  const comment = [`${file.title} - ${labels.board} ${p.boardId} - ${labels.qty} ${p.quantity}`, ...(file.face === 2 ? [labels.face2] : []), labels.warning];
  // Notes as comment lines of the program's VB section (a quote starts a VB comment).
  out.push("BEGIN VB");
  for (const c of comment) out.push(`\tVBLINE="' ${ascii(c)}"`);
  out.push("END VB", "");

  let n = 0;
  const macro = (name: string, params: Array<[string, string | number]>) => {
    out.push("BEGIN MACRO", `\tNAME=${name}`);
    for (const [k, v] of params) out.push(`\tPARAM,NAME=${k},VALUE=${typeof v === "number" ? num(v) : v}`);
    out.push("END MACRO", "");
  };
  const q = (s: string) => `"${ascii(s)}"`;

  for (const o of file.operations) {
    n++;
    // Cut-outs go through the piece: they are cut with a contour of the operator's choice, not written here.
    if (o.kind === "cutout") continue;
    if (o.kind === "groove") groove(o);
    else if (o.side === "top") bore("BV", o, 0, o.x, o.y);
    else if (o.side !== "bottom") bore("BH", o, CIX_SIDE[o.side], o.side === "x0" || o.side === "xL" ? o.y : o.x, o.z);
  }
  return out.join("\r\n");

  function bore(name: "BV" | "BH", b: Bore, side: number, x: number, y: number) {
    macro(name, [
      ["LAY", q(name)], ["ID", q(`${file.base}-${n} ${labels.purpose[b.purpose]}`)], ["SIDE", side], ["CRN", q("1")],
      ["X", x], ["Y", y], ["Z", 0], ["DP", b.depth], ["DIA", b.diameter], ["THR", b.through ? "YES" : "NO"],
      ["RTY", "rpNO"], ["DX", 0], ["DY", 0], ["NRP", 0], ["OPT", "YES"], ["AZ", 0], ["AR", 0], ["AP", "NO"], ["CKA", "azrNO"],
      ["MD", "NO"], ["COW", "NO"], ["TOS", "NO"], ["TNM", q("")], ["TTP", 0],
    ]);
  }

  function groove(g: Groove) {
    const id = `${file.base}-${n}`;
    macro("ROUT", [
      ["LAY", q("GROOVE")], ["ID", q(`${id} ${labels.purpose[`groove_${g.purpose}`]}`)], ["SIDE", 0], ["CRN", q("1")], ["Z", 0],
      ["DP", g.depth], ["DIA", g.width], ["THR", "NO"], ["RV", "NO"], ["CRC", 0], ["OPT", "YES"], ["RTY", "rpNO"], ["TNM", q("")],
    ]);
    macro("START_POINT", [["ID", q(`${id}.1`)], ["X", g.x1], ["Y", g.y1], ["Z", 0]]);
    macro("LINE_EP", [["ID", q(`${id}.2`)], ["XE", g.x2], ["YE", g.y2], ["ZS", 0], ["ZE", 0], ["SC", "scOFF"], ["MVT", "NO"]]);
    macro("ENDPATH", [["ID", q(`${id}.3`)]]);
  }
}
