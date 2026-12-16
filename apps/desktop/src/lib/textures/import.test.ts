import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { memoryBlobStore } from "../library/store";
import { ArchiveError, importableEntry, readTextureArchive } from "./archive";
import { mapsFromGltf } from "./gltf-maps";
import { commitImport, draftFromFiles, expandFiles, importFromFolder } from "./import";
import { folderLabel, folderPlace, parseTextureFolders } from "./folder-list";
import { localTextureStore } from "./store";

const px = (seed: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, seed, seed + 1, seed + 2]);

describe("archives", () => {
  it("keeps only safe, importable entries", () => {
    expect(importableEntry("oak/oak_diff_2k.jpg")).toBe(true);
    expect(importableEntry("../evil.png")).toBe(false);
    expect(importableEntry("/abs.png")).toBe(false);
    expect(importableEntry("__MACOSX/oak/._oak_diff.jpg")).toBe(false);
    expect(importableEntry("oak/.hidden.png")).toBe(false);
    expect(importableEntry("oak/readme.pdf")).toBe(false);
    expect(importableEntry("oak/")).toBe(false);
    const zip = zipSync({ "a_diff.png": px(1), "notes.pdf": px(2), "__MACOSX/a_diff.png": px(3), "info.json": strToU8("{}") });
    expect(readTextureArchive(zip).map((e) => e.name).sort()).toEqual(["a_diff.png", "info.json"]);
  });
  it("refuses damaged and oversized archives", () => {
    expect(() => readTextureArchive(new Uint8Array([1, 2, 3]))).toThrow(ArchiveError);
    const zip = zipSync({ "a.png": new Uint8Array(2000), "b.png": new Uint8Array(2000) }, { level: 0 });
    expect(() => readTextureArchive(zip, { fileBytes: 1e9, entries: 10, totalBytes: 3000, entryBytes: 1e9 })).toThrow(/too_large/);
    expect(() => readTextureArchive(zip, { fileBytes: 1e9, entries: 10, totalBytes: 1e9, entryBytes: 1000 })).toThrow(/too_large/);
    expect(() => readTextureArchive(zip, { fileBytes: 1e9, entries: 1, totalBytes: 1e9, entryBytes: 1e9 })).toThrow(/too_large/);
  });
});

describe("drafts", () => {
  it("a Poly Haven style zip: maps detected, size asked", () => {
    const zip = zipSync({
      "oak_veneer_01_diff_2k.jpg": px(1), "oak_veneer_01_nor_gl_2k.png": px(2), "oak_veneer_01_rough_2k.jpg": px(3), "oak_veneer_01.blend": px(4),
    });
    const d = draftFromFiles(expandFiles([{ name: "oak_veneer_01_2k.zip", bytes: zip }]), "oak_veneer_01_2k.zip");
    expect(Object.keys(d.maps).sort()).toEqual(["albedo", "normal", "roughness"]);
    expect(d.name).toBe("Oak veneer 01");
    expect(d.tile).toBeNull();
  });
  it("size from a name or a metadata file", () => {
    expect(draftFromFiles([{ name: "H1180_ST37_2800x2070mm.jpg", bytes: px(1) }]).tile).toEqual({ width: 2800, height: 2070 });
    const d = draftFromFiles([{ name: "decor.png", bytes: px(1) }, { name: "decor.json", bytes: strToU8('{"width":600,"height":300}') }]);
    expect(d.tile).toEqual({ width: 600, height: 300 });
    expect(d.maps.albedo?.name).toBe("decor.png");
  });
  it("a glb's first PBR material", () => {
    const glb = glbWith({ base: px(1), mr: px(2), normal: px(3) });
    const g = mapsFromGltf({ name: "chair.glb", bytes: glb });
    expect(g.name).toBe("Oak");
    expect(g.maps.albedo?.bytes).toEqual(px(1));
    expect(g.maps.roughness?.bytes).toEqual(px(2));
    expect(g.maps.metalness?.bytes).toEqual(px(2));
    expect(g.maps.normal?.bytes).toEqual(px(3));
    const d = draftFromFiles([{ name: "chair.glb", bytes: glb }]);
    expect(Object.keys(d.maps).sort()).toEqual(["albedo", "metalness", "normal", "roughness"]);
  });
  it("commits maps and the record to the store", async () => {
    const store = localTextureStore({ getItem: () => null, setItem: () => {} }, memoryBlobStore(), async () => []);
    const saved = await commitImport({
      name: "Oak", maps: { albedo: { name: "a.png", bytes: px(1) }, normal: { name: "n.png", bytes: px(2) } }, normalConvention: "dx", roughnessFrom: "roughness",
      tile: { width: 1000, height: 500 }, grain: "vertical", source: { kind: "file", licenceNote: "CC0" },
    }, store, async () => "data:image/jpeg;base64,AA");
    expect(saved.texture.id).toMatch(/^tex_[0-9a-f]{12}$/);
    expect(saved.texture).toMatchObject({ grain: "vertical", normalConvention: "dx", tile: { width: 1000, height: 500 } });
    expect(await store.readMap(saved.texture.maps.normal!.sha256)).toEqual(px(2));
  });
});

/** A minimal GLB with one material and three embedded PNG images. */
function glbWith(img: { base: Uint8Array; mr: Uint8Array; normal: Uint8Array }): Uint8Array {
  const parts = [img.base, img.mr, img.normal];
  const views: Array<{ buffer: number; byteOffset: number; byteLength: number }> = [];
  let off = 0;
  for (const p of parts) {
    views.push({ buffer: 0, byteOffset: off, byteLength: p.length });
    off += Math.ceil(p.length / 4) * 4;
  }
  const bin = new Uint8Array(off);
  parts.forEach((p, i) => bin.set(p, views[i]!.byteOffset));
  const json = {
    asset: { version: "2.0" }, buffers: [{ byteLength: bin.length }], bufferViews: views,
    images: views.map((_, i) => ({ bufferView: i, mimeType: "image/png" })), textures: [{ source: 0 }, { source: 1 }, { source: 2 }],
    materials: [{ name: "Oak", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 } }, normalTexture: { index: 2 } }],
  };
  let j = new TextEncoder().encode(JSON.stringify(json));
  const jl = Math.ceil(j.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + jl + 8 + bin.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jl); out.set(j, 20);
  dv.setUint32(20 + jl, bin.length, true); dv.setUint32(24 + jl, 0x004e4942, true); out.set(bin, 28 + jl);
  j = new Uint8Array();
  return out;
}

describe("textures of a connected folder", () => {
  const source = { kind: "file" as const, folder: { id: "f1", name: "Decors", path: "oak.jpg" } };
  const size = { width: 1200, height: 800 };
  const emptyStore = () => {
    const kept = new Map<string, string>();
    return localTextureStore({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) }, memoryBlobStore(), async () => []);
  };

  it("takes the typed size, else the one in the files, else the folder's", async () => {
    const files = [{ name: "oak.jpg", bytes: px(1) }, { name: "oak.json", bytes: strToU8('{"width":600,"height":300}') }];
    const tile = async (given: typeof files, typed: typeof size | null) =>
      (await importFromFolder({ files: given, name: "Oak", tile: typed, fallback: { width: 1000, height: 1000 }, source }, emptyStore(), async () => null)).stored.texture.tile;
    expect(await tile(files, size)).toEqual(size);
    expect(await tile(files, null)).toEqual({ width: 600, height: 300 });
    expect(await tile(files.slice(0, 1), null)).toEqual({ width: 1000, height: 1000 });
  });

  it("uses the same image already in the library as it is", async () => {
    const store = emptyStore();
    const pick = (name: string) => importFromFolder({ files: [{ name: "oak.jpg", bytes: px(1) }], name, tile: size, fallback: size, source }, store, async () => null);
    const first = await pick("Oak");
    expect(first.reused).toBe(false);
    expect(first.stored.texture.source.folder?.name).toBe("Decors");
    await store.put({ ...first.stored.texture, name: "Our oak" });
    const again = await pick("Oak copy");
    expect([again.reused, again.stored.texture.name]).toEqual([true, "Our oak"]);
    expect(await store.list()).toHaveLength(1);
  });

  it("refuses files without a colour image", async () => {
    await expect(importFromFolder({ files: [{ name: "a.json", bytes: strToU8("{}") }], name: "x", tile: null, fallback: size, source }, emptyStore(), async () => null)).rejects.toThrow(/^no_image:/);
  });

  it("keeps readable folders of the settings, and names them after where they are", () => {
    const location = { kind: "smb" as const, server: "nas", share: "Atelier", path: "Decors/Egger", username: "" };
    const list = parseTextureFolders([{ id: "a1", name: "Egger", tile: { width: -1, height: 2 }, location }, { id: "a1", name: "twice", location }, { id: "../x", name: "bad", location }, null]);
    expect(list).toEqual([{ id: "a1", name: "Egger", tile: { width: 1000, height: 1000 }, location }]);
    expect(folderLabel(location)).toBe("Egger");
    expect(folderLabel({ ...location, path: "" })).toBe("Atelier");
    expect(folderPlace(location)).toBe("\\\\nas\\Atelier\\Decors\\Egger");
    expect(folderLabel({ kind: "local", path: "C:\\Decors\\Pfleiderer" })).toBe("Pfleiderer");
  });
});
