import { describe, expect, it } from "vitest";
import {
  createBuild, faceUv, isLibraryTextureId, mergeFinish, parseDesign, parseProfile, parseTexture, partFinish, sampleSwissWorkshop, setMaterial,
  slotOfRole, textureIdOf, textureMapping, textureMaps, texturesUsed, TextureSchema, FinishSchema, type Design,
} from "../src/index.ts";

const SHA = "0123456789abcdef".repeat(4);
const SHA2 = "fedcba9876543210".repeat(4);
const tex = (o: Record<string, unknown> = {}) => ({
  id: textureIdOf(SHA), name: "Halifax Oak", maps: { albedo: { sha256: SHA, ext: "jpg" } }, tile: { width: 2800, height: 2070 },
  source: { kind: "file" }, importedAt: "2026-12-10T10:00:00.000Z", ...o,
});

describe("texture records", () => {
  it("takes its id from the albedo's sha256", () => {
    expect(textureIdOf(SHA)).toBe("tex_0123456789ab");
    expect(isLibraryTextureId("tex_0123456789ab")).toBe(true);
    expect(isLibraryTextureId("oak")).toBe(false);
    expect(() => textureIdOf("xyz")).toThrow();
  });
  it("fills defaults and keeps every map", () => {
    const t = parseTexture(tex({ maps: { albedo: { sha256: SHA, ext: "jpg" }, normal: { sha256: SHA2, ext: "png" } } }));
    expect(t).toMatchObject({ grain: "horizontal", normalConvention: "gl", roughnessFrom: "roughness", defaults: {} });
    expect(textureMaps(t).map((m) => m.role)).toEqual(["albedo", "normal"]);
  });
  it("refuses records without an albedo, a size or a valid id", () => {
    expect(TextureSchema.safeParse(tex({ maps: {} })).success).toBe(false);
    expect(TextureSchema.safeParse(tex({ tile: { width: 0, height: 10 } })).success).toBe(false);
    expect(TextureSchema.safeParse(tex({ id: "tex_XYZ" })).success).toBe(false);
    expect(TextureSchema.safeParse(tex({ name: " " })).success).toBe(false);
  });
  it("finishes take a rotation of 0 or 90 and a scale", () => {
    expect(FinishSchema.parse({ textureId: "tex_0123456789ab", rotation: 90, scale: 1.5 })).toMatchObject({ rotation: 90 });
    expect(FinishSchema.safeParse({ rotation: 45 }).success).toBe(false);
    expect(FinishSchema.safeParse({ scale: 0 }).success).toBe(false);
  });
});

describe("mm mapping", () => {
  it("one image covers the tile along the grain", () => {
    const m = textureMapping({ width: 2800, height: 2070 }, "horizontal");
    expect(faceUv(2800, 2070, m)).toEqual([1, 1]);
    expect(faceUv(1400, 0, m)).toEqual([0.5, 0]);
  });
  it("a vertical grain is turned to run along the part", () => {
    const m = textureMapping({ width: 1000, height: 3000 }, "vertical");
    expect(m.swap).toBe(true);
    // 3000 mm along the part is one image height.
    expect(faceUv(3000, 1000, m)).toEqual([1, 1]);
  });
  it("rotation turns a quarter more and scale resizes the tile", () => {
    expect(textureMapping({ width: 10, height: 10 }, "horizontal", { rotation: 90 }).swap).toBe(true);
    expect(textureMapping({ width: 10, height: 10 }, "vertical", { rotation: 90 }).swap).toBe(false);
    expect(faceUv(20, 0, textureMapping({ width: 10, height: 10 }, "none", { scale: 2 }))).toEqual([1, 0]);
  });
});

describe("finishes of parts", () => {
  const profile = parseProfile({
    ...sampleSwissWorkshop,
    boards: sampleSwissWorkshop.boards.map((b) => (b.id === "H1145-19" ? { ...b, finish: { textureId: "tex_aaaaaaaaaaaa", roughness: 0.5 } } : b)),
  });
  const design = (): Design => parseDesign({
    schemaVersion: 2,
    cabinets: [{ id: "c1", width: 1000, height: 1200, depth: 500, materials: { carcass: { boardId: "H1145-19" } }, columns: [
      { id: "a", root: { id: "r", elements: [{ id: "shelf0", type: "shelf" }] } },
      { id: "b", root: { id: "r", elements: [{ id: "shelf0", type: "shelf" }] } },
    ] }],
  });

  it("parts show the board's finish from the profile", () => {
    const d = design();
    const b = createBuild(d, profile);
    const side = b.layout.parts.find((p) => p.role === "side")!;
    expect(partFinish(d, profile, side)).toEqual({ textureId: "tex_aaaaaaaaaaaa", roughness: 0.5 });
  });

  it("a niche in another decor overrides the texture of its own parts only", () => {
    const d = setMaterial(design(), { cabinetId: "c1", columnId: "b", nodeId: "r", elementId: "shelf0" },
      { boardId: "H1145-19", finish: { textureId: "tex_bbbbbbbbbbbb", rotation: 90 } }, "element", "shelf");
    const b = createBuild(d, profile);
    const shelves = b.layout.parts.filter((p) => p.role === "adjustable_shelf");
    const finishes = shelves.map((p) => partFinish(d, profile, p)?.textureId).sort();
    expect(finishes).toEqual(["tex_aaaaaaaaaaaa", "tex_bbbbbbbbbbbb"]);
    const over = shelves.find((p) => p.source.startsWith("c1/b"))!;
    // The board's roughness stays; the board's texture does not.
    expect(partFinish(d, profile, over)).toEqual({ roughness: 0.5, textureId: "tex_bbbbbbbbbbbb", rotation: 90 });
    expect(texturesUsed(d, profile)).toEqual(["tex_aaaaaaaaaaaa", "tex_bbbbbbbbbbbb"]);
    expect(texturesUsed(d, profile, [])).toEqual(["tex_bbbbbbbbbbbb"]);
  });

  it("slots and merging", () => {
    expect(slotOfRole("door")).toBe("front");
    expect(slotOfRole("drawer_side")).toBe("drawerBox");
    expect(slotOfRole("side")).toBe("carcass");
    expect(mergeFinish({ roughness: 0.3, textureId: "oak", rotation: 90 }, { tint: "#ffffff" })).toEqual({ roughness: 0.3, textureId: "oak", rotation: 90, tint: "#ffffff" });
    expect(mergeFinish(undefined, undefined)).toBeUndefined();
  });
});
