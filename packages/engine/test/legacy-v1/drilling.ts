// Frozen copy of the engine before design schema v2 (engine 0.3.0), for the migration parity tests. Do not edit.
import type { ResolvedSection } from "./normalize.ts";
import { MachiningSchema, type CompanyProfile, type Machining } from "../../src/profile.ts";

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
 * Heights (above the floor) of the shelf-pin holes of a section with adjustable shelves, one per hole of a row.
 * "shelves": one hole under each shelf as the layout places it (shelves evenly spaced, the pin's top under the
 * shelf). "rows": a full row every `holePitch` mm from `rowMargin` above the section's bottom to `rowMargin` under its top.
 */
export function shelfPinHeights(sec: Pick<ResolvedSection, "z" | "height" | "shelves" | "kind">, shelfThickness: number, profile: Pick<CompanyProfile, "machining" | "construction">): number[] {
  if (sec.kind === "drawers" || sec.shelves <= 0) return [];
  const m = machiningOf(profile).shelfPins;
  if (m.layout === "rows") {
    const pitch = profile.construction.adjustableShelf.holePitch;
    const out: number[] = [];
    for (let z = sec.z + m.rowMargin; z <= sec.z + sec.height - m.rowMargin + 1e-6; z += pitch) out.push(round2(z));
    return out;
  }
  const out: number[] = [];
  for (let k = 0; k < sec.shelves; k++) {
    const mid = sec.z + ((k + 1) * sec.height) / (sec.shelves + 1);
    out.push(round2(mid - shelfThickness / 2 - m.diameter / 2));
  }
  return out;
}

/** Centres of the hinges along a door of `length` mm: first and last at `endDistance` from the ends, the rest evenly between. */
export function hingeCentres(length: number, count: number, endDistance: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [round2(length / 2)];
  const end = Math.min(endDistance, length / 4);
  return Array.from({ length: count }, (_, i) => round2(end + (i * (length - 2 * end)) / (count - 1)));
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
