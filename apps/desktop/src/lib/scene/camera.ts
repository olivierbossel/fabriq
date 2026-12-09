import type { Aspect, CameraPreset, SceneCamera } from "@timbr/project-file";
import type { Vec3 } from "../preview3d";
import type { Box3 } from "./room";

/**
 * Camera framing for presentation renders. Pure. Focal lengths are 35 mm equivalent (36 × 24 mm film, measured on the
 * diagonal so a portrait or square image keeps the same field of view); room coordinates in mm (see room.ts).
 */

/** Diagonal of 35 mm film, mm. */
export const FILM_DIAGONAL = Math.hypot(36, 24);
/** Where the photographer's eye is, mm from the floor. */
export const EYE_HEIGHT = 1250;
/** Turn of the three-quarter views, degrees. */
export const THREE_QUARTER = 32;
/** Room kept between the camera and a wall, mm. */
export const WALL_CLEARANCE = 150;

/** Width over height of an output aspect. */
export function aspectRatio(a: Aspect): number {
  switch (a) {
    case "16:9": return 16 / 9;
    case "4:3": return 4 / 3;
    case "1:1": return 1;
    case "a4": return 1 / Math.SQRT2;
  }
}

/** Pixel size of the output for its long side; even sizes so encoders and readbacks stay aligned. */
export function outputSize(aspect: Aspect, longSide: number): { width: number; height: number } {
  const r = aspectRatio(aspect);
  const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);
  return r >= 1 ? { width: even(longSide), height: even(longSide / r) } : { width: even(longSide * r), height: even(longSide) };
}

/** Vertical and horizontal fields of view (radians) of a focal length at an aspect. */
export function fieldOfView(focalLength: number, aspect: number): { vertical: number; horizontal: number } {
  const filmH = FILM_DIAGONAL / Math.hypot(aspect, 1);
  const filmW = filmH * aspect;
  return { vertical: 2 * Math.atan(filmH / 2 / focalLength), horizontal: 2 * Math.atan(filmW / 2 / focalLength) };
}

/** The largest rectangle of an aspect inside a viewport, centred (the framing of the output in the view). */
export function fitFrame(viewW: number, viewH: number, aspect: number, margin = 0): { x: number; y: number; width: number; height: number } {
  const w = Math.max(0, viewW - 2 * margin);
  const h = Math.max(0, viewH - 2 * margin);
  const width = Math.min(w, h * aspect);
  const height = width / aspect;
  return { x: (viewW - width) / 2, y: (viewH - height) / 2, width, height };
}

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  /** Vertical field of view, degrees (three.js convention). */
  fov: number;
}

const rotateY = (v: Vec3, a: number): Vec3 => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];

/** Distance from the furniture's front at which a view frames it with a margin. */
export function frameDistance(box: Box3, focalLength: number, aspect: number, margin = 1.3): number {
  const { vertical, horizontal } = fieldOfView(focalLength, aspect);
  const w = (box.max[0] - box.min[0]) * margin;
  const h = Math.max(box.max[1] - box.min[1], 600) * margin;
  return Math.max(w / 2 / Math.tan(horizontal / 2), h / 2 / Math.tan(vertical / 2));
}

/** Depth the room needs in front of the furniture for the front view at this focal length. */
export function cameraDepth(box: Box3, camera: Pick<SceneCamera, "focalLength" | "aspect">): number {
  return Math.min(9000, frameDistance(box, camera.focalLength, aspectRatio(camera.aspect)) + WALL_CLEARANCE + 200);
}

/**
 * The camera of a preset view: front, three-quarter from the left or right, or a close-up of the fronts; inside the
 * room (moved towards the furniture when a wall is in the way). The free view returns its stored pose.
 */
export function cameraPose(preset: CameraPreset, camera: Pick<SceneCamera, "focalLength" | "aspect" | "free">, box: Box3, room: { width: number; depth: number; height: number }): CameraPose {
  const aspect = aspectRatio(camera.aspect);
  const fov = (fieldOfView(camera.focalLength, aspect).vertical * 180) / Math.PI;
  const cx = (box.min[0] + box.max[0]) / 2;
  const fh = box.max[1] - box.min[1];
  const front = box.max[2];
  if (preset === "free" && camera.free) return { position: camera.free.position, target: camera.free.target, fov };

  const closeUp = preset === "closeUp";
  const target: Vec3 = closeUp
    ? [cx + (box.max[0] - box.min[0]) * 0.18, fh * 0.6, front]
    : [cx, Math.min(fh * 0.5, EYE_HEIGHT), (box.min[2] + front) / 2];
  const dist = closeUp ? frameDistance(box, camera.focalLength, aspect, 0.75) : frameDistance(box, camera.focalLength, aspect);
  const turn = preset === "left" ? -THREE_QUARTER : preset === "right" ? THREE_QUARTER : closeUp ? -18 : 0;
  const eye = closeUp ? Math.max(fh * 0.62, 900) : Math.max(EYE_HEIGHT, Math.min(fh * 0.75, 1600));
  const dir = rotateY([0, 0, 1], (turn * Math.PI) / 180);
  const reach = dist + (front - target[2]);
  let position: Vec3 = [target[0] + dir[0] * reach, eye, target[2] + dir[2] * reach];
  // Inside the room: walk back along the view line until the camera is clear of the walls.
  const lim = { x: room.width / 2 - WALL_CLEARANCE, z: room.depth - WALL_CLEARANCE };
  const k = Math.min(
    1,
    position[2] > lim.z ? (lim.z - target[2]) / (position[2] - target[2]) : 1,
    Math.abs(position[0]) > lim.x ? (Math.sign(position[0]) * lim.x - target[0]) / (position[0] - target[0]) : 1,
  );
  if (k < 1) position = [target[0] + (position[0] - target[0]) * k, eye, target[2] + (position[2] - target[2]) * k];
  return { position, target, fov };
}

/** Focus distance (mm) for depth of field: from the camera to the target. */
export function focusDistance(pose: CameraPose): number {
  return Math.hypot(pose.position[0] - pose.target[0], pose.position[1] - pose.target[1], pose.position[2] - pose.target[2]);
}
