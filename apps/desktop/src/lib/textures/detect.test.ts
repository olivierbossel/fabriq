import { describe, expect, it } from "vitest";
import { detectMaps, parseTileSize, textureName, tileFromMetadata, tokens } from "./detect";

describe("detectMaps", () => {
  it("reads Poly Haven names", () => {
    const d = detectMaps(["oak_veneer_01_diff_2k.jpg", "oak_veneer_01_nor_gl_2k.png", "oak_veneer_01_rough_2k.jpg", "oak_veneer_01_disp_2k.png", "oak_veneer_01_arm_2k.jpg"]);
    expect(d.maps).toEqual({
      albedo: "oak_veneer_01_diff_2k.jpg", normal: "oak_veneer_01_nor_gl_2k.png", roughness: "oak_veneer_01_rough_2k.jpg",
      height: "oak_veneer_01_disp_2k.png", ao: "oak_veneer_01_arm_2k.jpg", metalness: "oak_veneer_01_arm_2k.jpg",
    });
    expect(d.normalConvention).toBe("gl");
  });
  it("reads ambientCG names and prefers the OpenGL normal", () => {
    const d = detectMaps(["Wood049_2K_Color.jpg", "Wood049_2K_NormalDX.jpg", "Wood049_2K_NormalGL.jpg", "Wood049_2K_Roughness.jpg", "Wood049_2K_Displacement.jpg", "Wood049.png"]);
    expect(d.maps.albedo).toBe("Wood049_2K_Color.jpg");
    expect(d.maps.normal).toBe("Wood049_2K_NormalGL.jpg");
    expect(d.normalConvention).toBe("gl");
    expect(d.maps.height).toBe("Wood049_2K_Displacement.jpg");
    expect(d.unused).toContain("Wood049_2K_NormalDX.jpg");
  });
  it("a DirectX normal alone keeps its convention", () => {
    const d = detectMaps(["walnut_basecolor.png", "walnut_normal_dx.png"]);
    expect(d.maps.normal).toBe("walnut_normal_dx.png");
    expect(d.normalConvention).toBe("dx");
  });
  it("gloss becomes an inverted roughness, a real roughness wins", () => {
    expect(detectMaps(["a_albedo.jpg", "a_gloss.jpg"])).toMatchObject({ maps: { roughness: "a_gloss.jpg" }, roughnessFrom: "gloss" });
    expect(detectMaps(["a_albedo.jpg", "a_gloss.jpg", "a_roughness.jpg"])).toMatchObject({ maps: { roughness: "a_roughness.jpg" }, roughnessFrom: "roughness" });
  });
  it("manufacturer names: base colour, occlusion, metal; a lone image is the albedo", () => {
    expect(detectMaps(["H1180_ST37_2800x2070mm.jpg"]).maps).toEqual({ albedo: "H1180_ST37_2800x2070mm.jpg" });
    const d = detectMaps(["Decor Base Color.png", "Decor AmbientOcclusion.png", "Decor_Metallic.png", "preview.jpg"]);
    expect(d.maps).toMatchObject({ albedo: "Decor Base Color.png", ao: "Decor AmbientOcclusion.png", metalness: "Decor_Metallic.png" });
    expect(d.unused).toEqual(["preview.jpg"]);
  });
  it("splits camelCase into tokens", () => {
    expect(tokens("Wood049_2K_NormalGL.jpg")).toEqual(["wood049", "2k", "normal", "gl"]);
  });
});

describe("tile size", () => {
  it("from names in mm, cm and m", () => {
    expect(parseTileSize("H1180_ST37_2800x2070mm.jpg")).toEqual({ width: 2800, height: 2070 });
    expect(parseTileSize("tiles_60x60cm_diff")).toEqual({ width: 600, height: 600 });
    expect(parseTileSize("oak 1,2 × 2,4 m")).toEqual({ width: 1200, height: 2400 });
    expect(parseTileSize("oak_2k.jpg")).toBeNull();
    expect(parseTileSize("3x3mmm")).toBeNull();
  });
  it("from metadata", () => {
    expect(tileFromMetadata('{"width":2800,"height":2070}')).toEqual({ width: 2800, height: 2070 });
    expect(tileFromMetadata('{"physical":{"width":0.6,"height":0.6,"unit":"m"}}')).toEqual({ width: 600, height: 600 });
    expect(tileFromMetadata('{"size":"1000x500mm"}')).toEqual({ width: 1000, height: 500 });
    expect(tileFromMetadata("Real size: 280 x 207 cm")).toEqual({ width: 2800, height: 2070 });
    expect(tileFromMetadata("nothing")).toBeNull();
  });
});

describe("names", () => {
  it("drops map, resolution and size tokens", () => {
    expect(textureName("oak_veneer_01_diff_2k.jpg")).toBe("Oak veneer 01");
    expect(textureName("Wood049_2K_Color.jpg")).toBe("Wood049");
    expect(textureName("H1180_ST37_2800x2070mm.jpg")).toBe("H1180 ST37");
    expect(textureName("_diff.jpg", "Fallback")).toBe("Fallback");
  });
});
