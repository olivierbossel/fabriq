import type { Compartment, CutoutElement, Element, SplitAxis } from "./design.ts";
import type { ResolvedNode } from "./normalize.ts";
import { round1 } from "./units.ts";

/**
 * What an edit leaves where it was. Heights inside a compartment are stored from its floor, or not at all (shelves then
 * spread evenly, a rail hangs from the top), so a board that moves would carry along everything beside it. These
 * helpers give the contents new values that keep them in the same place in the cabinet. Only what the moved board, shelf
 * or rail runs into is pushed, and no further than the last free millimetre.
 */

/** Space a clothes rail takes above and below its centre. */
const RAIL_HALF = 15;
/** Thinnest board or pane for collisions (a glass shelf has no board). */
const THIN = 6;
/** A rail without a height hangs this far under the compartment's top (as `normalize` places it). */
const RAIL_DROP = 60;

type Loose = Extract<Element, { type: "shelf" | "pullout_shelf" | "rail" }>;
const isLoose = (e: Element): e is Loose => e.type === "shelf" || e.type === "pullout_shelf" || e.type === "rail";

interface Placed {
  id: string;
  /** Centre above the compartment's floor. */
  at: number;
  half: number;
}

const sizeAlong = (r: ResolvedNode, axis: SplitAxis) => (axis === "height" ? r.height : r.width);

/** The shelves, pull-outs and rails of a compartment from the floor up, where they are now. */
function placedIn(r: ResolvedNode): Placed[] {
  return r.elements
    .flatMap((e): Placed[] => (e.type === "rail" ? [{ id: e.id, at: e.z - r.z, half: RAIL_HALF }]
      : e.type === "shelf" || e.type === "pullout_shelf" ? [{ id: e.id, at: e.z - r.z, half: Math.max(THIN, e.thickness) / 2 }] : []))
    .sort((a, b) => a.at - b.at);
}

/** The least distance between two neighbours: touching, or what it is now when they already overlap. */
const between = (a: Placed, b: Placed) => Math.min(a.half + b.half, b.at - a.at);

/** `elements` with the heights `at`; a rail that already hangs there without one keeps following the top. */
function withHeights(elements: readonly Element[], at: ReadonlyMap<string, number>, height: number): Element[] {
  return elements.map((e) => {
    const v = at.get(e.id);
    if (v === undefined || !isLoose(e)) return e;
    if (e.type === "rail" && e.at === undefined && Math.abs(Math.max(0, height - RAIL_DROP) - v) < 0.05) return e;
    return { ...e, at: round1(v) };
  });
}

/** Which way a hole's `u` or `v` runs along `axis`, if it does. */
function holeKey(e: CutoutElement, axis: SplitAxis): "u" | "v" | null {
  if (axis === "height") return e.panel === "top" || e.panel === "bottom" ? null : "v";
  return e.panel === "left" || e.panel === "right" ? null : "u";
}

/**
 * The part of `r` that `e` belongs to when a board is put at `cut` mm from its floor (or left): true above (or right),
 * false below (or left), null for what has no place of its own (drawers, backs, shelves in a split across the width).
 */
export function isPastCut(e: Element, r: ResolvedNode, axis: SplitAxis, cut: number): boolean | null {
  if (isLoose(e)) {
    const p = placedIn(r).find((x) => x.id === e.id);
    return axis === "height" && p ? p.at > cut : null;
  }
  if (e.type !== "cutout") return null;
  // A hole through the compartment's own back stays with that back.
  if (e.panel === "back" && r.elements.some((x) => x.type === "back")) return null;
  const key = holeKey(e, axis);
  if (key) return e[key] > cut;
  return e.panel === "top" || e.panel === "right";
}

/**
 * `elements` of compartment `r` after its start edge (floor or left) moved by `start` mm and its end edge (top or right)
 * by `end`: in the same place in the cabinet, and pushed by an edge that runs into them.
 */
export function elementsInPlace(elements: readonly Element[], r: ResolvedNode, axis: SplitAxis, start: number, end: number): Element[] {
  const old = sizeAlong(r, axis);
  const size = old - start + end;
  const holes = elements.map((e): Element => {
    const key = e.type === "cutout" ? holeKey(e, axis) : null;
    if (e.type !== "cutout" || !key) return e;
    const half = (key === "v" && e.shape === "rect" ? e.height ?? e.width : e.width) / 2;
    let v = e[key] - start;
    if (start > 0) v = Math.max(v, Math.min(half, e[key]));
    if (end < 0) v = Math.min(v, size - Math.min(half, old - e[key]));
    return { ...e, [key]: round1(v) };
  });
  if (axis === "width") return holes;
  const ids = new Set(elements.map((e) => e.id));
  const list = placedIn(r).filter((p) => ids.has(p.id));
  const at = list.map((p) => p.at - start);
  if (start > 0) {
    list.forEach((p, i) => { at[i] = Math.max(at[i]!, i === 0 ? Math.min(p.half, p.at) : at[i - 1]! + between(list[i - 1]!, p)); });
  }
  if (end < 0) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]!;
      at[i] = Math.min(at[i]!, i === list.length - 1 ? size - Math.min(p.half, old - p.at) : at[i + 1]! - between(p, list[i + 1]!));
    }
  }
  return withHeights(holes, new Map(list.map((p, i) => [p.id, Math.min(size, Math.max(0, at[i]!))])), size);
}

/** Compartment `n` (resolved: `r`) after its edges moved (see `elementsInPlace`), with the boards inside it in place too. */
export function contentsInPlace(n: Compartment, r: ResolvedNode, axis: SplitAxis, start: number, end: number): Compartment {
  if (start === 0 && end === 0) return n;
  if (!n.split || !r.split) return n.elements ? { ...n, elements: elementsInPlace(n.elements, r, axis, start, end) } : n;
  const kids = n.split.children;
  const rk = r.split.children;
  if (n.split.along !== axis) return { ...n, split: { ...n.split, children: kids.map((k, i) => contentsInPlace(k, rk[i]!, axis, start, end)) } };
  // The part beside the moved edge takes the whole difference, so the boards between the parts stay.
  const at = start !== 0 ? 0 : kids.length - 1;
  const onlyShared = kids.every((k, i) => (k.size === undefined) === (i === at));
  const children = kids.map((k, i) => {
    if (i !== at) return k;
    const next = contentsInPlace(k, rk[i]!, axis, start, end);
    return onlyShared ? next : { ...next, size: round1(sizeAlong(rk[i]!, axis) - start + end) };
  });
  return { ...n, split: { ...n.split, children } };
}

/** The smallest size `r` can take when its start or end edge moves in: its contents pushed together, boards in place. */
export function leastSize(r: ResolvedNode, axis: SplitAxis, edge: "start" | "end"): number {
  const size = sizeAlong(r, axis);
  if (r.split) {
    const kids = r.split.children;
    if (r.split.along !== axis) return Math.max(...kids.map((k) => leastSize(k, axis, edge)));
    const k = kids[edge === "start" ? 0 : kids.length - 1]!;
    return size - sizeAlong(k, axis) + leastSize(k, axis, edge);
  }
  const list = axis === "height" ? placedIn(r) : [];
  if (!list.length) return Math.min(1, size);
  const last = list[list.length - 1]!;
  let sum = Math.min(list[0]!.half, list[0]!.at) + Math.min(last.half, size - last.at);
  for (let i = 1; i < list.length; i++) sum += between(list[i - 1]!, list[i]!);
  return Math.min(size, Math.max(1, sum));
}

/** How low and how high element `id` can go in `r` (above its floor), pushing what is in its way. */
export function heightRange(r: ResolvedNode, id: string): { min: number; max: number } {
  const list = placedIn(r);
  const i = list.findIndex((p) => p.id === id);
  let min = 0;
  let max = r.height;
  for (let k = 1; k <= i; k++) min += between(list[k - 1]!, list[k]!);
  for (let k = list.length - 1; k > i && i >= 0; k--) max -= between(list[k - 1]!, list[k]!);
  return { min: Math.min(min, list[i]?.at ?? min), max: Math.max(max, list[i]?.at ?? max) };
}

/** `elements` of `r` with element `id` at `to` mm above its floor: the others stay, or are pushed by it. */
export function elementMoved(elements: readonly Element[], r: ResolvedNode, id: string, to: number): Element[] {
  const list = placedIn(r);
  const i = list.findIndex((p) => p.id === id);
  if (i < 0) return [...elements];
  const range = heightRange(r, id);
  const at = list.map((p) => p.at);
  at[i] = Math.min(range.max, Math.max(range.min, to));
  for (let k = i + 1; k < list.length; k++) at[k] = Math.max(at[k]!, at[k - 1]! + between(list[k - 1]!, list[k]!));
  for (let k = i - 1; k >= 0; k--) at[k] = Math.min(at[k]!, at[k + 1]! - between(list[k]!, list[k + 1]!));
  const next = withHeights(elements, new Map(list.map((p, k) => [p.id, at[k]!])), r.height);
  return next.map((e) => (e.id === id && isLoose(e) ? { ...e, at: round1(at[i]!) } : e));
}

/** `elements` of `r` (some of them) each at the height it has now: for when one of those spread evenly goes away. */
export function elementsPinned(elements: readonly Element[], r: ResolvedNode): Element[] {
  return withHeights(elements, new Map(placedIn(r).map((p) => [p.id, p.at])), r.height);
}
