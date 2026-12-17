import { describe, expect, it } from "vitest";
import { cabinetOverlaps, deriveParts, overlapFixes, parseDesign, parseProfile, sampleSwissWorkshop, type Design } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, height: number, root: object = { front: { kind: "double" } }) => ({ id, width, height, depth: 560, columns: [{ id: "a", root: { id: "r", ...root } }] });
const wall = (id: string, x: number) => ({ ...cab(id, 600, 720), depth: 320, placement: { x, y: 0, z: 1559 } });
const design = (cabinets: object[], trims?: object[]): Design => parseDesign({ schemaVersion: 2, cabinets, ...(trims ? { trims } : {}) } as never);
const at = (d: Design, id: string) => d.cabinets.find((c) => c.id === id)?.placement?.x;

/** Two wall units inside tall ones, the only base unit taken by a third, and an empty tall cabinet. */
const full = (empty: object = {}) => design([cab("t1", 1200, 2279), cab("spare", 1200, 2279, empty), cab("t2", 1200, 2279), cab("low", 600, 870), wall("w1", 2400), wall("w2", 3000), wall("w3", 3600)],
  [{ id: "f", kind: "filler", cabinet: "low", side: "right", width: 120 }]);

describe("ways out of cabinets in the same place", () => {
  it("has none to give when there is nothing to fix, and only a move when a place is free", () => {
    expect(overlapFixes(design([cab("t", 600, 2279), cab("low", 600, 870), wall("w", 600)]), profile)).toEqual([]);
    const fixes = overlapFixes(design([cab("t", 600, 2279), cab("low", 600, 870), wall("w", 0)]), profile);
    expect(fixes.map((f) => f.kind)).toEqual(["move"]);
    expect(at(fixes[0]!.design, "w")).toBe(600);
  });

  it("each one leaves no cabinet inside another and a design that can be built", () => {
    const fixes = overlapFixes(full(), profile, "Base");
    expect(fixes.map((f) => f.kind)).toEqual(["lower", "base", "beside", "remove"]);
    for (const f of fixes) {
      expect(cabinetOverlaps(f.design, profile), f.kind).toEqual([]);
      expect(f.units).toEqual(["w1", "w2"]);
      expect(() => deriveParts(parseDesign(f.design), profile)).not.toThrow();
      expect(at(f.design, "w3"), f.kind).toBe(f.kind === "base" ? 4800 : 3600);
    }
  });

  it("lowers the empty cabinet to the base unit's height, the wall units in the same order", () => {
    const f = overlapFixes(full(), profile)[0]!;
    expect(f).toMatchObject({ kind: "lower", cabinet: "spare", height: 870, shelves: 0 });
    expect([at(f.design, "w1"), at(f.design, "w2")]).toEqual([1200, 1800]);
  });

  it("lowers one with shelves only, without those that no longer fit", () => {
    const f = overlapFixes(full({ elements: [{ id: "s1", type: "shelf", at: 300 }, { id: "s2", type: "shelf", at: 1024 }] }), profile)[0]!;
    expect(f).toMatchObject({ kind: "lower", shelves: 1 });
    expect(f.design.cabinets.find((c) => c.id === "spare")!.columns[0]!.root.elements!.map((e) => e.id)).toEqual(["s1"]);
  });

  it("never lowers a cabinet with a door, drawers or a rail", () => {
    for (const root of [{ front: { kind: "double" } }, { elements: [{ id: "s", type: "rail" }] }]) expect(overlapFixes(full(root), profile).map((f) => f.kind)).toEqual(["base", "beside", "remove"]);
  });

  it("adds a base unit under each, before the filler that closes the furniture", () => {
    const f = overlapFixes(full(), profile, "Base").find((x) => x.kind === "base")!;
    expect(f).toMatchObject({ count: 2, width: 1200 });
    expect(f.design.cabinets.slice(3, 6).map((c) => [c.name, c.width, c.height])).toEqual([["Base 1", 600, 870], ["Base 2", 600, 870], [undefined, 600, 870]]);
    expect([at(f.design, "w1"), at(f.design, "w2")]).toEqual([3600, 4200]);
  });

  it("works without any base unit", () => {
    const fixes = overlapFixes(design([cab("t", 600, 2279), wall("w", 0)]), profile);
    expect(fixes.map((f) => f.kind)).toEqual(["base", "beside", "remove"]);
    expect(at(fixes[1]!.design, "w")).toBe(600);
  });
});
