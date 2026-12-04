import { machineParts, type Bore, type CompanyProfile, type MachiningProgram, type Operation, type PartLine, type PartRole, type ResolvedCabinet } from "@timbr/engine";

/**
 * The machining programs as files: one per parts-list line, or per hand when the line's pieces are mirror images, in
 * the engine's piece frame (X along the length, Y from the `length1` edge, the inner face up). The bores of the other
 * face go into a second program of the same part, the piece turned over about its length (X kept, Y → width − Y), for
 * machines that only drill from above. Parts without any machining get no file.
 */

export type MachineFormat = "mpr" | "cix" | "dxf";
export const MACHINE_FORMATS: MachineFormat[] = ["mpr", "cix", "dxf"];

export interface MachiningSource {
  project: string;
  quote: { cabinets: ResolvedCabinet[]; parts: PartLine[] };
  /** The profile the parts were derived with. */
  profile: CompanyProfile;
  /** Role in the document language ("Side", "Côté"). */
  roleName: (role: PartRole) => string;
}

export interface ProgramFile {
  program: MachiningProgram;
  /** 1: the inner face up (and the edges); 2: the same part turned over. */
  face: 1 | 2;
  /** File name without extension: `P01a_W1000-19`, `P05_W1000-19_2`. */
  base: string;
  /** "P01a Side". */
  title: string;
  /** Operations in this file's frame (for face 2: turned over, so drilled from above too). */
  operations: Operation[];
}

const r2 = (v: number) => Math.round(v * 100) / 100 + 0;

/** Characters a machine control reads in a file name. */
export const safeName = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "part";

/** The opposite face's operations as drilled from above after turning the piece over about its length. */
export function turnOver(ops: Operation[], width: number, thickness: number): Operation[] {
  return ops.flatMap((o): Operation[] => {
    if (o.side !== "bottom") return [];
    if (o.kind === "groove") return [{ ...o, side: "top", y1: r2(width - o.y1), y2: r2(width - o.y2) }];
    return [{ ...o, side: "top", y: r2(width - o.y), z: r2(thickness - o.z) } satisfies Bore];
  });
}

/** Every program file of a derivation, in parts-list order. `split`: the other face as a second program (MPR, CIX). */
export function programFiles(src: MachiningSource, split = true): ProgramFile[] {
  const { programs } = machineParts(src.quote, src.profile);
  const out: ProgramFile[] = [];
  for (const p of programs) {
    if (p.operations.length === 0) continue;
    const id = `${p.partId}${p.variant}`;
    const base = `${id}_${safeName(p.boardId)}`;
    const title = `${id} ${src.roleName(p.role)}`;
    if (!split) {
      out.push({ program: p, face: 1, base, title, operations: p.operations });
      continue;
    }
    const first = p.operations.filter((o) => o.side !== "bottom");
    const second = turnOver(p.operations, p.width, p.thickness);
    if (first.length) out.push({ program: p, face: 1, base, title, operations: first });
    if (second.length) out.push({ program: p, face: 2, base: `${base}_2`, title, operations: second });
  }
  return out;
}

/** Plain ASCII for machine files (accents dropped, other characters as "?"). */
export function ascii(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7e]/g, "?").replace(/"/g, "'");
}

/** Numbers with at most 3 decimals, a point, no exponent. */
export function num(n: number): string {
  const v = Math.round(n * 1000) / 1000;
  return Object.is(v, -0) ? "0" : String(v);
}
