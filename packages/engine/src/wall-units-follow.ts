import type { Cabinet, Design } from "./design.ts";
import { fillersOf, frontEdges } from "./trims.ts";
import { round1 } from "./units.ts";

/** A cabinet hung on the wall or standing on another one: it has a position of its own, above the floor. */
const raised = (c: Cabinet): boolean => (c.placement?.z ?? 0) > 0 && !c.placement?.rotation;

/**
 * `after`, an edit of `before`, with the raised cabinets moved along with the floor cabinets they are over. Floor
 * cabinets stand side by side, so one added, removed, or given another width or a filler moves those after it; a raised
 * cabinet has a fixed position and would stay behind, inside the next tall unit. It moves by as much as the floor cabinet
 * under its left edge (past the last one: as much as that one). One that the edit itself placed stays there.
 *
 * Nothing moves when raised cabinets would then overlap (the cabinet under one of them was removed or got narrower).
 */
export function wallUnitsFollow(before: Design, after: Design): Design {
  if (before === after || !after.cabinets.some(raised)) return after;
  const places = (d: Design) => {
    const edges = frontEdges(d);
    return new Map(d.cabinets.map((c, k) => [c.id, { c, left: edges[k]!.left, right: edges[k]!.right, x: edges[k]!.left + fillersOf(d, c.id).left }]));
  };
  const [was, is] = [places(before), places(after)];
  const floor = [...was.values()].filter(({ c }) => !(c.placement?.z ?? 0) && !c.placement?.rotation).sort((a, b) => a.left - b.left);
  const moves = new Map<string, number>();
  for (const c of after.cabinets) {
    const old = was.get(c.id);
    if (!raised(c) || !old || JSON.stringify(old.c.placement) !== JSON.stringify(c.placement)) continue;
    const under = [...floor].reverse().find((f) => f.left <= old.x + 1);
    const now = under && is.get(under.c.id);
    const by = now ? round1(now.x - under.x) : 0;
    if (by) moves.set(c.id, by);
  }
  if (!moves.size) return after;
  const next: Design = { ...after, cabinets: after.cabinets.map((c) => (moves.has(c.id) ? { ...c, placement: { ...c.placement!, x: round1(c.placement!.x + moves.get(c.id)!) } } : c)) };
  return overlaps(next) > overlaps(after) ? after : next;
}

/** How many pairs of raised cabinets are in the same place. */
function overlaps(d: Design): number {
  const list = d.cabinets.filter(raised).map((c) => ({ x0: c.placement!.x, x1: c.placement!.x + c.width, z0: c.placement!.z!, z1: c.placement!.z! + c.height }));
  return list.reduce((n, a, i) => n + list.slice(i + 1).filter((b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1).length, 0);
}
