import { createBuild, parseProfile, sampleSwissWorkshop, setTurned, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { followRules, kindInCabinet, pieceEdgeState, setPieceEdge } from "./piece-edges";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: Design) => createBuild(d, profile);
const id = sampleDesign.cabinets[0]!.id;
const side = { source: `${id}/sideL`, role: "side" as const };

describe("edges of a piece in the editor", () => {
  it("shows the rules' edges until the piece has its own", () => {
    const s = pieceEdgeState(sampleDesign, profile, build(sampleDesign), [side])!;
    expect(s).toEqual({ own: false, choices: { length1: "carcass", length2: "none", width1: "none", width2: "none" } });
  });

  it("bands one more edge, keeping the others, and follows the rules again", () => {
    const d = setPieceEdge(sampleDesign, profile, build(sampleDesign), [side], "length2", "front");
    const s = pieceEdgeState(d, profile, build(d), [side])!;
    expect(s).toEqual({ own: true, choices: { length1: "carcass", length2: "front", width1: "none", width2: "none" } });
    expect(followRules(d, [side])).toEqual(sampleDesign);
  });

  it("reads the edges in the piece's own frame when its grain is turned", () => {
    const turned = setTurned(sampleDesign, [side], true);
    expect(pieceEdgeState(turned, profile, build(turned), [side])!.choices.length1).toBe("carcass");
  });

  it("finds every piece of the same kind in the cabinet", () => {
    const sides = kindInCabinet(build(sampleDesign), side);
    expect(sides.map((p) => p.source).sort()).toEqual([`${id}/sideL`, `${id}/sideR`]);
  });
});
