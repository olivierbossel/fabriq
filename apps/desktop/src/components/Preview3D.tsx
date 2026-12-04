import type { Board, PartLayout, PlacedPart } from "@timbr/engine";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { BoxGeometry, EdgesGeometry, LineBasicMaterial, MeshLambertMaterial, type Group } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useI18n } from "../i18n";
import { boardColor, explodeOffset, fitCamera, FRONT_ROLES, mixColor, sceneBox, stepProgress, type Vec3 } from "../lib/preview3d";

/** Design tokens used inside the canvas (three.js cannot read CSS variables). Keep in step with DESIGN.md. */
const DRAWING = "#45484a";
const ACCENT = "#2f6b4f";
const FOV = 30;

interface Props {
  layout: PartLayout;
  boards: Board[];
  /** Parts-list line lit from the list or the elevation. */
  activePart: string | null;
  onHoverPart: (partId: string | null) => void;
  /** Editing: clicking a piece reports its design path. */
  onSelectSource?: (source: string) => void;
}

const btn = "rounded-md border bg-sheet px-2 py-0.5 text-xs font-medium text-ink hover:border-ink-faint";
const toggle = (on: boolean) => `${btn} ${on ? "border-accent ring-1 ring-accent" : "border-line"}`;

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
  const [gl] = useState(webglAvailable);
  const reducedMotion = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);

  if (!gl) return <p className="absolute inset-x-3.5 top-2 text-xs text-ink" role="status">{t.preview3d.unavailable}</p>;

  return (
    <div className="absolute inset-0" onPointerLeave={() => onHoverPart(null)}>
      <Canvas flat frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: FOV }}
        role="img" aria-label={t.preview3d.aria(layout.cabinets.length, layout.parts.length)} title={t.preview3d.hint}
        className={onSelectSource ? "cursor-pointer" : "cursor-grab"}>
        <ambientLight intensity={1.7} />
        <directionalLight position={[0.6, 1, 0.9]} intensity={1.3} />
        <directionalLight position={[-1, 0.3, 0.4]} intensity={0.45} />
        <Controls layout={layout} reset={reset} exploded={exploded} />
        <Parts layout={layout} boards={boards} activePart={activePart} hideFronts={hideFronts} exploded={exploded}
          reducedMotion={reducedMotion} onHoverPart={onHoverPart} onSelectSource={onSelectSource} />
      </Canvas>
      <div className="absolute bottom-1.5 left-1.5 flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={hideFronts} className={toggle(hideFronts)} onClick={() => setHideFronts((v) => !v)}>{t.preview3d.hideFronts}</button>
        <button type="button" aria-pressed={exploded} className={toggle(exploded)} onClick={() => setExploded((v) => !v)}>{t.preview3d.exploded}</button>
        <button type="button" className={`${btn} border-line`} onClick={() => setReset((n) => n + 1)}>{t.preview3d.reset}</button>
      </div>
    </div>
  );
}

/**
 * Orbit, zoom and pan. The camera is fitted to the layout at start, on Reset view, when the view is resized, when the
 * overall dimensions change and when the exploded view is turned on or off (it needs more room).
 */
function Controls({ layout, reset, exploded }: { layout: PartLayout; reset: number; exploded: boolean }) {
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
  return null;
}

const unitBox = new BoxGeometry(1, 1, 1);
const unitEdges = new EdgesGeometry(unitBox);
const edgeMaterial = new LineBasicMaterial({ color: DRAWING, transparent: true, opacity: 0.55 });
const edgeLit = new LineBasicMaterial({ color: ACCENT });
const edgeGhost = new LineBasicMaterial({ color: DRAWING, transparent: true, opacity: 0.25 });

function Parts({ layout, boards, activePart, hideFronts, exploded, reducedMotion, onHoverPart, onSelectSource }: {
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

  const placed = useMemo(() => layout.parts.map((p, i) => {
    const { center, size } = sceneBox(p);
    return { i, p, center, size, offset: explodeOffset(p, layout), color: boardColor(boards, p.boardId) };
  }), [layout, boards]);

  // A lit line hidden behind the fronts (shelves, drawer boxes) shows through them: the fronts turn translucent.
  const litInside = activePart !== null && layout.parts.some((p) => p.partId === activePart && !FRONT_ROLES.has(p.role));
  const position = (center: Vec3, offset: Vec3, k: number): Vec3 => [center[0] + offset[0] * k, center[1] + offset[1] * k, center[2] + offset[2] * k];

  useEffect(() => invalidate(), [exploded, hideFronts, activePart, layout, invalidate]);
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
            <mesh geometry={unitBox} material={ghosted ? materials.ghost(color) : materials.get(lit ? mixColor(color, ACCENT, 0.6) : color)} scale={size}
              onPointerOver={over(p)} onPointerOut={() => onHoverPart(null)} onClick={click(p)} />
            <lineSegments geometry={unitEdges} material={lit ? edgeLit : ghosted ? edgeGhost : edgeMaterial} scale={size} raycast={() => null} />
          </group>
        );
      })}
    </>
  );
}
