import { strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { templateDesign } from "@timbr/engine";
import fc from "fast-check";
import { LEGACY_MEUBLE_ID } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import {
  defaultPlacement, defaultScene, parseScene, placementOf, readProjectFile, SceneSchema, sceneSettings, sceneTextures, sha256Hex, writeProjectFile, type ProjectFileInput, type RenderRecord, type Scene,
} from "../src/index.ts";

const sha = "a".repeat(64);
const record = (over: Partial<RenderRecord> = {}): RenderRecord => ({
  id: "r1", sha256: sha, mediaType: "image/png", width: 1920, height: 1080, createdAt: "2026-12-09T10:00:00.000Z",
  engine: "pathtraced", samples: 128, denoised: true, durationMs: 41000, settings: sceneSettings(defaultScene()), ...over,
});

describe("scene schema", () => {
  it("reads the placeholder written before scenes as the default scene", () => {
    const s = parseScene({ schemaVersion: 1 });
    expect(s.room).toMatchObject({ preset: "living", width: null, depth: null, height: 2600, floor: "oak", window: true, props: true });
    expect(s.environment).toMatchObject({ id: "midday", rotation: 0, intensity: 1, background: "visible" });
    expect(s.camera).toMatchObject({ preset: "left", focalLength: 35, aspect: "16:9", depthOfField: false, free: null });
    expect(s.render).toEqual({ engine: "pathtraced", size: 1920, samples: 128, denoise: true });
    expect(s.renders).toEqual([]);
    expect(s.thumbnailRender).toBeNull();
  });

  const m1 = (s: Scene) => s.placements[LEGACY_MEUBLE_ID]!;

  it("migrates a version 1 placement to the meuble m_1, its offset becoming x against the back wall", () => {
    const s = parseScene({ schemaVersion: 1, furniture: { offset: 200 } });
    expect(s.schemaVersion).toBe(2);
    expect(m1(s)).toEqual({ x: 200, y: null, rotation: 0, visible: true, doorsOpen: false, openFronts: null, styling: true });
    expect(m1(parseScene({ schemaVersion: 1, furniture: { styling: false } }))).toMatchObject({ x: null, styling: false });
    expect(parseScene({ schemaVersion: 1 }).placements).toEqual({});
  });

  it("migrates any version 1 placement to a valid version 2 one (property)", () => {
    const openFront = fc.oneof(fc.string({ minLength: 1, maxLength: 40 }), fc.record({ source: fc.string({ minLength: 1, maxLength: 40 }), amount: fc.double({ min: 0, max: 1, noNaN: true }) }));
    fc.assert(fc.property(
      fc.record({ offset: fc.integer({ min: -20000, max: 20000 }), doorsOpen: fc.boolean(), openFronts: fc.option(fc.array(openFront, { maxLength: 6 }), { nil: null }), styling: fc.boolean() }, { requiredKeys: [] }),
      (furniture) => {
        const s = parseScene({ schemaVersion: 1, furniture });
        const p = m1(s);
        expect(p.x).toBe(furniture.offset ?? null);
        expect(p.y).toBeNull();
        expect(p.doorsOpen).toBe(furniture.doorsOpen ?? false);
        expect(p.styling).toBe(furniture.styling ?? true);
        expect(p.openFronts?.length ?? null).toBe(furniture.openFronts?.length ?? null);
        // Written and read again, unchanged.
        expect(parseScene(JSON.parse(JSON.stringify(s)))).toEqual(s);
      },
    ), { numRuns: 200 });
  });

  it("older scenes open every front when doors are open; a list keeps its order", () => {
    expect(m1(parseScene({ schemaVersion: 1, furniture: { doorsOpen: true } }))).toMatchObject({ doorsOpen: true, openFronts: null });
    const list = ["c1/col2/sec0/doorL", "c1/col1/sec0/drawer2"];
    expect(m1(parseScene({ schemaVersion: 1, furniture: { doorsOpen: true, openFronts: list } })).openFronts).toEqual(list.map((source) => ({ source, amount: 1 })));
    expect(SceneSchema.safeParse({ schemaVersion: 1, furniture: { openFronts: [""] } }).success).toBe(false);
  });

  it("keeps how far each front opens, old bare paths reading as fully open", () => {
    const openFronts = ["c1/col1/sec0/drawer2", { source: "c1/col2/sec0/doorL", amount: 0.45 }];
    const s = parseScene({ schemaVersion: 2, placements: { m_a: { doorsOpen: true, openFronts } } });
    expect(s.placements.m_a!.openFronts).toEqual([{ source: "c1/col1/sec0/drawer2", amount: 1 }, { source: "c1/col2/sec0/doorL", amount: 0.45 }]);
    expect(parseScene(JSON.parse(JSON.stringify(s))).placements.m_a!.openFronts).toEqual(s.placements.m_a!.openFronts);
    expect(SceneSchema.safeParse({ schemaVersion: 2, placements: { m_a: { openFronts: [{ source: "a", amount: 1.5 }] } } }).success).toBe(false);
    expect(SceneSchema.safeParse({ schemaVersion: 2, placements: { m_a: { openFronts: [{ source: "", amount: 0.5 }] } } }).success).toBe(false);
  });

  it("keeps several meubles' placements", () => {
    const s = parseScene({ schemaVersion: 2, placements: { m_a: { x: -800, y: 0, rotation: 90 }, m_b: { visible: false } } });
    expect(s.placements.m_a).toMatchObject({ x: -800, y: 0, rotation: 90, visible: true });
    expect(s.placements.m_b).toMatchObject({ x: null, y: null, visible: false });
    expect(placementOf(s, "m_c")).toEqual(defaultPlacement());
  });

  it("migrates the settings kept with an old render", () => {
    const old = { ...record(), settings: { room: { preset: "kitchen" }, furniture: { offset: -300 } } };
    const s = parseScene({ schemaVersion: 1, renders: [old] });
    expect(s.renders[0]!.settings.placements[LEGACY_MEUBLE_ID]).toMatchObject({ x: -300 });
  });

  it("fills missing fields inside a partial scene", () => {
    const s = parseScene({ schemaVersion: 1, room: { preset: "kitchen" }, camera: { focalLength: 50 } });
    expect(s.room.preset).toBe("kitchen");
    expect(s.room.floor).toBe("oak");
    expect(s.camera).toMatchObject({ focalLength: 50, aspect: "16:9" });
  });

  it("rejects out-of-range values", () => {
    expect(SceneSchema.safeParse({ schemaVersion: 1, camera: { focalLength: 5 } }).success).toBe(false);
    expect(SceneSchema.safeParse({ schemaVersion: 1, room: { height: 900 } }).success).toBe(false);
    expect(SceneSchema.safeParse({ schemaVersion: 1, render: { size: 1000 } }).success).toBe(false);
    expect(SceneSchema.safeParse({ schemaVersion: 1, room: { wallColor: "white" } }).success).toBe(false);
  });

  it("falls back to the default scene but keeps valid renders", () => {
    const s = parseScene({ schemaVersion: 3, room: "?", renders: [record(), { id: "broken" }], thumbnailRender: "r1" });
    expect(s.room).toEqual(defaultScene().room);
    expect(s.renders.map((r) => r.id)).toEqual(["r1"]);
    expect(s.thumbnailRender).toBe("r1");
    expect(parseScene(null)).toEqual(defaultScene());
  });

  it("keeps a render's settings", () => {
    const s = parseScene({ schemaVersion: 1, renders: [record({ settings: { ...sceneSettings(defaultScene()), room: { ...defaultScene().room, preset: "bedroom" } } })] });
    expect(s.renders[0]!.settings.room.preset).toBe("bedroom");
  });
});

describe("room surface textures", () => {
  const surface = fc.record({
    textureId: fc.oneof(fc.constantFrom("oak", "walnut"), fc.stringMatching(/^[0-9a-f]{12}$/).map((h) => `tex_${h}`)),
    rotation: fc.constantFrom(0 as const, 90 as const),
    scale: fc.double({ min: 0.1, max: 10, noNaN: true }),
  });
  const room = fc.record({
    preset: fc.constantFrom("kitchen", "living", "bedroom", "office", "entrance", "studio"),
    floor: fc.constantFrom("oak", "tiles", "concrete", "carpet"),
    wallColor: fc.constantFrom("#ebe7e0", "#ffffff", "#d9d4ca"),
    height: fc.integer({ min: 2200, max: 5000 }),
    window: fc.boolean(),
  }, { requiredKeys: [] });

  it("reads scenes saved before room textures unchanged, with no textures (property)", () => {
    fc.assert(fc.property(fc.constantFrom(1, 2), room, (schemaVersion, r) => {
      const s = parseScene({ schemaVersion, room: r });
      expect(s.room.floorTexture).toBeNull();
      expect(s.room.wallTexture).toBeNull();
      expect(s.room).toEqual({ ...defaultScene().room, ...r });
      expect(sceneTextures(s)).toEqual([]);
    }));
  });

  it("keeps floor and wall textures through a project file (property)", async () => {
    await fc.assert(fc.asyncProperty(fc.option(surface, { nil: null }), fc.option(surface, { nil: null }), async (floorTexture, wallTexture) => {
      const file = await writeProjectFile({
        name: "Room", customer: "", notes: "", design: templateDesign("bookcase"),
        scene: { schemaVersion: 2, room: { floorTexture, wallTexture } }, assets: [], thumbnail: null,
        app: { name: "timbr", version: "0.1.0" }, engineVersion: "0.4.0",
      });
      const back = await readProjectFile(file);
      expect(back.scene.room.floorTexture).toEqual(floorTexture);
      expect(back.scene.room.wallTexture).toEqual(wallTexture);
    }), { numRuns: 25 });
  });

  it("fills a texture's turn and scale, and drops a texture it cannot read without losing the scene", () => {
    expect(parseScene({ schemaVersion: 2, room: { floorTexture: { textureId: "oak" } } }).room.floorTexture).toEqual({ textureId: "oak", rotation: 0, scale: 1 });
    const s = parseScene({ schemaVersion: 2, room: { preset: "kitchen", floorTexture: { textureId: "" }, wallTexture: { textureId: "walnut", scale: 99 } } });
    expect(s.room.preset).toBe("kitchen");
    expect(s.room.floorTexture).toBeNull();
    expect(s.room.wallTexture).toBeNull();
  });

  it("lists the library textures the room uses, once", () => {
    const tex = "tex_0123456789ab";
    const s = parseScene({ schemaVersion: 2, room: { floorTexture: { textureId: tex }, wallTexture: { textureId: tex } } });
    expect(sceneTextures(s)).toEqual([tex]);
    expect(sceneTextures(parseScene({ schemaVersion: 2, room: { floorTexture: { textureId: "oak" } } }))).toEqual([]);
  });
});

describe("scene and renders in the project file", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9, 9, 9, 9]);
  const input = async (): Promise<ProjectFileInput> => {
    const hash = await sha256Hex(png);
    return {
      name: "Living room", customer: "", notes: "", design: templateDesign("bookcase"),
      scene: { schemaVersion: 1, room: { preset: "kitchen", floor: "tiles" }, renders: [record({ sha256: hash })], thumbnailRender: "r1" },
      assets: [{ name: "render-1.png", mediaType: "image/png", role: "render", bytes: png }],
      thumbnail: null, app: { name: "timbr", version: "0.1.0" }, engineVersion: "0.4.0",
    };
  };

  it("writes renders under renders/ and reads scene and render back", async () => {
    const i = await input();
    const file = await writeProjectFile(i);
    const entries = unzipSync(file);
    const hash = await sha256Hex(png);
    expect(entries[`renders/${hash}.png`]).toEqual(png);
    const back = await readProjectFile(file);
    expect(back.scene.room).toMatchObject({ preset: "kitchen", floor: "tiles" });
    expect(back.scene.renders).toHaveLength(1);
    expect(back.scene.thumbnailRender).toBe("r1");
    expect(back.assets[0]).toMatchObject({ role: "render", sha256: hash });
    expect(back.manifest.assets[0]!.path).toBe(`renders/${hash}.png`);
  });

  it("opens a project whose scene.json is damaged, with the default scene", async () => {
    const entries = unzipSync(await writeProjectFile(await input()));
    entries["scene.json"] = strToU8("{not json");
    const back = await readProjectFile(zipSync(entries as Zippable));
    expect(back.scene).toEqual(defaultScene());
  });
});
