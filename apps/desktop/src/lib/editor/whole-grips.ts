import {
  columnMinWidth, createBuild, plinthCabinet, plinthRun, setCabinetSize, setCabinetWidth, setPlinthRun, setTrimRun, trimIdOfSource, trimRun, updateTrim, wallUnitsFollow,
  type CompanyProfile, type Design, type Redistribution, type ResolvedCabinet,
} from "@timbr/engine";
import { unitRuns } from "../elevation-geometry";
import { positions } from "../thumbnail";
import type { GuideRect, MovingEdge } from "./guides";
import { setPlinthBase } from "./unit-pieces";

/**
 * Grips of the view of the whole unit: the edges of the selected cabinet or piece of the unit that can be dragged, and
 * the edit each one makes. Everything is in mm, in the frame of the drawing (`FurnitureElevation`): x from the left of
 * the first cabinet, z up from the floor.
 */

export type GripKind = "cabinet" | "plinth" | "fascia" | "filler" | "worktop";
export type GripSide = "left" | "right" | "top" | "bottom";
/** What the grip sets, for its name: a size, a position, or where a run starts or ends. */
export type GripWhat = "width" | "height" | "left" | "bottom" | "overhangLeft" | "overhangRight" | "thickness" | "from" | "to" | "depthFront" | "depthBack";

export interface Grip {
  /** `<target>:<side>` */
  id: string;
  /** The cabinet's id, or the piece's trim id (a plinth front's is `plinth-<cabinet>`). */
  target: string;
  kind: GripKind;
  side: GripSide;
  what: GripWhat;
  edge: MovingEdge;
  /** For a run's end: the cabinet each stop of `edge.stops` names. */
  stopCabinets?: string[];
  /** The edge's extent on the other axis (z on a side, x on a top or bottom), mm. */
  span: [number, number];
}

const EPS = 0.5;

/** The rectangles of the drawing, one per cabinet and one per piece of the unit (the union of its shares). */
export function wholeRects(design: Design, cabinets: readonly ResolvedCabinet[]): GuideRect[] {
  const drawn = cabinets.filter((c) => c.width > 0 && c.height > 0);
  const at = positions(drawn, false);
  const family = (id: string) => (plinthCabinet(id) !== null ? "plinth" : design.trims?.find((t) => t.id === id)?.kind ?? "piece");
  const out: GuideRect[] = [];
  const pieces = new Map<string, GuideRect>();
  drawn.forEach((c, i) => {
    const { x, z } = at[i]!;
    out.push({ id: c.id, family: "cabinet", x, z, w: c.width, h: c.height, raised: z > 0 && !c.placement?.rotation });
    // As high as asked: the height grips set that, not what the board is cut to.
    for (const r of unitRuns(c, { nominal: true })) {
      const id = trimIdOfSource(r.source);
      if (!id) continue;
      const g = { id, family: family(id), x: x + r.x, z: z + r.z, w: r.w, h: r.h };
      const was = pieces.get(id);
      if (!was) pieces.set(id, g);
      else {
        const [x0, z0] = [Math.min(was.x, g.x), Math.min(was.z, g.z)];
        pieces.set(id, { ...was, x: x0, z: z0, w: Math.max(was.x + was.w, g.x + g.w) - x0, h: Math.max(was.z + was.h, g.z + g.h) - z0 });
      }
    }
  });
  return [...out, ...pieces.values()];
}

const right = (r: GuideRect) => r.x + r.w;
const top = (r: GuideRect) => r.z + r.h;

function edge(r: GuideRect, side: GripSide, size: number, min: number, max: number, more: Partial<MovingEdge> = {}): Pick<Grip, "edge" | "span" | "side"> {
  const axis = side === "left" || side === "right" ? "x" : "z";
  const at = side === "left" ? r.x : side === "right" ? right(r) : side === "top" ? top(r) : r.z;
  const sign = side === "right" || side === "top" ? 1 : -1;
  return {
    side,
    edge: { id: r.id, family: r.family, axis, at, size, sign, min, max, ...more },
    span: axis === "x" ? [r.z, top(r)] : [r.x, right(r)],
  };
}

/** The narrowest a cabinet can be: its columns at their smallest, with the boards between them. */
function minWidth(design: Design, c: ResolvedCabinet, profile: CompanyProfile): number {
  const cab = design.cabinets.find((x) => x.id === c.id);
  if (!cab) return 200;
  const inner = cab.columns.reduce((s, col) => s + columnMinWidth(design, { cabinetId: c.id, columnId: col.id }, profile), 0);
  return Math.max(200, Math.ceil(inner + (cab.columns.length + 1) * c.thickness));
}

/** The grips of the selected cabinet (`cabinet`) or piece of the unit (`trim`). */
export function gripsOf(design: Design, cabinets: readonly ResolvedCabinet[], profile: CompanyProfile, selected: { cabinet: string } | { trim: string }): Grip[] {
  const rects = wholeRects(design, cabinets);
  const rectOf = (id: string) => rects.find((r) => r.id === id);
  const grip = (target: string, kind: GripKind, what: GripWhat, g: Pick<Grip, "edge" | "span" | "side">, more: Partial<Grip> = {}): Grip => ({ id: `${target}:${g.side}`, target, kind, what, ...g, ...more });

  if ("cabinet" in selected) {
    const r = rectOf(selected.cabinet);
    const c = cabinets.find((x) => x.id === selected.cabinet);
    if (!r || !c) return [];
    const minW = minWidth(design, c, profile);
    const out: Grip[] = [];
    if (r.raised) {
      out.push(grip(r.id, "cabinet", "left", edge(r, "left", r.w, minW, Math.min(6000, right(r)))));
      out.push(grip(r.id, "cabinet", "width", edge(r, "right", r.w, minW, 6000)));
      out.push(grip(r.id, "cabinet", "height", edge(r, "top", r.h, 150, 3000, {})));
      out.push(grip(r.id, "cabinet", "bottom", edge(r, "bottom", r.h, 150, Math.min(3000, top(r) - 1))));
    } else {
      out.push(grip(r.id, "cabinet", "width", edge(r, "right", r.w, minW, 6000)));
      out.push(grip(r.id, "cabinet", "height", edge(r, "top", r.h, 150, 3000, {})));
    }
    return out;
  }

  const id = selected.trim;
  const r = rectOf(id);
  if (!r) return [];
  // A cabinet's place on a run, with its fillers (plinth fronts and fascias reach over them).
  const xOf = (cabinetId: string) => {
    const r0 = rectOf(cabinetId);
    const f = cabinets.find((c) => c.id === cabinetId)?.fillers ?? { left: 0, right: 0 };
    return r0 && { ...r0, x: r0.x - f.left, w: r0.w + f.left + f.right };
  };

  const owner = plinthCabinet(id);
  if (owner !== null) {
    const out = [grip(id, "plinth", "height", edge(r, "top", r.h, 1, 300))];
    const run = plinthRun(design, cabinets as ResolvedCabinet[], id);
    if (run) out.push(...runEnds(id, "plinth", r, run, xOf));
    return out;
  }
  const trim = design.trims?.find((t) => t.id === id);
  if (!trim) return [];
  if (trim.kind === "fascia") {
    const out = [grip(id, "fascia", "height", edge(r, "top", r.h, 1, 1000))];
    const run = trimRun(design, trim);
    if (run) out.push(...runEnds(id, "fascia", r, run, xOf));
    return out;
  }
  if (trim.kind === "filler") {
    const cab = rectOf(trim.cabinet);
    const floor = !cab?.raised;
    // On the floor a filler on the left pushes its cabinet and the ones after it to the right while its own left side stays
    // put: its edge is not where the pointer is, so it lines up with nothing.
    const carried = floor && trim.side === "left" ? new Set(rects.map((x) => x.id)) : undefined;
    return [grip(id, "filler", "width", edge(r, trim.side, trim.width, 1, 300, { carried }))];
  }
  // A worktop: its overhangs past the cabinets at both ends, and its thickness.
  const oh = trim.overhang ?? {};
  return [
    grip(id, "worktop", "overhangLeft", edge(r, "left", oh.left ?? 0, 0, 500)),
    grip(id, "worktop", "overhangRight", edge(r, "right", oh.right ?? 0, 0, 500)),
    grip(id, "worktop", "thickness", edge(r, "top", r.h, 1, 200)),
  ];
}

/** The two ends of a plinth front or a fascia: each goes from one cabinet side of its run to another. */
function runEnds(id: string, kind: GripKind, r: GuideRect, run: { options: string[]; from: string; to: string }, rectOf: (id: string) => GuideRect | undefined): Grip[] {
  const a = run.options.indexOf(run.from);
  const b = run.options.indexOf(run.to);
  const first = rectOf(run.from);
  const last = rectOf(run.to);
  if (a < 0 || b < 0 || !first || !last) return [];
  // The piece may start or end a little off its cabinets' sides (a setback): its ends keep that much.
  const [dl, dr] = [r.x - first.x, right(r) - right(last)];
  const lefts = run.options.slice(0, b + 1).filter((c) => rectOf(c));
  const rights = run.options.slice(a).filter((c) => rectOf(c));
  const leftStops = lefts.map((c) => rectOf(c)!.x + dl);
  const rightStops = rights.map((c) => right(rectOf(c)!) + dr);
  const ends = (side: "left" | "right", stops: number[], names: string[]): Grip => {
    const g = edge(r, side, r.w, 0, Infinity, { stops });
    return { id: `${id}:${side}`, target: id, kind, what: side === "left" ? "from" : "to", ...g, stopCabinets: names };
  };
  return [ends("left", leftStops, lefts), ends("right", rightStops, rights)];
}

/**
 * What moves or changes size along with grip `g` (the cabinets after a widened base unit, the wall units that follow
 * them, a worktop or a plinth front that stretches): the guides never snap to these. Measured by trying the drag (20 mm,
 * or back when there is no room), as the editor's draft makes it, and comparing the drawing before and after.
 */
export function carriedBy(design: Design, cabinets: readonly ResolvedCabinet[], profile: CompanyProfile, g: Grip, policy: Redistribution): Carried {
  if (g.edge.carried) return { carried: new Set(g.edge.carried), resized: new Set(g.edge.resized ?? g.edge.carried) };
  const none = { carried: new Set<string>(), resized: new Set<string>() };
  if (g.edge.stops) return none;
  const m = g.edge;
  const by = m.size + 20 <= m.max ? 20 : -Math.min(20, Math.max(0, m.size - m.min));
  if (!by) return none;
  const tried = wallUnitsFollow(design, dragGrip(design, cabinets, profile, g, m.at + m.sign * by, policy).design);
  const after = new Map(wholeRects(tried, createBuild(tried, profile, { nesting: false }).cabinets).map((r) => [r.id, r]));
  const out = { carried: new Set<string>(), resized: new Set<string>() };
  for (const r of wholeRects(design, cabinets)) {
    if (r.id === m.id) continue;
    const a = after.get(r.id);
    const resized = !a || Math.abs(a.w - r.w) > EPS || Math.abs(a.h - r.h) > EPS;
    if (resized || Math.abs(a.x - r.x) > EPS || Math.abs(a.z - r.z) > EPS) out.carried.add(r.id);
    if (resized) out.resized.add(r.id);
  }
  return out;
}

/** What moves along with a grip (never lined up with), and what of it changes size (never compared by size either). */
export interface Carried { carried: Set<string>; resized: Set<string> }

/** The design with grip `g` dragged so that its edge is at `at` (mm, snapped), and the piece to select after (its id may change). */
export function dragGrip(design: Design, cabinets: readonly ResolvedCabinet[], profile: CompanyProfile, g: Grip, at: number, policy: Redistribution): { design: Design; select?: string } {
  const size = Math.round((g.edge.size + g.edge.sign * (at - g.edge.at)) * 10) / 10;
  if (g.edge.stops && g.stopCabinets) {
    const k = g.edge.stops.reduce((best, s, i) => (Math.abs(s - at) < Math.abs(g.edge.stops![best]! - at) ? i : best), 0);
    const cab = g.stopCabinets[k]!;
    if (g.kind === "plinth") {
      const run = plinthRun(design, cabinets as ResolvedCabinet[], g.target);
      if (!run) return { design };
      const e = setPlinthRun(design, cabinets as ResolvedCabinet[], g.target, g.side === "left" ? cab : run.from, g.side === "left" ? run.to : cab);
      return e.id ? { design: e.design, select: e.id } : { design: e.design };
    }
    const trim = design.trims?.find((t) => t.id === g.target);
    const run = trim && trimRun(design, trim);
    if (!run) return { design };
    return { design: setTrimRun(design, g.target, g.side === "left" ? cab : run.from, g.side === "left" ? run.to : cab) };
  }
  switch (g.kind) {
    case "cabinet": {
      const cab = design.cabinets.find((c) => c.id === g.target);
      if (!cab) return { design };
      if (g.what === "width" || g.what === "left") {
        const next = setCabinetWidth(design, g.target, size, policy, profile);
        if (g.side !== "left" || !cab.placement) return { design: next };
        // Its right side stays where it is.
        const x = cab.placement.x + cab.width - size;
        return { design: { ...next, cabinets: next.cabinets.map((c) => (c.id === g.target && c.placement ? { ...c, placement: { ...c.placement, x } } : c)) } };
      }
      if (g.what === "bottom" && cab.placement) {
        // Its top stays where it is.
        const z = Math.max(0, (cab.placement.z ?? 0) + cab.height - size);
        const next = setCabinetSize(design, g.target, "height", size);
        return { design: { ...next, cabinets: next.cabinets.map((c) => (c.id === g.target && c.placement ? { ...c, placement: { ...c.placement, z } } : c)) } };
      }
      return { design: setCabinetSize(design, g.target, "height", size) };
    }
    case "plinth":
      return { design: setPlinthBase(design, cabinets.filter((c) => c.plinthId === g.target).map((c) => c.id), { height: size }) };
    case "fascia":
      return { design: updateTrim(design, g.target, { height: size }) };
    case "filler":
      return { design: updateTrim(design, g.target, { width: size }) };
    case "worktop": {
      const trim = design.trims?.find((t) => t.id === g.target);
      if (trim?.kind !== "worktop") return { design };
      if (g.what === "thickness") return { design: updateTrim(design, g.target, { thickness: size }) };
      const side = g.what === "overhangLeft" ? "left" : "right";
      const next = { ...trim.overhang, [side]: size };
      if (size === 0) delete next[side];
      return { design: updateTrim(design, g.target, { overhang: Object.keys(next).length ? next : undefined }) };
    }
  }
}
