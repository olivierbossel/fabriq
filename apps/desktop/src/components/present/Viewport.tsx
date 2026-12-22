import type { Board, PartLayout, ResolvedCabinet } from "@timbr/engine";
import { steadyCameraSteps } from "../../lib/camera-steps";
import { isDragPress } from "../../lib/context-menu/press";
import type { SceneFitting } from "../../lib/editor/scene-fittings";
import { placementOf, type MeublePlacement, type SceneObject, type SceneSettings } from "@timbr/project-file";
import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { Color, RectAreaLight, Vector3, type DirectionalLight, type Group, type HemisphereLight, type Scene } from "three";
import { PhysicalCamera } from "three-gpu-pathtracer";
import { WebGPURenderer } from "three/webgpu";
import { frontMotions, sceneHandles } from "../../lib/editor/motion";
import { customBase, frontList, frontScene, openRequest, requestFront, resolveOpenFronts, type OpenEntry, type ResolvedFronts } from "../../lib/editor/open-fronts";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useFrontTransitions, type FrontInteraction, type FrontTransitions } from "../three/useFrontTransitions";
import type { SceneHit } from "../../lib/context-menu/scene";
import { sceneBounds, type Vec3 } from "../../lib/preview3d";
import { aspectRatio, cameraDepth, cameraPose, fitFrame, focusDistance, framePose, hiddenFrom, outputSize, type CameraPose } from "../../lib/scene/camera";
import { moveObject, roomObjects, shownObjects, type ObjectMove } from "../../lib/scene/objects";
import { moveTowards, placeAt, placeExactly, toLocal, turn, type Blocked, type Move, type PlacedMeuble, type RoomLimits } from "../../lib/scene/placement";
import { ENVIRONMENT_SPECS } from "../../lib/scene/presets";
import { frontObstacles, limitsOf, roomLayout, windowsOf, type Box3, type RoomLayout } from "../../lib/scene/room";
import { ShelfDecor } from "./Decor";
import { EnvironmentStore, placeEnvironment, type LoadedEnvironment, type PlacedEnvironment } from "./environment";
import { FurnitureModel, type CarcassHandlers } from "./FurnitureModel";
import { MaterialKit } from "./materials";
import type { FinishOf } from "../../lib/textures/service";
import { FloorMark, Props } from "./Props";
import { SceneRenderer, type RenderedImage, type RenderProgress } from "./render";
import { RoomModel } from "./RoomModel";

/**
 * The presentation viewport: a WebGPU canvas at the output's aspect (the frame of the final image, centred in the
 * space), showing the room, the project's meubles and the props under the chosen HDRI, from the chosen camera.
 * Orbiting makes the camera free (reported up to be saved). A meuble is moved by dragging its carcass on the floor
 * (placement.ts: it snaps, slides and never overlaps). Renders (path-traced or fast) are asked for through `handle`,
 * which also turns, places and frames a meuble.
 */

export interface ViewportHandle {
  /** Renders with the settings; `hd` is the downloaded 4k HDRI of the environment, used for this render only. */
  render(onProgress: (p: RenderProgress) => void, hd?: Uint8Array | null): Promise<RenderedImage | null>;
  stop(): void;
  cancel(): void;
  /** Turns a meuble shown by `by` degrees about its centre, unless something is in the way (null: not shown). */
  turn(id: string, by: number): Move | null;
  /** Puts a meuble shown at a typed place, unless something is in the way (null: not shown). */
  place(id: string, at: { x: number; y: number | null; rotation: number }): Move | null;
  /** Where the camera frames one meuble from the front (null: not shown). */
  frame(id: string): { position: Vec3; target: Vec3 } | null;
  /** Where each meuble shown stands now (the automatic ones included). */
  placed(): readonly PlacedMeuble[];
}

/** One meuble of the project as built, for the scene. */
export interface FurnitureInput {
  id: string;
  name: string;
  layout: PartLayout;
  cabinets: readonly ResolvedCabinet[];
  boards: readonly Board[];
  /** The finish of each part (design over board). */
  finishOf?: FinishOf | undefined;
  /** The hardware shown on the furniture (hinges, runners, feet…). */
  fittings?: readonly SceneFitting[] | undefined;
}

const BACKDROP = "#d8d5cf";
/** Exposure of a path-traced room past the preview's (the preview lights the room by the whole sky, unshadowed). */
const INTERIOR_EXPOSURE = 4;
/** Share of the sky's light kept in the rasterised preview of a room (no occlusion by the walls there). */
const PREVIEW_INDOOR_SKY = 0.25;
/**
 * Rasterised, there is no light bouncing off the sunlit floor and walls, which warms a real room: a hemisphere light
 * stands in for it, with this fraction of the sun's intensity.
 */
const PREVIEW_BOUNCE = 0.09;
/** The same stand-in for the daylight the window lets in, at this multiple of the sky portal's radiance. */
const PREVIEW_PORTAL = 1;

/** The WebGPU renderer of the canvas (a stable function: a new one would make React Three Fiber build another renderer). */
async function createRenderer(props: unknown) {
  const renderer = new WebGPURenderer({ ...(props as ConstructorParameters<typeof WebGPURenderer>[0]), antialias: true });
  await renderer.init();
  return renderer;
}

/** What the viewport reports and asks about the fronts (each event names its meuble) and the meubles' places. */
export interface FrontsEvents {
  /** The resolved poses of a meuble's fronts, and the resolver of its scene (room and other meubles included). */
  onFronts?: ((meuble: string, r: ResolvedFronts, resolve: (open: readonly OpenEntry[]) => ResolvedFronts) => void) | undefined;
  /** `shownOpen`: the front is open in the scene (open or limited). */
  onFrontClick?: ((meuble: string, source: string, shownOpen: boolean) => void) | undefined;
  /** A front dragged open by `amount` (0–1 of its full opening). */
  onFrontDrag?: ((meuble: string, source: string, amount: number) => void) | undefined;
  /** A front asked open that cannot open at all (`r` says why). */
  onFrontRefuse?: ((meuble: string, source: string, r: ResolvedFronts) => void) | undefined;
  /** A meuble was pressed (it becomes the selected one). */
  onSelectMeuble?: ((meuble: string) => void) | undefined;
  /** A meuble was dragged to a new place; `blocked`: what stopped it on the way. */
  onPlaceMeuble?: ((meuble: string, at: Pick<MeublePlacement, "x" | "y">, blocked: Blocked | null) => void) | undefined;
  /** The room at rest: where every meuble shown stands, and the objects placed automatically. */
  onRoom?: ((room: RoomLayout) => void) | undefined;
  /** The object of the room being edited. */
  object?: string | null | undefined;
  /** Pointed at in a list: a unit or an object, framed on the floor. */
  lit?: { kind: "unit" | "object"; id: string } | null | undefined;
  /** An object was pressed. Without it, the objects only show. */
  onSelectObject?: ((id: string) => void) | undefined;
  /** An object was dragged: the whole list after it; `blocked`: what stopped it on the way. */
  onObjects?: ((objects: SceneObject[], blocked: Blocked | null) => void) | undefined;
  /** A unit or an object was right-clicked, before the menu opens. */
  onMenu?: ((hit: SceneHit) => void) | undefined;
}

export function Viewport({ settings, meubles, handle, onFreeCamera, busy, still, onLeaveStill, ...events }: {
  settings: SceneSettings;
  /** Every meuble of the project (the scene shows those its placements leave visible). */
  meubles: readonly FurnitureInput[];
  handle: Ref<ViewportHandle>;
  /** The camera was moved by hand: its pose in room coordinates (mm). */
  onFreeCamera: (pose: { position: Vec3; target: Vec3 }) => void;
  /** A render is under way: the camera stays put. */
  busy: boolean;
  /** The last render, shown over the preview until the view is pressed, scrolled or zoomed (`onLeaveStill`). */
  still?: { url: string; label: string } | null | undefined;
  onLeaveStill?: (() => void) | undefined;
} & FrontsEvents) {
  const box = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSpace({ width: el.clientWidth, height: el.clientHeight }));
    ro.observe(el);
    setSpace({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const aspect = aspectRatio(settings.camera.aspect);
  const frame = fitFrame(space.width, space.height, aspect, 16);
  const camera = useMemo(() => {
    const c = new PhysicalCamera(40, aspect, 0.05, 80);
    c.apertureBlades = 6;
    return c;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box} className="absolute inset-0">
      {frame.width > 0 && (
        <div className="absolute overflow-hidden rounded-md shadow-sm ring-1 ring-border" style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
          // Acting on the view brings the preview back; the press, scroll or zoom still goes through to it.
          onPointerDownCapture={still ? onLeaveStill : undefined} onWheelCapture={still ? onLeaveStill : undefined}>
          <Canvas
            frameloop="demand" shadows="percentage" flat linear dpr={[1, 2]} camera={camera}
            gl={createRenderer}>
            <Stage settings={settings} meubles={meubles} handle={handle} onFreeCamera={onFreeCamera} busy={busy} {...events} />
          </Canvas>
          {still && (
            <>
              <img src={still.url} alt="" draggable={false} className="pointer-events-none absolute inset-0 size-full object-contain" />
              <p role="status" className="pointer-events-none absolute top-2 left-2 rounded-md bg-black/55 px-2 py-1 text-xs text-white">{still.label}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}


/** Scene bounds of a build's layout, once per layout object. */
const boundsCache = new WeakMap<PartLayout, Box3>();
function boundsOf(layout: PartLayout): Box3 {
  let b = boundsCache.get(layout);
  if (!b) {
    b = sceneBounds(layout);
    boundsCache.set(layout, b);
  }
  return b;
}

type Drag = {
  id: string;
  pointerId: number;
  /** The floor point pressed, mm. */
  start: [number, number];
  from: PlacedMeuble;
  bounds: Box3;
  others: PlacedMeuble[];
  limits: RoomLimits;
  frozen: { width: number; depth: number };
  moved: boolean;
  last: Move | null;
  controls: boolean;
};

function Stage({ settings, meubles, handle, onFreeCamera, busy, onFronts, onFrontClick, onFrontDrag, onFrontRefuse, onSelectMeuble, onPlaceMeuble, onRoom, object, lit, onSelectObject, onObjects, onMenu }: {
  settings: SceneSettings;
  meubles: readonly FurnitureInput[];
  handle: Ref<ViewportHandle>;
  onFreeCamera: (pose: { position: Vec3; target: Vec3 }) => void;
  busy: boolean;
} & FrontsEvents) {
  const gl = useThree((s) => s.gl) as unknown as WebGPURenderer;
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as PhysicalCamera;
  const invalidate = useThree((s) => s.invalidate);
  const renderer = useMemo(() => new SceneRenderer(gl), [gl]);
  useEffect(() => () => renderer.dispose(), [renderer]);
  const kit = useMemo(() => new MaterialKit(), []);
  useEffect(() => () => kit.dispose(), [kit]);
  const store = useMemo(() => new EnvironmentStore(), []);
  useEffect(() => () => store.clear(), [store]);
  const onReady = useCallback(() => invalidate(), [invalidate]);

  const { room, environment, camera: cam } = settings;
  // Each meuble's placement (stable objects: the fronts resolve again only when theirs change).
  const placements = useMemo(() => new Map(meubles.map((m) => [m.id, placementOf(settings, m.id)])), [meubles, settings]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => meubles.filter((m) => placements.get(m.id)!.visible), [meubles, placements]);
  const boxes = useMemo(() => shown.map((m) => ({ id: m.id, bounds: boundsOf(m.layout), placement: placements.get(m.id)! })), [shown, placements]);
  const minDepth = useMemo(() => {
    const w = boxes.reduce((n, m) => n + m.bounds.max[0] - m.bounds.min[0], 0);
    const h = Math.max(0, ...boxes.map((m) => m.bounds.max[1] - m.bounds.min[1]));
    return cameraDepth({ min: [-w / 2, 0, 0], max: [w / 2, h, 0] }, cam);
  }, [boxes, cam]);
  // A meuble being dragged: where it is now, and the room's size kept as it was when the drag began.
  const [live, setLive] = useState<{ id: string; x: number; y: number | null; frozen: { width: number; depth: number } } | null>(null);
  const frozen = live?.frozen ?? null;
  // At rest (the stored places): the room, the props, the camera and the fronts' obstacles.
  const auto: RoomLayout = useMemo(() => roomLayout(room, boxes, minDepth, frozen), [room, boxes, minDepth, frozen]);
  const { objects: chosen, decor } = settings;
  const list = useMemo(() => roomObjects({ objects: chosen }, auto), [chosen, auto]);
  const rest: RoomLayout = useMemo(() => ({ ...auto, props: shownObjects({ objects: chosen, decor }, auto, list) }), [auto, chosen, decor, list]);
  // The objects while one is dragged.
  const [liveObjects, setLiveObjects] = useState<SceneObject[] | null>(null);
  const props = useMemo(() => (liveObjects ? shownObjects({ objects: liveObjects, decor }, auto, liveObjects) : rest.props), [liveObjects, decor, auto, rest.props]);
  // As shown: the dragged meuble where the pointer has it.
  const layout: RoomLayout = useMemo(() => {
    if (!live) return rest;
    const b = boxes.find((x) => x.id === live.id);
    const from = rest.meubles.find((x) => x.id === live.id);
    if (!b || !from) return rest;
    const moved = placeAt(b, { x: live.x, y: live.y, rotation: from.rotation });
    return { ...rest, meubles: rest.meubles.map((x) => (x.id === live.id ? moved : x)) };
  }, [rest, live, boxes]);
  useEffect(() => onRoom?.(auto), [auto, onRoom]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // Every meuble's front transitions, settled at once before a render.
  const settlers = useRef(new Map<string, FrontTransitions>());

  // The environment: read (1k bundled or 4k downloaded), its sun taken out, turned so the sun comes through the main window.
  const [loaded, setLoaded] = useState<LoadedEnvironment | null>(null);
  useEffect(() => {
    let live = true;
    void store.load(environment.id).then((e) => live && setLoaded(e)).catch(() => {});
    return () => {
      live = false;
    };
  }, [store, environment.id]);
  // The way each window looks out, the main one first: the sun comes through that one.
  const ways = windowsOf(rest).map((w) => w.out);
  const waysKey = ways.join("|");
  const placed: PlacedEnvironment | null = useMemo(() => (loaded && loaded.id === environment.id ? placeEnvironment(loaded, environment.rotation, ways) : null), [loaded, environment.id, environment.rotation, waysKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => placed?.texture.dispose(), [placed]);

  const sun = useRef<DirectionalLight>(null);
  const bounce = useRef<HemisphereLight>(null);
  useEffect(() => {
    const spec = ENVIRONMENT_SPECS[environment.id];
    renderer.setGrade({ exposure: spec.exposure, whiteBalance: spec.whiteBalance, vignette: 0.16 });
    const s = scene as Scene & { environmentIntensity: number; backgroundIntensity: number; backgroundBlurriness: number };
    if (placed) {
      s.environment = placed.texture;
      s.background = environment.background === "hidden" ? new Color(BACKDROP) : placed.texture;
      s.backgroundBlurriness = environment.background === "blurred" ? 0.3 : 0;
    }
    // Rasterised, the sky lights every surface unshadowed: indoors it is turned down so the preview reads like the room.
    s.environmentIntensity = environment.intensity * (layout.studio ? 1 : PREVIEW_INDOOR_SKY);
    s.backgroundIntensity = environment.intensity;
    const light = sun.current;
    if (light) {
      const d = placed?.sun?.direction ?? [0.6, 0.6, 0.5];
      light.visible = !!placed?.sun;
      light.color.setRGB(...(placed?.sun?.color ?? [1, 1, 1]));
      light.intensity = (placed?.sun?.intensity ?? 0) * environment.intensity;
      const cx = 0;
      const cz = layout.depth / 2 / 1000;
      light.position.set(cx + d[0] * 12, d[1] * 12, cz + d[2] * 12);
      light.target.position.set(cx, 0, cz);
      light.target.updateMatrixWorld();
    }
    const fill = bounce.current;
    if (fill && placed) {
      // Daylight through the window (the sky portal's colour) and the sun bouncing off the floor.
      const [r, g, b] = placed.portals[0]!.color;
      const [sr, sg, sb] = placed.sun?.color ?? [r, g, b];
      fill.visible = !layout.studio;
      fill.color.setRGB(r, g, b);
      fill.groundColor.setRGB(sr * 0.8, sg * 0.7, sb * 0.55);
      fill.intensity = (placed.portals[0]!.radiance * PREVIEW_PORTAL + (placed.sun?.intensity ?? 0) * PREVIEW_BOUNCE) * environment.intensity;
    }
    invalidate();
  }, [placed, environment, scene, renderer, invalidate, layout.depth, layout.studio]);

  // Camera: the preset's pose (or the free one); depth of field on the target.
    const controls = useRef<CameraControls>(null);
    // Every move starts smoothly, even the first after the view sat still (camera-steps.ts).
    useEffect(() => (controls.current ? steadyCameraSteps(controls.current) : undefined), []);
  const pose: CameraPose = useMemo(() => cameraPose(cam.preset, cam, rest.focus, rest), [cam, rest]);
  const settingCamera = useRef(false);
  const seeThroughRef = useRef(() => {});
  const applied = useRef<string | null>(null);
  useEffect(() => {
    camera.fov = pose.fov;
    camera.aspect = aspectRatio(cam.aspect);
    camera.fStop = cam.depthOfField ? cam.fStop : 1e6;
    camera.focusDistance = focusDistance(pose) / 1000;
    camera.updateProjectionMatrix();
    const c = controls.current;
    if (!c) return;
    // The same pose again (a door opened, a meuble shown: the scene changed, not the view) leaves the camera where it is.
    const key = `${pose.position.join()}|${pose.target.join()}`;
    if (applied.current === key) return;
    applied.current = key;
    settingCamera.current = true;
    void c.setLookAt(pose.position[0] / 1000, pose.position[1] / 1000, pose.position[2] / 1000, pose.target[0] / 1000, pose.target[1] / 1000, pose.target[2] / 1000, false).then(() => {
      settingCamera.current = false;
      seeThroughRef.current();
      invalidate();
    });
  }, [pose, cam.aspect, cam.depthOfField, cam.fStop, camera, invalidate]);

  // A room made from a plan: what stands between the camera and the furniture is hidden, as the camera moves.
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const restRef = useRef(rest);
  restRef.current = rest;
  const seeThrough = useCallback(() => {
    const p = camera.position;
    const next = hiddenFrom([p.x * 1000, p.y * 1000, p.z * 1000], restRef.current);
    setHidden((was) => (was.join() === next.join() ? was : next));
  }, [camera]);
  seeThroughRef.current = seeThrough;
  useEffect(() => seeThrough(), [rest, pose, seeThrough]);
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);

  // Dragging a meuble by its carcass: along the floor, snapped, never into a wall or another meuble.
  const drag = useRef<Drag | null>(null);
  const cursor = useCallback((c: string | null) => {
    (gl as unknown as { domElement: HTMLCanvasElement }).domElement.style.cursor = c ?? "";
  }, [gl]);
  const floorAt = (e: ThreeEvent<PointerEvent>): [number, number] | null => {
    const r = e.ray;
    if (Math.abs(r.direction.y) < 1e-6) return null;
    const t = -r.origin.y / r.direction.y;
    if (t < 0) return null;
    return [(r.origin.x + r.direction.x * t) * 1000, (r.origin.z + r.direction.z * t) * 1000];
  };
  const latest = useRef({ onPlaceMeuble, onSelectMeuble, meubles });
  latest.current = { onPlaceMeuble, onSelectMeuble, meubles };
  const endDrag = useCallback((commit: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (controls.current) controls.current.enabled = d.controls;
    cursor(null);
    if (commit && d.moved && d.last) latest.current.onPlaceMeuble?.(d.id, { x: d.last.x, y: d.last.y }, d.last.blocked);
    setLive(null);
  }, [cursor]);
  useEffect(() => {
    if (busy) endDrag(false);
  }, [busy, endDrag]);
  const carcass = useCallback((id: string): CarcassHandlers | undefined => {
    if (busy || !onPlaceMeuble) return undefined;
    return {
      onPointerDown: (e) => {
        if (!isDragPress(e) || drag.current) return;
        e.stopPropagation();
        latest.current.onSelectMeuble?.(id);
        const l = layoutRef.current;
        const from = l.meubles.find((m) => m.id === id);
        const input = latest.current.meubles.find((m) => m.id === id);
        const at = floorAt(e);
        if (!from || !input || !at) return;
        (e.target as unknown as Element).setPointerCapture(e.pointerId);
        drag.current = {
          id, pointerId: e.pointerId, start: at, from, bounds: boundsOf(input.layout), others: l.meubles.filter((m) => m.id !== id),
          limits: limitsOf(l), frozen: { width: l.width, depth: l.depth }, moved: false, last: null, controls: controls.current?.enabled ?? true,
        };
        // The camera does not orbit while a meuble is held.
        if (controls.current) controls.current.enabled = false;
      },
      onPointerMove: (e) => {
        const d = drag.current;
        if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
        e.stopPropagation();
        const at = floorAt(e);
        if (!at) return;
        const dx = at[0] - d.start[0];
        const dz = at[1] - d.start[1];
        if (!d.moved && Math.hypot(dx, dz) < 15) return;
        d.moved = true;
        const m = moveTowards(d.from, d.bounds, { x: d.from.x + dx, y: d.from.y + dz }, d.others, d.limits);
        d.last = m;
        cursor(m.blocked ? "not-allowed" : "grabbing");
        setLive({ id, x: m.x, y: m.y, frozen: d.frozen });
      },
      onPointerUp: (e) => {
        const d = drag.current;
        if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
        e.stopPropagation();
        (e.target as unknown as Element).releasePointerCapture(e.pointerId);
        endDrag(true);
      },
      onPointerCancel: () => endDrag(false),
      onPointerOver: (e) => {
        e.stopPropagation();
        if (!drag.current) cursor("move");
      },
      onPointerOut: () => {
        if (!drag.current) cursor(null);
      },
    };
  }, [busy, onPlaceMeuble, cursor, endDrag]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dragging an object, the same way; what stands on it goes along.
  const objectDrag = useRef<{ id: string; pointerId: number; start: [number, number]; at: [number, number]; from: SceneObject[]; last: ObjectMove | null; controls: boolean } | null>(null);
  const objectsRef = useRef({ list, auto, onSelectObject, onObjects, onMenu });
  objectsRef.current = { list, auto, onSelectObject, onObjects, onMenu };
  const endObjectDrag = useCallback((commit: boolean) => {
    const d = objectDrag.current;
    objectDrag.current = null;
    if (!d) return;
    if (controls.current) controls.current.enabled = d.controls;
    cursor(null);
    if (commit && d.last) objectsRef.current.onObjects?.(d.last.objects, d.last.blocked);
    setLiveObjects(null);
  }, [cursor]);
  useEffect(() => {
    if (busy) endObjectDrag(false);
  }, [busy, endObjectDrag]);
  const canObjects = !!onObjects;
  const objectHandlers = useCallback((id: string): CarcassHandlers | undefined => {
    if (busy || !canObjects) return undefined;
    return {
      onPointerDown: (e) => {
        if (!isDragPress(e) || objectDrag.current) return;
        e.stopPropagation();
        const now = objectsRef.current;
        now.onSelectObject?.(id);
        const o = now.list.find((x) => x.id === id);
        const start = floorAt(e);
        if (!o || !start) return;
        (e.target as unknown as Element).setPointerCapture(e.pointerId);
        objectDrag.current = { id, pointerId: e.pointerId, start, at: [o.position[0], o.position[2]], from: now.list, last: null, controls: controls.current?.enabled ?? true };
        if (controls.current) controls.current.enabled = false;
      },
      onPointerMove: (e) => {
        const d = objectDrag.current;
        if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
        e.stopPropagation();
        const at = floorAt(e);
        if (!at) return;
        const by = [at[0] - d.start[0], at[1] - d.start[1]] as const;
        if (!d.last && Math.hypot(by[0], by[1]) < 15) return;
        // From where it was last: it slides along what is in its way.
        d.last = moveObject(d.last?.objects ?? d.from, id, [d.at[0] + by[0], d.at[1] + by[1]], objectsRef.current.auto);
        cursor(d.last.blocked ? "not-allowed" : "grabbing");
        setLiveObjects(d.last.objects);
      },
      onPointerUp: (e) => {
        const d = objectDrag.current;
        if (!d || d.id !== id || d.pointerId !== e.pointerId) return;
        e.stopPropagation();
        (e.target as unknown as Element).releasePointerCapture(e.pointerId);
        endObjectDrag(true);
      },
      onPointerCancel: () => endObjectDrag(false),
      onContextMenu: (e) => {
        e.stopPropagation();
        objectsRef.current.onMenu?.({ kind: "object", id });
      },
      onPointerOver: (e) => {
        e.stopPropagation();
        if (!objectDrag.current) cursor("move");
      },
      onPointerOut: () => {
        if (!objectDrag.current) cursor(null);
      },
    };
  }, [busy, canObjects, cursor, endObjectDrag]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(handle, () => ({
    async render(onProgress, hd) {
      await kit.ready();
      // Renders show the fronts where they end up, never midway: they jump there, and the preview draws them once
      // (the fast render reuses the scene pass of the last frame drawn).
      const moving = [...settlers.current.values()].filter((m) => m.animator.busy);
      if (moving.length) {
        for (const m of moving) m.settle();
        invalidate();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
      const { width, height } = outputSize(settings.camera.aspect, settings.render.size);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (settings.render.engine === "fast") return renderer.fast(scene, camera, width, height);
      // Loaded first: from the portals on, nothing may wait, or the preview would draw a frame with them.
      const sharp: PlacedEnvironment | null = hd ? placeEnvironment(await store.load(environment.id, hd), environment.rotation, windowsOf(layout).map((w) => w.out)) : null;
      // Each window becomes a sky portal for the path tracer only (the preview has no use for them).
      const portals = placed && !layout.studio ? windowsOf(layout).map(({ wall, opening: o, out }, i) => {
        const sky = placed.portals[i] ?? placed.portals[0]!;
        const light = new RectAreaLight(new Color().setRGB(...sky.color), sky.radiance * environment.intensity, (o.to - o.from) / 1000, (o.y1 - o.y0) / 1000);
        const t = (o.from + o.to) / 2;
        const y = (o.y0 + o.y1) / 2000;
        const x = (wall.a[0] + wall.dir[0] * t + out[0] * wall.thickness) / 1000;
        const z = (wall.a[1] + wall.dir[1] * t + out[2] * wall.thickness) / 1000;
        light.position.set(x, y, z);
        light.lookAt(x - out[0], y, z - out[2]);
        (light as RectAreaLight & { visibleToCameraRays: boolean }).visibleToCameraRays = false;
        scene.add(light);
        light.updateMatrixWorld();
        return light;
      }) : [];
      // The 4k image, when downloaded, lights and shows the final render (the preview keeps the 1k one).
      const s = scene as Scene & { environment: unknown; background: unknown; environmentIntensity: number };
      const shown = { environment: s.environment, background: s.background, intensity: s.environmentIntensity };
      s.environmentIntensity = environment.intensity;
      // The path tracer bounces the light itself: the preview's stand-in would light the room twice.
      const fill = bounce.current;
      const fillShown = fill?.visible ?? false;
      if (fill) fill.visible = false;
      if (sharp) {
        s.environment = sharp.texture;
        if (environment.background !== "hidden") s.background = sharp.texture;
      }
      try {
        return await renderer.pathTrace(scene, camera, { width, height, samples: settings.render.samples, denoise: settings.render.denoise, exposure: layout.studio ? 1 : INTERIOR_EXPOSURE, onProgress });
      } finally {
        for (const light of portals) {
          scene.remove(light);
          light.dispose();
        }
        s.environmentIntensity = shown.intensity;
        if (fill) fill.visible = fillShown;
        if (sharp) {
          s.environment = shown.environment;
          s.background = shown.background;
          sharp.texture.dispose();
        }
        invalidate();
      }
    },
    stop: () => renderer.stop(),
    cancel: () => {
      renderer.cancel();
      invalidate();
    },
    turn: (id, by) => {
      const l = layoutRef.current;
      const from = l.meubles.find((m) => m.id === id);
      const input = meubles.find((m) => m.id === id);
      return from && input ? turn(from, boundsOf(input.layout), by, l.meubles.filter((m) => m.id !== id), limitsOf(l)) : null;
    },
    place: (id, at) => {
      const l = layoutRef.current;
      const from = l.meubles.find((m) => m.id === id);
      const input = meubles.find((m) => m.id === id);
      return from && input ? placeExactly(from, boundsOf(input.layout), at, l.meubles.filter((m) => m.id !== id), limitsOf(l)) : null;
    },
    frame: (id) => {
      const l = layoutRef.current;
      const m = l.meubles.find((x) => x.id === id);
      return m ? framePose(m, cam, l) : null;
    },
    placed: () => layoutRef.current.meubles,
  }), [kit, settings, camera, scene, renderer, invalidate, layout, placed, environment, store, meubles, cam]);

  useFrame(() => renderer.preview(scene, camera), 1);

  return (
    <>
      <CameraControls ref={controls} makeDefault enabled={!busy} minDistance={0.3} maxDistance={14} smoothTime={0.2} draggingSmoothTime={0.06}
        // Kept once the camera settles, whatever moved it: a drag, or the wheel (which reports no start or end).
        onRest={() => {
          const c = controls.current;
          if (!c || settingCamera.current) return;
          const p = c.getPosition(new Vector3());
          const t = c.getTarget(new Vector3());
          const free = { position: [p.x * 1000, p.y * 1000, p.z * 1000] as Vec3, target: [t.x * 1000, t.y * 1000, t.z * 1000] as Vec3 };
          const near = (a: Vec3, b: Vec3) => a.every((v, i) => Math.abs(v - b[i]) < 0.5);
          if (near(free.position, pose.position) && near(free.target, pose.target)) return;
          applied.current = `${free.position.join()}|${free.target.join()}`;
          onFreeCamera(free);
        }}
        onChange={() => {
          seeThrough();
          invalidate();
        }} />
      <hemisphereLight ref={bounce} visible={false} />
      <directionalLight ref={sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={3}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={1} shadow-camera-far={30} />
      <group scale={0.001}>
        <RoomModel room={layout} hidden={hiddenSet} floor={room.floor} wallColor={room.wallColor} floorTexture={room.floorTexture} wallTexture={room.wallTexture} kit={kit} onReady={onReady} />
        <Props props={props} kit={kit} ceiling={layout.height} selected={busy || !canObjects ? null : object} lit={!busy && lit?.kind === "object" ? lit.id : null} handlers={objectHandlers} onReady={onReady} />
        {!busy && lit?.kind === "unit" && layout.meubles.filter((m) => m.id === lit.id).map(({ obb, rotation }) => (
          <group key={lit.id} position={[obb.c[0], 0, obb.c[2]]} rotation-y={(rotation * Math.PI) / 180}><FloorMark hx={obb.e[0]} hz={obb.e[2]} /></group>
        ))}
        {shown.map((m) => {
          const at = layout.meubles.find((x) => x.id === m.id);
          const still = rest.meubles.find((x) => x.id === m.id);
          if (!at || !still) return null;
          return (
            <MeubleStage key={m.id} m={m} at={at} placed={still} rest={rest} placement={placements.get(m.id)!} decor={decor} kit={kit} busy={busy} onReady={onReady}
              carcass={carcass(m.id)} settlers={settlers.current} onFronts={onFronts} onFrontClick={onFrontClick} onFrontDrag={onFrontDrag} onFrontRefuse={onFrontRefuse} onMenu={onMenu} />
          );
        })}
      </group>
    </>
  );
}

/**
 * One meuble in the room: its fronts resolved against the walls, the room objects and the other meubles (taken into its
 * own coordinates), clickable and draggable; its carcass drags the meuble.
 */
function MeubleStage({ m, at, placed, rest, placement, decor, kit, busy, onReady, carcass, settlers, onFronts, onFrontClick, onFrontDrag, onFrontRefuse, onMenu }: {
  m: FurnitureInput;
  /** Where it is shown (while dragged, where the pointer has it). */
  at: PlacedMeuble;
  /** Where it stands at rest (its fronts' obstacles are taken there). */
  placed: PlacedMeuble;
  rest: RoomLayout;
  placement: MeublePlacement;
  /** Whether the scene shows what only dresses it. */
  decor: boolean;
  kit: MaterialKit;
  busy: boolean;
  onReady: () => void;
  carcass: CarcassHandlers | undefined;
  settlers: Map<string, FrontTransitions>;
} & Pick<FrontsEvents, "onFronts" | "onFrontClick" | "onFrontDrag" | "onFrontRefuse" | "onMenu">) {
  const full = useMemo(() => frontMotions(m.cabinets, m.layout), [m.cabinets, m.layout]);
  const handles = useMemo(() => sceneHandles(m.cabinets, m.layout), [m.cabinets, m.layout]);
  const info = useMemo(() => frontList(m.cabinets, m.layout, full, handles), [m.cabinets, m.layout, full, handles]);
  const around = useMemo(() => {
    const walls = frontObstacles(rest).map((b) => toLocal(b, placed));
    const others = rest.meubles.filter((o) => o.id !== placed.id).map((o) => toLocal(o.obb, placed));
    return { layout: m.layout, cabinets: m.cabinets, motions: full, handles, obstacles: [...walls, ...others], floor: placed.pivot[1] };
  }, [m.layout, m.cabinets, full, handles, rest, placed]);
  const fronts = useMemo(() => resolveOpenFronts({ ...around, open: openRequest(placement) }), [around, placement]);
  const frontsScene = useMemo(() => frontScene(around), [around]);
  const resolve = useCallback((open: readonly OpenEntry[]) => resolveOpenFronts({ ...around, open }), [around]);
  useEffect(() => onFronts?.(m.id, fronts, resolve), [m.id, fronts, resolve, onFronts]);
  // A front can be clicked (open or shut) or dragged (set ajar), but not while a render runs. What the user does is
  // planned from the fronts as shown (the same base the workspace commits to).
  const interact: FrontInteraction | null = useMemo(() => (!busy && onFrontClick && onFrontDrag ? {
    onToggle: (source, shownOpen) => onFrontClick(m.id, source, shownOpen),
    onDrag: (source, k) => onFrontDrag(m.id, source, k),
    onRefuse: (source, r) => onFrontRefuse?.(m.id, source, r),
    plan: (source, k) => requestFront(resolve, customBase(placement, info, fronts.amounts), source, k),
  } : null), [busy, m.id, onFrontClick, onFrontDrag, onFrontRefuse, resolve, placement, info, fronts]);
  const reduced = useReducedMotion();
  const root = useRef<Group>(null);
  const moving = useFrontTransitions({ full, amounts: fronts.amounts, info, scene: frontsScene, reduced, root, interact });
  useEffect(() => {
    settlers.set(m.id, moving);
    return () => void settlers.delete(m.id);
  }, [settlers, m.id, moving]);
  return (
    <group position={at.position} rotation-y={(at.rotation * Math.PI) / 180} onContextMenu={(e) => {
      e.stopPropagation();
      onMenu?.({ kind: "unit", id: m.id });
    }}>
      <group ref={root} position={[-at.pivot[0], -at.pivot[1], -at.pivot[2]]}>
        <FurnitureModel fittings={m.fittings} layout={m.layout} cabinets={m.cabinets} boards={m.boards} finishOf={m.finishOf} kit={kit} motions={full} fronts={moving} carcass={carcass} onReady={onReady} />
        {decor && placement.styling && <ShelfDecor cabinets={m.cabinets} placements={m.layout.cabinets} kit={kit} onReady={onReady} />}
      </group>
    </group>
  );
}
