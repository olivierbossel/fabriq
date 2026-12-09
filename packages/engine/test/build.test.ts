import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  boardUse, computeCost, createBuild, deriveParts, edgeUse, EngineInputError, layoutParts, nestingInput, nestParts, parseProfile, sampleSwissWorkshop,
  type AnyDesignInput,
} from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const design: AnyDesignInput = { schemaVersion: 1, cabinets: [{ id: "c1", width: 1200, height: 900, depth: 450, columns: [
  { sections: [{ kind: "door", door: "double", shelves: 1 }] }, { sections: [{ kind: "drawers", drawers: 3 }] }] }] };
const profile = parseProfile(sampleSwissWorkshop);

describe("createBuild", () => {
  it("has the derivation's parts, hardware and messages, and their layout", () => {
    const b = createBuild(design, sampleSwissWorkshop);
    const d = deriveParts(design, sampleSwissWorkshop);
    expect(b).toMatchObject({ engineVersion: d.engineVersion, profileId: d.profileId, profileVersion: d.profileVersion, manufacturable: d.manufacturable });
    expect(b.cabinets).toEqual(d.cabinets);
    expect(b.parts).toEqual(d.parts);
    expect(b.hardware).toEqual(d.hardware);
    expect(b.messages).toEqual(d.messages);
    expect(b.layout).toEqual(layoutParts(d, profile));
  });

  it("carries no cost and no price", () => {
    const b = createBuild(design, sampleSwissWorkshop) as unknown as Record<string, unknown>;
    for (const k of ["price", "costLines", "totalCost", "market", "channel", "coefficient"]) expect(b).not.toHaveProperty(k);
  });

  it("computes the cutting plan by default, takes it from a resolver, or leaves it out", () => {
    const own = createBuild(design, sampleSwissWorkshop);
    expect(own.nesting).toEqual(nestParts(nestingInput(own.parts, profile)));
    expect(createBuild(design, sampleSwissWorkshop, { nesting: () => null }).nesting).toBeNull();
    expect(createBuild(design, sampleSwissWorkshop, { nesting: (input) => nestParts(input) }).nesting).toEqual(own.nesting);
    // A plan computed for another input is never used.
    expect(createBuild(design, sampleSwissWorkshop, { nesting: (input) => ({ ...nestParts(input), key: "other" }) }).nesting).toBeNull();
    expect(createBuild(design, sampleSwissWorkshop, { nesting: false })).not.toHaveProperty("nesting");
  });

  it("rejects an invalid design with the issues", () => {
    expect(() => createBuild({ schemaVersion: 1, cabinets: [] }, sampleSwissWorkshop)).toThrow(EngineInputError);
  });

  it("is deterministic for any cabinet size", () => {
    fc.assert(fc.property(fc.integer({ min: 300, max: 2400 }), fc.integer({ min: 300, max: 2400 }), fc.integer({ min: 250, max: 700 }), (w, h, dp) => {
      const d: AnyDesignInput = { schemaVersion: 1, cabinets: [{ id: "c1", width: w, height: h, depth: dp, columns: [{ sections: [{ kind: "open", shelves: 2 }] }] }] };
      expect(createBuild(d, sampleSwissWorkshop, { nesting: false })).toEqual(createBuild(JSON.parse(JSON.stringify(d)), sampleSwissWorkshop, { nesting: false }));
    }), { seed: 4207, numRuns: 40 });
  });
});

describe("boardUse and edgeUse", () => {
  it("match the material and edging cost lines of the area estimate", () => {
    const p = parseProfile(profileWith((x) => { x.nesting = { mode: "area" }; }));
    const b = createBuild(design, p, { nesting: false });
    const cost = computeCost(b, p, null);
    const material = cost.lines.filter((l) => l.category === "material");
    expect(boardUse(b, p).map((u) => [u.boardId, u.netM2, u.sheets, u.usage, u.estimated]))
      .toEqual(material.map((l) => [l.key, l.details!.netM2, l.details!.sheets, l.details!.usage, true]));
    const edging = cost.lines.filter((l) => l.category === "edging");
    expect(edgeUse(b.parts, p).map((e) => [e.bandId, e.edges, e.metres])).toEqual(edging.map((l) => [l.key, l.details!.edges, l.quantity]));
  });

  it("take sheets and usage from the cutting plan when there is one", () => {
    const p = parseProfile(profileWith((x) => { x.nesting = { mode: "optimised", minOffcutLength: 600, minOffcutWidth: 300, offcutCredit: 0.5 }; }));
    const b = createBuild(design, p);
    const cost = computeCost(b, p, b.nesting);
    const material = cost.lines.filter((l) => l.category === "material");
    expect(boardUse(b, p).map((u) => [u.boardId, u.sheets, u.usage, u.estimated]))
      .toEqual(material.map((l) => [l.key, l.details!.sheets, l.details!.usage, false]));
  });

  it("count every piece once per board", () => {
    const b = createBuild(design, sampleSwissWorkshop, { nesting: false });
    const pieces = b.parts.filter((x) => x.length > 0 && x.width > 0).reduce((s, x) => s + x.quantity, 0);
    expect(boardUse(b, profile).reduce((s, u) => s + u.pieces, 0)).toBe(pieces);
  });
});
