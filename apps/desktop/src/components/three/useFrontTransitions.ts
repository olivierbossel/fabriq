import { useFrame, useThree, type ThreeElements, type ThreeEvent } from "@react-three/fiber";
import { isDragPress } from "../../lib/context-menu/press";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Vector3, type Group, type Object3D } from "three";
import { closedPoint, DRAG_THRESHOLD_PX, dragAmount } from "../../lib/editor/front-drag";
import { FrontAnimator, type Retarget } from "../../lib/editor/front-transitions";
import { motionAt, moveKindOf, type FrontMotion } from "../../lib/editor/motion";
import { meetsOthers, overlapAt, refusalOf, type FrontInfo, type FrontScene, type ResolvedFronts } from "../../lib/editor/open-fronts";
import type { Vec3 } from "../../lib/preview3d";

/**
 * The fronts of a 3D view in motion: each front's group follows its opening `k` (0–1 of its full motion), which a
 * `FrontAnimator` carries to the resolved pose whenever it changes (see `lib/editor/front-transitions.ts`). Frames are
 * asked for only while something moves (the canvases render on demand). With `interact`, a front can be clicked (open
 * or shut) or dragged (opened by hand); the camera does not orbit meanwhile.
 *
 * Whatever the user does with a front is their last action: the resolver satisfies it first (`interact.plan`) and the
 * fronts in its way make way. A drag follows that plan live (the others move aside as it goes, the dragged front waits
 * while one is still in its way), so the release keeps the front where it was let go. A front that cannot open at all,
 * even with every other front out of its way, does not move: the view shows a no-go cursor and `onRefuse` says why.
 */

export interface FrontInteraction {
  /** A click on a front: `shownOpen` tells whether it is open in the scene now. */
  onToggle: (source: string, shownOpen: boolean) => void;
  /** A drag ended with the front open by `k` (0–1). */
  onDrag: (source: string, k: number) => void;
  /** A press became a drag. */
  onDragStart?: (() => void) | undefined;
  /** Every front's resolved pose if `source` were left open by `k` (0–1) as the user's last action. */
  plan: (source: string, k: number) => ResolvedFronts;
  /** A front asked open stays shut even with every other front out of its way (`r`: the plan that says why). */
  onRefuse: (source: string, r: ResolvedFronts) => void;
}

export interface FrontTransitions {
  animator: FrontAnimator;
  /** Ref callback for a front's group. */
  register: (source: string) => (g: Group | null) => void;
  /** Every front at its final pose at once, groups placed (before a render). */
  settle: () => void;
  /** Pointer handlers for a front's group (none when not interactive). */
  handlers: (source: string) => Partial<Pick<ThreeElements["group"], "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onPointerOver" | "onPointerOut">>;
  /** Pointer handlers for still parts: they stop a press from reaching a front behind them. */
  still: Partial<Pick<ThreeElements["group"], "onPointerDown">>;
  /** Whether a drag is under way (a click that follows is not a selection). */
  dragging: () => boolean;
}

/** Default placement: the group sits at the pivot and turns or slides by the front's opening. */
export function placeFront(g: Group, full: FrontMotion, k: number, extra: Vec3 = [0, 0, 0]) {
  const pivot: Vec3 = full.kind === "turn" ? full.pivot : [0, 0, 0];
  const scaled = motionAt(full, k);
  g.position.set(pivot[0] + extra[0] + scaled.offset[0], pivot[1] + extra[1] + scaled.offset[1], pivot[2] + extra[2] + scaled.offset[2]);
  g.rotation.set(...scaled.rotation);
  levelHanging(g);
}

/** What hangs from a piece that turns stays upright (a wardrobe lift's pull rod, see `HangingFitting`). */
export function levelHanging(g: Group) {
  for (const c of g.children) if (c.userData.hangs) c.rotation.set(-g.rotation.x, -g.rotation.y, 0);
}

export function useFrontTransitions({ full, amounts, info, scene, reduced, root, interact, place }: {
  /** Every moving front's full motion (hardware limit). */
  full: ReadonlyMap<string, FrontMotion>;
  /** Resolved openings (0–1) to head for. */
  amounts: ReadonlyMap<string, number>;
  /** Fronts in list order (the stagger follows it). */
  info: readonly FrontInfo[];
  /** Collision scene for the checks of the transitions and the drags. */
  scene: FrontScene | null;
  reduced: boolean;
  /** The group whose frame is the furniture's scene coordinates (mm). */
  root: RefObject<Object3D | null>;
  interact: FrontInteraction | null;
  /** Places a front's group (default `placeFront`). */
  place?: ((source: string, g: Group, k: number) => void) | undefined;
}): FrontTransitions {
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as { enabled: boolean } | null;
  const animator = useMemo(() => new FrontAnimator(), []);
  const groups = useRef(new Map<string, Group>());
  // Before the first frame: the poses given with the props (the group positions) are already the asked ones.
  for (const [source, m] of full) animator.seed(source, moveKindOf(m), amounts.get(source) ?? 0);
  const latest = useRef({ full, place, interact, scene });
  latest.current = { full, place, interact, scene };

  const apply = useCallback(() => {
    const { full: f, place: p } = latest.current;
    for (const [source, g] of groups.current) {
      const k = animator.value(source);
      if (p) p(source, g, k);
      else {
        const m = f.get(source);
        if (m) placeFront(g, m, k);
      }
    }
  }, [animator]);

  // New targets: the fronts move there, in the choreographed order.
  useLayoutEffect(() => {
    const order = new Map(info.map((f, i) => [f.source, i]));
    const targets = new Map<string, Retarget>();
    for (const [source, m] of full) targets.set(source, { kind: moveKindOf(m), target: amounts.get(source) ?? 0, order: order.get(source) ?? info.length });
    animator.retarget(targets, { reduced, check: scene ? (k) => overlapAt(scene, k) : undefined });
    apply();
    invalidate();
  }, [animator, full, amounts, info, scene, reduced, apply, invalidate]);

  // Dragging: the grabbed point (front closed, furniture mm) follows the pointer on screen.
  const drag = useRef<{
    source: string; pointerId: number; start: [number, number]; grab: Vec3; hi: number; moved: boolean; controls: boolean;
    /** The opening asked by the pointer (what the release commits), and the one waiting for a front still in the way. */
    want: number | null; waiting: number | null; refused: boolean;
  } | null>(null);
  /** Moves the dragged front to `k` unless a front making way for it is still there; then it waits. */
  const follow = useCallback(() => {
    const d = drag.current;
    const sc = latest.current.scene;
    if (!d || d.waiting === null) return;
    if (sc && meetsOthers(sc, d.source, d.waiting, animator.values())) return;
    animator.set(d.source, d.waiting);
    d.waiting = null;
  }, [animator]);

  // With rendering on demand, the first frame after a pause gets the whole pause as dt: it counts as one frame.
  const running = useRef(false);
  useFrame((_, rawDt) => {
    const dt = running.current ? Math.min(rawDt, 0.05) : 1 / 60;
    const busy = animator.busy && animator.step(dt);
    follow();
    apply();
    const waiting = drag.current?.waiting != null;
    running.current = busy || waiting;
    if (busy || waiting) invalidate();
  });

  const register = useCallback((source: string) => (g: Group | null) => {
    if (g) {
      groups.current.set(source, g);
      const m = latest.current.full.get(source);
      const k = animator.value(source);
      if (latest.current.place) latest.current.place(source, g, k);
      else if (m) placeFront(g, m, k);
    } else groups.current.delete(source);
  }, [animator]);

  const settle = useCallback(() => {
    animator.settle();
    apply();
  }, [animator, apply]);

  const pixel = useCallback((e: ThreeEvent<PointerEvent>): [number, number] => {
    const r = gl.domElement.getBoundingClientRect();
    return [e.nativeEvent.clientX - r.left, e.nativeEvent.clientY - r.top];
  }, [gl]);
  const project = useCallback((p: Vec3): [number, number] => {
    const o = root.current;
    const v = new Vector3(...p);
    if (o) v.applyMatrix4(o.matrixWorld);
    v.project(camera);
    const r = gl.domElement.getBoundingClientRect();
    return [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height];
  }, [root, camera, gl]);
  const cursor = useCallback((c: string | null) => {
    if (c) gl.domElement.style.cursor = c;
    else gl.domElement.style.removeProperty("cursor");
  }, [gl]);
  // A front that cannot open shows a no-go cursor for a moment (and while the pointer stays on it).
  const refusedAt = useRef<string | null>(null);
  const refuse = useCallback((source: string, r: ResolvedFronts) => {
    refusedAt.current = source;
    cursor("not-allowed");
    latest.current.interact?.onRefuse(source, r);
  }, [cursor]);
  const end = useCallback((commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (controls) controls.enabled = d.controls;
    if (!d.refused) cursor("grab");
    const it = latest.current.interact;
    if (!commit || !it || d.refused) return;
    if (d.moved) {
      if (d.want !== null) it.onDrag(d.source, d.want);
      return;
    }
    const shownOpen = (animator.targets().get(d.source) ?? 0) > 1e-3;
    if (!shownOpen) {
      // Asked open: refused at once when it cannot open at all, instead of opening and shutting again.
      const r = it.plan(d.source, 1);
      if (refusalOf(r, d.source)) {
        refuse(d.source, r);
        return;
      }
    }
    it.onToggle(d.source, shownOpen);
  }, [animator, controls, cursor, refuse]);
  // A view that stops being interactive (a render starts) drops a drag under way.
  useEffect(() => {
    if (!interact) end(false);
  }, [interact, end]);

  const handlers = useCallback((source: string): ReturnType<FrontTransitions["handlers"]> => {
    if (!interact) return {};
    return {
      onPointerDown: (e) => {
        if (!isDragPress(e) || drag.current) return;
        e.stopPropagation();
        const m = latest.current.full.get(source);
        const o = root.current;
        if (!m || !o) return;
        (e.target as unknown as Element).setPointerCapture(e.pointerId);
        const local = o.worldToLocal(e.point.clone());
        const grab = closedPoint(m, [local.x, local.y, local.z], animator.value(source));
        drag.current = { source, pointerId: e.pointerId, start: pixel(e), grab, hi: 1, moved: false, controls: controls?.enabled ?? true, want: null, waiting: null, refused: false };
        // The camera does not orbit while a front is held.
        if (controls) controls.enabled = false;
      },
      onPointerMove: (e) => {
        const d = drag.current;
        if (!d || d.source !== source || d.pointerId !== e.pointerId) return;
        e.stopPropagation();
        const at = pixel(e);
        if (!d.moved && Math.hypot(at[0] - d.start[0], at[1] - d.start[1]) < DRAG_THRESHOLD_PX) return;
        const m = latest.current.full.get(source);
        if (!m) return;
        const it = latest.current.interact;
        if (!it || d.refused) return;
        if (!d.moved) {
          d.moved = true;
          it.onDragStart?.();
          // As far as the resolver lets it open as the user's last action (the others making way).
          const r = it.plan(source, 1);
          d.hi = r.amounts.get(source) ?? 0;
          if (d.hi <= 1e-3 && animator.value(source) <= 1e-3) {
            d.refused = true;
            refuse(source, r);
            return;
          }
          cursor("grabbing");
        }
        const k = dragAmount({ full: m, grab: d.grab, project, pointer: at, range: [0, d.hi], prev: d.want ?? animator.value(source) });
        if (d.want !== null && Math.abs(k - d.want) < 5e-4) return;
        // The plan for this opening: the others head where it puts them, the dragged front follows when it is free.
        const plan = it.plan(source, k);
        for (const [s, v] of plan.amounts) if (s !== source) animator.head(s, v);
        d.want = k;
        d.waiting = plan.amounts.get(source) ?? k;
        follow();
        apply();
        invalidate();
      },
      onPointerUp: (e) => {
        const d = drag.current;
        if (!d || d.source !== source || d.pointerId !== e.pointerId) return;
        e.stopPropagation();
        (e.target as unknown as Element).releasePointerCapture(e.pointerId);
        end(true);
      },
      onPointerCancel: () => end(false),
      onPointerOver: (e) => {
        e.stopPropagation();
        if (!drag.current) cursor(refusedAt.current === source ? "not-allowed" : "grab");
      },
      onPointerOut: () => {
        refusedAt.current = null;
        if (!drag.current) cursor(null);
      },
    };
  }, [interact, animator, root, pixel, controls, cursor, project, apply, invalidate, end, follow, refuse]);

  const still = useMemo(() => (interact ? { onPointerDown: (e: ThreeEvent<PointerEvent>) => e.stopPropagation() } : {}), [interact]);
  const dragging = useCallback(() => drag.current?.moved ?? false, []);

  return { animator, register, settle, handlers, still, dragging };
}
