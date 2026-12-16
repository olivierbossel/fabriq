import type { Aspect, CameraPreset, SceneCamera } from "@timbr/project-file";
import type { Vec3 } from "../preview3d";
import type { PlacedMeuble } from "./placement";
import type { Box3, RoomLayout } from "./room";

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
/** The least turn of a three-quarter view in a narrow room, degrees. */
const LEAST_TURN = 8;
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

/** The room as the camera needs it; a room made from a plan has its walls (a standard one is a rectangle). */
export type CameraRoom = Pick<RoomLayout, "width" | "depth" | "height"> & Partial<Pick<RoomLayout, "plan" | "walls">>;

/**
 * The share (0–1) of the way from `from` (in the room) to `to` the camera can go and stay clear of the walls. In a room
 * whose front walls are hidden it can go all the way.
 */
function wayInside(from: Vec3, to: Vec3, room: CameraRoom): number {
  if (room.plan) {
    if (room.plan.cutaway) return 1;
    const d = [to[0] - from[0], to[2] - from[2]] as const;
    let k = 1;
    for (const w of room.walls ?? []) {
      // Where the way meets the wall's line, short of it by the clearance.
      const toward = -(d[0] * w.normal[0] + d[1] * w.normal[1]);
      const gap = (from[0] - w.a[0]) * w.normal[0] + (from[2] - w.a[1]) * w.normal[1];
      const [reach, speed] = w.inner && gap < 0 ? [-gap, -toward] : [gap, toward];
      if (speed <= 1e-6 || reach < 0) continue;
      const t = reach / speed;
      const along = (from[0] + d[0] * t - w.a[0]) * w.dir[0] + (from[2] + d[1] * t - w.a[1]) * w.dir[1];
      if (along < -WALL_CLEARANCE || along > w.length + WALL_CLEARANCE) continue;
      k = Math.min(k, Math.max(0, (reach - WALL_CLEARANCE - (w.inner ? w.thickness / 2 : 0)) / speed));
    }
    return k;
  }
  const lim = { x: room.width / 2 - WALL_CLEARANCE, z0: WALL_CLEARANCE, z1: room.depth - WALL_CLEARANCE };
  return Math.min(
    1,
    to[2] > lim.z1 ? (lim.z1 - from[2]) / (to[2] - from[2]) : to[2] < lim.z0 ? (lim.z0 - from[2]) / (to[2] - from[2]) : 1,
    Math.abs(to[0]) > lim.x ? (Math.sign(to[0]) * lim.x - from[0]) / (to[0] - from[0]) : 1,
  );
}

/** Whether a point is past one of the room's side walls. */
function besideRoom(p: Vec3, room: CameraRoom): boolean {
  return (room.walls ?? []).some((w) => !w.inner && Math.abs(w.normal[0]) > Math.abs(w.normal[1]) && (p[0] - w.a[0]) * w.normal[0] + (p[2] - w.a[1]) * w.normal[1] < 0);
}

/** Where the camera frames a placed meuble from its front, inside the room. */
export function framePose(m: PlacedMeuble, cam: Pick<SceneCamera, "focalLength" | "aspect">, room: CameraRoom): { position: Vec3; target: Vec3 } {
  const a = (m.rotation * Math.PI) / 180;
  const dir: Vec3 = [Math.sin(a), 0, Math.cos(a)];
  const [w, h, d] = m.size;
  const dist = frameDistance({ min: [0, 0, 0], max: [w, h, 0] }, cam.focalLength, aspectRatio(cam.aspect));
  const target: Vec3 = [m.position[0], Math.min(h * 0.5, EYE_HEIGHT), m.position[2]];
  const reach = dist + d / 2;
  const eye = Math.max(EYE_HEIGHT, Math.min(h * 0.75, 1600));
  let position: Vec3 = [target[0] + dir[0] * reach, eye, target[2] + dir[2] * reach];
  const k = wayInside(target, position, room);
  if (k < 1) position = [target[0] + (position[0] - target[0]) * k, eye, target[2] + (position[2] - target[2]) * k];
  return { position, target };
}

/**
 * What is hidden of a room made from a plan seen from `eye`: the walls the camera is behind, the inner walls between it
 * and the furniture, the ceiling or a slope seen from above. Their ids (`ceiling` for the ceiling).
 */
export function hiddenFrom(eye: Vec3, r: Pick<RoomLayout, "plan" | "walls" | "obstacles" | "focus" | "height">): string[] {
  if (!r.plan?.cutaway) return [];
  const out: string[] = [];
  const f = r.focus;
  const seen = [f.min[0], (f.min[0] + f.max[0]) / 2, f.max[0]].map((x) => [x, f.max[2]] as const);
  for (const w of r.walls) {
    const side = (p: readonly [number, number]) => (p[0] - w.a[0]) * w.normal[0] + (p[1] - w.a[1]) * w.normal[1];
    const here = side([eye[0], eye[2]]);
    if (!w.inner) {
      if (here < 0) out.push(w.id);
      continue;
    }
    const between = seen.some((p) => {
      const there = side(p);
      if (here > 0 === there > 0) return false;
      const t = here / (here - there);
      const along = (eye[0] + (p[0] - eye[0]) * t - w.a[0]) * w.dir[0] + (eye[2] + (p[1] - eye[2]) * t - w.a[1]) * w.dir[1];
      return along > 0 && along < w.length;
    });
    if (between) out.push(w.id);
  }
  if (eye[1] > r.height) out.push("ceiling");
  for (const o of r.obstacles) {
    if (o.kind !== "slope") continue;
    const behind = o.obb.u[2];
    if ((eye[0] - o.obb.c[0]) * behind[0] + (eye[1] - o.obb.c[1]) * behind[1] + (eye[2] - o.obb.c[2]) * behind[2] > 0) out.push(o.id);
  }
  return out;
}

/**
 * The camera of a preset view: front, three-quarter from the left or right, or a close-up of the fronts; inside the
 * room (moved towards the furniture when a wall is in the way). The free view returns its stored pose.
 */
export function cameraPose(preset: CameraPreset, camera: Pick<SceneCamera, "focalLength" | "aspect" | "free">, box: Box3, room: CameraRoom): CameraPose {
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
  const reach = dist + (front - target[2]);
  const at = (deg: number): Vec3 => {
    const dir = rotateY([0, 0, 1], (deg * Math.PI) / 180);
    return [target[0] + dir[0] * reach, eye, target[2] + dir[2] * reach];
  };
  let position = at(turn);
  // Hidden walls let the camera step back, not aside: past a side wall, the picture would show the outside next to it.
  if (room.plan?.cutaway) {
    for (let deg = Math.abs(turn); deg > LEAST_TURN && besideRoom(position, room); deg -= 4) position = at(Math.sign(turn) * (deg - 4));
  }
  // Inside the room: walk back along the view line until the camera is clear of the walls.
  const k = wayInside(target, position, room);
  if (k < 1) position = [target[0] + (position[0] - target[0]) * k, eye, target[2] + (position[2] - target[2]) * k];
  return { position, target, fov };
}

/** Focus distance (mm) for depth of field: from the camera to the target. */
export function focusDistance(pose: CameraPose): number {
  return Math.hypot(pose.position[0] - pose.target[0], pose.position[1] - pose.target[1], pose.position[2] - pose.target[2]);
}
