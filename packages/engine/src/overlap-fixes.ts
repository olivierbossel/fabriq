import { removeCabinet } from "./boards.ts";
import type { Cabinet, Compartment, Design } from "./design.ts";
import { nextCabinetId, resolvedCabinetOf, setCabinetSize } from "./edit.ts";
import { cabinetOverlaps, isRaised, placeCabinet, separate } from "./overlaps.ts";
import { baseOf, insertOnFloor } from "./place-cabinet.ts";
import type { CompanyProfile } from "./profile.ts";
import { fillersOf, frontEdges } from "./trims.ts";
import { round1 } from "./units.ts";

/**
 * Ways out when raised cabinets are inside others and their height has no free place left. Each one is tried on the
 * design and offered only when no raised cabinet is inside another one after it.
 */
export type OverlapFix =
  /** They go to a free place. */
  | { kind: "move"; design: Design; units: string[] }
  /** A tall open cabinet, empty or with shelves only, is made as low as the base units, and they go over it. `shelves`: how many no longer fit and go. */
  | { kind: "lower"; design: Design; units: string[]; cabinet: string; height: number; shelves: number }
  /** A base unit is added for each, and they go over those. `width`: what the furniture gains. */
  | { kind: "base"; design: Design; units: string[]; count: number; width: number }
  /** They go to the right of the whole furniture, over a free floor. */
  | { kind: "beside"; design: Design; units: string[] }
  | { kind: "remove"; design: Design; units: string[] };

/** A base unit's height when the furniture has none, the room to leave over it, and the least that makes sense, mm. */
const BASE = { height: 870, gap: 450, least: 300 };
/** One door up to this width, two beyond. */
const ONE_DOOR = 600;

const isEmpty = (n: Compartment): boolean => !n.front && !n.elements?.length && (n.split?.children.every(isEmpty) ?? true);
/** Nothing in it that would suffer from being lower: no front, no drawer, no rail, no hole. */
const isSpare = (c: Cabinet): boolean => c.columns.every(({ root: n }) => isEmpty(n) || (!n.front && !n.split && n.elements!.every((e) => e.type === "shelf" || e.type === "back")));
/** The least clear height over the top shelf of a cabinet made lower, mm. */
const OVER_SHELF = 100;

/** `cabinetId` at `height`, without the shelves placed higher than it has room for now. */
function loweredTo(design: Design, cabinetId: string, height: number, profile: CompanyProfile): { design: Design; shelves: number } {
  const low = setCabinetSize(design, cabinetId, "height", height);
  const r = resolvedCabinetOf(low, cabinetId, profile);
  let shelves = 0;
  const cabinets = low.cabinets.map((c) => (c.id !== cabinetId ? c : { ...c, columns: c.columns.map((col, i) => {
    const { elements, ...root } = col.root;
    const kept = elements?.filter((e) => e.type !== "shelf" || e.at === undefined || e.at <= (r?.columns[i]?.root.height ?? 0) - OVER_SHELF);
    if (!elements || kept!.length === elements.length) return col;
    shelves += elements.length - kept!.length;
    return { ...col, root: kept!.length ? { ...root, elements: kept! } : root };
  }) }));
  return { design: { ...low, cabinets }, shelves };
}

/** The fixes for the cabinets in the same place, the gentlest first. `baseName` names the base units added. */
export function overlapFixes(design: Design, profile: CompanyProfile, baseName?: string): OverlapFix[] {
  const cab = (d: Design, id: string) => d.cabinets.find((c) => c.id === id)!;
  const clean = (d: Design) => cabinetOverlaps(d, profile).every(([a]) => !isRaised(cab(d, a)));
  if (clean(design)) return [];
  const apart = separate(design, profile);
  if (clean(apart.design)) return [{ kind: "move", design: apart.design, units: apart.moved }];

  // The ones without a place, each once: taking them out leaves nothing inside anything.
  const units: string[] = [];
  for (const [a, b] of apart.stuck) if (!units.includes(a) && !units.includes(b) && isRaised(cab(design, a))) units.push(a);
  if (!units.length) return [];
  units.sort((a, b) => cab(design, a).placement!.x - cab(design, b).placement!.x);

  const out: OverlapFix[] = [];
  const under = Math.min(...units.map((id) => cab(design, id).placement!.z!));
  const floor = design.cabinets.filter((c) => !(c.placement?.z ?? 0) && !c.placement?.rotation);
  const lows = floor.filter((c) => c.height <= under);
  const low = lows[lows.length - 1];
  const height = low?.height ?? Math.min(BASE.height, under - BASE.gap);

  if (height >= BASE.least) {
    const lowered = floor.filter((c) => c.height > under && isSpare(c)).map((c) => {
      const l = loweredTo(design, c.id, height, profile);
      return { c, shelves: l.shelves, design: separate(l.design, profile).design };
    }).filter((r) => clean(r.design)).sort((a, b) => a.shelves - b.shelves)[0];
    if (lowered) out.push({ kind: "lower", design: lowered.design, units, cabinet: lowered.c.id, height, shelves: lowered.shelves });
    const based = withBases(design, units, low ?? floor[floor.length - 1], low, height, baseName, profile).find(clean);
    if (based) out.push({ kind: "base", design: based, units, count: units.length, width: units.reduce((n, id) => n + cab(design, id).width, 0) });
  }

  const edges = frontEdges(apart.design);
  let x = Math.max(...edges.map((e) => e.right));
  let beside = apart.design;
  for (const id of units) {
    const f = fillersOf(design, id);
    beside = placeCabinet(beside, id, round1(x + f.left));
    x += f.left + cab(design, id).width + f.right;
  }
  if (clean(beside)) out.push({ kind: "beside", design: beside, units });

  let without: Design | undefined = apart.design;
  for (const id of units) without = without && removeCabinet(without, id, profile)?.design;
  if (without && clean(without)) out.push({ kind: "remove", design: without, units });
  return out;
}

/** The design with a base unit for each of `units` beside `next`, like `low`, on either side (the better one first). */
function withBases(design: Design, units: string[], next: Cabinet | undefined, low: Cabinet | undefined, height: number, name: string | undefined, profile: CompanyProfile): Design[] {
  if (!next) return [];
  // A filler closes the right end of the furniture: the new ones go before it.
  const closed = (design.trims ?? []).some((t) => t.kind === "filler" && t.side === "right");
  return (low && closed ? ["left", "right"] as const : ["right", "left"] as const).map((side) => {
    let d = design;
    let beside = next.id;
    units.forEach((unit, i) => {
      const width = design.cabinets.find((c) => c.id === unit)!.width;
      const id = nextCabinetId(d);
      const base: Cabinet = {
        id, ...(name ? { name: units.length > 1 ? `${name} ${i + 1}` : name } : {}), width, height, depth: next.depth,
        ...(next.base ? { base: baseOf(next) } : {}),
        columns: [{ id: "col0", root: { id: "root", front: { kind: width > ONE_DOOR ? "double" : "hinged_left" }, elements: [{ id: "shelf0", type: "shelf" }] } }],
      };
      d = insertOnFloor(d, beside, side === "left" && i === 0 ? "left" : "right", base).design;
      beside = id;
    });
    return separate(d, profile).design;
  });
}
