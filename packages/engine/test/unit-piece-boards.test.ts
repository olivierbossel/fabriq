import { describe, expect, it } from "vitest";
import {
  createBuild, designReferenceIssues, downgradeDesign, joinPlinth, mirrorCabinet, parseDesign, parseProfile, sampleSwissWorkshop, setPieceFinish, setPlinthRun,
  setUnitPieceBoard, splitPlinth, unitPieceBoard, unitSource, type Design, type PartLine, type Trim,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const OAK = "H1145-19";
const cab = (id: string, width: number) => ({ id, width, height: 870, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }] });
const trims: Trim[] = [
  { id: "f", kind: "filler", cabinet: "a", side: "left", width: 50 },
  { id: "x", kind: "fascia", from: "a", to: "c", height: 120 },
];
/** Three base units on one plinth, a filler on the left, a fascia over them. */
const row = (t: Trim[] = trims): Design => parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600), cab("b", 800), cab("c", 600)], trims: t });
const build = (d: Design) => createBuild(d, sampleSwissWorkshop, { nesting: false });
const line = (d: Design, source: string, role?: string) => build(d).parts.find((p: PartLine) => p.sources.includes(source) && (!role || p.role === role));
const carcass = profile.construction.carcassBoardId;
const front = profile.construction.frontBoardId;

describe("a board of their own for the pieces of the unit", () => {
  it("are the usual boards without a choice", () => {
    const d = row();
    expect(line(d, unitSource("f"))!.boardId).toBe(front);
    expect(line(d, unitSource("x"))!.boardId).toBe(front);
    expect(line(d, unitSource("plinth-a"))!.boardId).toBe(carcass);
    expect(unitPieceBoard(d, build(d).cabinets, "plinth-a")).toEqual({ boardId: carcass, usual: carcass, own: false });
  });

  it("give a filler and a fascia theirs, the fronts keep the front board", () => {
    const d = setUnitPieceBoard(setUnitPieceBoard(row(), "f", OAK), "x", OAK);
    expect(d.trims!.map((t) => t.material)).toEqual([{ boardId: OAK }, { boardId: OAK }]);
    expect(line(d, unitSource("f"))!.boardId).toBe(OAK);
    expect(line(d, unitSource("x"))!.boardId).toBe(OAK);
    expect(build(d).cabinets[0]!.frontBoardId).toBe(front);
    expect(unitPieceBoard(d, build(d).cabinets, "f")).toEqual({ boardId: OAK, usual: front, own: true });
    // Back to the usual one, and nothing to do twice.
    expect(setUnitPieceBoard(d, "f", undefined).trims![0]).not.toHaveProperty("material");
    expect(setUnitPieceBoard(d, "f", OAK)).toBe(d);
  });

  it("give the plinth front its board, the rear plinth boards stay on the carcass board", () => {
    const d = setUnitPieceBoard(row(), "plinth-a", "W1000-16");
    expect(d.cabinets[0]!.base).toEqual({ kind: "plinth", material: { boardId: "W1000-16" } });
    expect(line(d, unitSource("plinth-a"))!.boardId).toBe("W1000-16");
    const perCabinet = { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "cabinet" as const } } };
    expect(createBuild(d, perCabinet, { nesting: false }).parts.find((p: PartLine) => p.sources.includes("a/plinthRear"))!.boardId).toBe(carcass);
    expect(unitPieceBoard(d, build(d).cabinets, "plinth-a")).toMatchObject({ boardId: "W1000-16", own: true });
    expect(setUnitPieceBoard(d, "plinth-a", undefined).cabinets[0]!.base).toEqual({ kind: "plinth" });
  });

  it("keep the piece's own texture", () => {
    const tinted = setPieceFinish(row(), [{ source: unitSource("f"), role: "filler" }], { tint: "#aabbcc" });
    const d = setUnitPieceBoard(tinted, "f", OAK);
    expect(d.trims![0]).toMatchObject({ material: { boardId: OAK }, finish: { tint: "#aabbcc" } });
    expect(setUnitPieceBoard(d, "f", undefined).trims![0]).toMatchObject({ finish: { tint: "#aabbcc" } });
  });

  it("go with the plinth board when it starts under another cabinet, is cut and joined", () => {
    const d = setUnitPieceBoard(row(), "plinth-a", OAK);
    const built = (x: Design) => build(x).cabinets;
    const short = setPlinthRun(d, built(d), "plinth-a", "b", "c").design;
    expect(short.cabinets[0]!.base?.material).toBeUndefined();
    expect(line(short, unitSource("plinth-b"))!.boardId).toBe(OAK);
    const cut = splitPlinth(d, built(d), "plinth-a", "b").design;
    expect(line(cut, unitSource("plinth-a"))!.boardId).toBe(OAK);
    expect(line(cut, unitSource("plinth-c"))!.boardId).toBe(carcass);
    const joined = joinPlinth(cut, built(cut), "plinth-a").design;
    expect(line(joined, unitSource("plinth-a"))!.boardId).toBe(OAK);
    // A mirrored cabinet keeps it.
    const one = setUnitPieceBoard(parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600)] }), "plinth-a", OAK);
    expect(mirrorCabinet(one, "a", profile).cabinets[0]!.base?.material).toEqual({ boardId: OAK });
  });

  it("name a board of the profile, and are left out of version 1", () => {
    const bad = row([{ ...trims[0]!, material: { boardId: "nope" } } as Trim]);
    expect(designReferenceIssues(bad, profile)).toContainEqual(expect.objectContaining({ path: "trims.0.material.boardId", code: "unknown_board" }));
    const badBase = setUnitPieceBoard(row(), "plinth-a", "nope");
    expect(designReferenceIssues(badBase, profile)).toContainEqual(expect.objectContaining({ path: "cabinets.0.base.material.boardId" }));
    expect(downgradeDesign(row())).not.toBeNull();
    expect(downgradeDesign(setUnitPieceBoard(row(), "f", OAK))).toBeNull();
    expect(downgradeDesign(setUnitPieceBoard(row(), "plinth-a", OAK))).toBeNull();
  });
});
