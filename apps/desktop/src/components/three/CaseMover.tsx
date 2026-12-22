import type { DragAxis, PartLayout, Snap } from "@timbr/engine";
import { Html, Line } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Raycaster, Vector2, type Vector3 } from "three";
import { caseBoxes, designDelta, dragPlane, gapsBeside, guideLine, hitPlane, mmPerPx, type Plane } from "../../lib/editor/drag-3d";
import type { Vec3 } from "../../lib/preview3d";
import { isMac } from "../../lib/window-settings";

/** A cabinet moved by hand in the 3D view: the editor says which can move, and how far each one goes. */
export interface CaseMove {
  can: (cabinetId: string) => boolean;
  axes: (cabinetId: string) => readonly DragAxis[];
  /** The cabinet moved by `by` mm from where it was when the drag began; what it lined up with. */
  to: (cabinetId: string, by: Partial<Record<DragAxis, number>>, tolerance: number, free: boolean) => Snap[];
  end: (keep: boolean) => void;
}

/** The key that turns a drag into a move: ⌘ on macOS, Ctrl elsewhere. */
export const moveKey = (e: { metaKey: boolean; ctrlKey: boolean }) => (isMac() ? e.metaKey : e.ctrlKey);

/** Pixels within which an edge snaps. */
const SNAP_PX = 8;
/** A press is not a drag until the pointer has moved this far, px. */
const THRESHOLD = 4;
const CAPTURE = { capture: true } as const;

const vec = (v: Vector3): Vec3 => [v.x, v.y, v.z];

/**
 * Mod-drag of a cabinet in the 3D view. The camera does not move while the key is held; the cabinet slides on the floor
 * (or along the wall) under the pointer, its edges snap, and lines show what it lined up with, with the free space on
 * each side. Escape (or the mouse's back button) puts it back; letting go keeps it, one undo step.
 *
 * `start` is filled with the press handler the parts call: true when the press took the cabinet.
 */
export function CaseMover({ move, layout, hold, start, fov, color }: {
  move: CaseMove | undefined;
  layout: PartLayout;
  /** Set while a cabinet is dragged: the camera does not frame the furniture again under the pointer. */
  hold: MutableRefObject<boolean>;
  start: MutableRefObject<((cabinetId: string, e: ThreeEvent<PointerEvent>) => boolean) | null>;
  fov: number;
  color: string;
}) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const height = useThree((s) => s.size.height);
  const latest = useRef(move);
  latest.current = move;
  const [shown, setShown] = useState<{ id: string; snaps: Snap[] } | null>(null);
  const keyDown = useRef(false);
  const drag = useRef<{ id: string; axes: readonly DragAxis[]; plane: Plane; from: Vec3; at: [number, number]; tolerance: number; moved: boolean; stop: () => void } | null>(null);

  // A press with the key: the camera controls are off before they see it, so the press moves a cabinet, not the view.
  useEffect(() => {
    if (!move) return;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !moveKey(e) || e.target !== gl.domElement) return;
      keyDown.current = true;
      if (controls) controls.enabled = false;
    };
    const up = () => {
      if (!keyDown.current) return;
      keyDown.current = false;
      if (!drag.current && controls) controls.enabled = true;
    };
    window.addEventListener("pointerdown", down, CAPTURE);
    window.addEventListener("pointerup", up, CAPTURE);
    return () => {
      window.removeEventListener("pointerdown", down, CAPTURE);
      window.removeEventListener("pointerup", up, CAPTURE);
    };
  }, [move, gl, controls]);

  // Unmounted during a drag: the cabinet goes back.
  useEffect(() => () => drag.current?.stop(), []);

  start.current = (cabinetId, e) => {
    const m = latest.current;
    if (!m || !keyDown.current || drag.current || !m.can(cabinetId)) return false;
    e.stopPropagation();
    const axes = m.axes(cabinetId);
    const from = vec(e.point);
    const tolerance = mmPerPx(SNAP_PX, camera.position.distanceTo(e.point), fov, height);
    const ray = new Raycaster();
    const ndc = new Vector2();
    let swallow = false;
    const finish = (keep: boolean) => {
      const d = drag.current;
      if (!d) return;
      window.removeEventListener("pointermove", go, CAPTURE);
      window.removeEventListener("pointerup", up, CAPTURE);
      window.removeEventListener("keydown", key, CAPTURE);
      drag.current = null;
      hold.current = false;
      keyDown.current = false;
      if (controls) controls.enabled = true;
      setShown(null);
      swallow = d.moved;
      latest.current?.end(keep && d.moved);
    };
    const go = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(ev.clientX - d.at[0], ev.clientY - d.at[1]) < THRESHOLD) return;
      d.moved = true;
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = hitPlane(vec(ray.ray.origin), vec(ray.ray.direction), d.plane);
      if (!hit) return;
      const snaps = latest.current?.to(d.id, designDelta(d.from, hit, d.axes), d.tolerance, ev.altKey) ?? [];
      setShown({ id: d.id, snaps });
    };
    // Only the main button lets go: the mouse's back button is Escape.
    const up = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      finish(true);
      // The click that ends a drag does not select what is under the pointer.
      if (swallow) window.addEventListener("click", (c) => c.stopPropagation(), { capture: true, once: true });
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      finish(false);
    };
    drag.current = { id: cabinetId, axes, plane: dragPlane(axes, from), from, at: [e.nativeEvent.clientX, e.nativeEvent.clientY], tolerance, moved: false, stop: () => finish(false) };
    hold.current = true;
    window.addEventListener("pointermove", go, CAPTURE);
    window.addEventListener("pointerup", up, CAPTURE);
    window.addEventListener("keydown", key, CAPTURE);
    return true;
  };

  if (!shown) return null;
  const boxes = caseBoxes(layout.cabinets);
  const me = boxes.find((b) => b.id === shown.id);
  if (!me) return null;
  const gaps = gapsBeside(boxes, shown.id);
  const fig = (v: number) => String(Math.round(v));
  return (
    <group>
      {shown.snaps.map((s, i) => {
        const other = boxes.find((b) => b.id === s.with);
        return other ? <Line key={i} points={guideLine(s.axis, s.at, me, other)} color={color} lineWidth={2} dashed={s.kind !== "touch"} dashSize={30} gapSize={20} /> : null;
      })}
      <Html position={[(me.x0 + me.x1) / 2, me.z1 + 60, -me.y0]} center zIndexRange={[20, 0]}>
        <div data-live data-snaps={shown.snaps.map((s) => `${s.axis}:${s.kind}`).join(" ")}
          className="pointer-events-none whitespace-nowrap rounded-sm bg-card/90 px-1.5 py-0.5 text-2xs tabular-nums text-foreground shadow-sm">
          {gaps.left !== null && <span data-gap="left">← {fig(gaps.left)}</span>}
          {gaps.left !== null && gaps.right !== null && <span className="text-muted-foreground"> · </span>}
          {gaps.right !== null && <span data-gap="right">{fig(gaps.right)} →</span>}
          {gaps.left === null && gaps.right === null && <span>{fig(me.x0)}</span>}
        </div>
      </Html>
    </group>
  );
}
