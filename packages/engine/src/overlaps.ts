import { columnRuns } from "./carcass.ts";
import type { Cabinet, Design } from "./design.ts";
import { resolvedCabinetOf } from "./edit.ts";
import { turnedBox } from "./layout.ts";
import type { CompanyProfile } from "./profile.ts";
import { slopeOf, topAt } from "./slope.ts";
import { fillersOf, frontEdges } from "./trims.ts";
import { round1 } from "./units.ts";

/**
 * Cabinets in the same place. Floor cabinets stand side by side, so only a cabinet with a place of its own (a wall
 * unit, a unit standing on others, one placed in the room) can end up inside another one. Such a design cannot be built.
 */
interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

/** Boxes may go this far into each other and still count as side by side, mm (rounding, a side drawn a little off). */
const TOUCH = 5;

/** A cabinet hung on the wall or standing on others, and not turned: it can be moved along the wall. */
export const isRaised = (c: Pick<Cabinet, "placement">): boolean => (c.placement?.z ?? 0) > 0 && !c.placement?.rotation;

const meet = (a: readonly Box[], b: readonly Box[]) => a.some((p) => b.some((q) =>
  Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > TOUCH && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > TOUCH && Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > TOUCH));

/** The space each cabinet takes: one box, or one per run of columns of the same size (a unit may stand on a low column). */
function boxesOf(design: Design, profile: CompanyProfile): Map<string, Box[]> {
  const edges = frontEdges(design);
  return new Map(design.cabinets.map((c, k) => {
    const x = edges[k]!.left + fillersOf(design, c.id).left;
    const y = c.placement?.y ?? 0;
    const z = c.placement?.z ?? 0;
    let runs = [{ x: 0, width: c.width, height: c.height, depth: c.depth }];
    if (c.top?.slope || c.columns.some((col) => col.height !== undefined || col.depth !== undefined)) {
      const r = resolvedCabinetOf(design, c.id, profile);
      const g = r && slopeOf(r);
      if (g) runs = [{ ...runs[0]!, height: Math.min(topAt(g, 0), topAt(g, c.width)) }];
      else if (r) runs = columnRuns(r);
    }
    return [c.id, runs.map((r) => {
      const b = turnedBox({ x: x + r.x, y, dx: r.width, dy: r.depth }, x, y, c.placement?.rotation ?? 0);
      return { x0: b.x, x1: b.x + b.dx, y0: b.y, y1: b.y + b.dy, z0: z, z1: z + r.height };
    })];
  }));
}

/** Every two cabinets in the same place, the raised one first. */
export function cabinetOverlaps(design: Design, profile: CompanyProfile): Array<[string, string]> {
  if (!design.cabinets.some((c) => c.placement)) return [];
  const boxes = boxesOf(design, profile);
  return design.cabinets.flatMap((a, i) => design.cabinets.slice(i + 1).filter((b) => meet(boxes.get(a.id)!, boxes.get(b.id)!))
    .map((b): [string, string] => (isRaised(b) && !isRaised(a) ? [b.id, a.id] : [a.id, b.id])));
}

/**
 * The free place for a raised cabinet closest to `near` (its left side; default where it is), at its height: `near`
 * itself, or against a side of another cabinet, over the furniture. With `snap`, a side of another cabinet within that
 * distance is taken first, so that sides line up. Null when there is none.
 */
export function freePlace(design: Design, cabinetId: string, profile: CompanyProfile, near?: number, snap = 0): number | null {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab || !isRaised(cab)) return null;
  const at = near ?? cab.placement!.x;
  const boxes = boxesOf(design, profile);
  const own = boxes.get(cabinetId)!.map((b) => ({ ...b, x0: b.x0 - cab.placement!.x, x1: b.x1 - cab.placement!.x }));
  const others = [...boxes].filter(([id]) => id !== cabinetId).flatMap(([, b]) => b);
  const free = (x: number) => !meet(own.map((b) => ({ ...b, x0: b.x0 + x, x1: b.x1 + x })), others);
  const closest = (list: number[]) => list.filter(free).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
  const f = fillersOf(design, cabinetId);
  const beside = others.flatMap((b) => [b.x1 + f.left, b.x0 - cab.width - f.right]);
  if (snap > 0) {
    const line = closest([...beside, ...others.flatMap((b) => [b.x0, b.x1 - cab.width])].filter((x) => Math.abs(x - at) <= snap));
    if (line !== undefined) return round1(line);
  }
  if (free(at)) return round1(at);
  // Over the furniture: from the left side of the first floor cabinet to the right side of the last one.
  const floor = design.cabinets.flatMap((c) => (isRaised(c) ? [] : boxes.get(c.id)!));
  const from = Math.min(...(floor.length ? floor : others).map((b) => b.x0));
  const to = Math.max(...(floor.length ? floor : others).map((b) => b.x1));
  const x = closest([...beside, from + f.left, to - cab.width - f.right].filter((v) => v >= from - 1 && v + cab.width <= to + 1));
  return x === undefined ? null : round1(x);
}

/** The design with a raised cabinet's left side at `x`. */
export function placeCabinet(design: Design, cabinetId: string, x: number): Design {
  return { ...design, cabinets: design.cabinets.map((c) => (c.id === cabinetId && c.placement ? { ...c, placement: { ...c.placement, x } } : c)) };
}

/** `design` with every raised cabinet that is inside another one moved to the closest free place, where there is one. */
export function separate(design: Design, profile: CompanyProfile): ReturnType<typeof keepApart> {
  const r = keepApart(null, design, profile);
  // Units of the same size that moved keep their order from left to right.
  const at = (d: Design, id: string) => d.cabinets.find((c) => c.id === id)!;
  const size = (id: string) => { const c = at(design, id); return [c.width, c.height, c.depth, c.placement!.y, c.placement!.z, ...Object.values(fillersOf(design, id))].join("|"); };
  let out = r.design;
  for (const s of new Set(r.moved.map(size))) {
    const same = r.moved.filter((id) => size(id) === s).sort((a, b) => at(design, a).placement!.x - at(design, b).placement!.x);
    const places = same.map((id) => at(r.design, id).placement!.x).sort((a, b) => a - b);
    same.forEach((id, i) => { out = placeCabinet(out, id, places[i]!); });
  }
  return { ...r, design: out };
}

/**
 * `after`, an edit of `before`, without a cabinet newly inside another one: the raised one goes to the closest free
 * place (of two, the one the edit itself placed or added, else the one it left alone). `stuck`: those with no free
 * place. Cabinets that were in the same place before the edit stay so; `before` null: all are moved.
 */
export function keepApart(before: Design | null, after: Design, profile: CompanyProfile): { design: Design; moved: string[]; stuck: Array<[string, string]> } {
  const key = ([a, b]: [string, string]) => [a, b].sort().join("|");
  const known = new Set(before ? cabinetOverlaps(before, profile).map(key) : []);
  const was = new Map(before?.cabinets.map((c) => [c.id, c]));
  const rank = (c: Cabinet) => {
    const old = was.get(c.id);
    if (before && (!old || JSON.stringify(old.placement) !== JSON.stringify(c.placement))) return 0;
    return old && JSON.stringify({ ...old, placement: 0 }) !== JSON.stringify({ ...c, placement: 0 }) ? 2 : 1;
  };
  let design = after;
  const moved: string[] = [];
  const stuck: Array<[string, string]> = [];
  for (;;) {
    const pair = cabinetOverlaps(design, profile).find((p) => !known.has(key(p)));
    if (!pair) return { design, moved, stuck };
    const movable = pair.map((id) => design.cabinets.find((c) => c.id === id)!).filter(isRaised).sort((a, b) => rank(a) - rank(b));
    const go = movable.map((c) => ({ id: c.id, x: freePlace(design, c.id, profile) })).find((m) => m.x !== null);
    // Moved or not, a pair is looked at once.
    known.add(key(pair));
    if (go) {
      design = placeCabinet(design, go.id, go.x!);
      if (!moved.includes(go.id)) moved.push(go.id);
    } else stuck.push(pair);
  }
}
