import type { Board, PartLayout, PlacedPart } from "@timbr/engine";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Boxes, Minus, PanelTopOpen, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BoxGeometry, EdgesGeometry, LineBasicMaterial, MeshLambertMaterial, type Group } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { useI18n } from "../i18n";
import { resolveCssColor } from "../lib/css-color";
import { boardColor, explodeOffset, fitCamera, FRONT_ROLES, mixColor, sceneBox, stepProgress, type Vec3 } from "../lib/preview3d";
import { useTheme } from "../theme";
import { IconButton } from "./shell/TopBar";

/**
 * Colours inside the canvas (three.js cannot read CSS variables). Edges draw on the boards, whose decor colours are the
 * same in both themes, so they stay dark graphite; the highlight follows the `--highlight` token of the theme.
 */
const EDGE = { light: { color: "#45484a", opacity: 0.55 }, dark: { color: "#101211", opacity: 0.6 } } as const;
const FOV = 30;
/** One step of the zoom buttons: the camera moves this factor closer or farther. */
const ZOOM_STEP = 0.8;

interface Props {
  layout: PartLayout;
  boards: Board[];
  /** Parts-list line lit from the list or the elevation. */
  activePart: string | null;
  onHoverPart: (partId: string | null) => void;
  /** Editing: clicking a piece reports its design path. */
  onSelectSource?: (source: string) => void;
}

const tool = "h-7 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-primary-soft data-[state=on]:text-primary-ink";

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** 3D view of the placed parts. Loaded on demand (three.js is a separate chunk). */
export default function Preview3D({ layout, boards, activePart, onHoverPart, onSelectSource }: Props) {
  const { t } = useI18n();
  const [hideFronts, setHideFronts] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [reset, setReset] = useState(0);
  const [zoom, setZoom] = useState({ n: 0, factor: 1 });
  const [gl] = useState(webglAvailable);
  const reducedMotion = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const { theme } = useTheme();
  const colors = useMemo(() => ({ edge: EDGE[theme], highlight: resolveCssColor("var(--highlight)", "#2f6b4f") }), [theme]);

  if (!gl) return <p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>;

  return (
    <div className="absolute inset-0" onPointerLeave={() => onHoverPart(null)}>
      <Canvas flat frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: FOV }}
        role="img" aria-label={t.preview3d.aria(layout.cabinets.length, layout.parts.length)} title={t.preview3d.hint}
        className={onSelectSource ? "cursor-pointer" : "cursor-grab"}>
        {/* Same lights in both themes: decor colours are data and must look the same. */}
        <ambientLight intensity={1.7} />
        <directionalLight position={[0.6, 1, 0.9]} intensity={1.3} />
        <directionalLight position={[-1, 0.3, 0.4]} intensity={0.45} />
        <Controls layout={layout} reset={reset} exploded={exploded} zoom={zoom} />
        <Parts layout={layout} boards={boards} activePart={activePart} hideFronts={hideFronts} exploded={exploded}
          reducedMotion={reducedMotion} onHoverPart={onHoverPart} onSelectSource={onSelectSource} colors={colors} />
      </Canvas>

      <div className="floating absolute top-3 right-3 flex items-center p-0.5">
        <IconButton label={t.inspector.zoomOut} size="icon-sm" onClick={() => setZoom((z) => ({ n: z.n + 1, factor: 1 / ZOOM_STEP }))}><Minus /></IconButton>
        <IconButton label={t.inspector.zoomIn} size="icon-sm" onClick={() => setZoom((z) => ({ n: z.n + 1, factor: ZOOM_STEP }))}><Plus /></IconButton>
      </div>

      <div role="toolbar" aria-label={t.inspector.tools} className="floating absolute bottom-3 left-3 flex items-center gap-0.5 p-1">
        <Toggle pressed={hideFronts} onPressedChange={setHideFronts} className={tool}><PanelTopOpen />{t.preview3d.hideFronts}</Toggle>
        <Toggle pressed={exploded} onPressedChange={setExploded} className={tool}><Boxes />{t.preview3d.exploded}</Toggle>
        <Separator orientation="vertical" className="mx-0.5 h-4!" />
        <Button variant="ghost" className={tool} onClick={() => setReset((n) => n + 1)}><RotateCcw />{t.preview3d.reset}</Button>
      </div>
    </div>
  );
}

/**
 * Orbit, zoom and pan. The camera is fitted to the layout at start, on Reset view, when the view is resized, when the
 * overall dimensions change and when the exploded view is turned on or off (it needs more room).
 */
function Controls({ layout, reset, exploded, zoom }: { layout: PartLayout; reset: number; exploded: boolean; zoom: { n: number; factor: number } }) {
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const controls = useMemo(() => new OrbitControls(camera, dom), [camera, dom]);

  useEffect(() => {
    controls.enableDamping = false;
    controls.screenSpacePanning = true;
    const onChange = () => invalidate();
    controls.addEventListener("change", onChange);
    return () => {
      controls.removeEventListener("change", onChange);
      controls.dispose();
    };
  }, [controls, invalidate]);

  // Fit on start, on Reset view and when the design changes its overall size; not on every edit of a part.
  const dims = layout.cabinets.map((c) => `${c.width}x${c.height}x${c.depth}`).join("|");
  const latest = useRef(layout);
  latest.current = layout;
  useEffect(() => {
    const layout = latest.current;
    const fit = fitCamera(layout, FOV, aspect, exploded);
    camera.position.set(...fit.position);
    camera.near = fit.near;
    camera.far = fit.far;
    camera.updateProjectionMatrix();
    controls.target.set(...fit.target);
    controls.minDistance = fit.near * 5;
    controls.maxDistance = fit.far / 2;
    controls.update();
    invalidate();
  }, [reset, aspect, dims, exploded, camera, controls, invalidate]);

  // Zoom buttons: move the camera towards or away from the target, within the orbit limits.
  useEffect(() => {
    if (zoom.n === 0) return;
    const offset = camera.position.clone().sub(controls.target).multiplyScalar(zoom.factor);
    offset.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length())));
    camera.position.copy(controls.target).add(offset);
    controls.update();
    invalidate();
  }, [zoom, camera, controls, invalidate]);
  return null;
}

const unitBox = new BoxGeometry(1, 1, 1);
const unitEdges = new EdgesGeometry(unitBox);

interface SceneColors {
  edge: { color: string; opacity: number };
  highlight: string;
}

function Parts({ layout, boards, activePart, hideFronts, exploded, reducedMotion, onHoverPart, onSelectSource, colors }: {
  colors: SceneColors;
  layout: PartLayout;
  boards: Board[];
  activePart: string | null;
  hideFronts: boolean;
  exploded: boolean;
  reducedMotion: boolean;
  onHoverPart: (partId: string | null) => void;
  onSelectSource?: (source: string) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const progress = useRef(exploded ? 1 : 0);
  const groups = useRef(new Map<number, Group>());

  // One material per decor colour, and a lit variant (decor mixed with forest) for the highlighted line.
  const materials = useMemo(() => {
    const cache = new Map<string, MeshLambertMaterial>();
    const get = (color: string) => {
      let m = cache.get(color);
      if (!m) {
        m = new MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        cache.set(color, m);
      }
      return m;
    };
    const glass = new MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: 0.18, depthWrite: false });
    const translucent = new Map<string, MeshLambertMaterial>();
    const ghost = (color: string) => {
      let m = translucent.get(color);
      if (!m) {
        m = glass.clone();
        m.color.set(color);
        translucent.set(color, m);
      }
      return m;
    };
    return { get, ghost, dispose: () => [...cache.values(), ...translucent.values(), glass].forEach((m) => m.dispose()) };
  }, []);

  useEffect(() => () => materials.dispose(), [materials]);

  const edges = useMemo(() => ({
    normal: new LineBasicMaterial({ color: colors.edge.color, transparent: true, opacity: colors.edge.opacity }),
    lit: new LineBasicMaterial({ color: colors.highlight }),
    ghost: new LineBasicMaterial({ color: colors.edge.color, transparent: true, opacity: colors.edge.opacity / 2 }),
  }), [colors]);
  useEffect(() => () => Object.values(edges).forEach((m) => m.dispose()), [edges]);

  const placed = useMemo(() => layout.parts.map((p, i) => {
    const { center, size } = sceneBox(p);
    return { i, p, center, size, offset: explodeOffset(p, layout), color: boardColor(boards, p.boardId) };
  }), [layout, boards]);

  // A lit line hidden behind the fronts (shelves, drawer boxes) shows through them: the fronts turn translucent.
  const litInside = activePart !== null && layout.parts.some((p) => p.partId === activePart && !FRONT_ROLES.has(p.role));
  const position = (center: Vec3, offset: Vec3, k: number): Vec3 => [center[0] + offset[0] * k, center[1] + offset[1] * k, center[2] + offset[2] * k];

  useEffect(() => invalidate(), [exploded, hideFronts, activePart, layout, edges, invalidate]);
  useFrame((_, dt) => {
    const target = exploded ? 1 : 0;
    if (progress.current === target) return;
    progress.current = stepProgress(progress.current, target, Math.min(dt, 0.05), reducedMotion);
    for (const { i, center, offset } of placed) groups.current.get(i)?.position.set(...position(center, offset, progress.current));
    invalidate();
  });

  const over = (p: PlacedPart) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHoverPart(p.partId);
  };
  const click = (p: PlacedPart) => (e: ThreeEvent<MouseEvent>) => {
    if (!onSelectSource || e.delta > 4) return; // a drag that orbits is not a click
    e.stopPropagation();
    onSelectSource(p.source);
  };

  return (
    <>
      {placed.map(({ i, p, center, size, offset, color }) => {
        if (hideFronts && FRONT_ROLES.has(p.role)) return null;
        const lit = p.partId === activePart;
        const ghosted = litInside && FRONT_ROLES.has(p.role);
        return (
          <group key={i} ref={(g) => { if (g) groups.current.set(i, g); else groups.current.delete(i); }}
            position={position(center, offset, progress.current)}>
            <mesh geometry={unitBox} material={ghosted ? materials.ghost(color) : materials.get(lit ? mixColor(color, colors.highlight, 0.6) : color)} scale={size}
              onPointerOver={over(p)} onPointerOut={() => onHoverPart(null)} onClick={click(p)} />
            <lineSegments geometry={unitEdges} material={lit ? edges.lit : ghosted ? edges.ghost : edges.normal} scale={size} raycast={() => null} />
          </group>
        );
      })}
    </>
  );
}
