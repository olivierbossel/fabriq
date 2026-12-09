import { describe, expect, it } from "vitest";
import { designFeatures, designSimilarity, parseProfile, sampleSwissWorkshop, SIMILARITY_WEIGHTS, type AnyDesignInput } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);

const sideboard: AnyDesignInput = {
  schemaVersion: 1,
  cabinets: [{ id: "c1", width: 1800, height: 900, depth: 450, columns: [
    { sections: [{ kind: "door", door: "left", shelves: 1 }] },
    { sections: [{ kind: "drawers", drawers: 4 }] },
    { sections: [{ kind: "door", door: "right", shelves: 1 }] },
  ] }],
};
const wardrobe: AnyDesignInput = {
  schemaVersion: 1,
  cabinets: [{ id: "c1", width: 1000, height: 2200, depth: 600, frontBoardId: "H1145-19", columns: [
    { sections: [{ kind: "door", door: "left", shelves: 4 }] },
    { sections: [{ kind: "drawers", drawers: 3 }, { kind: "door", door: "right", shelves: 2 }] },
  ] }],
};

describe("design features", () => {
  it("counts structure, sizes, front area and boards", () => {
    expect(designFeatures(sideboard)).toEqual({
      cabinets: 1, width: 1800, height: 900, depth: 450, columns: 3, doors: 2, drawers: 4, openSections: 0, shelves: 2,
      frontArea: 1.62, boards: ["carcass:*", "front:*"],
    });
  });

  it("fills in the profile's boards, counts double doors twice and adds cabinet widths", () => {
    const two: AnyDesignInput = { schemaVersion: 1, cabinets: [
      { id: "a", width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "door", door: "double" }, { kind: "open", shelves: 2 }] }] },
      { id: "b", width: 400, height: 2000, depth: 600, frontBoardId: "H1145-19", columns: [{ sections: [{ kind: "open" }] }] },
    ] };
    const f = designFeatures(two, profile);
    expect([f.cabinets, f.width, f.height, f.depth, f.doors, f.openSections, f.shelves]).toEqual([2, 1000, 2000, 600, 2, 2, 2]);
    expect(f.boards).toEqual(["carcass:W1000-19", "front:H1145-19", "front:W1000-19"]);
  });
});

describe("design similarity", () => {
  const f = (d: AnyDesignInput) => designFeatures(d, profile);

  it("is 1 for the same design and symmetric", () => {
    expect(designSimilarity(f(sideboard), f(sideboard))).toEqual({ score: 1, dimensions: 1, structure: 1, boards: 1 });
    expect(designSimilarity(f(sideboard), f(wardrobe))).toEqual(designSimilarity(f(wardrobe), f(sideboard)));
  });

  it("scores dimensions linearly, 0 when 50 % apart", () => {
    const wider = structuredClone(sideboard);
    wider.cabinets[0]!.width = 3600;
    const s = designSimilarity(f(sideboard), f(wider));
    // width 0, height and depth 1
    expect(s.dimensions).toBeCloseTo(2 / 3, 4);
    expect(s.structure).toBe(1);
  });

  it("ranks a slightly bigger sideboard above a wardrobe (pinned values)", () => {
    const bigger = structuredClone(sideboard);
    bigger.cabinets[0]!.width = 2000;
    bigger.cabinets[0]!.columns[1]!.sections[0]!.drawers = 3;
    const near = designSimilarity(f(sideboard), f(bigger));
    const far = designSimilarity(f(sideboard), f(wardrobe));
    expect(near).toEqual({ score: 0.9533, dimensions: 0.9333, structure: 0.9583, boards: 1 });
    expect(far).toEqual({ score: 0.4583, dimensions: 0.2037, structure: 0.7917, boards: 0.3333 });
    expect(near.score).toBeGreaterThan(far.score);
  });

  it("weights sum to 1", () => {
    expect(SIMILARITY_WEIGHTS.dimensions + SIMILARITY_WEIGHTS.structure + SIMILARITY_WEIGHTS.boards).toBeCloseTo(1, 10);
  });
});
