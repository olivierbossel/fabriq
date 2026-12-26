import { cabinetYs } from "./depth-position.ts";
import { columnRuns } from "./carcass.ts";
import type { Cabinet, Design } from "./design.ts";
import { resolvedCabinetOf } from "./edit.ts";
import { turnedBox } from "./layout.ts";
import type { CompanyProfile } from "./profile.ts";
import { slopeOf, topAt } from "./slope.ts";
import { fillersOf, frontEdges } from "./trims.ts";
import { round1 } from "./units.ts";
import { wallUnitsFollow } from "./wall-units-follow.ts";

/**
 * Cabinets in the same place. Floor cabinets stand side by side, so only a cabinet with a place of its own (a wall
 * unit, a unit standing on others, one placed in the room) can end up inside another one. Such a design cannot be built.
 */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

/** Boxes may go this far into each other and still count as side by side, mm (rounding, a side drawn a little off). */
const TOUCH = 5;

/** A cabinet hung on the wall or standing on others, and not turned: it can be moved along the wall. */
export const isRaised = (c: Pick<Cabinet, "placement">): boolean => (c.placement?.z ?? 0) > 0 && !c.placement?.rotation;

/** Whether two boxes share more than a touch along one axis. */
export const crossing = (p: Box, q: Box, a: "x" | "y" | "z"): boolean => Math.min(p[`${a}1`], q[`${a}1`]) - Math.max(p[`${a}0`], q[`${a}0`]) > TOUCH;

const meet = (a: readonly Box[], b: readonly Box[]) => a.some((p) => b.some((q) => crossing(p, q, "x") && crossing(p, q, "y") && crossing(p, q, "z")));

/** The space each cabinet takes: one box, or one per run of columns of the same size (a unit may stand on a low column). */
export function boxesOf(design: Design, profile: CompanyProfile): Map<string, Box[]> {
  const edges = frontEdges(design);
  const ys = cabinetYs(design);
  return new Map(design.cabinets.map((c, k) => {
    const x = edges[k]!.left + fillersOf(design, c.id).left;
    const y = ys.get(c.id) ?? 0;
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

/**
 * `design` with every raised cabinet that is inside another one moved to the closest free place, where there is one.
 * `stuck`: the pairs left in the same place.
 */
export function separate(design: Design, profile: CompanyProfile): { design: Design; moved: string[]; stuck: Array<[string, string]> } {
  const r = toFreePlaces(design, profile);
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

function toFreePlaces(design: Design, profile: CompanyProfile): { design: Design; moved: string[]; stuck: Array<[string, string]> } {
  const seen = new Set<string>();
  const moved: string[] = [];
  const stuck: Array<[string, string]> = [];
  for (;;) {
    const pair = cabinetOverlaps(design, profile).find((p) => !seen.has(pairKey(p)));
    if (!pair) return { design, moved, stuck };
    // Moved or not, a pair is looked at once.
    seen.add(pairKey(pair));
    const go = pair.map((id) => ({ id, x: freePlace(design, id, profile) })).find((m) => m.x !== null);
    if (go) {
      design = placeCabinet(design, go.id, go.x!);
      if (!moved.includes(go.id)) moved.push(go.id);
    } else stuck.push(pair);
  }
}

const pairKey = ([a, b]: readonly [string, string]) => [a, b].sort().join("|");

/** `design` with a cabinet that has a place of its own put past the right end of all the others, at its height. */
export function atEnd(design: Design, cabinetId: string, profile: CompanyProfile): Design {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab?.placement) return design;
  const boxes = boxesOf(design, profile);
  const end = Math.max(...[...boxes].filter(([id]) => id !== cabinetId).map(([id, b]) => Math.max(...b.map((r) => r.x1)) + fillersOf(design, id).right));
  // A turned one stands on either side of its corner.
  const start = Math.min(...boxes.get(cabinetId)!.map((r) => r.x0)) - cab.placement.x;
  return placeCabinet(design, cabinetId, round1(end + fillersOf(design, cabinetId).left - start));
}

/**
 * Two floor cabinets in the same place: the right one goes just past the left one, and those with a place of their own
 * after it as far, with the wall units over them. Null when the right one only follows the row.
 */
function pushed(design: Design, pair: readonly [string, string], profile: CompanyProfile): Design | null {
  const boxes = boxesOf(design, profile);
  const x0 = (id: string) => Math.min(...boxes.get(id)!.map((b) => b.x0));
  const cab = (id: string) => design.cabinets.find((c) => c.id === id)!;
  if (pair.some((id) => (cab(id).placement?.z ?? 0) > 0)) return null;
  // Side by side on the left line: the one with a place of its own goes.
  const [left, right] = [...pair].sort((a, b) => (Math.abs(x0(a) - x0(b)) < 1 ? Number(!!cab(a).placement) - Number(!!cab(b).placement) : x0(a) - x0(b))) as [string, string];
  if (!cab(right).placement) return null;
  const from = x0(right);
  const by = Math.max(...boxes.get(left)!.map((b) => b.x1)) + fillersOf(design, left).right + fillersOf(design, right).left - from;
  const next = { ...design, cabinets: design.cabinets.map((c) => (c.id !== left && c.placement && !c.placement.z && x0(c.id) >= from - 1
    ? { ...c, placement: { ...c.placement, x: round1(c.placement.x + by) } } : c)) };
  return wallUnitsFollow(design, next);
}

/**
 * `after`, an edit of `before`, without two cabinets newly in the same place. A raised one goes to the closest free place
 * (of two, the one the edit itself placed or added, else the one it left alone); a floor one is pushed along; what has no
 * place left goes past the right end (`ended`). Cabinets that were in the same place before the edit stay so; `before`
 * null: none is left.
 */
export function keepApart(before: Design | null, after: Design, profile: CompanyProfile): { design: Design; moved: string[]; ended: string[] } {
  const known = new Set(before ? cabinetOverlaps(before, profile).map(pairKey) : []);
  const was = new Map(before?.cabinets.map((c) => [c.id, c]));
  const rank = (c: Cabinet) => {
    const old = was.get(c.id);
    if (before && (!old || JSON.stringify(old.placement) !== JSON.stringify(c.placement))) return 0;
    return old && JSON.stringify({ ...old, placement: 0 }) !== JSON.stringify({ ...c, placement: 0 }) ? 2 : 1;
  };
  let design = after;
  const moved = new Set<string>();
  const ended = new Set<string>();
  // Pushing one can put another in the way: past this many steps, they go to the end one after the other, which ends.
  const gentle = design.cabinets.length * 4;
  for (let step = 0; step < gentle + design.cabinets.length * 2; step++) {
    const pair = cabinetOverlaps(design, profile).find((p) => !known.has(pairKey(p)));
    if (!pair) break;
    const cabs = pair.map((id) => design.cabinets.find((c) => c.id === id)!).sort((a, b) => rank(a) - rank(b));
    if (step < gentle) {
      const go = cabs.filter((c) => isRaised(c) && !ended.has(c.id)).map((c) => ({ id: c.id, x: freePlace(design, c.id, profile) })).find((m) => m.x !== null);
      if (go) {
        design = placeCabinet(design, go.id, go.x!);
        moved.add(go.id);
        continue;
      }
      const push = pushed(design, pair, profile);
      if (push) {
        design = push;
        continue;
      }
    }
    const last = cabs.find((c) => (c.placement?.z ?? 0) > 0) ?? cabs.find((c) => c.placement);
    if (!last) break; // two in the row: they stand side by side
    design = atEnd(design, last.id, profile);
    moved.delete(last.id);
    ended.add(last.id);
  }
  return { design, moved: [...moved], ended: [...ended] };
}
