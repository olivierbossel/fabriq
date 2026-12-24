import { isLitCabinet } from "../lib/editor/selection";
import { trimIdOfSource, type Board, type PieceRef, type PartLayout, type PlacedPart, type ResolvedCabinet } from "@timbr/engine";
import type { SceneFitting } from "../lib/editor/scene-fittings";
import { CameraControls, Html, Line } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Boxes, DoorOpen, Maximize, Minus, PanelTopOpen, Plus, Ruler, Video } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BoxGeometry, EdgesGeometry, LineBasicMaterial, MeshStandardMaterial, PMREMGenerator, ShadowMaterial,
  type BufferGeometry, type Group, type Material, type Texture,
} from "three";
import { writeUvs } from "./present/FurnitureModel";
import { CaseMover, moveKey, type CaseMove } from "./three/CaseMover";
import { PieceDepthGrip, type PieceDepthMove } from "./three/PieceDepthGrip";
import { MaterialKit } from "./present/materials";
import { useTexturesVersion, type FinishOf } from "../lib/textures/service";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../i18n";
import { resolveCssColor } from "../lib/css-color";
import { frontMotions, isRailMotion, motionAt, sceneHandles, type FrontMotion, type SceneHandle } from "../lib/editor/motion";
import {
  frontList, frontScene, refusalOf, requestFront, resolveOpenFronts, shownEntries, setFrontAmount, toggleFront, type FrontInfo, type FrontScene, type OpenEntry,
} from "../lib/editor/open-fronts";
import { pieceKey } from "../lib/editor/grain";
import { useReducedMotion } from "../lib/use-reduced-motion";
import { steadyCameraSteps } from "../lib/camera-steps";
import { levelHanging, useFrontTransitions, type FrontInteraction } from "./three/useFrontTransitions";
import { clickOutcome,
  boardColor, cabinetLayout, explodeOffset, fitCamera, shouldRefit, FRONT_ROLES, mixColor, sceneBounds, sceneBox, stepProgress, VIEW_DIRECTIONS, turnedPoint, type Vec3, type ViewPreset,
} from "../lib/preview3d";
import { ENVIRONMENT_SPECS, hdriUrl } from "../lib/scene/presets";
import { useTheme } from "../theme";
import { FINISH_COLORS } from "./editor/HandleField";
import { refusalToast } from "./present/FrontsControl";
import { IconButton } from "./shell/TopBar";
import { TipWithKeys } from "./shell/Keys";
import { ariaKeys, KEYMAP, useShortcuts, type Keys } from "../lib/shortcuts";
import { HandleMesh, unitBox } from "./three/HandleMesh";
import { FittingMesh } from "./three/FittingMesh";
import { shapedEdges, shapedGeometry } from "./three/shapedGeometry";

/**
 * Colours inside the canvas (three.js cannot read CSS variables). Edges draw on the boards, whose decor colours are the
 * same in both themes, so they stay dark graphite; the highlight follows the `--highlight` token of the theme.
 */
const EDGE = { light: { color: "#3b485e", opacity: 0.4 }, dark: { color: "#061125", opacity: 0.5 } } as const;
const FOV = 30;
/**
 * Fronts move with the transitions of `lib/editor/front-transitions.ts` (a spring on each front's opening, doors before
 * the drawers behind them). The exploded view eases out over 0.25 s.
 */
/** Lighter than the ink and strong: a little dark blue over wood turns it grey. */
const SELECT_TINT = "#3d82f0";
/** A piece right-clicked in 3D, with a point just in front of the face pointed at (layout coordinates, mm). */
/** `piece` null: hardware picked by itself (a clothes rail), which has no board. */
export interface MenuPiece { source: string; piece: PieceRef | null; at: { x: number; y: number; z: number } | null }

/** How far in front of a face a right click looks for the niche it opens on, mm. */
const OFF_FACE = 12;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

interface Props {
  layout: PartLayout;
  boards: Board[];
  /** Resolved cabinets: fronts that open and handles. */
  cabinets?: ResolvedCabinet[] | undefined;
  /** Parts-list line lit from the list or the elevation. */
  activePart: string | null;
  onHoverPart: (partId: string | null) => void;
  /** Editing: clicking a piece reports its design path. */
  onSelectSource?: ((source: string) => void) | undefined;
  /** Editing: the very piece clicked, also when the click opens or shuts a front. */
  onPickPiece?: ((piece: PieceRef) => void) | undefined;
  /** Pieces whose grain is shown: an arrow along their length. */
  grainOf?: ReadonlySet<string> | undefined;
  /** Editing: pieces of the selection, outlined. */
  isSelected?: ((source: string) => boolean) | undefined;
  /** Whole cabinets lit like a pointed part (one pointed at in the 2D whole-unit view, those a button is about). */
  litCabinet?: string | ReadonlySet<string> | null | undefined;
  /** A part lit by its source (a piece of the unit pointed at in the 2D view), or null. */
  litSource?: string | null | undefined;
  /** Cabinet the dimension lines measure (all when omitted). The camera always frames the whole furniture. */
  focus?: string | null | undefined;
  /** Fronts open (controlled); without it the view keeps its own toggle. */
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Editing: the piece right-clicked, before the menu opens (a place in the layout only with the view at rest). */
  onMenuPiece?: ((hit: MenuPiece) => void) | undefined;
  /** Extra floating controls (the editor's checks and undo). */
  children?: ReactNode;
  /** The step whose keys drive the view (O, X, Y, ., and ⌥1–4 for the camera in Design); none without it. */
  keys?: "design" | "build" | undefined;
  /** The finish of each part (design over board): textured parts show their decor. */
  finishOf?: FinishOf | undefined;
  /** Hardware to show (hinges, runners, shelf pins, feet…), from `sceneFittings`. */
  fittings?: readonly SceneFitting[] | undefined;
  /** Cabinets in the same place as another one: outlined as a mistake. */
  clashing?: ReadonlySet<string> | undefined;
  /** Editing: a cabinet dragged with ⌘ (Ctrl) held moves in the furniture. */
  move?: CaseMove | undefined;
  /** Editing: the selected piece of the unit moved in depth by its handle; null without one. */
  pieceDepth?: PieceDepthMove | null | undefined;
}

/** A toolbar toggle with its name and key in a tooltip. */
function ToolToggle({ label, keys, children, ...props }: React.ComponentProps<typeof Toggle> & { label: string; keys: Keys | undefined }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle aria-label={label} aria-keyshortcuts={keys ? ariaKeys(keys) : undefined} {...props}>{children}</Toggle>
      </TooltipTrigger>
      <TooltipContent>{keys ? <TipWithKeys label={label} keys={keys} /> : label}</TooltipContent>
    </Tooltip>
  );
}

const tool = "h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-primary-soft data-[state=on]:text-primary-ink";

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** 3D view of the placed parts. Loaded on demand (three.js is a separate chunk). */
export default function Preview3D({ layout, boards, cabinets, activePart, onHoverPart, onSelectSource, onPickPiece, onMenuPiece, grainOf, isSelected, litCabinet, litSource, focus, open: openProp, onOpenChange, children, keys: keyStep, finishOf, fittings, clashing, move, pieceDepth }: Props) {
  const { t } = useI18n();
  const [hideFronts, setHideFronts] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [dimensions, setDimensions] = useState(false);
  const [openOwn, setOpenOwn] = useState(false);
  const open = openProp ?? openOwn;
  const setOpen = onOpenChange ?? setOpenOwn;
  const [view, setView] = useState<{ preset: ViewPreset; n: number }>({ preset: "threeQuarter", n: 0 });
  const [zoom, setZoom] = useState({ n: 0, factor: 1 });
  const [gl] = useState(webglAvailable);
  // A cabinet dragged with the move key: the camera holds still, and the parts hand the press to the mover.
  const hold = useRef(false);
  const overlay = useRef<HTMLDivElement>(null);
  const startMove = useRef<((cabinetId: string, e: ThreeEvent<PointerEvent>) => boolean) | null>(null);
  const movable = !!move && !exploded;
  const [moveHeld, setMoveHeld] = useState(false);
  useEffect(() => {
    if (!movable) return;
    const key = (e: KeyboardEvent) => setMoveHeld(moveKey(e));
    const off = () => setMoveHeld(false);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", off);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", off);
    };
  }, [movable]);
  const reducedMotion = useReducedMotion();
  const { theme } = useTheme();
  const colors = useMemo(() => ({ edge: EDGE[theme], highlight: resolveCssColor("var(--highlight)", "#034fc3"), clash: resolveCssColor("var(--warn-foreground)", "#7a4e0b") }), [theme]);
  const handles = useMemo(() => (cabinets ? sceneHandles(cabinets, layout) : []), [cabinets, layout]);
  // Every front opens as far as it can without meeting another front, the furniture or the floor. With the fronts
  // open, a front can be clicked (open or shut) or dragged (set ajar): the view keeps that list until Open is toggled.
  const full = useMemo(() => (cabinets ? frontMotions(cabinets, layout) : new Map<string, FrontMotion>()), [cabinets, layout]);
  const info = useMemo(() => (cabinets ? frontList(cabinets, layout, full, handles) : []), [cabinets, layout, full, handles]);
  const frontsScene = useMemo(() => (cabinets ? frontScene({ layout, cabinets, motions: full, handles }) : null), [cabinets, layout, full, handles]);
  // The list belongs to one opening: toggling Open (or the editor's tabs) starts again from all open or all shut.
  const round = useRef({ open, n: 0 });
  if (round.current.open !== open) round.current = { open, n: round.current.n + 1 };
  const n = round.current.n;
  const [picked, setPicked] = useState<{ n: number; list: OpenEntry[] } | null>(null);
  const chosen = picked?.n === n ? picked.list : null;
  const setChosen = (change: (list: OpenEntry[] | null) => OpenEntry[]) => setPicked((p) => ({ n, list: change(p?.n === n ? p.list : null) }));
  const resolved = useMemo(() => {
    if (!cabinets) return null;
    return resolveOpenFronts({ layout, cabinets, motions: full, handles, open: open ? chosen ?? "all" : [] });
  }, [cabinets, layout, full, handles, open, chosen]);
  const motions = resolved?.motions ?? full;
  const hasFronts = full.size > 0;
  const interact: FrontInteraction | null = useMemo(() => (open && cabinets ? {
    onToggle: (source, shownOpen) => setChosen((c) => toggleFront(c ?? shownEntries(info, resolved?.amounts ?? EMPTY), source, shownOpen, info)),
    onDrag: (source, k) => setChosen((c) => setFrontAmount(c ?? shownEntries(info, resolved?.amounts ?? EMPTY), source, k)),
    onDragStart: () => onHoverPart(null),
    // The user's action is planned from the same list it commits to (see `useFrontTransitions`).
    plan: (source, k) => requestFront((list) => resolveOpenFronts({ layout, cabinets, motions: full, handles, open: list }), chosen ?? shownEntries(info, resolved?.amounts ?? EMPTY), source, k),
    onRefuse: (source, r) => {
      const f = info.find((x) => x.source === source);
      const why = refusalOf(r, source);
      if (f && why) refusalToast(t, f, why);
    },
  } : null), [open, info, n, resolved, chosen, cabinets, layout, full, handles, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const km = keyStep === "design" ? KEYMAP.design3d : keyStep === "build" ? KEYMAP.build3d : null;
  const a = t.keys.a;
  const preset = (p: ViewPreset) => () => setView((x) => ({ preset: p, n: x.n + 1 }));
  useShortcuts("step", km && gl ? [
    ...(hasFronts ? [{ id: "3d.open", keys: km.open, label: a.openFronts, group: "view" as const, run: () => setOpen(!open) }] : []),
    { id: "3d.hideFronts", keys: [], label: a.hideFronts, group: "view", run: () => setHideFronts((v) => !v) },
    { id: "3d.exploded", keys: km.exploded, label: a.exploded, group: "view", run: () => setExploded((v) => !v) },
    { id: "3d.dimensions", keys: km.dimensions, label: a.dimensions, group: "view", run: () => setDimensions((v) => !v) },
    { id: "3d.fit", keys: km.fit, label: a.fit, group: "view", run: () => setView((x) => ({ ...x, n: x.n + 1 })) },
    ...(keyStep === "design" ? [
      { id: "3d.front", keys: KEYMAP.design3d.front, label: a.frontView, group: "view" as const, run: preset("front") },
      { id: "3d.side", keys: KEYMAP.design3d.side, label: a.sideView, group: "view" as const, run: preset("side") },
      { id: "3d.top", keys: KEYMAP.design3d.top, label: a.topView, group: "view" as const, run: preset("top") },
      { id: "3d.threeQuarter", keys: KEYMAP.design3d.threeQuarter, label: a.threeQuarterView, group: "view" as const, run: preset("threeQuarter") },
    ] : []),
  ] : null, keyStep ? t.keys.steps[keyStep] : undefined);

  if (!gl) return <p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>;

  return (
    <div className="@container/preview absolute inset-0" onPointerLeave={() => onHoverPart(null)}>
      <Canvas flat shadows="percentage" frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: FOV }}
        role="img" aria-label={t.preview3d.aria(layout.cabinets.length, layout.parts.length)}
        className={movable && moveHeld ? "cursor-move" : onSelectSource ? "cursor-pointer" : "cursor-grab"}>
        <Lights layout={layout} />
        <Camera layout={layout} view={view} exploded={exploded} zoom={zoom} reducedMotion={reducedMotion} open={open ? motions : undefined} hold={hold} />
        <CaseMover move={movable ? move : undefined} layout={layout} hold={hold} start={startMove} fov={FOV} color={colors.highlight} />
        {pieceDepth && !exploded && <PieceDepthGrip key={pieceDepth.source} move={pieceDepth} layout={layout} hold={hold} fov={FOV} portal={overlay} />}
        <Parts fittings={fittings ?? NO_FITTINGS} layout={layout} boards={boards} finishOf={finishOf} activePart={activePart} hideFronts={hideFronts} exploded={exploded} open={open} full={full} amounts={resolved?.amounts ?? EMPTY}
          info={info} frontsScene={frontsScene} interact={interact} handles={handles} reducedMotion={reducedMotion} onHoverPart={onHoverPart} onSelectSource={onSelectSource} onPickPiece={onPickPiece} onMenuPiece={onMenuPiece} grainOf={grainOf} isSelected={isSelected} litCabinet={litCabinet ?? null} litSource={litSource ?? null} colors={colors} startMove={movable ? startMove : null} />
        {clashing && clashing.size > 0 && !exploded && layout.cabinets.filter((c) => clashing.has(c.cabinetId)).map((c) => <Clash key={c.cabinetId} place={c} color={colors.clash} />)}
        {dimensions && <Dimensions layout={cabinetLayout(layout, focus)} />}
      </Canvas>
      <div ref={overlay} className="pointer-events-none absolute inset-0 isolate overflow-hidden" />

      <div className="floating absolute top-3 right-3 flex items-center p-0.5">
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground"><Video />{t.ed.view.presets[view.preset]}</Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>{t.ed.view.camera}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={view.preset} onValueChange={(v) => setView((x) => ({ preset: v as ViewPreset, n: x.n + 1 }))}>
              {(Object.keys(VIEW_DIRECTIONS) as ViewPreset[]).map((p) => <DropdownMenuRadioItem key={p} value={p}>{t.ed.view.presets[p]}</DropdownMenuRadioItem>)}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Separator orientation="vertical" className="mx-0.5 h-4!" />
        <IconButton label={t.ed.view.zoomOut} size="icon-sm" onClick={() => setZoom((z) => ({ n: z.n + 1, factor: 1.25 }))}><Minus /></IconButton>
        <IconButton label={t.ed.view.fit} hint={km ? <TipWithKeys label={t.ed.view.fit} keys={km.fit} /> : undefined} size="icon-sm" onClick={() => setView((x) => ({ ...x, n: x.n + 1 }))}><Maximize /></IconButton>
        <IconButton label={t.ed.view.zoomIn} size="icon-sm" onClick={() => setZoom((z) => ({ n: z.n + 1, factor: 0.8 }))}><Plus /></IconButton>
      </div>

      <div role="toolbar" aria-label={t.ed.view.tools} className="floating absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-0.5 p-1">
        {hasFronts && <ToolToggle pressed={open} onPressedChange={setOpen} className={tool} label={t.ed.view.open} keys={km?.open}><DoorOpen /><span className="hidden @[520px]/preview:inline">{t.ed.view.open}</span></ToolToggle>}
        <ToolToggle pressed={hideFronts} onPressedChange={setHideFronts} className={tool} label={t.preview3d.hideFronts} keys={undefined}><PanelTopOpen /><span className="hidden @[520px]/preview:inline">{t.preview3d.hideFronts}</span></ToolToggle>
        <ToolToggle pressed={exploded} onPressedChange={setExploded} className={tool} label={t.preview3d.exploded} keys={km?.exploded}><Boxes /><span className="hidden @[520px]/preview:inline">{t.preview3d.exploded}</span></ToolToggle>
        <ToolToggle pressed={dimensions} onPressedChange={setDimensions} className={tool} label={t.ed.view.dimensions} keys={km?.dimensions}><Ruler /><span className="hidden @[620px]/preview:inline">{t.ed.view.dimensions}</span></ToolToggle>
      </div>
      {children}
    </div>
  );
}

/** Soft light: the same in both themes (decor colours are data), a room environment for gentle reflections, one shadow. */
function Lights({ layout }: { layout: PartLayout }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    let sky: Texture | null = null;
    let live = true;
    scene.environment = room;
    scene.environmentIntensity = 0.55;
    // A soft overcast sky (1k HDRI, CC0 Poly Haven) replaces the synthetic room once loaded: livelier reflections.
    void new HDRLoader().loadAsync(hdriUrl(ENVIRONMENT_SPECS.overcast.hdri)).then((hdr) => {
      if (!live) return hdr.dispose();
      sky = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      scene.environment = sky;
      scene.environmentIntensity = 0.5;
      invalidate();
    }).catch(() => {});
    return () => {
      live = false;
      scene.environment = null;
      room.dispose();
      sky?.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, invalidate]);
  const { min, max } = sceneBounds(layout);
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 500);
  const c: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return (
    <>
      <ambientLight intensity={0.9} />
      <hemisphereLight args={["#ffffff", "#d8d4cc", 0.7]} />
      <directionalLight position={[c[0] + size * 0.6, c[1] + size * 1.4, c[2] + size * 1.2]} intensity={1.5} castShadow
        shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={2} shadow-radius={6}
        shadow-camera-left={-size} shadow-camera-right={size} shadow-camera-top={size} shadow-camera-bottom={-size} shadow-camera-near={1} shadow-camera-far={size * 6}>
        <object3D attach="target" position={c} />
      </directionalLight>
      <directionalLight position={[c[0] - size, c[1] + size * 0.3, c[2] + size * 0.5]} intensity={0.35} />
      {/* A floor that only catches the shadow, over the canvas grid. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[c[0], 0, c[2]]} receiveShadow material={shadowFloor}>
        <planeGeometry args={[size * 6, size * 6]} />
      </mesh>
    </>
  );
}
const shadowFloor = new ShadowMaterial({ opacity: 0.12 });

/**
 * Orbit, zoom and pan (drei CameraControls). The camera frames the whole furniture (every cabinet, so a run of units
 * turns about its middle) at start, on Fit and on a preset view; selecting a cabinet does not move it. It also frames it again when the view is resized, when the
 * overall dimensions change and when the exploded view or the open fronts are turned on or off (open fronts are framed
 * fully open), but only if the user has not moved the camera since the last fit. Smooth transitions unless motion is
 * reduced.
 */
function Camera({ layout, view, exploded, zoom, reducedMotion, open, hold }: {
  layout: PartLayout;
  view: { preset: ViewPreset; n: number };
  exploded: boolean;
  zoom: { n: number; factor: number };
  reducedMotion: boolean;
  /** Motions of the fronts when they are open: the frame takes them in fully open. */
  open: ReadonlyMap<string, FrontMotion> | undefined;
  /** A cabinet being dragged: no fit under the pointer, nor after it (the camera stays where the user left it). */
  hold: React.MutableRefObject<boolean>;
}) {
  const ref = useRef<CameraControls>(null);
  // Every move starts smoothly, even the first after the view sat still (camera-steps.ts).
  useEffect(() => (ref.current ? steadyCameraSteps(ref.current) : undefined), []);
  const openRef = useRef(open);
  openRef.current = open;
  const isOpen = open !== undefined && open.size > 0;
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const camera = useThree((s) => s.camera);
  const latest = useRef(layout);
  latest.current = layout;
  // Where each cabinet stands too: moving a wall unit changes the whole furniture's frame.
  const dims = layout.cabinets.map((c) => `${c.cabinetId}:${c.width}x${c.height}x${c.depth}@${c.x},${c.y},${c.z}`).join("|");
  const first = useRef(true);
  // A hand move (orbit, pan, wheel, zoom buttons) since the last fit: automatic refits then leave the camera alone.
  const moved = useRef(false);
  const forcedBy = useRef(view);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    if (hold.current) moved.current = true;
    const forced = first.current || forcedBy.current !== view;
    forcedBy.current = view;
    if (!shouldRefit(forced, moved.current)) return;
    moved.current = false;
    const fit = fitCamera(latest.current, FOV, aspect, exploded, 1.1, VIEW_DIRECTIONS[view.preset], openRef.current);
    camera.near = fit.near;
    camera.far = fit.far;
    camera.updateProjectionMatrix();
    c.minDistance = fit.near * 5;
    c.maxDistance = fit.far / 2;
    void c.setLookAt(...fit.position, ...fit.target, !first.current && !reducedMotion);
    first.current = false;
  }, [view, aspect, dims, exploded, camera, reducedMotion, isOpen]);
  useEffect(() => {
    const c = ref.current;
    if (!c || zoom.n === 0) return;
    moved.current = true;
    void c.dollyTo(Math.min(c.maxDistance, Math.max(c.minDistance, c.distance * zoom.factor)), !reducedMotion);
  }, [zoom, reducedMotion]);
  // `controlstart` fires on the user's own input only (not on the transitions set from code).
  return <CameraControls ref={ref} makeDefault smoothTime={0.3} draggingSmoothTime={0.08} onStart={() => { moved.current = true; }} />;
}

const unitEdges = new EdgesGeometry(unitBox);

interface SceneColors {
  edge: { color: string; opacity: number };
  highlight: string;
}

const EMPTY: ReadonlyMap<string, number> = new Map();

/** How far the exploded view carries a piece that stays in its cabinet. */
function cabinetSpread(layout: PartLayout, cabinetId: string): Vec3 {
  const part = layout.parts.find((p) => p.cabinetId === cabinetId);
  return part ? explodeOffset({ ...part, role: "upright" }, layout) : [0, 0, 0];
}

function Parts({ layout, boards, finishOf, activePart, hideFronts, exploded, open, full: motions, amounts, info, frontsScene, interact, handles, reducedMotion, onHoverPart, onSelectSource, onPickPiece, onMenuPiece, grainOf, isSelected, litCabinet, litSource, colors, fittings, startMove }: {
  colors: SceneColors;
  /** The press handler of the cabinet mover, when cabinets can be moved: true when it took the press. */
  startMove: React.MutableRefObject<((cabinetId: string, e: ThreeEvent<PointerEvent>) => boolean) | null> | null;
  fittings: readonly SceneFitting[];
  layout: PartLayout;
  boards: Board[];
  finishOf?: FinishOf | undefined;
  activePart: string | null;
  hideFronts: boolean;
  exploded: boolean;
  open: boolean;
  /** Every moving front's full motion; `amounts`: the openings to show (0–1). */
  full: ReadonlyMap<string, FrontMotion>;
  amounts: ReadonlyMap<string, number>;
  info: readonly FrontInfo[];
  frontsScene: FrontScene | null;
  interact: FrontInteraction | null;
  handles: SceneHandle[];
  reducedMotion: boolean;
  onHoverPart: (partId: string | null) => void;
  onSelectSource?: ((source: string) => void) | undefined;
  onPickPiece?: ((piece: PieceRef) => void) | undefined;
  onMenuPiece?: ((hit: MenuPiece) => void) | undefined;
  grainOf?: ReadonlySet<string> | undefined;
  isSelected?: ((source: string) => boolean) | undefined;
  litCabinet: string | ReadonlySet<string> | null;
  litSource: string | null;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const progress = useRef(exploded ? 1 : 0);
  const root = useRef<Group>(null);
  const groups = useRef(new Map<number, Group>());
  const glassBoards = useMemo(() => new Set(boards.filter((b) => b.kind === "glass").map((b) => b.id)), [boards]);

  // One material per decor colour and state; glass is clear and lets the interior show.
  const materials = useMemo(() => {
    const cache = new Map<string, MeshStandardMaterial>();
    const get = (color: string, opts: { glass?: boolean; ghost?: boolean; roughness?: number } = {}) => {
      const k = `${color}|${opts.glass ? "g" : ""}|${opts.ghost ? "h" : ""}|${opts.roughness ?? ""}`;
      let m = cache.get(k);
      if (!m) {
        m = new MeshStandardMaterial({ color, roughness: opts.glass ? 0.08 : opts.roughness ?? 0.72, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, envMapIntensity: opts.glass ? 1.2 : 0.6 });
        if (opts.glass || opts.ghost) {
          m.transparent = true;
          m.opacity = opts.glass ? 0.28 : 0.22;
          m.depthWrite = false;
        }
        cache.set(k, m);
      }
      return m;
    };
    const metal = new Map<string, MeshStandardMaterial>();
    const handle = (finish: string | undefined) => {
      const f = finish ?? "steel";
      let m = metal.get(f);
      if (!m) {
        const color = FINISH_COLORS[f] ?? FINISH_COLORS.steel!;
        m = new MeshStandardMaterial({ color, metalness: f === "white" ? 0.1 : 0.85, roughness: f === "black" ? 0.45 : 0.28, envMapIntensity: 1 });
        metal.set(f, m);
      }
      return m;
    };
    return { get, handle, dispose: () => [...cache.values(), ...metal.values()].forEach((m) => m.dispose()) };
  }, []);
  useEffect(() => () => materials.dispose(), [materials]);

  const edges = useMemo(() => ({
    normal: new LineBasicMaterial({ color: colors.edge.color, transparent: true, opacity: colors.edge.opacity }),
    lit: new LineBasicMaterial({ color: colors.highlight }),
    ghost: new LineBasicMaterial({ color: colors.edge.color, transparent: true, opacity: colors.edge.opacity / 2 }),
  }), [colors]);
  useEffect(() => () => Object.values(edges).forEach((m) => m.dispose()), [edges]);

  // Textured parts (a finish with a texture) take the shared material kit at the editor's lighter quality: albedo and
  // normal maps at 1024 px, on boxes with texture coordinates in mm.
  const kit = useMemo(() => new MaterialKit("light"), []);
  useEffect(() => () => kit.dispose(), [kit]);
  const textures = useTexturesVersion();
  const placed = useMemo(() => layout.parts.map((p, i) => {
    const { center, size } = sceneBox(p);
    const mo = motions.get(p.source);
    const pivot: Vec3 = mo?.kind === "turn" ? mo.pivot : [0, 0, 0];
    const board = boards.find((b) => b.id === p.boardId);
    const finish = finishOf ? finishOf(p) : board?.finish;
    const glassPart = board?.kind === "glass" || p.role === "glass_shelf";
    let textured: { geometry: BufferGeometry; face: Material & { color: { set(c: string): unknown } } } | null = null;
    // A piece under a sloped top, or with holes: its outline extruded (no unit box), with its own edges.
    let shaped: { geometry: BufferGeometry; edges: BufferGeometry } | null = null;
    if (finish?.textureId && !glassPart) {
      const look = kit.board(board, finish, invalidate);
      const axis = { x: 0, z: 1, y: 2 } as const;
      const geometry = shapedGeometry(p, { mapping: look.mapping, seed: (i * 0.618) % 1 })
        ?? writeUvs(new BoxGeometry(size[0], size[1], size[2]), size, axis[p.axes.length], look.mapping, (i * 0.618) % 1);
      Object.assign(look.face, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      textured = { geometry, face: look.face };
    }
    const solid = textured && (p.outline || p.cuts) ? textured.geometry : shapedGeometry(p);
    if (solid) shaped = { geometry: solid, edges: shapedEdges(solid) };
    return { i, p, center, size, pivot, offset: explodeOffset(p, layout), color: boardColor(boards, p.boardId), finish, textured, shaped };
  }), [layout, boards, motions, finishOf, kit, invalidate, textures]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => placed.forEach((x) => {
    x.textured?.geometry.dispose();
    if (x.shaped && x.shaped.geometry !== x.textured?.geometry) x.shaped.geometry.dispose();
    x.shaped?.edges.dispose();
  }), [placed]);

  // Parts that move with a front (a door, a drawer and its box, a pull-out shelf) live in one group per source. The
  // group carries the front's exploded offset too, so an open door explodes forward and its handle stays on it.
  const { bySource, still, movedBy, explodeOf } = useMemo(() => {
    const bySource = new Map<string, typeof placed>();
    const still: typeof placed = [];
    for (const x of placed) {
      if (motions.has(x.p.source)) {
        const list = bySource.get(x.p.source);
        if (list) list.push(x);
        else bySource.set(x.p.source, [x]);
      } else still.push(x);
    }
    // A clothes rail that opens is hardware only: it goes with its cabinet in the exploded view.
    const rails = new Map<string, Vec3>();
    for (const [source, m] of motions) {
      if (!isRailMotion(m)) continue;
      bySource.set(source, []);
      rails.set(source, cabinetSpread(layout, source.split("/")[0]!));
    }
    const movedBy = new Set([...bySource.values()].flat().map((x) => x.i));
    const explodeOf = new Map([...bySource].map(([source, list]) => {
      const front = list.find((x) => FRONT_ROLES.has(x.p.role)) ?? list[0];
      return [source, rails.get(source) ?? front!.offset] as const;
    }));
    return { bySource, still, movedBy, explodeOf };
  }, [placed, motions, layout]);
  const moverAt = (source: string, k: number, e: number): { position: Vec3; rotation: Vec3 } => {
    const mo = motions.get(source);
    const pivot: Vec3 = mo?.kind === "turn" ? mo.pivot : [0, 0, 0];
    const off = explodeOf.get(source) ?? [0, 0, 0];
    const m = motionAt(mo, k);
    return { position: [pivot[0] + off[0] * e + m.offset[0], pivot[1] + off[1] * e + m.offset[1], pivot[2] + off[2] * e + m.offset[2]], rotation: m.rotation };
  };
  const fronts = useFrontTransitions({
    full: motions, amounts, info, scene: frontsScene, reduced: reducedMotion, root, interact,
    place: (source, g, k) => {
      const at = moverAt(source, k, easeOut(progress.current));
      g.position.set(...at.position);
      g.rotation.set(...at.rotation);
      levelHanging(g);
    },
  });

  // Hardware that stays with its cabinet, and handles of fronts that do not move (cabinets turned in the room): one group
  // per cabinet, which follows it in the exploded view.
  const fixed = useMemo(() => {
    return layout.cabinets.map((c) => {
      return {
        id: c.cabinetId, spread: cabinetSpread(layout, c.cabinetId),
        fittings: fittings.filter((f) => f.cabinetId === c.cabinetId && (!f.source || f.fixed || !motions.has(f.source))),
        handles: handles.filter((h) => !motions.has(h.source) && h.source.split("/")[0] === c.cabinetId),
      };
    });
  }, [layout, fittings, handles, motions]);
  const fixedGroups = useRef(new Map<string, Group>());
  // A clothes rail has no board: it is picked by its own hardware.
  const pickRail = (source: string, moves = false) => ({
    // One that opens leaves the press and the pointer to its group (a click opens it, a drag pulls it).
    ...(moves ? {} : { ...fronts.still, onPointerOver: (e: ThreeEvent<PointerEvent>) => e.stopPropagation() }),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!onSelectSource || e.delta > 4) return;
      e.stopPropagation();
      if (moves && interact) return;
      onSelectSource(source);
    },
    onContextMenu: (e: ThreeEvent<MouseEvent>) => {
      if (!onMenuPiece) return;
      e.stopPropagation();
      onMenuPiece({ source, piece: null, at: null });
    },
  });

  /** Hardware that is a piece by itself (a clothes rail), not a fitting of a board. */
  const isRail = (f: SceneFitting) => f.source !== undefined && (!motions.has(f.source) || isRailMotion(motions.get(f.source)));
  const fittingLook = (f: SceneFitting, cabinetId: string) => (
    isRail(f) && (f.source === litSource || isLitCabinet(litCabinet, cabinetId) || isSelected?.(f.source!)) ? materials.get(SELECT_TINT, {}) : materials.handle(f.finish)
  );
  // A lit line hidden behind the fronts (shelves, drawer boxes) shows through them: the fronts turn translucent.
  const litInside = (activePart !== null && layout.parts.some((p) => p.partId === activePart && !FRONT_ROLES.has(p.role)))
    || (!!isSelected && !open && layout.parts.some((p) => isSelected(p.source) && !FRONT_ROLES.has(p.role) && p.role !== "side" && p.role !== "top"))
    || (!open && fittings.some((f) => isRail(f) && (f.source === litSource || isSelected?.(f.source!))));
  const position = (center: Vec3, offset: Vec3, k: number): Vec3 => [center[0] + offset[0] * k, center[1] + offset[1] * k, center[2] + offset[2] * k];

  useEffect(() => invalidate(), [exploded, hideFronts, activePart, litCabinet, litSource, layout, edges, isSelected, grainOf, open, invalidate]);
  // With rendering on demand, the first frame after a pause gets the whole pause as dt: it counts as one frame.
  const running = useRef(false);
  useFrame((_, rawDt) => {
    const dt = running.current ? Math.min(rawDt, 0.05) : 1 / 60;
    let busy = false;
    const target = exploded ? 1 : 0;
    if (progress.current !== target) {
      progress.current = stepProgress(progress.current, target, dt, reducedMotion);
      const e = easeOut(progress.current);
      for (const { i, center, offset } of placed) {
        if (movedBy.has(i)) continue;
        const at = position(center, offset, e);
        groups.current.get(i)?.position.set(...at);
      }
      for (const { id, spread } of fixed) fixedGroups.current.get(id)?.position.set(...position([0, 0, 0], spread, e));
      busy = true;
    }
    running.current = busy;
    if (busy) invalidate();
  });

  // While a front is dragged, the pointer crosses other parts: the parts list does not follow it.
  const over = (p: PlacedPart) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (!fronts.dragging()) onHoverPart(p.partId);
  };
  const click = (p: PlacedPart) => (e: ThreeEvent<MouseEvent>) => {
    if (!onSelectSource || e.delta > 4) return; // a drag that orbits is not a click
    const opens = !!interact && motions.has(p.source);
    const does = clickOutcome(opens);
    e.stopPropagation();
    if (does.pick) onPickPiece?.({ source: p.source, role: p.role });
    if (!does.select) return; // with the fronts open, a click opens or shuts the front
    onSelectSource(p.source);
  };
  const menu = (p: PlacedPart) => (e: ThreeEvent<MouseEvent>) => {
    if (!onMenuPiece) return;
    e.stopPropagation();
    let at = null;
    if (root.current && e.face && !exploded && !motions.has(p.source)) {
      const v = root.current.worldToLocal(e.point.clone());
      const n = e.face.normal;
      at = { x: v.x + n.x * OFF_FACE, y: -(v.z + n.z * OFF_FACE), z: v.y + n.y * OFF_FACE };
    }
    onMenuPiece({ source: p.source, piece: { source: p.source, role: p.role }, at });
  };


  const part = (x: (typeof placed)[number], pivot: Vec3) => {
    const { i, p, center, size, offset, color, finish, textured, shaped } = x;
    if (hideFronts && FRONT_ROLES.has(p.role)) return null;
    // A cabinet lights up without the unit's pieces it carries (a plinth board, a fascia run along other cabinets too).
    const lit = p.partId === activePart || p.source === litSource || (isLitCabinet(litCabinet, p.cabinetId) && trimIdOfSource(p.source) === null);
    const chosen = isSelected?.(p.source) ?? false;
    const glass = glassBoards.has(p.boardId) || p.role === "glass_shelf";
    const ghosted = litInside && FRONT_ROLES.has(p.role);
    // Boards are data: the tint of a selected or pointed part is the same blue in both themes, not the theme token.
    const shade = chosen ? mixColor(color, SELECT_TINT, 0.5) : lit ? mixColor(color, SELECT_TINT, 0.6) : color;
    const material = textured
      ? (chosen || lit || ghosted ? kit.variant(textured.face as never, `${chosen ? "c" : lit ? "l" : ""}${ghosted ? "g" : ""}`, (m) => {
        if (chosen || lit) m.color.set(mixColor("#ffffff", SELECT_TINT, chosen ? 0.5 : 0.6));
        if (ghosted) Object.assign(m, { transparent: true, opacity: 0.22, depthWrite: false });
      }) : textured.face)
      : materials.get(shade, { glass, ghost: ghosted, ...(finish?.roughness !== undefined ? { roughness: finish.roughness } : {}) });
    // Inside a front's group the part sits where it is built; the group moves (opening and exploded view).
    const at = movedBy.has(i) ? center : position(center, offset, easeOut(progress.current));
    return (
      <group key={i} ref={(g) => { if (g) groups.current.set(i, g); else groups.current.delete(i); }}
        position={[at[0] - pivot[0], at[1] - pivot[1], at[2] - pivot[2]]}>
        <mesh geometry={shaped?.geometry ?? textured?.geometry ?? unitBox} material={material} scale={textured || shaped ? 1 : size} castShadow={!glass} receiveShadow
          onPointerOver={over(p)} onPointerOut={() => !fronts.dragging() && onHoverPart(null)} onClick={click(p)} onContextMenu={menu(p)} {...(movedBy.has(i) ? {} : fronts.still)}
          {...(startMove ? { onPointerDown: (e: ThreeEvent<PointerEvent>) => { if (!startMove.current?.(p.cabinetId, e) && !movedBy.has(i) && fronts.still.onPointerDown) e.stopPropagation(); } } : {})} />
        <lineSegments geometry={shaped?.edges ?? unitEdges} material={chosen || lit ? edges.lit : ghosted || glass ? edges.ghost : edges.normal} scale={shaped ? 1 : size} raycast={() => null} />
        {grainOf?.has(pieceKey(p)) && <GrainArrow piece={p} color={colors.highlight} />}
      </group>
    );
  };

  return (
    <group ref={root}>
      {still.map((x) => part(x, [0, 0, 0]))}
      {[...bySource].map(([source, list]) => {
        const mo = motions.get(source)!;
        const pivot: Vec3 = mo.kind === "turn" ? mo.pivot : [0, 0, 0];
        const at = moverAt(source, fronts.animator.value(source), easeOut(progress.current));
        const front = list.find((x) => FRONT_ROLES.has(x.p.role));
        return (
          <group key={source} ref={fronts.register(source)} position={at.position} rotation={at.rotation} {...fronts.handlers(source)}>
            {list.map((x) => part(x, pivot))}
            {!(hideFronts && front) && handles.filter((h) => h.source === source).map((h, j) => <HandleMesh key={j} h={h} pivot={pivot} material={materials.handle(h.finish)} />)}
            {!(hideFronts && front) && fittings.filter((f) => f.source === source && !f.fixed).map((f, j) => <FittingMesh key={`f${j}`} f={f} pivot={pivot} material={fittingLook(f, f.cabinetId)} handlers={isRail(f) ? pickRail(source, true) : undefined} />)}
          </group>
        );
      })}
      {fixed.map((c) => (
        <group key={c.id} ref={(g) => { if (g) fixedGroups.current.set(c.id, g); else fixedGroups.current.delete(c.id); }} position={position([0, 0, 0], c.spread, easeOut(progress.current))}>
          {c.handles.map((h, j) => <HandleMesh key={`s${j}`} h={h} pivot={[0, 0, 0]} material={materials.handle(h.finish)} />)}
          {c.fittings.map((f, j) => <FittingMesh key={`fs${j}`} f={f} pivot={[0, 0, 0]} material={fittingLook(f, c.id)} handlers={f.source === undefined ? undefined : f.fixed && motions.has(f.source) ? { ...fronts.handlers(f.source), ...pickRail(f.source, true) } : pickRail(f.source)} />)}
        </group>
      ))}
    </group>
  );
}

/** The outline of a cabinet that is in the same place as another one, over whatever is in front of it. */
function Clash({ place: c, color }: { place: PartLayout["cabinets"][number]; color: string }) {
  const points = useMemo(() => {
    const at = (x: number, y: number, z: number) => turnedPoint([c.x + x * c.width, c.z + z * c.height, -(c.y + y * c.depth)], c);
    const ring = (z: number): Vec3[] => [at(0, 0, z), at(1, 0, z), at(1, 1, z), at(0, 1, z), at(0, 0, z)];
    const pairs = (list: Vec3[]) => list.slice(1).flatMap((v, i) => [list[i]!, v]);
    return [...pairs(ring(0)), ...pairs(ring(1)), ...([[0, 0], [1, 0], [1, 1], [0, 1]] as const).flatMap(([x, y]) => [at(x, y, 0), at(x, y, 1)])];
  }, [c]);
  return <Line points={points} segments color={color} lineWidth={2.5} depthTest={false} transparent renderOrder={9} raycast={() => null} />;
}

/** A two-way arrow through the middle of a piece, along its grain (its length), over whatever is in front of it. */
function GrainArrow({ piece, color }: { piece: PlacedPart; color: string }) {
  const points = useMemo(() => {
    const size = { x: piece.dx, y: piece.dy, z: piece.dz };
    const L = size[piece.axes.length], W = size[piece.axes.width];
    const half = L * 0.35, head = Math.min(half * 0.5, W * 0.3, 60);
    // Scene axes: the layout's x, z (up) and -y, as in `sceneBox`.
    const at = (l: number, w: number): Vec3 => {
      const v = { x: 0, y: 0, z: 0 };
      v[piece.axes.length] = l;
      v[piece.axes.width] = w;
      return [v.x, v.z, -v.y];
    };
    const tip = (s: 1 | -1): Vec3[] => [at(s * half, 0), at(s * (half - head), head * 0.6), at(s * half, 0), at(s * (half - head), -head * 0.6), at(s * half, 0)];
    return [...tip(-1), ...tip(1)];
  }, [piece]);
  return <Line points={points} color={color} lineWidth={3} depthTest={false} transparent renderOrder={10} raycast={() => null} />;
}

const NO_FITTINGS: readonly SceneFitting[] = [];
/** Overall width, height and depth of the framed cabinets as dimension lines with labels. */
function Dimensions({ layout }: { layout: PartLayout }) {
  const { intl } = useI18n();
  const { min, max } = sceneBounds(layout);
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);
  const off = 70;
  const color = resolveCssColor("var(--dimension)", "#637188");
  const lines: Array<{ a: Vec3; b: Vec3; value: number }> = [
    { a: [min[0], 0, max[2] + off], b: [max[0], 0, max[2] + off], value: max[0] - min[0] },
    { a: [min[0] - off, min[1], max[2]], b: [min[0] - off, max[1], max[2]], value: max[1] - min[1] },
    { a: [max[0] + off, 0, min[2]], b: [max[0] + off, 0, max[2]], value: max[2] - min[2] },
  ];
  return (
    <>
      {lines.map((l, i) => (
        <group key={i}>
          <Line points={[l.a, l.b]} color={color} lineWidth={1.2} />
          <Html position={[(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2, (l.a[2] + l.b[2]) / 2]} center zIndexRange={[5, 0]}>
            <span className="rounded-sm bg-card/90 px-1.5 text-2xs whitespace-nowrap text-foreground shadow-xs tabular-nums">{fig(l.value)}</span>
          </Html>
        </group>
      ))}
    </>
  );
}
