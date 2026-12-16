import { describe, expect, it } from "vitest";
import {
  boardUse, carryPieces, computeCost, createBuild, deriveParts, flattenProject, materialKey, mergeFascias, mirrorCabinet, nestingInput, nestingKey, parseDesign, parseProfile,
  partFinish, pieceFinish, projectOf, prunePieces, sampleSwissWorkshop, setMaterial, setPanel, setPieceFinish, setTexture, setTurned, texturesUsed, withoutPieces,
  type Design, type Finish, type PieceRef,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const OAK: Finish = { textureId: "tex_aaaaaaaaaaaa", grain: true };
const STONE: Finish = { textureId: "tex_bbbbbbbbbbbb", grain: false };
const LEFT: PieceRef = { source: "c1/sideL", role: "side" };

const design = (): Design => parseDesign({
  schemaVersion: 2,
  trims: [{ id: "fascia", kind: "fascia", from: "c1", height: 80 }, { id: "filler", kind: "filler", cabinet: "c1", side: "left", width: 40 }],
  cabinets: [{ id: "c1", width: 1200, height: 1200, depth: 500, base: { kind: "plinth", height: 80 }, columns: [
    { id: "a", root: { id: "r", front: { kind: "hinged_left" }, elements: [{ id: "shelf0", type: "shelf" }] } },
    { id: "b", root: { id: "r", front: { kind: "hinged_right" }, elements: [{ id: "shelf0", type: "shelf" }] } },
  ] }],
});
const parts = (d: Design) => deriveParts(d, profile).parts;
const lineOf = (d: Design, p: PieceRef) => parts(d).find((l) => l.role === p.role && l.sources.includes(p.source))!;
const shown = (d: Design, p: PieceRef) => partFinish(d, profile, { ...p, boardId: lineOf(d, p).boardId });
const front = { cabinetId: "c1", columnId: "a", nodeId: "r", front: true };
const A: PieceRef = { source: "c1/a/r/door", role: "door" };
const B: PieceRef = { source: "c1/b/r/door", role: "door" };

describe("a texture on one piece", () => {
  it("gives the left side alone its own parts line", () => {
    const d = setPieceFinish(design(), [LEFT], OAK);
    const sides = parts(d).filter((p) => p.role === "side");
    expect(parts(design()).filter((p) => p.role === "side").map((p) => p.quantity)).toEqual([2]);
    expect(sides.map((p) => [p.quantity, p.sources, p.decor]).sort()).toEqual([[1, ["c1/sideL"], OAK.textureId], [1, ["c1/sideR"], undefined]]);
    expect(shown(d, LEFT)).toEqual(OAK);
    expect(shown(d, { source: "c1/sideR", role: "side" })).toBeUndefined();
  });

  it("goes back to the group's, and to the same design", () => {
    const d = design();
    const on = setPieceFinish(d, [LEFT, { source: "@unit/fascia", role: "fascia" }], OAK);
    expect(setPieceFinish(on, [LEFT, { source: "@unit/fascia", role: "fascia" }], undefined)).toEqual(d);
    expect(setPieceFinish(d, [LEFT], undefined)).toBe(d);
    expect(setPieceFinish(on, [LEFT], { ...OAK })).toBe(on);
  });

  it("covers the pieces of the unit: fascia, filler and plinth front", () => {
    for (const p of [{ source: "@unit/fascia", role: "fascia" }, { source: "@unit/filler", role: "filler" }, { source: "@unit/plinth-c1", role: "plinth" }] as PieceRef[]) {
      const d = parseDesign(setPieceFinish(design(), [p], STONE));
      expect(pieceFinish(d, p)).toEqual(STONE);
      expect(lineOf(d, p).decor).toBe(STONE.textureId);
      expect(parts(d).filter((l) => l.decor)).toHaveLength(1);
    }
  });

  it("survives a copy of the project, a mirror and a rework, and goes with its piece", () => {
    const d = setTurned(setPieceFinish(design(), [LEFT, A], OAK), [LEFT], true);
    expect(mirrorCabinet(d, "c1", profile).cabinets[0]!.finishes!.map((f) => f.source)).toEqual(["a/r/door", "sideR"]);
    const flat = parseDesign(flattenProject({ ...projectOf(d, "A"), meubles: [...projectOf(d, "A").meubles, { ...projectOf(d, "B").meubles[0]!, id: "u2" }] }));
    expect(parts(flat).filter((p) => p.decor).flatMap((p) => p.sources)).toHaveLength(4);
    expect(withoutPieces(d)).toEqual(design());
    expect(carryPieces(d, design())).toEqual(d);
    expect(prunePieces(d, parts(d))).toBe(d);
    expect(prunePieces(d, parts(d).filter((p) => p.role !== "door")).cabinets[0]!.finishes!.map((f) => f.source)).toEqual(["sideL"]);
    expect(mergeFascias(setPieceFinish(design(), [{ source: "@unit/fascia", role: "fascia" }], OAK)).trims![0]).toMatchObject({ finish: OAK });
  });

  it("is carried by the project's files", () => {
    expect(texturesUsed(setPieceFinish(design(), [LEFT, { source: "@unit/filler", role: "filler" }], OAK))).toEqual([OAK.textureId]);
    expect(texturesUsed(setPieceFinish(design(), [{ source: "@unit/filler", role: "filler" }], STONE))).toEqual([STONE.textureId]);
  });
});

describe("panel and texture apart", () => {
  it("changes the panel and keeps every texture", () => {
    let d = setTexture(design(), front, OAK, "element", profile);
    d = setPieceFinish(d, [B], STONE);
    const next = setPanel(d, front, "H1145-19", "type", profile);
    expect([A, B].map((p) => [lineOf(next, p).boardId, shown(next, p)?.textureId])).toEqual([["H1145-19", OAK.textureId], ["H1145-19", STONE.textureId]]);
    expect(next.cabinets[0]!.materials!.front).toEqual({ boardId: "H1145-19" });
    // One front alone keeps the texture it inherits.
    const all = setTexture(design(), front, OAK, "type", profile);
    expect(shown(setPanel(all, front, "H1145-19", "element", profile), A)).toEqual(OAK);
  });

  it("changes the texture and keeps every panel", () => {
    const d = setPanel(design(), front, "H1145-19", "element", profile);
    const before = [A, B].map((p) => lineOf(d, p).boardId);
    expect(new Set(before).size).toBe(2);
    const next = setTexture(d, front, OAK, "cabinet", profile);
    expect([A, B].map((p) => lineOf(next, p).boardId)).toEqual(before);
    expect([A, B, LEFT].map((p) => shown(next, p)?.textureId)).toEqual([OAK.textureId, OAK.textureId, OAK.textureId]);
    expect(parts(setTexture(next, front, undefined, "cabinet", profile))).toEqual(parts(d));
  });

  it("a whole type or cabinet takes over the single pieces it covers, one element only its own", () => {
    const d = setPieceFinish(design(), [LEFT, A, B, { source: "@unit/filler", role: "filler" }], STONE);
    const own = (x: Design) => parts(x).filter((p) => p.decor === STONE.textureId).flatMap((p) => p.sources).sort();
    expect(own(setTexture(d, front, OAK, "element", profile))).toEqual(["@unit/filler", "c1/b/r/door", "c1/sideL"]);
    expect(own(setTexture(d, front, OAK, "type", profile))).toEqual(["c1/sideL"]);
    expect(own(setTexture(d, front, OAK, "cabinet", profile))).toEqual([]);
    expect(own(setTexture(d, { cabinetId: "c1" }, OAK, "element", profile, "carcass"))).toEqual(["@unit/filler", "c1/a/r/door", "c1/b/r/door"]);
    expect(own(setMaterial(d, front, { boardId: "H1145-19" }, "type"))).toEqual(["c1/sideL"]);
    expect(own(setPanel(d, front, "H1145-19", "cabinet", profile))).toHaveLength(4);
  });

  it("the fascia, the fillers and the plinth follow their cabinet", () => {
    const d = setTexture(design(), { cabinetId: "c1" }, OAK, "element", profile, "front");
    expect(parts(d).filter((p) => p.decor).map((p) => p.role).sort()).toEqual(["door", "fascia", "filler"]);
    const c = setTexture(design(), { cabinetId: "c1" }, OAK, "element", profile, "carcass");
    expect(parts(c).filter((p) => p.role === "plinth").every((p) => p.decor === OAK.textureId)).toBe(true);
  });
});

describe("cutting by texture", () => {
  it("nests each texture of a board on its own sheets", () => {
    const d = setPieceFinish(design(), [LEFT], STONE);
    const b = createBuild(d, profile);
    const carcass = lineOf(d, LEFT).boardId;
    const sheets = b.nesting!.boards.filter((x) => x.boardId === carcass);
    expect(sheets.map((x) => x.decor)).toEqual([undefined, STONE.textureId]);
    expect(sheets[1]!.sheets.flatMap((s) => s.placements.map((p) => p.partId))).toEqual([lineOf(d, LEFT).id]);
    const use = boardUse(b, profile);
    expect(use.filter((u) => u.boardId === carcass).map((u) => [u.decor, u.estimated])).toEqual([[undefined, false], [STONE.textureId, false]]);
    expect(computeCost(b, profile, b.nesting).lines.filter((l) => l.category === "material").map((l) => l.key)).toEqual(use.map(materialKey));
    const estimated = boardUse(createBuild(d, profile, { nesting: false }), profile);
    expect(estimated.map(materialKey)).toEqual(use.map(materialKey));
  });

  it("a texture with a grain keeps its pieces along the sheet, one without leaves them free", () => {
    const plain = parseProfile({ ...sampleSwissWorkshop, boards: sampleSwissWorkshop.boards.map((b) => ({ ...b, grain: false })) });
    const rot = (f: Finish) => nestingInput(deriveParts(setPieceFinish(design(), [LEFT], f), plain).parts, plain).boards.find((b) => b.decor)!.parts[0]!.rotatable;
    expect([rot(OAK), rot(STONE), rot({ textureId: "oak" })]).toEqual([false, true, false]);
  });

  it("without textures, the input and its key are what they were", () => {
    const input = nestingInput(parts(design()), profile);
    expect(JSON.stringify(input)).not.toContain("decor");
    expect(nestingKey(nestingInput(parts(setTexture(design(), front, { tint: "#aabbcc" }, "type", profile)), profile))).toBe(nestingKey(input));
  });

  it("a board's own texture is the board, not another material", () => {
    const own = parseProfile({ ...sampleSwissWorkshop, boards: sampleSwissWorkshop.boards.map((b) => ({ ...b, finish: OAK })) });
    expect(deriveParts(design(), own).parts.some((p) => p.decor)).toBe(false);
    expect(deriveParts(setPieceFinish(design(), [LEFT], OAK), own).parts.some((p) => p.decor)).toBe(false);
  });
});
