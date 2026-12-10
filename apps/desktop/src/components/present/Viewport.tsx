import type { Board, PartLayout, ResolvedCabinet } from "@timbr/engine";
import type { SceneSettings } from "@timbr/project-file";
import { CameraControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { Color, RectAreaLight, Vector3, type DirectionalLight, type Group, type HemisphereLight, type Scene } from "three";
import { PhysicalCamera } from "three-gpu-pathtracer";
import { WebGPURenderer } from "three/webgpu";
import { frontMotions, sceneHandles } from "../../lib/editor/motion";
import { boxOBB, customBase, frontList, frontScene, openRequest, requestFront, resolveOpenFronts, type OpenEntry, type ResolvedFronts } from "../../lib/editor/open-fronts";
import { useReducedMotion } from "../../lib/use-reduced-motion";
import { useFrontTransitions, type FrontInteraction } from "../three/useFrontTransitions";
import { sceneBounds, type Vec3 } from "../../lib/preview3d";
import { aspectRatio, cameraDepth, cameraPose, fitFrame, focusDistance, outputSize, type CameraPose } from "../../lib/scene/camera";
import { ENVIRONMENT_SPECS } from "../../lib/scene/presets";
import { roomLayout, roomObstacles, type RoomLayout } from "../../lib/scene/room";
import { ShelfDecor } from "./Decor";
import { EnvironmentStore, placeEnvironment, type LoadedEnvironment, type PlacedEnvironment } from "./environment";
import { FurnitureModel } from "./FurnitureModel";
import { MaterialKit } from "./materials";
import type { FinishOf } from "../../lib/textures/service";
import { Props } from "./Props";
import { SceneRenderer, type RenderedImage, type RenderProgress } from "./render";
import { RoomModel } from "./RoomModel";

/**
 * The presentation viewport: a WebGPU canvas at the output's aspect (the frame of the final image, centred in the
 * space), showing the room, the furniture and the props under the chosen HDRI, from the chosen camera. Orbiting makes
 * the camera free (reported up to be saved). Renders (path-traced or fast) are asked for through `handle`.
 */

export interface ViewportHandle {
  /** Renders with the settings; `hd` is the downloaded 4k HDRI of the environment, used for this render only. */
  render(onProgress: (p: RenderProgress) => void, hd?: Uint8Array | null): Promise<RenderedImage | null>;
  stop(): void;
  cancel(): void;
}

export interface FurnitureInput {
  layout: PartLayout;
  cabinets: readonly ResolvedCabinet[];
  boards: readonly Board[];
  /** The finish of each part (design over board). */
  finishOf?: FinishOf | undefined;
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

/** What the viewport reports and asks about the fronts: their resolved poses, a click on one, a drag of one. */
export interface FrontsEvents {
  /** The resolved poses, and the resolver of this scene (room obstacles included) for a list the user asks for. */
  onFronts?: ((r: ResolvedFronts, resolve: (open: readonly OpenEntry[]) => ResolvedFronts) => void) | undefined;
  /** `shownOpen`: the front is open in the scene (open or limited). */
  onFrontClick?: ((source: string, shownOpen: boolean) => void) | undefined;
  /** A front dragged open by `amount` (0–1 of its full opening). */
  onFrontDrag?: ((source: string, amount: number) => void) | undefined;
  /** A front asked open that cannot open at all (`r` says why). */
  onFrontRefuse?: ((source: string, r: ResolvedFronts) => void) | undefined;
}

export function Viewport({ settings, furniture, handle, onFreeCamera, busy, onFronts, onFrontClick, onFrontDrag, onFrontRefuse }: {
  settings: SceneSettings;
  furniture: FurnitureInput;
  handle: Ref<ViewportHandle>;
  /** The camera was moved by hand: its pose in room coordinates (mm). */
  onFreeCamera: (pose: { position: Vec3; target: Vec3 }) => void;
  /** A render is under way: the camera stays put. */
  busy: boolean;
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
        <div className="absolute overflow-hidden rounded-md shadow-sm ring-1 ring-border" style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}>
          <Canvas
            frameloop="demand" shadows="percentage" flat linear dpr={[1, 2]} camera={camera}
            gl={createRenderer}>
            <Stage settings={settings} furniture={furniture} handle={handle} onFreeCamera={onFreeCamera} busy={busy} onFronts={onFronts} onFrontClick={onFrontClick} onFrontDrag={onFrontDrag} onFrontRefuse={onFrontRefuse} />
          </Canvas>
        </div>
      )}
    </div>
  );
}

function Stage({ settings, furniture, handle, onFreeCamera, busy, onFronts, onFrontClick, onFrontDrag, onFrontRefuse }: {
  settings: SceneSettings;
  furniture: FurnitureInput;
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

  const { room, environment, camera: cam, furniture: placement } = settings;
  const bounds = useMemo(() => sceneBounds(furniture.layout), [furniture.layout]);
  const layout: RoomLayout = useMemo(
    () => roomLayout(room, placement, bounds, cameraDepth({ min: [bounds.min[0], 0, 0], max: [bounds.max[0], bounds.max[1] - bounds.min[1], 0] }, cam)),
    [room, placement, bounds, cam],
  );

  // The open fronts, collision-free against each other, the furniture, the walls, the ceiling and the room objects
  // (taken into the furniture's own coordinates); the renders use the same poses.
  const full = useMemo(() => frontMotions(furniture.cabinets, furniture.layout), [furniture.cabinets, furniture.layout]);
  const handles = useMemo(() => sceneHandles(furniture.cabinets, furniture.layout), [furniture.cabinets, furniture.layout]);
  const info = useMemo(() => frontList(furniture.cabinets, furniture.layout, full, handles), [furniture.cabinets, furniture.layout, full, handles]);
  const around = useMemo(() => {
    const t = layout.translate;
    const obstacles = roomObstacles(layout).map((b) => boxOBB([b.min[0] - t[0], b.min[1] - t[1], b.min[2] - t[2]], [b.max[0] - t[0], b.max[1] - t[1], b.max[2] - t[2]]));
    return { layout: furniture.layout, cabinets: furniture.cabinets, motions: full, handles, obstacles, floor: -t[1] };
  }, [furniture.layout, furniture.cabinets, full, handles, layout]);
  const fronts = useMemo(() => resolveOpenFronts({ ...around, open: openRequest(placement) }), [around, placement]);
  const frontsScene = useMemo(() => frontScene(around), [around]);
  const resolve = useCallback((open: readonly OpenEntry[]) => resolveOpenFronts({ ...around, open }), [around]);
  useEffect(() => onFronts?.(fronts, resolve), [fronts, resolve, onFronts]);
  // A front can be clicked (open or shut) or dragged (set ajar) in every mode, but not while a render runs. What the
  // user does is planned from the fronts as shown (the same base the workspace commits to).
  const interact: FrontInteraction | null = useMemo(() => (!busy && onFrontClick && onFrontDrag ? {
    onToggle: onFrontClick, onDrag: onFrontDrag, onRefuse: (source, r) => onFrontRefuse?.(source, r),
    plan: (source, k) => requestFront(resolve, customBase(placement, info, fronts.amounts), source, k),
  } : null), [busy, onFrontClick, onFrontDrag, onFrontRefuse, resolve, placement, info, fronts]);
  const reduced = useReducedMotion();
  const furnitureRoot = useRef<Group>(null);
  const moving = useFrontTransitions({ full, amounts: fronts.amounts, info, scene: frontsScene, reduced, root: furnitureRoot, interact });

  // The environment: read (1k bundled or 4k downloaded), its sun taken out, turned so the sun comes through the window.
  const [loaded, setLoaded] = useState<LoadedEnvironment | null>(null);
  useEffect(() => {
    let live = true;
    void store.load(environment.id).then((e) => live && setLoaded(e)).catch(() => {});
    return () => {
      live = false;
    };
  }, [store, environment.id]);
  const placed: PlacedEnvironment | null = useMemo(() => (loaded && loaded.id === environment.id ? placeEnvironment(loaded, environment.rotation) : null), [loaded, environment.id, environment.rotation]);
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
      const [r, g, b] = placed.portal.color;
      const [sr, sg, sb] = placed.sun?.color ?? [r, g, b];
      fill.visible = !layout.studio;
      fill.color.setRGB(r, g, b);
      fill.groundColor.setRGB(sr * 0.8, sg * 0.7, sb * 0.55);
      fill.intensity = (placed.portal.radiance * PREVIEW_PORTAL + (placed.sun?.intensity ?? 0) * PREVIEW_BOUNCE) * environment.intensity;
    }
    invalidate();
  }, [placed, environment, scene, renderer, invalidate, layout.depth, layout.studio]);

  // Camera: the preset's pose (or the free one); depth of field on the target.
  const controls = useRef<CameraControls>(null);
  const pose: CameraPose = useMemo(() => cameraPose(cam.preset, cam, layout.furniture, layout), [cam, layout]);
  const settingCamera = useRef(false);
  useEffect(() => {
    camera.fov = pose.fov;
    camera.aspect = aspectRatio(cam.aspect);
    camera.fStop = cam.depthOfField ? cam.fStop : 1e6;
    camera.focusDistance = focusDistance(pose) / 1000;
    camera.updateProjectionMatrix();
    const c = controls.current;
    if (!c) return;
    settingCamera.current = true;
    void c.setLookAt(pose.position[0] / 1000, pose.position[1] / 1000, pose.position[2] / 1000, pose.target[0] / 1000, pose.target[1] / 1000, pose.target[2] / 1000, false).then(() => {
      settingCamera.current = false;
      invalidate();
    });
  }, [pose, cam.aspect, cam.depthOfField, cam.fStop, camera, invalidate]);

  useImperativeHandle(handle, () => ({
    async render(onProgress, hd) {
      await kit.ready();
      // Renders show the fronts where they end up, never midway: they jump there, and the preview draws them once
      // (the fast render reuses the scene pass of the last frame drawn).
      if (moving.animator.busy) {
        moving.settle();
        invalidate();
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
      const { width, height } = outputSize(settings.camera.aspect, settings.render.size);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (settings.render.engine === "fast") return renderer.fast(scene, camera, width, height);
      // The window becomes a sky portal for the path tracer only (the preview has no use for it).
      const win = layout.window;
      let portal: RectAreaLight | null = null;
      if (win && placed && !layout.studio) {
        const w = (win.z1 - win.z0) / 1000;
        const h = (win.y1 - win.y0) / 1000;
        portal = new RectAreaLight(new Color().setRGB(...placed.portal.color), placed.portal.radiance * environment.intensity, w, h);
        const x = (layout.width / 2 + layout.wall) / 1000;
        portal.position.set(x, (win.y0 + win.y1) / 2000, (win.z0 + win.z1) / 2000);
        portal.lookAt(0, (win.y0 + win.y1) / 2000, (win.z0 + win.z1) / 2000);
        (portal as RectAreaLight & { visibleToCameraRays: boolean }).visibleToCameraRays = false;
        scene.add(portal);
        portal.updateMatrixWorld();
      }
      // The 4k image, when downloaded, lights and shows the final render (the preview keeps the 1k one).
      const s = scene as Scene & { environment: unknown; background: unknown; environmentIntensity: number };
      const shown = { environment: s.environment, background: s.background, intensity: s.environmentIntensity };
      s.environmentIntensity = environment.intensity;
      // The path tracer bounces the light itself: the preview's stand-in would light the room twice.
      const fill = bounce.current;
      const fillShown = fill?.visible ?? false;
      if (fill) fill.visible = false;
      let sharp: PlacedEnvironment | null = null;
      if (hd) {
        sharp = placeEnvironment(await store.load(environment.id, hd), environment.rotation);
        s.environment = sharp.texture;
        if (environment.background !== "hidden") s.background = sharp.texture;
      }
      try {
        return await renderer.pathTrace(scene, camera, { width, height, samples: settings.render.samples, denoise: settings.render.denoise, exposure: layout.studio ? 1 : INTERIOR_EXPOSURE, onProgress });
      } finally {
        if (portal) scene.remove(portal);
        portal?.dispose();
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
  }), [kit, settings, camera, scene, renderer, invalidate, layout, placed, environment, store, moving]);

  useFrame(() => renderer.preview(scene, camera), 1);

  const translate: Vec3 = [layout.translate[0], layout.translate[1], layout.translate[2]];
  return (
    <>
      <CameraControls ref={controls} makeDefault enabled={!busy} minDistance={0.3} maxDistance={14} smoothTime={0.2} draggingSmoothTime={0.06}
        onEnd={() => {
          const c = controls.current;
          if (!c || settingCamera.current) return;
          const p = c.getPosition(new Vector3());
          const t = c.getTarget(new Vector3());
          onFreeCamera({ position: [p.x * 1000, p.y * 1000, p.z * 1000], target: [t.x * 1000, t.y * 1000, t.z * 1000] });
        }}
        onChange={() => invalidate()} />
      <hemisphereLight ref={bounce} visible={false} />
      <directionalLight ref={sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={3}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={1} shadow-camera-far={30} />
      <group scale={0.001}>
        <RoomModel room={layout} floor={room.floor} wallColor={room.wallColor} kit={kit} onReady={onReady} />
        <Props props={layout.props} kit={kit} ceiling={layout.height} onReady={onReady} />
        <group ref={furnitureRoot} position={translate}>
          <FurnitureModel layout={furniture.layout} cabinets={furniture.cabinets} boards={furniture.boards} finishOf={furniture.finishOf} kit={kit} motions={full} fronts={moving} onReady={onReady} />
          {placement.styling && <ShelfDecor cabinets={furniture.cabinets} placements={furniture.layout.cabinets} kit={kit} onReady={onReady} />}
        </group>
      </group>
    </>
  );
}
