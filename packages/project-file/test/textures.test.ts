import { templateDesign, textureIdOf, type Design } from "@timbr/engine";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { describe, expect, it } from "vitest";
import { FORMAT_MINOR, readProjectFile, sha256Hex, writeProjectFile, type ProjectFileInput } from "../src/index.ts";

const albedo = new Uint8Array(Array.from({ length: 900 }, (_, i) => (i * 13) % 251));
const normal = new Uint8Array(Array.from({ length: 700 }, (_, i) => (i * 5) % 241));

async function fixture() {
  const a = await sha256Hex(albedo);
  const n = await sha256Hex(normal);
  const id = textureIdOf(a);
  const base = templateDesign("bookcase");
  const design: Design = { ...base, cabinets: base.cabinets.map((c) => ({ ...c, materials: { ...c.materials, front: { boardId: "H1145-19", finish: { textureId: id, rotation: 90 } } } })) };
  const texture = {
    id, name: "Halifax Oak", maps: { albedo: { sha256: a, ext: "jpg" }, normal: { sha256: n, ext: "png" } }, tile: { width: 2800, height: 2070 },
    grain: "horizontal" as const, source: { kind: "mtextur" as const, url: "https://example.test/oak", manufacturer: "Egger", productRef: "H1180" },
    importedAt: "2026-12-10T10:00:00.000Z",
  };
  const input: ProjectFileInput = {
    name: "Oak", customer: "", notes: "", design,
    assets: [
      { name: "oak_albedo.jpg", mediaType: "image/jpeg", role: "texture", bytes: albedo },
      { name: "oak_normal.png", mediaType: "image/png", role: "texture", bytes: normal },
    ],
    textures: [texture], thumbnail: null, app: { name: "timbr", version: "0.1.0" }, engineVersion: "0.4.0",
  };
  return { input, texture, id };
}

describe("textures in project files", () => {
  it("round-trips the textures a project uses with their maps", async () => {
    const { input, texture, id } = await fixture();
    const file = await writeProjectFile(input);
    const entries = unzipSync(file);
    expect(entries["textures.json"]).toBeDefined();
    const back = await readProjectFile(file);
    expect(back.manifest.formatMinor).toBe(FORMAT_MINOR);
    expect(back.manifest.textures).toBe("textures.json");
    expect(back.textures).toHaveLength(1);
    expect(back.textures[0]).toMatchObject({ ...texture, normalConvention: "gl" });
    expect(back.assets.filter((x) => x.role === "texture").map((x) => x.bytes)).toEqual([albedo, normal]);
    expect(JSON.stringify(back.design)).toContain(id);
  });

  it("refuses to write a texture whose maps are not in the file", async () => {
    const { input } = await fixture();
    await expect(writeProjectFile({ ...input, assets: input.assets.slice(0, 1) })).rejects.toThrow(/normal/);
  });

  it("files before format 1.1 still open, without textures", async () => {
    const { input } = await fixture();
    const file = await writeProjectFile({ ...input, textures: [] });
    const entries = unzipSync(file);
    const manifest = JSON.parse(strFromU8(entries["manifest.json"]!));
    delete manifest.formatMinor;
    entries["manifest.json"] = strToU8(JSON.stringify(manifest));
    const back = await readProjectFile(zipSync(entries as Zippable));
    expect(back.textures).toEqual([]);
    expect(back.manifest.formatMinor).toBeUndefined();
  });

  it("a damaged textures.json leaves the textures out but opens the project", async () => {
    const { input } = await fixture();
    const entries = unzipSync(await writeProjectFile(input));
    entries["textures.json"] = strToU8("[{\"id\":\"nope\"}, 4]");
    const back = await readProjectFile(zipSync(entries as Zippable));
    expect(back.textures).toEqual([]);
    expect(back.design.meubles[0]!.cabinets.length).toBeGreaterThan(0);
  });
});
