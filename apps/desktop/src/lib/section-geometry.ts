import { cabinetNodes, turnedPart, type Build, type PartRole, type PlacedPart, type ResolvedCabinet, type ResolvedNode } from "@timbr/engine";
import type { SceneFitting } from "./editor/scene-fittings";

/**
 * The furniture seen from the side (a section) and from above, as shapes in mm: what the 2D views draw on screen and the
 * client sheet on paper. Both come from the part layout, so every piece is where the 3D view has it. `u` runs to the
 * right and `v` up:
 * - side: seen from the right, u from the front line towards the wall, v up from the floor;
 * - top: u along the wall as in the front view, v from the front line up to the wall.
 */
export type SectionViewKind = "side" | "top";
export type Point = [number, number];

export interface SectionShape {
  /** Design path of the piece. */
  source: string;
  role: PartRole | "rail" | "foot";
  boardId: string | null;
  cabinetId: string;
  points: Point[];
  /** Openings through it. */
  holes?: Point[][];
  round?: { u: number; v: number; r: number };
  /** `cut`: where the section goes through it; `beyond`: seen behind the cut, or from above; `hidden`: under or over what is drawn. */
  kind: "cut" | "beyond" | "hidden";
}

/** A cabinet's outside in the view. */
export interface SectionCabinet {
  id: string;
  u: number;
  v: number;
  w: number;
  h: number;
  raised: boolean;
  turned: boolean;
  /** From above: it hangs over another one. */
  over: boolean;
}

/** A dimension: along u under or over the drawing, or along v on its left; `row` counts outwards from the drawing. */
export interface SectionDim {
  side: "top" | "bottom" | "left";
  row: number;
  from: number;
  to: number;
  what: "overall" | "cabinet" | "overhang" | "setback";
}

export interface SectionGeometry {
  view: SectionViewKind;
  /** In drawing order. */
  shapes: SectionShape[];
  cabinets: SectionCabinet[];
  dims: SectionDim[];
  bounds: { u0: number; u1: number; v0: number; v1: number };
  /** Side: the cabinet the section is named after, and where it cuts along the furniture. */
  cabinetId?: string;
  at?: number;
}

export interface SectionPlace { columnId?: string | undefined; nodeId?: string | undefined }
type Built = Pick<Build, "cabinets" | "layout">;

const EPS = 0.05;
/** The cut stays this far from the edge of a piece (the gap between two doors is 3 mm). */
const CLEAR = 4;
const STANDING: ReadonlySet<string> = new Set(["side", "upright", "divider", "hinge_post", "drawer_side"]);
const isUnit = (p: PlacedPart) => p.source.startsWith("@unit/");
const rect = (u0: number, v0: number, u1: number, v1: number): Point[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/** Where the line at `at` on one coordinate goes through a polygon: spans of the other one. */
function crossings(points: readonly Point[], at: number, axis: 0 | 1): Array<[number, number]> {
  const other = axis === 0 ? 1 : 0;
  const hits: number[] = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    if ((p[axis] <= at) === (q[axis] <= at)) return;
    hits.push(p[other] + ((at - p[axis]) / (q[axis] - p[axis])) * (q[other] - p[other]));
  });
  hits.sort((a, b) => a - b);
  const out: Array<[number, number]> = [];
  for (let i = 0; i + 1 < hits.length; i += 2) if (hits[i + 1]! - hits[i]! > EPS) out.push([hits[i]!, hits[i + 1]!]);
  return out;
}

/** Spans without what `[a, b]` takes out of them. */
const without = (spans: Array<[number, number]>, [a, b]: [number, number]) => spans.flatMap(([lo, hi]): Array<[number, number]> => {
  if (b <= lo || a >= hi) return [[lo, hi]];
  return ([[lo, a], [b, hi]] as Array<[number, number]>).filter(([p, q]) => q - p > EPS);
});

/** What the plane at `x` cuts out of a piece: polygons in (y, z). */
function cutAt(p: PlacedPart, x: number): Point[][] {
  if (p.outline?.along === "x") return [p.outline.points];
  const lying = p.outline?.along === "z";
  let spans: Array<[number, number]> = p.outline ? crossings(p.outline.points, x, 0) : lying ? [] : [[p.z, p.z + p.dz]];
  // Spans run along the depth for a lying outline or board, along the height for the others.
  const alongDepth = lying || (!p.outline && p.axes.thickness === "z");
  if (!p.outline && alongDepth) spans = [[p.y, p.y + p.dy]];
  for (const c of p.cuts ?? []) {
    if (x <= c.x || x >= c.x + c.dx) continue;
    const [at, size] = alongDepth ? [c.y, c.dy] : [c.z, c.dz];
    // A round hole is as high as its chord there.
    const k = c.shape === "round" ? Math.sqrt(Math.max(0, 1 - ((x - c.x - c.dx / 2) / (c.dx / 2)) ** 2)) : 1;
    spans = without(spans, [at + (size * (1 - k)) / 2, at + (size * (1 + k)) / 2]);
  }
  return spans.map(([a, b]) => (alongDepth ? rect(a, p.z, b, p.z + p.dz) : rect(p.y, a, p.y + p.dy, b)));
}

/** The cabinet a section of the whole furniture goes through when none is chosen: the first on the floor. */
export const firstFloorCabinet = (build: Built): string =>
  (build.layout.cabinets.find((c) => c.z <= 0) ?? build.layout.cabinets[0])?.cabinetId ?? "";

/** The part of a polygon where u is in [lo, hi] (null: none). */
function clippedTo(points: Point[], lo: number, hi: number): Point[] | null {
  const half = (ps: Point[], inside: (u: number) => boolean, at: number): Point[] => ps.flatMap((p, i): Point[] => {
    const q = ps[(i + 1) % ps.length]!;
    const cross: Point[] = inside(p[0]) === inside(q[0]) ? [] : [[at, p[1] + ((at - p[0]) / (q[0] - p[0])) * (q[1] - p[1])]];
    return inside(p[0]) ? [p, ...cross] : cross;
  });
  const out = half(half(points, (u) => u >= lo, lo), (u) => u <= hi, hi);
  const e = out.length ? extent(out) : null;
  return e && e.u1 - e.u0 > EPS ? out : null;
}

/** The niche the section goes through: the one asked for, else the first of its column, else the cabinet's first. */
function nicheAt(cab: ResolvedCabinet, place: SectionPlace): ResolvedNode | undefined {
  const nodes = cabinetNodes(cab);
  let n = nodes.find((x) => x.columnId === place.columnId && x.id === place.nodeId) ?? nodes.find((x) => x.columnId === place.columnId) ?? nodes[0];
  while (n?.split?.children.length) n = n.split.children[0];
  return n;
}

/** The place closest to the middle of [x0, x1] where the plane goes through no upright, nor along the edge of a piece. */
function clearOf(parts: readonly PlacedPart[], x0: number, x1: number): number {
  const mid = (x0 + x1) / 2;
  const bad = (x: number) => parts.some((p) => {
    const [a, b] = [p.x, p.x + p.dx];
    return Math.abs(x - a) < CLEAR || Math.abs(x - b) < CLEAR || (STANDING.has(p.role) && x > a && x < b && b - a < 80);
  });
  for (let d = 0; d <= (x1 - x0) / 2; d += 2) for (const x of [mid + d, mid - d]) if (!bad(x)) return x;
  return mid;
}

/**
 * A section through a cabinet, at the middle of the niche or column of `place`, with every cabinet the cut meets (the
 * wall unit over a base unit); `alone`: this one, with the pieces of the unit along it. A turned cabinet is cut in its own
 * frame, by itself. `fittings` adds the clothes rails and the feet.
 */
export function sideSection(build: Built, cabinetId: string, { place = {}, alone = false, fittings = [] }: { place?: SectionPlace; alone?: boolean; fittings?: readonly SceneFitting[] } = {}): SectionGeometry | null {
  const cab = build.cabinets.find((c) => c.id === cabinetId);
  const own = build.layout.cabinets.find((c) => c.cabinetId === cabinetId);
  if (!cab || !own) return null;
  const turned = own.rotation !== 0;
  const back = ((360 - own.rotation) % 360) as typeof own.rotation;
  const all = turned
    ? build.layout.parts.filter((p) => p.cabinetId === cabinetId).map((p) => turnedPart(p, own.x, own.y, back))
    : build.layout.parts;
  const niche = nicheAt(cab, place);
  const [x0, x1] = niche ? [own.x + niche.x, own.x + niche.x + niche.width] : [own.x, own.x + own.width];
  const near = (x: number) => build.layout.cabinets.filter((c) => c.cabinetId === cabinetId || (!alone && !turned && !c.rotation && x > c.x && x < c.x + c.width));
  // First from what the cabinet itself has there, then with the others the cut meets.
  const among = new Set(near((x0 + x1) / 2).map((c) => c.cabinetId));
  const at = clearOf(all.filter((p) => among.has(p.cabinetId) || isUnit(p)), x0, x1);
  const met = near(at);
  const ids = new Set(met.map((c) => c.cabinetId));

  // By itself, a wall unit has nothing of what the base units under it carry, nor the other way round.
  const raised = new Set(build.layout.cabinets.filter((c) => c.z > 0).map((c) => c.cabinetId));
  const shown = (p: PlacedPart) => ids.has(p.cabinetId) || (isUnit(p) && (!alone || raised.has(p.cabinetId) === raised.has(cabinetId)));

  const shapes: SectionShape[] = [];
  const add = (p: PlacedPart, points: Point[], kind: SectionShape["kind"], holes?: Point[][]) =>
    shapes.push({ source: p.source, role: p.role, boardId: p.boardId, cabinetId: p.cabinetId, points, kind, ...(holes?.length ? { holes } : {}) });
  // Behind the cut, the farthest first: what is closer covers it.
  const beyond = all.filter((p) => ids.has(p.cabinetId) && !isUnit(p) && p.x + p.dx <= at).sort((a, b) => a.x + a.dx - (b.x + b.dx));
  for (const p of beyond) {
    const holes = (p.cuts ?? []).filter((c) => p.axes.thickness === "x" && c.shape === "rect").map((c) => rect(c.y, c.z, c.y + c.dy, c.z + c.dz));
    add(p, p.outline?.along === "x" ? p.outline.points : rect(p.y, p.z, p.y + p.dy, p.z + p.dz), "beyond", holes);
  }
  if (!turned) {
    const boards = new Set(all.map((p) => p.source));
    const feet = new Set<string>();
    for (const f of fittings) {
      if (!ids.has(f.cabinetId) || f.shape !== "cylinder") continue;
      const [x, z, y] = [f.center[0], f.center[1], -f.center[2]];
      if (f.axis === "y" && !f.source && z < own.height / 2) {
        // One per row: those of a row stand behind each other.
        const key = `${f.cabinetId}@${Math.round(y)}`;
        if (feet.has(key)) continue;
        feet.add(key);
        shapes.push({ source: `${f.cabinetId}/foot`, role: "foot", boardId: null, cabinetId: f.cabinetId, kind: "beyond", points: rect(y - f.size[0] / 2, z - f.size[1] / 2, y + f.size[0] / 2, z + f.size[1] / 2) });
      } else if (f.axis === "x" && f.source && !boards.has(f.source) && Math.abs(at - x) < f.size[1] / 2) {
        shapes.push({ source: f.source, role: "rail", boardId: null, cabinetId: f.cabinetId, kind: "cut", points: rect(y - 15, z - 15, y + 15, z + 15), round: { u: y, v: z, r: 15 } });
      }
    }
  }
  for (const p of all) {
    if (!shown(p) || at <= p.x || at >= p.x + p.dx) continue;
    for (const points of cutAt(p, at)) add(p, points, "cut");
  }

  const cabinets = met.map((c): SectionCabinet => ({ id: c.cabinetId, u: c.y, v: c.z, w: c.depth, h: c.height, raised: c.z > 0, turned: c.rotation !== 0, over: false }));
  const bounds = boundsOf(shapes, cabinets);
  bounds.v0 = Math.min(0, bounds.v0);
  const dims: SectionDim[] = [
    { side: "left", row: 0, from: bounds.v0, to: bounds.v1, what: "overall" },
    { side: "bottom", row: 1, from: own.y, to: own.y + own.depth, what: "cabinet" },
  ];
  if (bounds.u1 - bounds.u0 > own.depth + EPS) dims.push({ side: "bottom", row: 2, from: bounds.u0, to: bounds.u1, what: "overall" });
  const cut = (role: PartRole) => shapes.filter((s) => s.role === role && s.kind === "cut").map((s) => extent(s.points));
  const plinth = cut("plinth").sort((a, b) => a.u0 - b.u0)[0];
  if (plinth && plinth.u0 - own.y > EPS) dims.push({ side: "bottom", row: 0, from: own.y, to: plinth.u0, what: "setback" });
  for (const w of cut("worktop")) {
    if (own.y - w.u0 > EPS) dims.push({ side: "top", row: 0, from: w.u0, to: own.y, what: "overhang" });
    if (w.u1 - own.y - own.depth > EPS) dims.push({ side: "top", row: 0, from: own.y + own.depth, to: w.u1, what: "overhang" });
  }
  // The others' depths, once each.
  const seen = new Set([`${own.y}|${own.depth}`]);
  for (const c of met) {
    const key = `${c.y}|${c.depth}`;
    if (seen.has(key)) continue;
    seen.add(key);
    dims.push({ side: "top", row: seen.size - 1, from: c.y, to: c.y + c.depth, what: "cabinet" });
  }
  return { view: "side", shapes, cabinets, dims, bounds, cabinetId, at };
}

/**
 * The furniture from above (`cabinetId`: this cabinet alone). Wall units over other cabinets, and cabinets under a
 * worktop, are outlines only.
 */
export function topPlan(build: Built, { cabinetId }: { cabinetId?: string | undefined } = {}): SectionGeometry {
  const placed = build.layout.cabinets.filter((c) => !cabinetId || c.cabinetId === cabinetId);
  const cabinets = placed.map((c): SectionCabinet => {
    const parts = build.layout.parts.filter((p) => p.cabinetId === c.cabinetId);
    const quarter = c.rotation === 90 || c.rotation === 270;
    const [w, h] = quarter ? [c.depth, c.width] : [c.width, c.depth];
    // Its origin is the corner it turns about.
    const u = c.rotation === 90 ? c.x - w : c.rotation === 180 ? c.x - w : c.x;
    const v = c.rotation === 180 ? c.y - h : c.rotation === 270 ? c.y - h : c.y;
    return { id: c.cabinetId, u, v, w, h, raised: c.z > 0 && parts.length > 0, turned: c.rotation !== 0, over: false };
  });
  const floorOf = new Map(placed.map((c) => [c.cabinetId, c.z]));
  const meet = (a: SectionCabinet, b: SectionCabinet) => Math.min(a.u + a.w, b.u + b.w) - Math.max(a.u, b.u) > 5 && Math.min(a.v + a.h, b.v + b.h) - Math.max(a.v, b.v) > 5;
  for (const c of cabinets) c.over = cabinets.some((o) => o.id !== c.id && floorOf.get(o.id)! < floorOf.get(c.id)! && meet(c, o));
  const over = new Set(cabinets.filter((c) => c.over).map((c) => c.id));
  const ids = new Set(cabinets.map((c) => c.id));
  // A cabinet by itself has its share of the pieces of the unit: up to its neighbours, whichever cabinet they start at.
  const own = cabinetId ? placed[0] : undefined;
  const level = new Map(build.layout.cabinets.map((c) => [c.cabinetId, c.z > 0]));
  const beside = own ? build.layout.cabinets.filter((c) => c !== own && level.get(c.cabinetId) === level.get(own.cabinetId)) : [];
  const lo = own ? Math.max(-Infinity, ...beside.map((c) => c.x + c.width).filter((x) => x <= own.x + 1)) : -Infinity;
  const hi = own ? Math.min(Infinity, ...beside.map((c) => c.x).filter((x) => x >= own.x + own.width - 1)) : Infinity;
  const shared = (p: PlacedPart) => !!own && !own.rotation && isUnit(p) && level.get(p.cabinetId) === level.get(own.cabinetId);

  const shapes: SectionShape[] = build.layout.parts
    .filter((p) => shared(p) || (ids.has(p.cabinetId) && !over.has(p.cabinetId)))
    .sort((a, b) => a.z + a.dz - (b.z + b.dz))
    .map((p) => ({ p, points: p.outline?.along === "z" ? p.outline.points : rect(p.x, p.y, p.x + p.dx, p.y + p.dy) }))
    .flatMap(({ p, points }) => {
      const mine = shared(p) ? clippedTo(points, lo, hi) : points;
      return mine ? [{ p, points: mine }] : [];
    })
    .map(({ p, points }) => ({
      source: p.source, role: p.role, boardId: p.boardId, cabinetId: own?.cabinetId ?? p.cabinetId, kind: "beyond" as const, points,
      ...(p.axes.thickness === "z" && p.cuts?.some((c) => c.shape === "rect") ? { holes: p.cuts.filter((c) => c.shape === "rect").map((c) => rect(c.x, c.y, c.x + c.dx, c.y + c.dy)) } : {}),
    }));
  const tops = shapes.filter((s) => s.role === "worktop").map((s) => extent(s.points));
  for (const c of cabinets) {
    const under = tops.some((t) => Math.min(t.u1, c.u + c.w) - Math.max(t.u0, c.u) > 5 && Math.min(t.v1, c.v + c.h) - Math.max(t.v0, c.v) > 5);
    if (c.over || under) shapes.push({ source: c.id, role: "top", boardId: null, cabinetId: c.id, kind: "hidden", points: rect(c.u, c.v, c.u + c.w, c.v + c.h) });
  }

  const bounds = boundsOf(shapes, cabinets);
  const dims: SectionDim[] = [
    { side: "bottom", row: 1, from: bounds.u0, to: bounds.u1, what: "overall" },
    { side: "left", row: 0, from: bounds.v0, to: bounds.v1, what: "overall" },
  ];
  const floor = cabinets.filter((c) => !c.raised);
  if (floor.length > 1) for (const c of floor) dims.push({ side: "bottom", row: 0, from: c.u, to: c.u + c.w, what: "cabinet" });
  return { view: "top", shapes, cabinets, dims, bounds };
}

export function extent(points: readonly Point[]): { u0: number; u1: number; v0: number; v1: number } {
  const [us, vs] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}

function boundsOf(shapes: readonly SectionShape[], cabinets: readonly SectionCabinet[]) {
  const all = [...shapes.map((s) => extent(s.points)), ...cabinets.map((c) => ({ u0: c.u, u1: c.u + c.w, v0: c.v, v1: c.v + c.h }))];
  if (!all.length) return { u0: 0, u1: 1, v0: 0, v1: 1 };
  return { u0: Math.min(...all.map((e) => e.u0)), u1: Math.max(...all.map((e) => e.u1)), v0: Math.min(...all.map((e) => e.v0)), v1: Math.max(...all.map((e) => e.v1)) };
}

/** Whether the depths of the cabinets differ (they are then written on the plan). */
export const depthsDiffer = (g: SectionGeometry): boolean => new Set(g.cabinets.map((c) => c.h)).size > 1;
