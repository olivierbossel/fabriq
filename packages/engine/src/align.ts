import type { Compartment, Design, HandleRef } from "./design.ts";
import { resolvedCabinetOf, updateNode } from "./edit.ts";
import { resolvedNodes } from "./normalize.ts";
import type { CompanyProfile } from "./profile.ts";

/** How far a raised cabinet's side may be from a floor cabinet's side and still be taken as standing over it, mm. */
export const SIDE_TOLERANCE = 100;

/**
 * Raised cabinets moved sideways onto the floor cabinets under them: a wall unit or a unit standing on others whose
 * left side (or else right side) is within `SIDE_TOLERANCE` of a floor cabinet's side is put exactly over it, so their
 * sides and fillers line up from the floor to the top. The floor cabinets stand side by side in design order, as the
 * layout puts them.
 */
function alignSides(design: Design): Design {
  const edges: number[] = [];
  let cursor = 0;
  for (const c of design.cabinets) {
    if ((c.placement?.z ?? 0) > 0) continue;
    const x = c.placement ? c.placement.x : cursor + (c.fillers?.left ?? 0);
    if (!c.placement || (c.placement.rotation ?? 0) === 0) cursor = x + c.width + (c.fillers?.right ?? 0);
    edges.push(x, x + c.width);
  }
  const near = (v: number) => edges.reduce<number | null>((best, e) => (Math.abs(e - v) <= SIDE_TOLERANCE && (best === null || Math.abs(e - v) < Math.abs(best - v)) ? e : best), null);
  let changed = false;
  const cabinets = design.cabinets.map((c) => {
    const p = c.placement;
    if (!p || !(p.z ?? 0) || (p.rotation ?? 0) !== 0) return c;
    const left = near(p.x);
    const right = left === null ? near(p.x + c.width) : null;
    const x = left ?? (right === null ? null : right - c.width);
    if (x === null || Math.abs(x - p.x) < 0.05) return c;
    changed = true;
    return { ...c, placement: { ...p, x: Math.round(x * 10) / 10 } };
  });
  return changed ? { ...design, cabinets } : design;
}

/** How far a split may be from a wall unit's underside and still be taken as lining up with it, mm. */
export const ALIGN_TOLERANCE = 150;

/**
 * Splits of floor cabinets lined up with the underside of the raised cabinets (wall units), as a kitchen is built: the
 * fixed shelf under the top section of a tall unit sits at the height where the wall units start, so their fronts
 * line up. A split within `ALIGN_TOLERANCE` of a wall unit's underside, with one section above it, is moved there: the
 * section above gets the exact clear height, and the section just under it gives up a size it fixed, when every
 * section under the split has one (so the sizes still add up). Other splits and cabinets stay as they are. Raised
 * cabinets are first put over the floor cabinets' sides they nearly meet (`alignSides`).
 *
 * Drawing intake applies it to every reading: a model reads that the lines meet, but cannot know the workshop's plinth
 * and boards, so the sizes it writes rarely add up to the exact height.
 */
export function alignToRaised(design: Design, profile: CompanyProfile): Design {
  const lines = [...new Set(design.cabinets.map((c) => c.placement?.z ?? 0).filter((z) => z > 0))];
  if (!lines.length) return design;
  const sides = alignSides(design);
  let changed = sides !== design;
  design = sides;
  const cabinets = design.cabinets.map((cab) => {
    if ((cab.placement?.z ?? 0) > 0) return cab;
    const resolved = resolvedCabinetOf(design, cab.id, profile);
    if (!resolved) return cab;
    let columns = cab.columns;
    cab.columns.forEach((col, j) => {
      const root = resolved.columns[j]?.root;
      const kids = root?.split?.along === "height" && !root.front ? root.split.children : null;
      const given = col.root.split?.along === "height" ? col.root.split.children : null;
      if (!root || !kids || !given || kids.length < 2 || kids.length !== given.length) return;
      // The boundary under the top section: the top of the section under it.
      const under = kids[kids.length - 2]!;
      const at = under.z + under.height;
      const line = lines.reduce((best, z) => (Math.abs(z - at) < Math.abs(best - at) ? z : best));
      const off = Math.abs(line - at);
      if (off < 0.5 || off > ALIGN_TOLERANCE || line <= root.z || line >= root.z + root.height) return;
      const top = Math.round((root.z + root.height - line - root.split!.thickness) * 10) / 10;
      if (top <= 0) return;
      const children: Compartment[] = given.map((k, i) => (i === given.length - 1 ? { ...k, size: top } : k));
      if (children.slice(0, -1).every((k) => k.size !== undefined)) {
        const { size: _drop, ...free } = children[children.length - 2]!;
        children[children.length - 2] = free;
      }
      columns = columns.map((c, i) => (i === j ? { ...c, root: { ...c.root, split: { ...c.root.split!, children } } } : c));
      changed = true;
    });
    return columns === cab.columns ? cab : { ...cab, columns };
  });
  return changed ? { ...design, cabinets } : design;
}

/** A door whose bottom edge is at least this high is reached from below: its handle goes near the bottom, mm. */
export const HIGH_DOOR = 1400;
/** A door whose top edge is at most this high is reached from above: its handle goes near the top, mm. */
export const LOW_DOOR = 1000;

/**
 * Handle positions as the workshop fits them when the drawing does not say: a hinged door high up (a wall unit, the
 * top of a tall unit) gets its handle near its bottom edge, a door of a base unit near its top edge. Doors in between,
 * flaps, drawers and handles whose position is given stay as they are. The position is written on the door's front,
 * with the handle it already resolves to.
 */
export function handleDefaults(design: Design, profile: CompanyProfile): Design {
  let out = design;
  for (const cab of design.cabinets) {
    const resolved = resolvedCabinetOf(design, cab.id, profile);
    if (!resolved) continue;
    const z0 = cab.placement?.z ?? 0;
    for (const col of resolved.columns) {
      for (const n of resolvedNodes(col.root)) {
        const f = n.front;
        if (!f || !["hinged_left", "hinged_right", "double"].includes(f.kind)) continue;
        const h = f.handle;
        if (h.kind !== "model" || h.position) continue;
        const bottom = z0 + f.z;
        const position = bottom >= HIGH_DOOR ? "bottom" : bottom + f.height <= LOW_DOOR ? "top" : null;
        if (!position) continue;
        const node = findCompartment(cab.columns.find((c) => c.id === col.id)?.root, n.id);
        if (!node?.front) continue;
        const handle: HandleRef = { kind: "model", position };
        if (h.hardwareId && h.hardwareId !== profile.construction.handleId) handle.hardwareId = h.hardwareId;
        if (h.orientation) handle.orientation = h.orientation;
        if (h.style) handle.style = h.style;
        if (h.finish) handle.finish = h.finish;
        out = updateNode(out, { cabinetId: cab.id, columnId: col.id, nodeId: n.id }, { front: { ...node.front, handle } });
      }
    }
  }
  return out;
}

function findCompartment(n: Compartment | undefined, id: string): Compartment | undefined {
  if (!n) return undefined;
  if (n.id === id) return n;
  for (const k of n.split?.children ?? []) {
    const hit = findCompartment(k, id);
    if (hit) return hit;
  }
  return undefined;
}

/** A cabinet's extent in the front view, fillers included, and its top line (mm from the floor). */
export interface FrontEdge { left: number; right: number; top: number; turned: boolean }

/**
 * The cabinets a fascia on cabinet `i` with `span` covers: `i`, then each next cabinet to its right that touches the
 * last one (its left edge on the last one's right edge) and shares its top line, `span` in all at most. A run follows
 * the top line, whatever the design order (floor units come before wall units there).
 */
export function fasciaRun(edges: readonly FrontEdge[], i: number, span: number): number[] {
  const run = [i];
  const at = edges[i]!;
  while (run.length < span) {
    const last = edges[run[run.length - 1]!]!;
    const k = edges.findIndex((e, j) => !run.includes(j) && !e.turned && Math.abs(e.top - at.top) < 1 && Math.abs(e.left - last.right) < 1);
    if (k < 0) break;
    run.push(k);
  }
  return run;
}

/** The front edges of a design's cabinets where the layout puts them (side by side in design order, or where placed). */
export function frontEdges(design: Pick<Design, "cabinets">): FrontEdge[] {
  let cursor = 0;
  return design.cabinets.map((c) => {
    const z = c.placement?.z ?? 0;
    const x = c.placement ? c.placement.x : cursor + (c.fillers?.left ?? 0);
    if (!c.placement || ((c.placement.rotation ?? 0) === 0 && !z)) cursor = x + c.width + (c.fillers?.right ?? 0);
    return { left: x - (c.fillers?.left ?? 0), right: x + c.width + (c.fillers?.right ?? 0), top: z + c.height, turned: !!c.placement?.rotation };
  });
}

/**
 * Fascias drawn as one band over several cabinets become ONE board: along a top line, cabinets side by side with a
 * fascia of the same height and no span of their own give theirs to the leftmost, with `span` their count. A fascia
 * is one board across the run in the workshop, not a piece per cabinet.
 *
 * Drawing intake applies it to every reading: a model gives the band on each cabinet it sits on.
 */
export function mergeFascias(design: Design): Design {
  const edges = frontEdges(design);
  const free = (j: number) => !!design.cabinets[j]!.fascia && design.cabinets[j]!.fascia!.span === undefined && !edges[j]!.turned;
  const taken = new Set<number>();
  const cabinets = design.cabinets.map((c) => ({ ...c }));
  let changed = false;
  // From the left: a cabinet with a fascia and no neighbour on its left with one starts a run.
  const order = design.cabinets.map((_, j) => j).filter(free).sort((a, b) => edges[a]!.left - edges[b]!.left);
  for (const i of order) {
    if (taken.has(i)) continue;
    const h = design.cabinets[i]!.fascia!.height;
    const run = [i];
    for (;;) {
      const last = edges[run[run.length - 1]!]!;
      const k = order.find((j) => !taken.has(j) && !run.includes(j) && Math.abs(edges[j]!.top - edges[i]!.top) < 1
        && Math.abs(edges[j]!.left - last.right) < 1 && Math.abs(design.cabinets[j]!.fascia!.height - h) < 1);
      if (k === undefined) break;
      run.push(k);
    }
    run.forEach((j) => taken.add(j));
    if (run.length < 2) continue;
    changed = true;
    cabinets[i]!.fascia = { ...cabinets[i]!.fascia!, span: run.length };
    for (const j of run.slice(1)) delete cabinets[j]!.fascia;
  }
  return changed ? { ...design, cabinets } : design;
}
