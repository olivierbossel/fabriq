import { deriveParts, type CompanyProfileInput, type DesignInput, type PartLine, type ResolvedCabinet } from "@timbr/engine";

/**
 * Scores a proposed design against the expected one, on the geometry the engine resolves (so an omitted width and the
 * same width written out score the same), and on the engine's parts list.
 */

/** A length is right within max(5 mm, 1 %) of the expected value. */
export const tolerance = (expected: number) => Math.max(5, Math.abs(expected) * 0.01);

export interface FieldCheck {
  path: string;
  group: "dimension" | "structure";
  expected: string | number;
  got: string | number | null;
  ok: boolean;
}

export interface Score {
  fields: FieldCheck[];
  correct: number;
  total: number;
  dimensions: { correct: number; total: number };
  structure: { correct: number; total: number };
  /** Same part lines (role, board, length, width, quantity). */
  partsEqual: boolean;
  /** Expected part lines found in the proposal's parts list. */
  partLines: { matched: number; expected: number; proposed: number };
}

const lineKey = (p: PartLine) => `${p.role}|${p.boardId}|${p.length}|${p.width}|${p.quantity}`;

export function score(expected: DesignInput, proposed: DesignInput | null, profile: CompanyProfileInput): Score {
  const exp = deriveParts(expected, profile);
  let got: ReturnType<typeof deriveParts> | null = null;
  try {
    got = proposed ? deriveParts(proposed, profile) : null;
  } catch {
    got = null;
  }
  const fields: FieldCheck[] = [];
  const dim = (path: string, e: number, g: number | undefined) =>
    fields.push({ path, group: "dimension", expected: e, got: g ?? null, ok: g !== undefined && Math.abs(g - e) <= tolerance(e) });
  const same = (path: string, e: string | number | undefined, g: string | number | undefined) =>
    fields.push({ path, group: "structure", expected: e ?? "—", got: g ?? null, ok: g !== undefined && e === g });

  same("cabinets.length", exp.cabinets.length, got?.cabinets.length);
  exp.cabinets.forEach((ec: ResolvedCabinet, ci) => {
    const gc = got?.cabinets[ci];
    const p = `cabinets.${ci}`;
    dim(`${p}.width`, ec.width, gc?.width);
    dim(`${p}.height`, ec.height, gc?.height);
    dim(`${p}.depth`, ec.depth, gc?.depth);
    same(`${p}.columns.length`, ec.columns.length, gc?.columns.length);
    // Column fields only score where the structure matches; otherwise they count as wrong.
    const colsMatch = gc?.columns.length === ec.columns.length;
    ec.columns.forEach((ecol, k) => {
      const gcol = colsMatch ? gc?.columns[k] : undefined;
      const cp = `${p}.columns.${k}`;
      dim(`${cp}.width`, ecol.width, gcol?.width);
      same(`${cp}.sections.length`, ecol.sections.length, gcol?.sections.length);
      const secsMatch = gcol?.sections.length === ecol.sections.length;
      ecol.sections.forEach((es, j) => {
        const gs = secsMatch ? gcol?.sections[j] : undefined;
        const sp = `${cp}.sections.${j}`;
        dim(`${sp}.height`, es.height, gs?.height);
        same(`${sp}.kind`, es.kind, gs?.kind);
        if (es.kind === "door") same(`${sp}.door`, es.door, gs?.door);
        if (es.kind === "drawers") same(`${sp}.drawers`, es.drawers, gs?.drawers);
        else same(`${sp}.shelves`, es.shelves, gs?.shelves);
      });
    });
  });

  const expectedLines = exp.parts.map(lineKey);
  const proposedLines = got ? got.parts.map(lineKey) : [];
  const pool = [...proposedLines];
  let matched = 0;
  for (const k of expectedLines) {
    const i = pool.indexOf(k);
    if (i >= 0) {
      matched++;
      pool.splice(i, 1);
    }
  }
  const count = (g: FieldCheck["group"]) => ({ correct: fields.filter((f) => f.group === g && f.ok).length, total: fields.filter((f) => f.group === g).length });
  return {
    fields,
    correct: fields.filter((f) => f.ok).length,
    total: fields.length,
    dimensions: count("dimension"),
    structure: count("structure"),
    partsEqual: got !== null && matched === expectedLines.length && proposedLines.length === expectedLines.length,
    partLines: { matched, expected: expectedLines.length, proposed: proposedLines.length },
  };
}
