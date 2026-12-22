import { describe, expect, it } from "vitest";
import {
  BUILT_IN_EDGING, carryPieces, deriveParts, downgradeDesign, edgeUse, mirrorCabinet, parseDesign, parseProfile, pieceEdges, profileReferenceIssues, prunePieces,
  sampleSwissWorkshop, setPieceEdges, setTurned, withoutPieces, type CompanyProfile, type Design, type PartLine,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const CE = profile.construction.carcassEdgeId;
const FE = profile.construction.frontEdgeId;
const withRules = (edging: CompanyProfile["construction"]["edging"]): CompanyProfile => ({ ...profile, construction: { ...profile.construction, edging } });

/** One cabinet: a door over two adjustable shelves, a top on the sides sticking out on the left. */
const design = (more: object = {}): Design => parseDesign({
  schemaVersion: 2,
  cabinets: [{
    id: "c", width: 600, height: 870, depth: 560, top: { kind: "board", overhang: { left: 20 } },
    columns: [{ id: "col0", root: { id: "sec0", elements: [{ id: "s0", type: "shelf" }], front: { kind: "hinged_left" } } }],
    ...more,
  }],
});
const parts = (d: Design, p = profile) => deriveParts(d, p).parts;
const of = (list: PartLine[], source: string, role?: string) => list.find((x) => x.sources.includes(source) && (!role || x.role === role))!;

describe("edging rules", () => {
  it("are the built-in ones when the workshop says nothing", () => {
    const list = parts(design());
    expect(of(list, "c/sideL").edges).toEqual({ length1: CE, length2: null, width1: null, width2: null });
    expect(of(list, "c/col0/sec0/door").edges).toEqual({ length1: FE, length2: FE, width1: FE, width2: FE });
    // The top on the sides: its overhanging left end too.
    expect(of(list, "c/top").edges).toEqual({ length1: CE, length2: null, width1: CE, width2: null });
    expect(of(list, "c/col0/back", "back")?.edges ?? { length1: null }).toMatchObject({ length1: null });
    expect(BUILT_IN_EDGING.drawer_bottom.length1).toBe("none");
  });

  it("follow the workshop's rule for one kind, and only that kind", () => {
    const p = withRules({ adjustable_shelf: { length2: "carcass", width1: { band: FE }, width2: "front" } });
    const before = parts(design());
    const after = parts(design(), p);
    const shelf = after.find((x) => x.role === "adjustable_shelf")!;
    expect(shelf.edges).toEqual({ length1: CE, length2: CE, width1: FE, width2: FE });
    for (const x of after.filter((x) => x.role !== "adjustable_shelf")) expect(x.edges).toEqual(before.find((y) => y.id === x.id)!.edges);
  });

  it("'carcass' and 'front' follow the bands chosen for them", () => {
    const p = withRules({ side: { width1: "front" } });
    const swapped = { ...p, construction: { ...p.construction, carcassEdgeId: FE, frontEdgeId: CE } };
    expect(of(parts(design(), swapped), "c/sideL").edges).toMatchObject({ length1: FE, width1: CE });
  });

  it("keep the automatic edges: the back of a double-sided cabinet, the overhang of a top", () => {
    const p = withRules({ side: { length1: "none" }, top: { length1: "none" } });
    const list = parts(design({ doubleSided: true }), p);
    expect(of(list, "c/sideL").edges).toMatchObject({ length1: null, length2: CE });
    expect(of(list, "c/top").edges).toMatchObject({ length1: null, width1: CE });
  });

  it("an unknown band is said", () => {
    const issues = profileReferenceIssues(withRules({ door: { length1: { band: "nope" } } }));
    expect(issues).toContainEqual(expect.objectContaining({ code: "unknown_edge_band", path: "construction.edging.door.length1" }));
  });

  it("count in the metres of band", () => {
    const metres = (p: CompanyProfile) => edgeUse(parts(design(), p), p).find((e) => e.bandId === CE)?.metres ?? 0;
    expect(metres(withRules({ adjustable_shelf: { length2: "carcass" } }))).toBeGreaterThan(metres(profile));
  });
});

describe("edges of one piece", () => {
  const side = { source: "c/sideL", role: "side" as const };

  it("win over the rule, edge by edge, and go back to it", () => {
    const d = setPieceEdges(design(), [side], { length2: "front", length1: "none" });
    expect(d.cabinets[0]!.edges).toEqual([{ source: "sideL", role: "side", edges: { length2: "front", length1: "none" } }]);
    expect(pieceEdges(d, side)).toEqual({ length2: "front", length1: "none" });
    expect(of(parts(d), "c/sideL").edges).toEqual({ length1: null, length2: FE, width1: null, width2: null });
    // The other side keeps the rule.
    expect(of(parts(d), "c/sideR").edges.length1).toBe(CE);
    expect(setPieceEdges(d, [side], null)).toEqual(design());
    const plain = design();
    expect(setPieceEdges(plain, [side], null)).toBe(plain);
  });

  it("stay on the same edge when the grain is turned", () => {
    const d = setTurned(setPieceEdges(design(), [side], { length2: "front" }), [side], true);
    const p = of(parts(d), "c/sideL");
    expect(p.turned).toBe(true);
    // Turned: length and width swap, so the back edge is now a width side.
    expect(p.edges).toEqual({ length1: null, length2: null, width1: CE, width2: FE });
  });

  it("are carried by a rework and a mirror, and dropped with the piece", () => {
    const d = setPieceEdges(design(), [{ source: "c/top", role: "top" }], { width2: "front" });
    expect(carryPieces(d, withoutPieces(d))).toEqual(d);
    const m = mirrorCabinet(d, "c", profile);
    expect(m.cabinets[0]!.edges).toEqual([{ source: "top", role: "top", edges: { width1: "front" } }]);
    const gone = prunePieces({ ...d, cabinets: [{ ...d.cabinets[0]!, top: { kind: "none" } }] }, parts({ ...d, cabinets: [{ ...d.cabinets[0]!, top: { kind: "none" } }] }));
    expect(gone.cabinets[0]!.edges).toBeUndefined();
  });

  it("on a piece of the unit, the trim carries them", () => {
    const d = parseDesign({ ...design(), trims: [{ id: "w1", kind: "worktop", cabinets: ["c"] }] });
    const w = { source: "@unit/w1", role: "worktop" as const };
    const e = setPieceEdges(d, [w], { length2: "none" });
    expect(e.trims![0]).toMatchObject({ edges: { length2: "none" } });
    expect(parts(e).find((x) => x.role === "worktop")!.edges.length2).toBeNull();
  });

  it("cannot be written in version 1", () => {
    expect(downgradeDesign(setPieceEdges(design({ top: undefined }), [side], { length2: "front" }))).toBeNull();
  });
});
