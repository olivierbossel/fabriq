import { describe, expect, it } from "vitest";
import { folderTree, groupTextures, isInDir, matches, searchable } from "./group";

const files = (...paths: string[]) => paths.map((path) => ({ path, size: 1000, modified: 1 }));
const names = (...paths: string[]) => groupTextures(files(...paths)).map((t) => t.name);

describe("textures in a folder", () => {
  it("splits a flat folder by the name the maps share", () => {
    const g = groupTextures(files("oak_veneer_01_diff_2k.jpg", "oak_veneer_01_nor_gl_2k.png", "oak_veneer_01_rough_2k.jpg", "walnut_diff_2k.jpg", "walnut_nor_gl_2k.png"));
    expect(g.map((t) => [t.name, t.files.length])).toEqual([["Oak veneer 01", 3], ["Walnut", 2]]);
    expect(g[0]!.albedo).toBe("oak_veneer_01_diff_2k.jpg");
  });

  it("takes every decor image of a manufacturer as a texture, references kept apart", () => {
    expect(names("Egger/RAL 9010.jpg", "Egger/RAL 9016.jpg", "Egger/H1180_ST37_2800x2070mm.jpg", "Egger/Chêne Halifax.jpg")).toEqual(
      ["Chêne halifax", "H1180 ST37", "RAL 9010", "RAL 9016"]);
    const [h] = groupTextures(files("Egger/H1180_ST37_2800x2070mm.jpg"));
    expect(h).toMatchObject({ dir: "Egger", tile: { width: 2800, height: 2070 } });
  });

  it("reads ambientCG folders with their preview and both normal conventions", () => {
    const [t, ...rest] = groupTextures(files("Wood049/Wood049_2K_Color.jpg", "Wood049/Wood049_2K_NormalDX.jpg", "Wood049/Wood049_2K_NormalGL.jpg", "Wood049/Wood049_2K_Roughness.jpg", "Wood049/Wood049_preview.png"));
    expect(rest).toEqual([]);
    expect(t).toMatchObject({ name: "Wood049", albedo: "Wood049/Wood049_2K_Color.jpg", thumb: { path: "Wood049/Wood049_preview.png" } });
    expect(t!.files).not.toContain("Wood049/Wood049_2K_NormalDX.jpg");
  });

  it("names maps that only say what they are after their folder", () => {
    const [t] = groupTextures(files("Noyer US/textures/basecolor.png", "Noyer US/textures/normal.png", "Noyer US/textures/info.json"));
    expect(t).toMatchObject({ name: "Noyer US", files: ["Noyer US/textures/basecolor.png", "Noyer US/textures/normal.png", "Noyer US/textures/info.json"] });
  });

  it("counts a zip and a lone model as one texture, and leaves orphan maps out", () => {
    expect(names("a/H1180.zip", "b/panel.glb", "c/oak_normal.png")).toEqual(["H1180", "Panel"]);
  });

  it("keeps a decor whose name says metal", () => {
    expect(names("Metal brushed.jpg", "Metal gold.jpg")).toEqual(["Metal brushed", "Metal gold"]);
  });

  it("finds accents and words in any order", () => {
    const text = searchable("Chêne Halifax Egger/Bois");
    expect(matches(text, "egger chene")).toBe(true);
    expect(matches(text, "noyer")).toBe(false);
    expect(matches(searchable("Chêne"), "chêne")).toBe(true);
  });

  it("shows the subfolders that sort textures, not those that are one texture", () => {
    const g = groupTextures(files("Egger/Unis/U999.jpg", "Egger/Unis/U104.jpg", "Egger/Bois/H1180.jpg", "Egger/Bois/H3309.jpg", "CC0/Wood049/Wood049_Color.jpg", "CC0/Wood049/Wood049_NormalGL.jpg", "CC0/Wood050/Wood050_Color.jpg", "top.jpg"));
    const shape = (n: ReturnType<typeof folderTree>): unknown => n.map((x) => [x.name, x.count, shape(x.children)]);
    expect(shape(folderTree(g))).toEqual([["CC0", 2, []], ["Egger", 4, [["Bois", 2, []], ["Unis", 2, []]]]]);
    expect(g.filter((t) => isInDir(t, "Egger/Bois")).map((t) => t.name)).toEqual(["H1180", "H3309"]);
  });
});
