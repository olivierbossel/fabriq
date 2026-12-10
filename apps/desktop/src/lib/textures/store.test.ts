import { textureIdOf, type Texture } from "@timbr/engine";
import { sha256Hex } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { memoryBlobStore } from "../library/store";
import { boardsUsingTexture, localTextureStore } from "./store";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const a = new Uint8Array([1, 2, 3, 4]);
const n = new Uint8Array([5, 6, 7]);

async function record(albedo: Uint8Array, normal?: Uint8Array): Promise<Texture> {
  const sa = await sha256Hex(albedo);
  return {
    id: textureIdOf(sa), name: "Oak", maps: { albedo: { sha256: sa, ext: "png" }, ...(normal ? { normal: { sha256: await sha256Hex(normal), ext: "png" } } : {}) },
    normalConvention: "gl", roughnessFrom: "roughness", tile: { width: 1000, height: 1000 }, grain: "horizontal", defaults: {}, source: { kind: "file" },
    importedAt: "2026-12-10T00:00:00.000Z",
  };
}

describe("browser texture store", () => {
  it("adds maps, puts records and lists them newest first with thumbnails", async () => {
    let t = 0;
    const s = localTextureStore(memoryStorage(), memoryBlobStore(), async () => [], () => new Date(Date.UTC(2026, 0, 1, 0, 0, t++)));
    const r1 = await record(a, n);
    await s.addMap(a);
    await expect(s.put(r1)).rejects.toThrow(/missing_map/);
    await s.addMap(n);
    await s.put(r1, "data:image/png;base64,AAA");
    const r2 = await record(n);
    await s.put(r2);
    expect((await s.list()).map((x) => x.texture.id)).toEqual([r2.id, r1.id]);
    expect((await s.get(r1.id))?.thumbnail).toBe("data:image/png;base64,AAA");
    expect(await s.readMap(await sha256Hex(a))).toEqual(a);
  });

  it("delete keeps shared maps and is refused while a board uses the texture", async () => {
    const blobs = memoryBlobStore();
    const s = localTextureStore(memoryStorage(), blobs, async (id) => (id.startsWith("tex_") ? ["Oak 19"] : []));
    await s.addMap(a);
    await s.addMap(n);
    const r1 = await record(a, n);
    const r2 = await record(n);
    await s.put(r1);
    await s.put(r2);
    await expect(s.remove(r1.id)).rejects.toThrow("in_use:Oak 19");
    expect(await s.remove(r1.id, true)).toBe(true);
    await expect(s.readMap(await sha256Hex(a))).rejects.toThrow(/not_found/);
    expect(await s.readMap(await sha256Hex(n))).toEqual(n);
    expect(await s.remove(r1.id, true)).toBe(false);
  });

  it("names the boards that use a texture", () => {
    expect(boardsUsingTexture({ boards: [{ id: "b1", name: "Oak", finish: { textureId: "tex_1" } }, { id: "b2", finish: { textureId: "tex_1" } }, { id: "b3" }] }, "tex_1")).toEqual(["Oak", "b2"]);
    expect(boardsUsingTexture(null, "x")).toEqual([]);
  });
});
