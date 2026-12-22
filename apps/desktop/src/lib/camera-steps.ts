/**
 * Smooth camera moves in a 3D view drawn on demand. The view draws a frame only when something changes, so the first
 * frame of a move gets all the time since the last one (often seconds) and its transition jumps to the end at once.
 * The camera then advances at most this much per frame: every move (zoom, fit, preset views, wheel, orbit) starts as
 * smoothly as the next ones.
 */
export const MAX_CAMERA_STEP = 1 / 30;

/** Limits each step of the camera controls `c` (drei CameraControls) to `MAX_CAMERA_STEP`; returns the undo. */
export function steadyCameraSteps(c: { update(delta: number): boolean }): () => void {
  const own = Object.prototype.hasOwnProperty.call(c, "update") ? c.update : undefined;
  const update = c.update.bind(c);
  c.update = (delta: number) => update(Math.min(delta, MAX_CAMERA_STEP));
  return () => {
    if (own) c.update = own;
    else delete (c as { update?: unknown }).update;
  };
}
