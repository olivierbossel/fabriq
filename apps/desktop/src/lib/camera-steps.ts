/**
 * Smooth camera moves in a 3D view drawn on demand. The view draws a frame only when something changes, so the first
 * frame of a move gets all the time since the last one (often seconds) and its transition jumps to the end at once.
 * That first frame counts as one frame (`FIRST_STEP`); once the camera moves, it follows real time, up to `MAX_STEP` a
 * frame, so a move takes the same time on a slow machine. Every move (zoom, fit, preset views, wheel, orbit) starts as
 * smoothly as the next ones.
 */
export const FIRST_STEP = 1 / 60;
/** The longest step of a moving camera, seconds: a very slow frame does not jump either. */
export const MAX_STEP = 0.1;

/** Steadies each step of the camera controls `c` (drei CameraControls); returns the undo. */
export function steadyCameraSteps(c: { update(delta: number): boolean }): () => void {
  const own = Object.prototype.hasOwnProperty.call(c, "update") ? c.update : undefined;
  const update = c.update.bind(c);
  let moving = false;
  c.update = (delta: number) => {
    moving = update(moving ? Math.min(delta, MAX_STEP) : Math.min(delta, FIRST_STEP));
    return moving;
  };
  return () => {
    if (own) c.update = own;
    else delete (c as { update?: unknown }).update;
  };
}
