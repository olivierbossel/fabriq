import type { PartLayout, PieceDepth, PieceDepthState } from "@timbr/engine";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { MoveHorizontal } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { Raycaster, Vector2, Vector3 } from "three";
import { useI18n } from "../../i18n";
import { mmPerPx } from "../../lib/editor/drag-3d";
import { alongLine, pieceGrip, snapDepth } from "../../lib/editor/piece-depth-grip";
import type { Vec3 } from "../../lib/preview3d";
import { heldKeys, KEYMAP, useShortcuts } from "../../lib/shortcuts";

/** The selected piece of the unit moved in depth by its handle in the 3D view. */
export interface PieceDepthMove {
  source: string;
  /** The handle's accessible name. */
  name: string;
  /** Where the piece stands now, and in words. */
  state: PieceDepthState;
  text: string;
  /** The drag's draft. */
  to: (depth: PieceDepth) => void;
  /** The drag ends: kept (one undo step) or put back. */
  end: (keep: boolean) => void;
  /** A step by key: recorded at once. */
  set: (depth: PieceDepth) => void;
}

/** Pixels within which the piece snaps, and those a press moves before it is a drag. */
const SNAP_PX = 8;
const THRESHOLD = 4;
const CAPTURE = { capture: true } as const;
const vec = (v: Vector3): Vec3 => [v.x, v.y, v.z];

/**
 * The handle on the front face of the selected fascia, filler or plinth front: dragged, the piece slides along its
 * cabinet's depth and snaps to the fronts and the carcass (Alt: not); Escape puts it back. Arrow keys: 1 mm, Shift 10 mm.
 *
 * It is drawn in `portal`, beside the canvas and not in it: the canvas is an image, whose content assistive tools skip.
 */
export function PieceDepthGrip({ move, layout, hold, fov, portal }: {
  move: PieceDepthMove;
  layout: PartLayout;
  /** Set while the piece is dragged: the camera does not frame the furniture again under the pointer. */
  hold: MutableRefObject<boolean>;
  fov: number;
  portal: RefObject<HTMLDivElement | null>;
}) {
  const { t } = useI18n();
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const height = useThree((s) => s.size.height);
  const latest = useRef(move);
  latest.current = move;
  const stop = useRef<(() => void) | null>(null);
  const [dragging, setDragging] = useState(false);
  const arrow = useRef<HTMLSpanElement>(null);
  // Unmounted during a drag: the piece goes back.
  useEffect(() => () => stop.current?.(), []);
  // Escape puts the piece back, instead of leaving it as the editor's own Escape does.
  useShortcuts("tool", dragging ? [{ id: "cancelDrag", keys: KEYMAP.tool.cancelDrag, label: t.keys.a.cancelDrag, group: "edit", run: () => stop.current?.() }, ...heldKeys(t)] : null);
  const grip = pieceGrip(layout, move.source);
  // The arrow lies the way the piece slides, as the camera sees it.
  useFrame(({ size }) => {
    if (!grip || !arrow.current) return;
    const seen = (by: number) => new Vector3(...grip.at).addScaledVector(new Vector3(...grip.back), by).project(camera);
    const [a, b] = [seen(0), seen(50)];
    arrow.current.style.transform = `rotate(${Math.atan2((a.y - b.y) * size.height, (b.x - a.x) * size.width)}rad)`;
  });
  if (!grip) return null;

  const press = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || stop.current) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    const { at, back } = grip;
    const start = latest.current.state;
    const tolerance = mmPerPx(SNAP_PX, camera.position.distanceTo(new Vector3(...at)), fov, height);
    const ray = new Raycaster();
    const reach = (x: number, y: number) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
      return alongLine(vec(ray.ray.origin), vec(ray.ray.direction), at, back);
    };
    const from = reach(e.clientX, e.clientY);
    const [fx, fy] = [e.clientX, e.clientY];
    let moved = false;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - fx, ev.clientY - fy) < THRESHOLD) return;
      const now = reach(ev.clientX, ev.clientY);
      if (now === null || from === null) return;
      if (!moved) {
        moved = true;
        hold.current = true;
        setDragging(true);
      }
      latest.current.to(snapDepth(start.at + now - from, start, tolerance, ev.altKey));
    };
    const finish = (keep: boolean) => {
      window.removeEventListener("pointermove", go, CAPTURE);
      window.removeEventListener("pointerup", up, CAPTURE);
      window.removeEventListener("pointercancel", cancel, CAPTURE);
      stop.current = null;
      hold.current = false;
      setDragging(false);
      if (moved) latest.current.end(keep);
    };
    // Only the main button lets go: the mouse's back button is Escape.
    const up = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const swallow = moved;
      finish(true);
      // The click that ends a drag does not select what is under the pointer.
      if (!swallow) return;
      const click = (c: MouseEvent) => c.stopPropagation();
      window.addEventListener("click", click, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", click, CAPTURE), 0);
    };
    const cancel = () => finish(false);
    stop.current = cancel;
    window.addEventListener("pointermove", go, CAPTURE);
    window.addEventListener("pointerup", up, CAPTURE);
    window.addEventListener("pointercancel", cancel, CAPTURE);
  };

  const step = (e: ReactKeyboardEvent) => {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!dir || stop.current) return;
    e.preventDefault();
    e.stopPropagation();
    const { state } = latest.current;
    const next = snapDepth(state.at + dir * (e.shiftKey ? 10 : 1), state, 0, true);
    if (next !== state.at && !(next === "fronts" && state.at === state.fronts)) latest.current.set(next);
  };

  return (
    <Html position={grip.at} center portal={portal as RefObject<HTMLElement>} zIndexRange={[20, 0]}>
      <div className="relative">
        <span role="slider" tabIndex={0} aria-label={move.name} aria-valuenow={move.state.at} aria-valuemin={move.state.fronts} aria-valuemax={move.state.max} aria-valuetext={move.text}
          onPointerDown={press} onKeyDown={step} onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto flex size-6 cursor-move touch-none items-center justify-center rounded-full border-2 border-highlight bg-card text-highlight shadow-sm outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <span ref={arrow} aria-hidden className="flex"><MoveHorizontal className="size-3.5" /></span>
        </span>
        {dragging && (
          <span data-live className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-sm bg-card/90 px-1.5 py-0.5 text-2xs tabular-nums text-foreground shadow-sm">{move.text}</span>
        )}
      </div>
    </Html>
  );
}
