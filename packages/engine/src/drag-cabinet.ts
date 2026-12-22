import { cabinetYs } from "./depth-position.ts";
import type { Cabinet, Design } from "./design.ts";
import { turnedBox } from "./layout.ts";
import { keepApart } from "./overlaps.ts";
import type { CompanyProfile } from "./profile.ts";
import { fillersOf, frontEdges } from "./trims.ts";
import { round1 } from "./units.ts";

/**
 * Moving a cabinet by hand (a drag in the 3D view). A floor cabinet slides on the floor, along the row and front to back;
 * one hung on the wall or standing on others slides along the wall and up or down; a turned one keeps its turn.
 *
 * - It takes the place it has as its own, and so do the cabinets after it in the row: they stay where they are, so
 *   dragging one away opens a gap (it is separated) and dragging it back closes it.
 * - Within `tolerance` mm, its sides go against another's sides, its front or back in line with another's, its sides in
 *   line with a cabinet above or below, its top or bottom level with another's. Alt (`free`) snaps to nothing.
 * - It does not go into another cabinet: it stops against it. Past it, where it is free again, it goes on.
 *
 * Coordinates are the design's: x to the right, y from the front line towards the wall, z up from the floor (mm).
 */

export type DragAxis = "x" | "y" | "z";
/** What a dragged cabinet lined up with: `touch` side against side, `align` an edge in line, `level` a top or bottom. */
export interface Snap { axis: DragAxis; at: number; with: string; kind: "touch" | "align" | "level" }
export interface DragResult { design: Design; snaps: Snap[]; stopped: string[] }

interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

/** Boxes may go this far into each other and still count as side by side, mm (as in overlaps.ts). */
const TOUCH = 5;
const EPS = 0.5;

const span = (b: Box, a: DragAxis): [number, number] => (a === "x" ? [b.x0, b.x1] : a === "y" ? [b.y0, b.y1] : [b.z0, b.z1]);
const crossing = (p: Box, q: Box, a: DragAxis) => { const [p0, p1] = span(p, a); const [q0, q1] = span(q, a); return Math.min(p1, q1) - Math.max(p0, q0) > TOUCH; };
const meet = (p: Box, q: Box) => crossing(p, q, "x") && crossing(p, q, "y") && crossing(p, q, "z");
const shifted = (b: Box, d: Record<DragAxis, number>): Box => ({ x0: b.x0 + d.x, x1: b.x1 + d.x, y0: b.y0 + d.y, y1: b.y1 + d.y, z0: b.z0 + d.z, z1: b.z1 + d.z });

/** A cabinet raised off the floor, not turned: it moves along the wall and up or down, not front to back. */
const raised = (c: Cabinet) => (c.placement?.z ?? 0) > 0 && !c.placement?.rotation;

/** The space every cabinet takes, its fillers included, by id. */
function boxes(design: Design): Map<string, Box> {
  const edges = frontEdges(design);
  const ys = cabinetYs(design);
  return new Map(design.cabinets.map((c, k) => {
    const f = fillersOf(design, c.id);
    const x = edges[k]!.left + f.left;
    const y = ys.get(c.id) ?? 0;
    const z = c.placement?.z ?? 0;
    const rot = c.placement?.rotation ?? 0;
    const b = rot ? turnedBox({ x, y, dx: c.width, dy: c.depth }, x, y, rot) : { x: x - f.left, y, dx: c.width + f.left + f.right, dy: c.depth };
    return [c.id, { x0: b.x, x1: b.x + b.dx, y0: b.y, y1: b.y + b.dy, z0: z, z1: z + c.height }];
  }));
}

/**
 * `design` with `cabinetId` and the floor cabinets after it in the row given the places they have now, so that moving it
 * moves nothing else. Its depth becomes its `placement.y`.
 */
export function pinForDrag(design: Design, cabinetId: string): Design {
  const k = design.cabinets.findIndex((c) => c.id === cabinetId);
  if (k < 0) return design;
  const edges = frontEdges(design);
  const ys = cabinetYs(design);
  return {
    ...design,
    cabinets: design.cabinets.map((c, i) => {
      const x = round1(edges[i]!.left + fillersOf(design, c.id).left);
      if (i === k) {
        const { depthPosition: _, ...rest } = c;
        return { ...rest, placement: { ...c.placement, x, y: ys.get(c.id) ?? 0 } };
      }
      if (i > k && !c.placement) return { ...c, placement: { x, y: 0 } };
      return c;
    }),
  };
}

/** The axes a cabinet moves along. */
export function dragAxes(c: Cabinet): readonly DragAxis[] {
  return raised(c) ? ["x", "z"] : ["x", "y"];
}

/**
 * `design` with `cabinetId` moved by `by` (mm, from where it is in `design`, before the drag), snapped and stopped
 * against the others. Always computed from the design as it was when the drag started.
 */
export function dragCabinet(design: Design, profile: CompanyProfile, cabinetId: string, by: Partial<Record<DragAxis, number>>,
  opts: { tolerance?: number; free?: boolean } = {}): DragResult {
  const base = pinForDrag(design, cabinetId);
  const cab = base.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return { design, snaps: [], stopped: [] };
  const axes = dragAxes(cab);
  const all = boxes(base);
  const own = all.get(cabinetId)!;
  const others = [...all].filter(([id]) => id !== cabinetId);
  // Cabinets it was already in (a design that could not be built): they do not stop it.
  const already = new Set(others.filter(([, b]) => meet(own, b)).map(([id]) => id));
  const d: Record<DragAxis, number> = { x: 0, y: 0, z: 0 };
  for (const a of axes) d[a] = by[a] ?? 0;
  // On the floor at the lowest.
  if (axes.includes("z")) d.z = Math.max(d.z, -own.z0);

  const snaps: Snap[] = [];
  if (!opts.free && (opts.tolerance ?? 0) > 0) {
    for (const a of axes) {
      const at = shifted(own, d);
      const [m0, m1] = span(at, a);
      const cands: Array<{ to: number; side: 0 | 1; with: string; kind: Snap["kind"]; rank: number }> = [];
      const rest = (["x", "y", "z"] as const).filter((o) => o !== a);
      for (const [id, b] of others) {
        const [o0, o1] = span(b, a);
        const put = (side: 0 | 1, to: number, kind: Snap["kind"]) => cands.push({ to: to - (side ? m1 : m0), side, with: id, kind, rank: kind === "touch" ? 0 : 1 });
        if (a === "z") {
          // On top of it or right under it; or level with it.
          if (crossing(at, b, "x") && crossing(at, b, "y")) { put(0, o1, "touch"); put(1, o0, "touch"); }
          put(0, o0, "level");
          put(1, o1, "level");
        } else if (rest.every((o) => crossing(at, b, o))) {
          // In its way: only side against side.
          put(0, o1, "touch");
          put(1, o0, "touch");
        } else {
          // Above, below, in front or behind: edges in line; at its height, against it too (a corner).
          put(0, o0, "align");
          put(1, o1, "align");
          put(0, o1, crossing(at, b, "z") ? "touch" : "align");
          put(1, o0, crossing(at, b, "z") ? "touch" : "align");
        }
      }
      const best = cands.filter((c) => Math.abs(c.to) <= opts.tolerance!).sort((p, q) => Math.abs(p.to) - Math.abs(q.to) || p.rank - q.rank)[0];
      if (!best) continue;
      d[a] += best.to;
      if (a === "z") d.z = Math.max(d.z, -own.z0);
      const now = span(shifted(own, d), a);
      for (const c of cands) {
        if (Math.abs(c.to - best.to) > EPS || snaps.some((s) => s.axis === a && s.with === c.with)) continue;
        // Already so before the drag (fronts of a row in line): it still holds there, but is nothing new to show.
        if (Math.abs(span(own, a)[c.side] - (now[c.side])) < EPS && c.kind !== "touch") continue;
        snaps.push({ axis: a, at: round1(now[c.side]), with: c.with, kind: c.kind });
      }
    }
  }

  // Stopped against what it would go into, on the side it comes from; free again past it.
  const stopped = new Set<string>();
  for (let step = 0; step < others.length * axes.length + 1; step++) {
    const at = shifted(own, d);
    const hit = others.find(([id, b]) => !already.has(id) && meet(at, b));
    if (!hit) break;
    const [id, b] = hit;
    // The axis it goes in least: it stops on that one, against the side it comes from.
    const fixes = axes.map((a) => {
      const [m0, m1] = span(at, a);
      const [o0, o1] = span(b, a);
      const fromLow = span(own, a)[0] + span(own, a)[1] < o0 + o1;
      return { a, by: fromLow ? o0 - m1 : o1 - m0 };
    }).filter((f) => f.a !== "z" || d.z + f.by >= -own.z0);
    const fix = fixes.sort((p, q) => Math.abs(p.by) - Math.abs(q.by))[0];
    if (!fix) break;
    d[fix.a] += fix.by;
    stopped.add(id);
    for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i]!.axis === fix.a) snaps.splice(i, 1);
    const now = span(shifted(own, d), fix.a);
    snaps.push({ axis: fix.a, at: round1(fix.by > 0 ? now[0] : now[1]), with: id, kind: "touch" });
  }

  const p = cab.placement!;
  const moved: Cabinet = {
    ...cab,
    placement: {
      ...p,
      x: round1(p.x + d.x),
      y: round1(p.y + d.y),
      ...(axes.includes("z") ? { z: round1((p.z ?? 0) + d.z) } : {}),
    },
  };
  const next: Design = { ...base, cabinets: base.cabinets.map((c) => (c.id === cabinetId ? moved : c)) };
  return { design: keepApart(base, next, profile).design, snaps, stopped: [...stopped] };
}
