import { strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { templateDesign } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import {
  defaultScene, parseScene, readProjectFile, SceneSchema, sceneSettings, sha256Hex, writeProjectFile, type ProjectFileInput, type RenderRecord,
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

  it("shelf styling is on in older scenes and can be turned off", () => {
    expect(parseScene({ schemaVersion: 1, furniture: { offset: 200 } }).furniture).toEqual({ offset: 200, doorsOpen: false, openFronts: null, styling: true });
    expect(parseScene({ schemaVersion: 1, furniture: { styling: false } }).furniture.styling).toBe(false);
  });

  it("older scenes open every front when doors are open; a list keeps its order", () => {
    expect(parseScene({ schemaVersion: 1, furniture: { doorsOpen: true } }).furniture).toMatchObject({ doorsOpen: true, openFronts: null });
    const list = ["c1/col2/sec0/doorL", "c1/col1/sec0/drawer2"];
    expect(parseScene({ schemaVersion: 1, furniture: { doorsOpen: true, openFronts: list } }).furniture.openFronts).toEqual(list.map((source) => ({ source, amount: 1 })));
    expect(SceneSchema.safeParse({ schemaVersion: 1, furniture: { openFronts: [""] } }).success).toBe(false);
  });

  it("keeps how far each front opens, old bare paths reading as fully open", () => {
    const openFronts = ["c1/col1/sec0/drawer2", { source: "c1/col2/sec0/doorL", amount: 0.45 }];
    const s = parseScene({ schemaVersion: 1, furniture: { doorsOpen: true, openFronts } });
    expect(s.furniture.openFronts).toEqual([{ source: "c1/col1/sec0/drawer2", amount: 1 }, { source: "c1/col2/sec0/doorL", amount: 0.45 }]);
    // Written and read again, unchanged.
    expect(parseScene(JSON.parse(JSON.stringify(s))).furniture.openFronts).toEqual(s.furniture.openFronts);
    expect(SceneSchema.safeParse({ schemaVersion: 1, furniture: { openFronts: [{ source: "a", amount: 1.5 }] } }).success).toBe(false);
    expect(SceneSchema.safeParse({ schemaVersion: 1, furniture: { openFronts: [{ source: "", amount: 0.5 }] } }).success).toBe(false);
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
    const s = parseScene({ schemaVersion: 2, room: "?", renders: [record(), { id: "broken" }], thumbnailRender: "r1" });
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
