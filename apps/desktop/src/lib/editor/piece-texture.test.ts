import { createBuild, parseProfile, parseTexture, sampleSwissWorkshop, type Design } from "@timbr/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { en } from "../../i18n/en";
import { fr } from "../../i18n/fr";
import { sampleDesign } from "../../sample-project";
import { cutListSheets } from "../cutlist";
import { decorNames, materialName, withTexture } from "../textures/decor";
import { rememberTexture } from "../textures/service";
import { piecesOfLine, pieceTexture, resetPieceTexture, setPieceTexture, takesTexture } from "./piece-texture";

const ID = "tex_0123456789ab";
const PLAIN = "tex_ffffffffffff";
const profile = parseProfile(sampleSwissWorkshop);
const build = (d: Design) => createBuild(d, profile);
const base = build(sampleDesign);
const cab = sampleDesign.cabinets[0]!.id;
const side = base.parts.find((p) => p.role === "side")!;
const left = [{ source: `${cab}/sideL`, role: "side" as const }];

beforeAll(() => {
  const record = (id: string, sha: string, name: string, grain: "vertical" | "none", source: object) => rememberTexture({
    texture: parseTexture({ id, name, maps: { albedo: { sha256: sha, ext: "jpg" } }, tile: { width: 2800, height: 2070 }, grain, source: { kind: "file", ...source }, importedAt: "2026-12-16T10:00:00.000Z" }),
    thumbnail: null,
  } as unknown as Parameters<typeof rememberTexture>[0]);
  record(ID, `0123456789ab${"0".repeat(52)}`, "Halifax Oak", "vertical", { manufacturer: "Egger", productRef: "H1180" });
  record(PLAIN, "f".repeat(64), "U999", "none", { productRef: "U999" });
});

describe("the texture of single pieces", () => {
  it("is given to one side, then taken back to the very same design", () => {
    expect(pieceTexture(sampleDesign, profile, side, left)).toEqual({ current: undefined, group: undefined, own: false });
    const next = setPieceTexture(sampleDesign, base, profile, side, left, withTexture(undefined, ID));
    expect(pieceTexture(next, profile, side, left)).toEqual({ current: ID, group: undefined, own: true });
    expect(build(next).parts.filter((p) => p.role === "side").map((p) => [p.quantity, p.decor, p.grain]).sort()).toEqual([[1, undefined, "none"], [1, ID, "length"]]);
    expect(resetPieceTexture(next, left)).toEqual(sampleDesign);
    // The group's own look chosen again: nothing of its own is kept.
    expect(setPieceTexture(next, build(next), profile, side, left, undefined)).toEqual(sampleDesign);
  });

  it("is given to every piece of a line, and the plain board is a choice where the group has a texture", () => {
    const all = setPieceTexture(sampleDesign, base, profile, side, piecesOfLine(side), withTexture(undefined, ID));
    expect(build(all).parts.filter((p) => p.role === "side").map((p) => [p.quantity, p.decor])).toEqual([[2, ID]]);
    const group: Design = { ...sampleDesign, cabinets: sampleDesign.cabinets.map((c) => ({ ...c, materials: { ...c.materials, carcass: { boardId: side.boardId, finish: withTexture(undefined, ID)! } } })) };
    const plain = setPieceTexture(group, build(group), profile, side, left, undefined);
    expect(pieceTexture(plain, profile, side, left)).toEqual({ current: undefined, group: ID, own: true });
    expect(build(plain).parts.find((p) => p.sources.includes(left[0]!.source))!.decor).toBeUndefined();
  });

  it("is not for glass", () => {
    expect([takesTexture({ boardId: "GLASS-6" }, profile), takesTexture(side, profile)]).toEqual([false, true]);
  });
});

describe("decors in documents", () => {
  it("keeps whether a texture has a grain with it, and drops it with the texture", () => {
    expect(withTexture({ roughness: 0.5 }, ID)).toEqual({ roughness: 0.5, textureId: ID, grain: true });
    expect(withTexture({ textureId: ID, grain: true }, PLAIN)).toEqual({ textureId: PLAIN, grain: false });
    expect(withTexture({ textureId: ID, grain: true }, undefined)).toBeUndefined();
    expect(withTexture(undefined, "oak")).toEqual({ textureId: "oak" });
  });

  it("names them with the manufacturer's reference, and says when one is not in the library", () => {
    expect(decorNames(en)(ID)).toBe("Halifax Oak (Egger H1180)");
    expect(decorNames(en)(PLAIN)).toBe("U999");
    expect(decorNames(fr)("oak")).toBe(fr.textures.finish.oak);
    rememberTexture({ texture: { id: "tex_eeeeeeeeeeee" } } as unknown as Parameters<typeof rememberTexture>[0]);
    expect(decorNames(en)("tex_dddddddddddd")).toBe("Not in the library");
    expect(materialName("MDF", undefined, decorNames(en))).toBe("MDF");
  });

  it("the cut list gives each board and texture its lines and its sheets", () => {
    const b = build(setPieceTexture(sampleDesign, base, profile, side, left, withTexture(undefined, ID)));
    const [cut, , , boards] = cutListSheets(b, en, profile, decorNames(en));
    const name = profile.boards.find((x) => x.id === side.boardId)!.name;
    expect(cut!.rows.filter((r) => r[1] === "Side").map((r) => [r[4], r[8]]).sort()).toEqual([[`${name} · Halifax Oak (Egger H1180)`, 1], [name, 1]]);
    expect(boards!.rows.filter((r) => r[0] === side.boardId).map((r) => r[1])).toEqual([name, `${name} · Halifax Oak (Egger H1180)`]);
    expect(boards!.rows.find((r) => r[1] !== name && String(r[1]).startsWith(name))!.slice(3)).toEqual([1, expect.any(Number), 1]);
  });
});
