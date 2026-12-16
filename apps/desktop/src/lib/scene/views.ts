import type { SceneCamera, SceneSettings, SceneView } from "@timbr/project-file";

/** The cameras of a scene kept under a name (DESIGN.md: Render, Saved views). Pure. */

const MAX_NAME = 80;

/** Keeps the camera as a new view, named by the first free "View n". */
export function saveView(views: readonly SceneView[], camera: SceneCamera, nameOf: (n: number) => string): { views: SceneView[]; id: string } {
  let k = 1;
  while (views.some((v) => v.id === `v${k}`)) k += 1;
  let n = views.length + 1;
  while (views.some((v) => v.name === nameOf(n))) n += 1;
  return { views: [...views, { id: `v${k}`, name: nameOf(n), camera }], id: `v${k}` };
}

/** Renames a view; an empty name keeps the one it had. */
export const renameView = (views: readonly SceneView[], id: string, name: string): SceneView[] =>
  views.map((v) => (v.id === id && name.trim() ? { ...v, name: name.trim().slice(0, MAX_NAME) } : v));

export const updateView = (views: readonly SceneView[], id: string, camera: SceneCamera): SceneView[] => views.map((v) => (v.id === id ? { ...v, camera } : v));

/** Whether the camera stands as the view has it (a free pose kept aside does not count). */
export function isView(v: SceneView, camera: SceneCamera): boolean {
  const key = (c: SceneCamera) => JSON.stringify([c.preset, c.focalLength, c.aspect, c.depthOfField, c.depthOfField ? c.fStop : null, c.preset === "free" ? c.free : null]);
  return key(v.camera) === key(camera);
}

/** The settings kept with a render: what the picture shows, without the project's other views. */
export const recordSettings = (s: SceneSettings, camera: SceneCamera = s.camera): SceneSettings => ({ ...s, camera, views: [] });
/** A render's settings used again: the views are the project's, not the picture's. */
export const reuseSettings = (now: SceneSettings, used: SceneSettings): SceneSettings => ({ ...used, views: now.views });
