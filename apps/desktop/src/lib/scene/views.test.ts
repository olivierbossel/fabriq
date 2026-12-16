import { defaultScene, sceneSettings, type SceneCamera } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { isView, recordSettings, renameView, reuseSettings, saveView, updateView } from "./views";

const camera = (over: Partial<SceneCamera> = {}): SceneCamera => ({ ...defaultScene().camera, ...over });
const nameOf = (n: number) => `View ${n}`;

describe("saved views", () => {
  it("get an id and a name of their own, also after one was removed", () => {
    const a = saveView([], camera(), nameOf);
    const b = saveView(a.views, camera({ preset: "front" }), nameOf);
    expect(b.views.map((v) => v.name)).toEqual(["View 1", "View 2"]);
    const c = saveView(b.views.slice(1), camera(), nameOf);
    expect(c.views.map((v) => [v.id, v.name])).toEqual([["v2", "View 2"], ["v1", "View 3"]]);
  });

  it("keep their name when the new one is empty, and take another camera", () => {
    const { views } = saveView([], camera(), nameOf);
    expect(renameView(views, "v1", "  ")[0]!.name).toBe("View 1");
    expect(renameView(views, "v1", " Window side ")[0]!.name).toBe("Window side");
    expect(updateView(views, "v1", camera({ focalLength: 50 }))[0]!.camera.focalLength).toBe(50);
  });

  it("know when the camera stands there, whatever free pose is kept aside", () => {
    const { views } = saveView([], camera({ preset: "front" }), nameOf);
    const free = { position: [0, 1200, 3000] as [number, number, number], target: [0, 900, 0] as [number, number, number] };
    expect(isView(views[0]!, camera({ preset: "front", free }))).toBe(true);
    expect(isView(views[0]!, camera({ preset: "free", free }))).toBe(false);
    expect(isView(views[0]!, camera({ preset: "front", focalLength: 50 }))).toBe(false);
  });

  it("stay the project's: not kept with a render, not lost when its settings are used again", () => {
    const { views } = saveView([], camera(), nameOf);
    const now = { ...sceneSettings(defaultScene()), views };
    const used = recordSettings(now, camera({ preset: "right" }));
    expect(used).toMatchObject({ views: [], camera: { preset: "right" } });
    expect(reuseSettings(now, used)).toMatchObject({ views, camera: { preset: "right" } });
  });
});
