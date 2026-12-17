import { lookup, parseDesign, parseProfile, resolvedCabinetOf, sampleSwissWorkshop, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { holeTargets, nudgeHole, placeHole } from "./cutouts";

const profile = parseProfile(sampleSwissWorkshop);
const HOLE = { type: "cutout", panel: "back", shape: "round", width: 60 } as const;

/** Two niches one above the other, a hole in each; `back` none takes the cabinet's back away. */
const design = (back?: "none"): Design => parseDesign({
  schemaVersion: 2,
  cabinets: [{
    id: "c1", width: 800, height: 1200, depth: 400, ...(back ? { back: { kind: back } } : {}),
    columns: [{ id: "a", root: { id: "r", split: { along: "height", children: [
      { id: "lo", size: 500, elements: [...(back ? [{ id: "b", type: "back" }] : []), { id: "k", ...HOLE, u: 200, v: 200 }] },
      { id: "up", elements: back ? [] : [{ id: "k", ...HOLE, u: 333, v: 300 }] },
    ] } } }],
  }],
});
const cabinet = (d: Design) => resolvedCabinetOf(d, "c1", profile)!;
const start = (d: Design) => {
  const cab = cabinet(d);
  const hole = holeTargets(cab).holes[0]!;
  const to = (dx: number, dz: number, o: { tolerance?: number; free?: boolean } = {}) => placeHole(cab, hole, hole.x + dx, hole.z + dz, { edge: 30, ...o })!;
  return { cab, hole, to };
};

describe("moving a hole", () => {
  it("goes both ways at once, by whole mm", () => {
    expect(start(design()).to(41.3, -20.2)).toMatchObject({ niche: { nodeId: "lo" }, u: 241, v: 180 });
  });

  it("stays whole inside its niche", () => {
    const p = start(design()).to(-900, -900);
    expect(p).toMatchObject({ niche: { nodeId: "lo" }, u: 30, v: 30 });
  });

  it("goes into the next niche once its centre is past the board", () => {
    const p = start(design()).to(0, 450);
    expect(p.niche.nodeId).toBe("up");
    expect(p.v).toBeGreaterThanOrEqual(30);
  });

  it("is drawn to the middle, the distance to the edge and the other holes, not when free", () => {
    const { to } = start(design());
    const mid = to(0, 0).width / 2;
    expect(to(mid - 200 + 4, 0, { tolerance: 6 }).u).toBeCloseTo(mid, 1);
    expect(to(-137, 0, { tolerance: 6 }).u).toBe(60); // 30 mm from the side to the hole's edge
    expect(to(130, 0, { tolerance: 6 }).u).toBe(333); // in line with the hole above
    expect(to(130, 0, { tolerance: 6, free: true }).u).toBe(330);
  });

  it("stays out of a niche without a back", () => {
    expect(start(design("none")).to(0, 600).niche.nodeId).toBe("lo");
  });

  it("the keys move it too, across a board, and do nothing on something else", () => {
    const d = design();
    const ref = { cabinetId: "c1", columnId: "a", nodeId: "lo", elementId: "k" };
    const one = nudgeHole(d, cabinet(d), ref, 1, 0, profile);
    expect(lookup(one.design, one.ref!).element).toMatchObject({ u: 201, v: 200 });
    const up = nudgeHole(d, cabinet(d), ref, 0, 500, profile);
    expect(up.ref).toMatchObject({ nodeId: "up" });
    expect(up.ref!.elementId).not.toBe("k"); // taken there
    expect(nudgeHole(d, cabinet(d), { ...ref, elementId: "nope" }, 1, 0, profile).ref).toBeUndefined();
  });
});
