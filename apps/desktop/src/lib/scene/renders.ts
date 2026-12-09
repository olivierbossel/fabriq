import type { RenderRecord, Scene } from "@timbr/project-file";

/**
 * The records of a project's renders, kept in its scene. Pure: the images themselves are project assets (role
 * "render"), added and removed by the project-file service beside these changes.
 */

/** The scene with a new render, newest first. */
export function withRender(scene: Scene, record: RenderRecord): Scene {
  return { ...scene, renders: [record, ...scene.renders.filter((r) => r.id !== record.id)] };
}

/**
 * The scene without a render, and the image that no other render uses any more (to remove from the project's assets).
 * The thumbnail goes back to the elevation when it was this render.
 */
export function withoutRender(scene: Scene, id: string): { scene: Scene; orphan: string | null } {
  const gone = scene.renders.find((r) => r.id === id);
  if (!gone) return { scene, orphan: null };
  const renders = scene.renders.filter((r) => r.id !== id);
  return {
    scene: { ...scene, renders, thumbnailRender: scene.thumbnailRender === id ? null : scene.thumbnailRender },
    orphan: renders.some((r) => r.sha256 === gone.sha256) ? null : gone.sha256,
  };
}

/** The scene with the render shown as the project's thumbnail (null: the front elevation). */
export function withThumbnail(scene: Scene, id: string | null): Scene {
  if (id !== null && !scene.renders.some((r) => r.id === id)) return scene;
  return { ...scene, thumbnailRender: id };
}

/** The render shown as the thumbnail, if it still exists. */
export function thumbnailRender(scene: Scene): RenderRecord | null {
  return scene.renders.find((r) => r.id === scene.thumbnailRender) ?? null;
}

/** A new render id: time-ordered and unique enough within a project. */
export function newRenderId(now: Date = new Date(), random: () => number = Math.random): string {
  return `r${now.getTime().toString(36)}${Math.floor(random() * 36 ** 4).toString(36).padStart(4, "0")}`;
}
