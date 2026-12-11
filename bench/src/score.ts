import { deriveParts, type AnyDesignInput, type CompanyProfileInput, type PartLine, type ResolvedCabinet, type ResolvedColumn } from "@timbr/engine";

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
  /** Front layout: expected columns found in order, whatever the split into cabinets (see `layoutOf`). */
  layout: { matched: number; expected: number };
}

/**
 * The front layout of a design: every column of every cabinet in design order, each described by what its sections
 * show from the front, bottom to top (door type, drawer count, open). Shelves are left out: behind doors they cannot be
 * seen. A run drawn as one cabinet with three columns and the same run built as three cabinets have the same layout.
 */
export function layoutOf(cabinets: readonly ResolvedCabinet[]): string[] {
  return cabinets.flatMap((c) => c.columns.map((col) => sections(col).map((s) => (s.kind === "door" ? `door:${s.door}` : s.kind === "drawers" ? `drawers:${s.drawers}` : "open")).join(",")));
}

/** Length of the longest common subsequence: expected columns found in the same order. */
function common(a: readonly string[], b: readonly string[]): number {
  const row = new Array<number>(b.length + 1).fill(0);
  for (const x of a) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j]!;
      row[j] = x === b[j - 1] ? prev + 1 : Math.max(row[j]!, row[j - 1]!);
      prev = keep;
    }
  }
  return row[b.length]!;
}

type Node = ResolvedColumn["root"];

/** What a split section holds, as one comparable string: `height[drawers:2,shelves:2]`, nested splits in brackets. */
export function insideOf(n: Node): string | undefined {
  if (!n.split) return undefined;
  const part = (c: Node): string => {
    if (c.split) return insideOf(c)!;
    const d = c.elements.find((e) => e.type === "drawers");
    return d?.type === "drawers" ? `drawers:${d.count}` : `shelves:${c.elements.filter((e) => e.type === "shelf").length}`;
  };
  return `${n.split.along}[${n.split.children.map(part).join(",")}]`;
}

/** A column's rows bottom to top, described as drawing intake writes sections (kind, door, drawers, shelves). */
export function sections(col: ResolvedColumn) {
  const r = col.root;
  const rows = r.split?.along === "height" && !r.front ? r.split.children : [r];
  const DOOR = { hinged_left: "left", hinged_right: "right", double: "double" } as Record<string, string>;
  return rows.map((n) => {
    const drawers = n.elements.find((e) => e.type === "drawers");
    const kind = n.front ? "door" : drawers ? "drawers" : "open";
    return {
      z: n.z, height: n.height, kind,
      door: n.front ? (DOOR[n.front.kind] ?? n.front.kind) : undefined,
      drawers: drawers?.type === "drawers" ? drawers.count : undefined,
      shelves: n.elements.filter((e) => e.type === "shelf").length,
      handle: n.front?.handle.kind === "model" ? n.front.handle.orientation ?? "vertical" : undefined,
      inside: insideOf(n),
    };
  });
}

const lineKey = (p: PartLine) => `${p.role}|${p.boardId}|${p.length}|${p.width}|${p.quantity}`;

export function score(expected: AnyDesignInput, proposed: AnyDesignInput | null, profile: CompanyProfileInput): Score {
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
    // Where it hangs and what is around it: scored only where the expected design has them.
    if (ec.placement?.z) dim(`${p}.placement.z`, ec.placement.z, gc ? gc.placement?.z ?? 0 : undefined);
    if (ec.fascia) dim(`${p}.fascia`, ec.fascia, gc ? gc.fascia ?? 0 : undefined);
    if (ec.worktop) {
      dim(`${p}.worktop.thickness`, ec.worktop.thickness, gc ? gc.worktop?.thickness ?? 0 : undefined);
      dim(`${p}.worktop.length`, ec.worktop.length, gc ? gc.worktop?.length ?? 0 : undefined);
    }
    if (ec.fillers.left) dim(`${p}.fillers.left`, ec.fillers.left, gc?.fillers.left);
    if (ec.fillers.right) dim(`${p}.fillers.right`, ec.fillers.right, gc?.fillers.right);
    // A base and an overhanging top: scored only where the expected design states them.
    const raw = expected.cabinets[ci] as { base?: unknown; overhang?: unknown; top?: { overhang?: unknown } } | undefined;
    if (raw?.base) {
      same(`${p}.base.kind`, ec.base.kind, gc?.base.kind);
      if (ec.base.kind !== "none") dim(`${p}.base.height`, ec.base.height, gc?.base.height);
    }
    if (raw?.overhang || raw?.top?.overhang) {
      for (const side of ["front", "left", "right", "back"] as const) {
        if (ec.top.overhang[side]) dim(`${p}.top.overhang.${side}`, ec.top.overhang[side], gc ? gc.top.overhang[side] : undefined);
      }
    }
    same(`${p}.columns.length`, ec.columns.length, gc?.columns.length);
    // Column fields only score where the structure matches; otherwise they count as wrong.
    const colsMatch = gc?.columns.length === ec.columns.length;
    ec.columns.forEach((ecol, k) => {
      const gcol = colsMatch ? gc?.columns[k] : undefined;
      const cp = `${p}.columns.${k}`;
      dim(`${cp}.width`, ecol.width, gcol?.width);
      const es0 = sections(ecol);
      const gs0 = gcol ? sections(gcol) : undefined;
      same(`${cp}.sections.length`, es0.length, gs0?.length);
      const secsMatch = gs0?.length === es0.length;
      es0.forEach((es, j) => {
        const gs = secsMatch ? gs0?.[j] : undefined;
        const sp = `${cp}.sections.${j}`;
        dim(`${sp}.height`, es.height, gs?.height);
        same(`${sp}.kind`, es.kind, gs?.kind);
        if (es.kind === "door") same(`${sp}.door`, es.door, gs?.door);
        if (es.handle === "horizontal") same(`${sp}.handle`, es.handle, gs?.handle);
        if (es.inside) same(`${sp}.inside`, es.inside, gs?.inside);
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
    layout: { matched: got ? common(layoutOf(exp.cabinets), layoutOf(got.cabinets)) : 0, expected: layoutOf(exp.cabinets).length },
  };
}
