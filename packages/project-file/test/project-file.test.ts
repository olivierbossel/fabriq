import { addMeuble, downgradeDesign, LEGACY_MEUBLE_ID, meubleDesign, parseDesign, parseProjectDesign, projectOf, templateDesign, type DesignInput } from "@timbr/engine";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { describe, expect, it } from "vitest";
import {
  assetPath, defaultScene, FORMAT, FORMAT_VERSION, LIMITS, projectFileName, readProjectFile, sha256Hex, writeProjectFile, ProjectFileError, type ProjectFileInput,
} from "../src/index.ts";

const design = templateDesign("bookcase");
const drawing = new Uint8Array(Array.from({ length: 4000 }, (_, i) => (i * 7) % 251));
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

const input = (over: Partial<ProjectFileInput> = {}): ProjectFileInput => ({
  name: "Kitchen Muller",
  customer: "Muller SA",
  notes: "Ground floor",
  design,
  assets: [{ name: "kitchen.png", mediaType: "image/png", role: "source", bytes: drawing }],
  thumbnail: { png, width: 640, height: 400 },
  app: { name: "timbr", version: "0.1.0" },
  engineVersion: "0.4.0",
  now: () => new Date("2026-12-09T10:00:00.000Z"),
  ...over,
});

/** Rewrites one entry of an archive. */
function patch(file: Uint8Array, f: (entries: Record<string, Uint8Array>) => void): Uint8Array {
  const entries = unzipSync(file);
  f(entries);
  return zipSync(entries as Zippable);
}

async function refusal(bytes: Uint8Array): Promise<ProjectFileError> {
  try {
    await readProjectFile(bytes);
  } catch (e) {
    expect(e).toBeInstanceOf(ProjectFileError);
    return e as ProjectFileError;
  }
  throw new Error("the file was accepted");
}

describe("project file", () => {
  it("round-trips name, customer, notes, design, assets and thumbnail", async () => {
    const file = await writeProjectFile(input());
    const back = await readProjectFile(file);
    expect(back.manifest.name).toBe("Kitchen Muller");
    expect(back.manifest.customer).toBe("Muller SA");
    expect(back.manifest.notes).toBe("Ground floor");
    expect(back.design).toEqual(parseProjectDesign(design, "Kitchen Muller"));
    expect(back.design.meubles[0]).toMatchObject({ id: LEGACY_MEUBLE_ID, name: "Kitchen Muller" });
    expect(back.assets).toHaveLength(1);
    expect(back.assets[0]!.bytes).toEqual(drawing);
    expect(back.assets[0]).toMatchObject({ name: "kitchen.png", mediaType: "image/png", role: "source", size: drawing.length });
    expect(back.thumbnail).toEqual(png);
    expect(back.scene).toEqual(defaultScene());
  });

  it("writes the documented layout", async () => {
    const entries = unzipSync(await writeProjectFile(input()));
    const sha = await sha256Hex(drawing);
    expect(Object.keys(entries).sort()).toEqual(["assets/" + sha + ".png", "design.json", "manifest.json", "renders/", "scene.json", "thumbnail.png"].sort());
    const m = JSON.parse(strFromU8(entries["manifest.json"]!));
    expect(m).toMatchObject({
      format: FORMAT, formatVersion: FORMAT_VERSION, app: { name: "timbr", version: "0.1.0" }, engineVersion: "0.4.0",
      createdAt: "2026-12-09T10:00:00.000Z", modifiedAt: "2026-12-09T10:00:00.000Z", design: "design.json", scene: "scene.json",
      thumbnail: { path: "thumbnail.png", width: 640, height: 400 },
      assets: [{ path: `assets/${sha}.png`, sha256: sha, mediaType: "image/png", size: drawing.length, name: "kitchen.png", role: "source" }],
    });
    expect(JSON.parse(strFromU8(entries["design.json"]!)).schemaVersion).toBe(3);
    expect(m.formatMinor).toBe(2);
  });

  it("keeps the creation date of an opened file", async () => {
    const file = await writeProjectFile(input({ createdAt: "2025-01-02T03:04:05.000Z" }));
    expect((await readProjectFile(file)).manifest.createdAt).toBe("2025-01-02T03:04:05.000Z");
  });

  it("stores the same asset once", async () => {
    const file = await writeProjectFile(input({
      assets: [
        { name: "a.png", mediaType: "image/png", role: "source", bytes: drawing },
        { name: "copy.png", mediaType: "image/png", role: "source", bytes: drawing.slice() },
        { name: "plan.pdf", mediaType: "application/pdf", role: "source", bytes: strToU8("%PDF-1.4 tiny") },
      ],
    }));
    const back = await readProjectFile(file);
    expect(back.assets.map((a) => a.name)).toEqual(["a.png", "plan.pdf"]);
    expect(Object.keys(unzipSync(file)).filter((k) => k.startsWith("assets/"))).toHaveLength(2);
  });

  it("writes a project without assets or thumbnail", async () => {
    const back = await readProjectFile(await writeProjectFile(input({ assets: [], thumbnail: null })));
    expect(back.assets).toEqual([]);
    expect(back.thumbnail).toBeNull();
    expect(back.manifest.thumbnail).toBeNull();
  });

  it("refuses to write an invalid design", async () => {
    await expect(writeProjectFile(input({ design: { schemaVersion: 2, cabinets: [] } as unknown as DesignInput }))).rejects.toThrow();
  });

  it("refuses bytes that are not a zip", async () => {
    expect((await refusal(strToU8("hello, not a zip"))).code).toBe("invalid");
  });

  it("refuses a truncated file", async () => {
    const file = await writeProjectFile(input());
    expect((await refusal(file.slice(0, Math.floor(file.length / 2)))).code).toBe("invalid");
  });

  it("refuses a zip without a manifest", async () => {
    expect((await refusal(zipSync({ "design.json": strToU8("{}") }))).code).toBe("invalid");
  });

  it("refuses another format", async () => {
    const file = patch(await writeProjectFile(input()), (e) => { e["manifest.json"] = strToU8(JSON.stringify({ format: "other", formatVersion: 1 })); });
    expect((await refusal(file)).code).toBe("invalid");
  });

  it("refuses a manifest with a missing field", async () => {
    const file = patch(await writeProjectFile(input()), (e) => {
      const m = JSON.parse(strFromU8(e["manifest.json"]!));
      delete m.name;
      e["manifest.json"] = strToU8(JSON.stringify(m));
    });
    const err = await refusal(file);
    expect(err.code).toBe("invalid");
    expect(err.message).toContain("name");
  });

  it("refuses a newer format version and names it", async () => {
    const file = patch(await writeProjectFile(input()), (e) => {
      const m = JSON.parse(strFromU8(e["manifest.json"]!));
      e["manifest.json"] = strToU8(JSON.stringify({ ...m, formatVersion: 2, somethingNew: true }));
    });
    const err = await refusal(file);
    expect(err.code).toBe("newer");
    expect(err.version).toBe(2);
    expect(err.message).toContain("newer version");
  });

  it("refuses a newer design schema", async () => {
    const file = patch(await writeProjectFile(input()), (e) => { e["design.json"] = strToU8(JSON.stringify({ ...design, schemaVersion: 4 })); });
    expect((await refusal(file)).code).toBe("newer");
  });

  it("refuses an invalid design", async () => {
    const file = patch(await writeProjectFile(input()), (e) => { e["design.json"] = strToU8(JSON.stringify({ schemaVersion: 2, cabinets: "none" })); });
    expect((await refusal(file)).code).toBe("design");
  });

  it("migrates a version 1 design", async () => {
    const v1 = downgradeDesign(design);
    expect(v1).not.toBeNull();
    const file = patch(await writeProjectFile(input()), (e) => { e["design.json"] = strToU8(JSON.stringify(v1)); });
    const back = await readProjectFile(file);
    expect(back.design.schemaVersion).toBe(3);
    expect(back.design.meubles[0]!.cabinets).toHaveLength(design.cabinets.length);
  });

  it("opens a file of format 1.1 (design version 2, scene version 1) as one meuble", async () => {
    const old = patch(await writeProjectFile(input()), (e) => {
      e["design.json"] = strToU8(JSON.stringify(design));
      e["scene.json"] = strToU8(JSON.stringify({ schemaVersion: 1, furniture: { offset: 250, doorsOpen: true } }));
      const m = JSON.parse(strFromU8(e["manifest.json"]!));
      e["manifest.json"] = strToU8(JSON.stringify({ ...m, formatMinor: 1 }));
    });
    const back = await readProjectFile(old);
    expect(back.design.meubles).toHaveLength(1);
    expect(meubleDesign(back.design, LEGACY_MEUBLE_ID)).toEqual(parseDesign(design));
    expect(back.design.meubles[0]!.name).toBe("Kitchen Muller");
    expect(back.scene.placements[LEGACY_MEUBLE_ID]).toMatchObject({ x: 250, y: null, doorsOpen: true });
    expect(back.scene.schemaVersion).toBe(2);
  });

  it("round-trips several meubles and the meuble of a source drawing", async () => {
    const two = addMeuble(projectOf(design, "Kitchen Muller"), templateDesign("wardrobe"), "Wardrobe", { id: "m_wardrobe1" }).project;
    const file = await writeProjectFile(input({ design: two, assets: [{ name: "w.png", mediaType: "image/png", role: "source", bytes: drawing, meuble: "m_wardrobe1" }] }));
    const back = await readProjectFile(file);
    expect(back.design.meubles.map((m) => m.name)).toEqual(["Kitchen Muller", "Wardrobe"]);
    expect(back.assets[0]!.meuble).toBe("m_wardrobe1");
    expect(back.manifest.assets[0]!.meuble).toBe("m_wardrobe1");
  });

  it("refuses a missing or damaged asset", async () => {
    const file = await writeProjectFile(input());
    const path = assetPath(await sha256Hex(drawing), "image/png");
    expect((await refusal(patch(file, (e) => { delete e[path]; }))).code).toBe("asset");
    expect((await refusal(patch(file, (e) => { e[path] = drawing.map((b) => b ^ 1); }))).code).toBe("asset");
  });

  it("refuses entries over the size limits before inflating them", async () => {
    const file = patch(await writeProjectFile(input()), (e) => { e["manifest.json"] = new Uint8Array(LIMITS.manifestBytes + 1).fill(32); });
    expect((await refusal(file)).code).toBe("too_large");
  });

  it("ignores unknown extra entries", async () => {
    const file = patch(await writeProjectFile(input()), (e) => { e["notes/readme.txt"] = strToU8("later"); });
    expect((await readProjectFile(file)).manifest.name).toBe("Kitchen Muller");
  });

  it("names files safely", () => {
    expect(projectFileName("Kitchen Muller")).toBe("Kitchen Muller.timbr");
    expect(projectFileName("a/b:c")).toBe("a-b-c.timbr");
    expect(projectFileName("..")).toBe("Project.timbr");
  });
});
