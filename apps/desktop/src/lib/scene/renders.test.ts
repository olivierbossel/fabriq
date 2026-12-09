import { defaultScene, sceneSettings, type RenderRecord } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { newRenderId, thumbnailRender, withoutRender, withRender, withThumbnail } from "./renders";

const rec = (id: string, sha = id.repeat(64).slice(0, 64)): RenderRecord => ({
  id, sha256: sha, mediaType: "image/png", width: 1920, height: 1080, createdAt: "2026-12-09T10:00:00.000Z",
  engine: "pathtraced", samples: 128, denoised: true, durationMs: 1, settings: sceneSettings(defaultScene()),
});

describe("render records", () => {
  it("adds renders newest first, once per id", () => {
    let s = withRender(defaultScene(), rec("a"));
    s = withRender(s, rec("b"));
    s = withRender(s, rec("a"));
    expect(s.renders.map((r) => r.id)).toEqual(["a", "b"]);
  });

  it("names the image to remove only when no other render uses it", () => {
    const shared = "c".repeat(64);
    const s = withRender(withRender(defaultScene(), rec("a", shared)), rec("b", shared));
    const one = withoutRender(s, "a");
    expect(one.orphan).toBeNull();
    expect(withoutRender(one.scene, "b").orphan).toBe(shared);
    expect(withoutRender(s, "nope")).toEqual({ scene: s, orphan: null });
  });

  it("sets and clears the thumbnail render", () => {
    const s = withRender(defaultScene(), rec("a"));
    const t = withThumbnail(s, "a");
    expect(thumbnailRender(t)?.id).toBe("a");
    expect(withThumbnail(t, "missing").thumbnailRender).toBe("a");
    expect(withoutRender(t, "a").scene.thumbnailRender).toBeNull();
    expect(withThumbnail(t, null).thumbnailRender).toBeNull();
  });

  it("makes distinct ids", () => {
    const now = new Date("2026-12-09T10:00:00Z");
    expect(newRenderId(now, () => 0.1)).not.toBe(newRenderId(now, () => 0.2));
    expect(newRenderId(now, () => 0.1)).toMatch(/^r[0-9a-z]+$/);
  });
});
