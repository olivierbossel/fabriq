import { MachiningSchema, type CompanyProfile, type Machining } from "./profile.ts";

/**
 * Drilling rules shared by the operation counts (derive.ts) and the placed operations (machining.ts), so that both
 * apply the same data. Lengths in mm.
 */

/** The machining settings of a profile, with the defaults of profiles stored before they existed. */
export function machiningOf(profile: Pick<CompanyProfile, "machining">): Machining {
  return profile.machining ?? MachiningSchema.parse({});
}

/** Bores per connector: on the part whose face takes the bolt, and on the part whose end carries the cam. */
export function connectorBores(m: Machining): { face: number; end: number } {
  return { face: 1 + m.connectors.dowels, end: 2 + m.connectors.dowels };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Heights (above the floor) of the shelf-pin holes of an opening with adjustable shelves, one per hole of a row.
 * `shelves`: the adjustable shelves of the opening, each with the height of its centre and its thickness.
 * "shelves" layout: one hole under each shelf (the pin's top under the shelf). "rows": a full row every `holePitch` mm
 * from `rowMargin` above the opening's bottom to `rowMargin` under its top.
 */
export function shelfPinHeights(opening: { z: number; height: number; shelves: ReadonlyArray<{ z: number; thickness: number }> }, profile: Pick<CompanyProfile, "machining" | "construction">): number[] {
  if (opening.shelves.length === 0) return [];
  const m = machiningOf(profile).shelfPins;
  if (m.layout === "rows") {
    const pitch = profile.construction.adjustableShelf.holePitch;
    const out: number[] = [];
    for (let z = opening.z + m.rowMargin; z <= opening.z + opening.height - m.rowMargin + 1e-6; z += pitch) out.push(round2(z));
    return out;
  }
  return opening.shelves.map((s) => round2(s.z - s.thickness / 2 - m.diameter / 2));
}

/** Centres of the hinges along a door of `length` mm: first and last at `endDistance` from the ends, the rest evenly between. */
export function hingeCentres(length: number, count: number, endDistance: number, clear: { start: number; end: number } = { start: 0, end: 0 }): number[] {
  if (count <= 0) return [];
  // Past a rounded corner, the hinges keep to the straight part of the edge, as on a door of that length.
  const flat = Math.max(0, length - clear.start - clear.end);
  if (count === 1) return [round2(clear.start + flat / 2)];
  const end = Math.min(endDistance, flat / 4);
  return Array.from({ length: count }, (_, i) => round2(clear.start + end + (i * (flat - 2 * end)) / (count - 1)));
}

/**
 * Connectors along a joint of `length` mm: `count` connectors, the first and last at the profile's edge distance
 * (less on short joints), and for each one the offsets of its dowels, towards the middle of the joint.
 */
export function connectorStations(length: number, count: number, m: Machining): Array<{ at: number; dowels: number[] }> {
  if (count <= 0 || length <= 0) return [];
  const c = m.connectors;
  // Holes keep their full circle on the joint: the cam housing and the dowels stay a radius away from its ends.
  const edge = Math.max(c.camDiameter, c.dowelDiameter) / 2;
  const inset = count === 1 ? length / 2 : Math.min(c.edgeDistance, Math.max(edge, length / (2 * count)));
  const gap = count === 1 ? length / 2 : (length - 2 * inset) / (count - 1);
  let d = Math.min(c.dowelSpacing, gap / 3);
  if (c.dowels === 2) d = Math.max(0, Math.min(d, inset - c.dowelDiameter / 2));
  return Array.from({ length: count }, (_, i) => {
    const at = count === 1 ? length / 2 : inset + i * gap;
    const inward = at < length / 2 - 1e-9 ? 1 : at > length / 2 + 1e-9 ? -1 : 1;
    const dowels = c.dowels === 0 ? [] : c.dowels === 1 ? [inward * d] : [-d, d];
    return { at, dowels };
  });
}
