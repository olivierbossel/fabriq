import { meubleDesign, type CompanyProfile, type DesignInput, type ProjectDesignInput } from "@timbr/engine";
import { sceneFittings } from "../../lib/editor/scene-fittings";
import { finishOfDesign } from "../../lib/textures/service";
import {
  ASPECTS, BACKGROUNDS, CAMERA_PRESETS, ENVIRONMENTS, OUTPUT_SIZES, placementOf, ROOM_PRESETS, SAMPLE_COUNTS, sceneSettings,
  type Aspect, type CameraPreset, type EnvironmentId, type MeublePlacement, type RenderRecord, type RoomPlan, type RoomPreset, type Scene, type SceneCamera, type SceneObject, type SceneSettings,
} from "@timbr/project-file";
import { Aperture, Armchair, Check, Download, DraftingCompass, Eye, EyeOff, Flower2, ImageIcon, RotateCcw, RotateCw, ScanSearch, Square, Star, Trash2, ScanText, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ResizableHandle, ResizablePanel } from "@/components/ui/resizable";
import { usePanelRef } from "react-resizable-panels";
import { usePanelKeys, WorkPanels } from "../shell/WorkPanels";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { slug } from "../../lib/cutlist";
import { exportName, saveDocument } from "../../lib/export-file";
import { addRender, deleteRender, saveScene, setThumbnailRender } from "../../lib/project-files";
import { platform } from "../../lib/platform";
import { usePendingSave } from "../../lib/pending-saves";
import { outputSize } from "../../lib/scene/camera";
import { ENVIRONMENT_SPECS, hdriPreviewUrl, hdUrl, ROOM_SPECS, WALL_COLOURS } from "../../lib/scene/presets";
import { newRenderId } from "../../lib/scene/renders";
import { NumberField, Segmented, SelectField } from "../Field";
import { InfoTip } from "../InfoTip";
import { customBase, frontList, frontsMode, openAllEntries, refusalOf, setFrontAmount, toggleFront, type OpenEntry, type Refusal, type ResolvedFronts } from "../../lib/editor/open-fronts";
import { ariaKeys, KEYMAP, leftBy, useShortcuts, type ShortcutDef } from "../../lib/shortcuts";
import { KeyTab, TipWithKeys } from "../shell/Keys";
import { SavedViews } from "./SavedViews";
import { objectNames, ObjectsPanel } from "./ObjectsPanel";
import { useMenuArea, useMenuFallback } from "../context-menu/context";
import { useCommands } from "../context-menu/useCommands";
import { sceneMenu, type SceneHit } from "../../lib/context-menu/scene";
import { FrontsControl, frontName, refusalToast } from "./FrontsControl";
import { SurfaceButton, SurfacePickerDialog, type Surface } from "./SurfacePicker";
import type { RenderProgress } from "./render";
import { evaluate } from "../../lib/evaluate";
import { obbOverlap } from "../../lib/editor/open-fronts";
import { sceneBounds } from "../../lib/preview3d";
import { placeAt, type Blocked, type PlacedMeuble } from "../../lib/scene/placement";
import { MEUBLE_KEYS } from "../project/MeubleSwitcher";
import { KeptSketch, SketchReader } from "../room-plan/SketchReader";
import { useFilePicker } from "@/hooks/use-file-picker";
import { useRoomDrop } from "../../lib/conversion/context";
import { ACCEPT, drawingKind, type PreparedDrawing } from "../../lib/drawing-file";
import { RoomPlanDialog, type PlanDraft } from "../room-plan/RoomPlanDialog";
import { planFromLayout, planToEdit, withPlan, type PlanUnit } from "../../lib/scene/plan-scene";
import { addObject, placeObject, removeObject, roomObjects, turnObject, type ObjectMove } from "../../lib/scene/objects";
import { PROP_KINDS, type PropKind } from "../../lib/scene/presets";
import { roomLayout, type RoomLayout } from "../../lib/scene/room";
import { recordSettings, reuseSettings, saveView } from "../../lib/scene/views";
import { sceneChanges, sceneWith, sketchesIn } from "../../lib/scene/scene-history";
import type { ChangeTarget } from "../../lib/history-labels";
import type { HistoryBook } from "../../lib/history-store";
import type { Change, Value } from "../../lib/step-history";
import { roomFit, type FitIssue } from "../../lib/scene/fit";
import { piecesOf } from "../../lib/scene/plan-pieces";
import { planShell } from "../../lib/scene/plan-layout";
import { Viewport, type FurnitureInput, type ViewportHandle } from "./Viewport";

/**
 * The Scene and Render steps (lazy chunk), one workspace that stays mounted between them: the furniture in a room for
 * the customer. Scene: the side panel sets the room (or its plan) and the units in it, which can be dragged; its view is
 * only for looking around. Render: light, camera and renders (path traced by default), the viewport framed as the image
 * will be, and the gallery of the project's renders (export, thumbnail, delete). Every change of the scene is saved with
 * the project (and its file) a moment after it is made.
 */

const SAVE_DELAY_MS = 500;
const FOCALS = [24, 28, 35, 50, 85] as const;
const F_STOPS = [1.8, 2.8, 4, 5.6, 8] as const;

/** Each meuble's build for the scene, once per design object and profile (a meuble the engine rejects is left out). */
const builtCache = new WeakMap<DesignInput, { profile: CompanyProfile; value: Omit<FurnitureInput, "id" | "name"> | null }>();
function builtMeuble(design: DesignInput, profile: CompanyProfile): Omit<FurnitureInput, "id" | "name"> | null {
  const known = builtCache.get(design);
  if (known && known.profile === profile) return known.value;
  const r = evaluate(design, profile, false);
  const value = r.build
    ? { layout: r.build.layout, cabinets: r.build.cabinets, boards: profile.boards, finishOf: finishOfDesign(design, profile), fittings: sceneFittings(r.build, profile) }
    : null;
  builtCache.set(design, { profile, value });
  return value;
}

export default function PresentWorkspace({ mode, projectId, projectName, scene: initial, project, selected, onSelect, onEdit, profile, onSceneChange, revision, readOnly, book, applyRef, onBusy, pointed }: {
  /** The step shown. */
  mode: "scene" | "render";
  projectId: string;
  projectName: string;
  scene: Scene;
  /** Every meuble of the project: their finishes (textures per element, type or cabinet) reach the renders. */
  project: ProjectDesignInput;
  /** The selected meuble (the Units tab, its fronts, T, H and Z act on it). */
  selected: string;
  onSelect: (id: string) => void;
  /** Opens a unit in Design. */
  onEdit: (id: string) => void;
  profile: CompanyProfile;
  /** The scene as saved (kept by the project screen for the next time Present opens). */
  onSceneChange: (scene: Scene) => void;
  /** Grows when the scene was changed from elsewhere: it is shown again as stored. */
  revision: number;
  /** Someone else has the project open: the room can be looked at and moved about, nothing is kept. */
  readOnly: boolean;
  /** The project's undo history: each step records its own changes. */
  book: HistoryBook;
  /** Filled with what puts values of the history back in the scene. */
  applyRef: RefObject<((values: readonly Value[]) => void) | null>;
  /** A render runs: nothing is undone meanwhile. */
  onBusy: (busy: boolean) => void;
  /** What the line of the history pointed at is about. */
  pointed: ChangeTarget | null;
}) {
  const { t, intl } = useI18n();
  // ⌘\ folds the settings panel.
  const sideRef = usePanelRef();
  usePanelKeys(t.keys.steps[mode], { ref: sideRef, size: 320 });
  const p = t.present;
  const [settings, setSettings] = useState<SceneSettings>(() => sceneSettings(initial));
  const settingsRef = useRef(settings);
  const [gallery, setGallery] = useState({ renders: initial.renders, thumbnailRender: initial.thumbnailRender });
  const [progress, setProgress] = useState<RenderProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const view = useRef<ViewportHandle>(null);
  const gpu = typeof navigator !== "undefined" && "gpu" in navigator;

  // Saving: the latest settings, a moment after the last change (and when Present closes).
  const pending = useRef<SceneSettings | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const writing = useRef<Promise<void>>(undefined);
  const latest = useRef({ profile, onSceneChange });
  latest.current = { profile, onSceneChange };
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const s = pending.current;
    if (!s) return;
    pending.current = null;
    const write = (async () => {
      try {
        const project = await saveScene(projectId, (old) => ({ ...old, ...s }), latest.current.profile);
        latest.current.onSceneChange(project.scene);
      } catch (e) {
        pending.current ??= s; // the next flush tries again
        toast.error(e instanceof Error ? e.message : String(e));
      }
    })();
    writing.current = write;
    await write;
  }, [projectId]);
  usePendingSave(async () => {
    if (progress !== null) return "render";
    await writing.current;
    await flush();
    return pending.current ? "failed" : null;
  });
  useEffect(() => () => void flush(), [flush]);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const shownRevision = useRef({ revision, readOnly });
  const initialRef = useRef(initial);
  initialRef.current = initial;
  useEffect(() => {
    const before = shownRevision.current;
    shownRevision.current = { revision, readOnly };
    // Also once it can be edited: what was only tried out goes.
    if (before.revision === revision && !(before.readOnly && !readOnly)) return;
    pending.current = null;
    settingsRef.current = sceneSettings(initialRef.current);
    setSettings(settingsRef.current);
    setGallery({ renders: initialRef.current.renders, thumbnailRender: initialRef.current.thumbnailRender });
  }, [revision, readOnly]);
  const put = useCallback((next: SceneSettings) => {
    settingsRef.current = next;
    setSettings(next);
    if (readOnlyRef.current) return;
    book.left.set("scene", next);
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [book, flush]);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  /** Every change of the scene. Changes with the same `key` in a row (a drag) are one step of the history. */
  const update = useCallback((change: (s: SceneSettings) => SceneSettings, key: string | null = null) => {
    const before = settingsRef.current;
    const next = change(before);
    if (next === before) return;
    put(next);
    if (readOnlyRef.current) return;
    const changes = sceneChanges(book, before, next);
    book.record(modeRef.current, changes, { key: key ?? steadyKey(changes) });
  }, [book, put]);
  useEffect(() => {
    applyRef.current = (values) => {
      setBlocked(null);
      put(sceneWith(book, settingsRef.current, values));
    };
    return () => { applyRef.current = null; };
  }, [applyRef, book, put]);
  const set = <K extends Group>(key: K, patch: Partial<SceneSettings[K]>) => update((s) => ({ ...s, [key]: { ...s[key], ...patch } }));

  // The Scene step's own view: looking around there never moves the camera of the renders.
  const [look, setLook] = useState<Look>(() => ({ preset: initial.camera.preset, free: initial.camera.free }));
  const inScene = mode === "scene";

  const hd = useHdEnvironments();
  // Every meuble as built (the same object while its design is unchanged).
  const meubles: FurnitureInput[] = useMemo(() => project.meubles.flatMap((m) => {
    const b = builtMeuble(meubleDesign(project, m.id), profile);
    return b ? [{ id: m.id, name: m.name, ...b }] : [];
  }), [project, profile]);
  const meublesRef = useRef(meubles);
  meublesRef.current = meubles;
  const nameOf = useCallback((id: string) => project.meubles.find((m) => m.id === id)?.name ?? id, [project]);
  const sel = meubles.find((m) => m.id === selected) ?? meubles[0] ?? null;
  const selId = sel?.id ?? selected;
  const placement = placementOf(settings, selId);
  const setPlacement = useCallback((id: string, patch: Partial<MeublePlacement>) => update((s) => ({
    ...s, placements: { ...s.placements, [id]: { ...placementOf(s, id), ...patch } },
  })), [update]);
  const busy = progress !== null;
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);
  const lit = useMemo(() => (pointed?.kind === "unit" || pointed?.kind === "piece" ? { kind: "unit" as const, id: pointed.unit } : pointed?.kind === "object" ? { kind: "object" as const, id: pointed.object } : null), [pointed]);
  // The last render stays over the preview, until the view is acted on or the scene changes.
  const [still, setStill] = useState<{ url: string; key: string } | null>(null);
  const leaveStill = useCallback(() => setStill(null), []);
  useEffect(() => () => { if (still) URL.revokeObjectURL(still.url); }, [still]);
  const sceneKey = JSON.stringify(settings);
  const shownStill = !inScene && still && still.key === sceneKey ? still : null;
  // While a render runs, its camera stays, whichever step is shown.
  const [shot, setShot] = useState<SceneCamera | null>(null);
  const viewed = useMemo(() => (shot ? { ...settings, camera: shot } : inScene && !busy ? { ...settings, camera: { ...settings.camera, ...look, depthOfField: false } } : settings), [shot, inScene, busy, settings, look]);
  // The fronts' resolved poses of each meuble (from the viewport), shown in the Fronts list; a click on a front toggles it.
  const [frontsBy, setFrontsBy] = useState<ReadonlyMap<string, ResolvedFronts>>(new Map());
  const resolvers = useRef(new Map<string, (open: readonly OpenEntry[]) => ResolvedFronts>());
  const onFronts = useCallback((id: string, r: ResolvedFronts, resolve: (open: readonly OpenEntry[]) => ResolvedFronts) => {
    resolvers.current.set(id, resolve);
    setFrontsBy((m) => new Map(m).set(id, r));
  }, []);
  const fronts = frontsBy.get(selId) ?? null;
  const infoOf = useCallback((id: string) => {
    const m = meublesRef.current.find((x) => x.id === id);
    return m ? frontList(m.cabinets, m.layout) : [];
  }, []);
  const frontInfo = useMemo(() => (sel ? frontList(sel.cabinets, sel.layout) : []), [sel]);
  // A front asked open that cannot open at all, even with every other front out of its way: nothing moves, a toast
  // says why and its row is marked until the fronts change.
  const [refused, setRefused] = useState<{ meuble: string; source: string; why: Refusal } | null>(null);
  useEffect(() => setRefused(null), [placement.doorsOpen, placement.openFronts]);
  const refuseFront = useCallback((id: string, source: string, r: ResolvedFronts) => {
    const f = infoOf(id).find((x) => x.source === source);
    const why = refusalOf(r, source);
    if (!f || !why) return;
    setRefused({ meuble: id, source, why });
    refusalToast(t, f, why);
  }, [infoOf, t]);
  // A click or a drag in the scene sets that front in every mode: the list starts from what is shown (Custom).
  const frontsRef = useRef(frontsBy);
  frontsRef.current = frontsBy;
  const clickFront = useCallback((id: string, source: string, shownOpen: boolean) => {
    onSelect(id);
    const info = infoOf(id);
    update((s) => {
      const p = placementOf(s, id);
      return { ...s, placements: { ...s.placements, [id]: { ...p, doorsOpen: true, openFronts: toggleFront(customBase(p, info, frontsRef.current.get(id)?.amounts), source, shownOpen, info) } } };
    });
  }, [update, infoOf, onSelect]);
  const dragFront = useCallback((id: string, source: string, amount: number) => {
    onSelect(id);
    const info = infoOf(id);
    update((s) => {
      const p = placementOf(s, id);
      return { ...s, placements: { ...s.placements, [id]: { ...p, doorsOpen: true, openFronts: setFrontAmount(customBase(p, info, frontsRef.current.get(id)?.amounts), source, amount) } } };
    }, `front:${id}:${source}`);
  }, [update, infoOf, onSelect]);

  // Meubles in the room: where each stands (from the viewport), and what stopped the last move.
  const [roomShown, setRoomShown] = useState<RoomLayout | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const layout = useMemo(() => roomShown ?? roomLayout(settings.room, meubles.filter((m) => placementOf(settings, m.id).visible).map((m) => ({ id: m.id, bounds: sceneBounds(m.layout), placement: placementOf(settings, m.id) }))), [roomShown, settings, meubles]);
  const placed = layout.meubles;
  // The objects of the room: placed automatically until one is changed, then the whole list is the scene's.
  const objects = useMemo(() => roomObjects({ objects: settings.objects }, layout), [settings.objects, layout]);
  const [objectId, setObjectId] = useState<string | null>(null);
  const object = objects.find((o) => o.id === objectId) ?? null;
  useEffect(() => setBlocked(null), [selId, objectId]);
  const blockedText = useCallback((b: Blocked) => (b.by === "wall" ? t.meubles.blockedWall : b.by === "built" ? t.meubles.blockedBuilt : t.meubles.blockedMeuble(nameOf(b.id))), [t, nameOf]);
  const placeMeuble = useCallback((id: string, at: Pick<MeublePlacement, "x" | "y">, b: Blocked | null) => {
    setPlacement(id, at);
    setBlocked(b ? blockedText(b) : null);
  }, [setPlacement, blockedText]);
  const setObjects = useCallback((list: SceneObject[], b: Blocked | null = null) => {
    update((s) => ({ ...s, objects: list }));
    setBlocked(b ? blockedText(b) : null);
  }, [update, blockedText]);
  /** An object at a new place, or what keeps it where it is. */
  const applyObject = (m: ObjectMove) => (m.blocked ? setBlocked(blockedText(m.blocked)) : setObjects(m.objects));
  const pickObject = useCallback((id: string) => {
    setObjectId(id);
    setPanel("objects");
  }, []);
  const toggleObject = (id: string) => setObjects(objects.map((o) => (o.id === id ? { ...o, visible: !o.visible } : o)));
  const dropObject = (id: string) => {
    setObjects(removeObject(objects, id));
    setObjectId(null);
  };
  const newObject = (kind: PropKind) => {
    const made = addObject(objects, kind, layout);
    // What was added is meant to be seen.
    update((s) => ({ ...s, objects: made.objects, decor: true }));
    setObjectId(made.id);
  };
  const setDecor = (decor: boolean) => update((s) => ({ ...s, decor }));
  const turnSelected = (by: number) => {
    const m = view.current?.turn(selId, by);
    if (!m) return;
    if (m.blocked) {
      setBlocked(blockedText(m.blocked));
      // Outside the Units tab the panel's line is not in sight.
      if (panelRef.current !== "meubles") toast(blockedText(m.blocked));
      return;
    }
    setBlocked(null);
    setPlacement(selId, { x: m.x, y: m.y, rotation: m.rotation });
  };
  const placeSelected = (at: { x: number | null; y: number | null; rotation: number }) => {
    // Automatic across the room: nothing to check, the layout finds a free stretch.
    if (at.x === null) {
      setBlocked(null);
      setPlacement(selId, at);
      return;
    }
    const m = view.current?.place(selId, { x: at.x, y: at.y, rotation: at.rotation });
    if (!m) return;
    if (m.blocked) return void setBlocked(blockedText(m.blocked));
    setBlocked(null);
    setPlacement(selId, { x: m.x, y: m.y, rotation: m.rotation });
  };
  const frameMeuble = (id: string) => {
    const pose = view.current?.frame(id);
    if (pose) setLook({ preset: "free", free: pose });
  };
  // Shown again where it was, unless a meuble now stands there: then it goes back to an automatic place.
  const toggleVisible = (id: string) => {
    const p = placementOf(settings, id);
    const m = meubles.find((x) => x.id === id);
    if (p.visible || p.x === null || !m) return setPlacement(id, { visible: !p.visible });
    const at = placeAt({ id, bounds: sceneBounds(m.layout) }, { x: p.x, y: p.y, rotation: p.rotation });
    const taken = placed.some((o) => o.id !== id && obbOverlap(at.obb, o.obb));
    setPlacement(id, taken ? { visible: true, x: null, y: null } : { visible: true });
  };

  const [panel, setPanel] = useState<"room" | "meubles" | "objects">("room");
  const [renderTab, setRenderTab] = useState<"light" | "camera">("light");
  // The floor's or the walls' texture picker (G, ⇧G).
  const [surface, setSurface] = useState<Surface | null>(null);
  const openSurface = (which: Surface) => {
    setPanel("room");
    setSurface(which);
  };
  // The plan of the real room, edited in its own window: the one of the scene, or the room on screen to start from.
  const units: PlanUnit[] = useMemo(() => meubles.map((m) => {
    const b = sceneBounds(m.layout);
    return { id: m.id, name: m.name, width: b.max[0] - b.min[0], height: b.max[1] - b.min[1], depth: b.max[2] - b.min[2] };
  }), [meubles]);
  const shownUnits = units.filter((u) => placementOf(settings, u.id).visible);
  const [planDraft, setPlanDraft] = useState<PlanDraft | null>(null);
  const openPlan = () => {
    const boxes = meubles.filter((m) => placementOf(settings, m.id).visible).map((m) => ({ id: m.id, bounds: sceneBounds(m.layout), placement: placementOf(settings, m.id) }));
    const now = roomLayout(settings.room, boxes);
    const plan = settings.room.plan ? planToEdit(settings.room.plan, settings, now.meubles, shownUnits) : planFromLayout(now);
    const preset = settings.room.preset === "studio" ? "living" : settings.room.preset;
    setPlanDraft({ plan, height: settings.room.plan ? settings.room.height : now.height, preset });
  };
  const usePlan = ({ plan, height, preset }: PlanDraft) => {
    update((s) => withPlan({ ...s, room: { ...s.room, preset } }, { ...plan, active: true }, height));
    setPlanDraft(null);
  };
  // Or read from a sketch, which the project keeps beside the plan (in place of the one before).
  const [sketch, setSketch] = useState<{ file: File; key: number } | null>(null);
  const readSketch = useCallback((file: File) => {
    if (!drawingKind(file.name, file.type)) return void toast.error(t.intake.unsupported(file.name));
    setSketch((s) => ({ file, key: (s?.key ?? 0) + 1 }));
  }, [t]);
  const picker = useFilePicker(ACCEPT, false, (files) => files[0] && readSketch(files[0]));
  const useSketch = async (draft: PlanDraft, drawing: PreparedDrawing) => {
    let sourceSha: string | null = null;
    try {
      if (!readOnly) {
        const bytes = Uint8Array.from(atob(drawing.image.base64), (c) => c.charCodeAt(0));
        sourceSha = (await platform.projects.addAsset(projectId, { name: drawing.fileName, mediaType: drawing.image.mediaType, role: "other", bytes })).sha256;
        // The sketches before it go, but for the ones the history can bring back.
        const kept = sketchesIn(book, settingsRef.current).add(sourceSha);
        for (const a of await platform.projects.listAssets(projectId)) {
          if (a.role === "other" && !a.meubleId && a.mediaType.startsWith("image/") && !kept.has(a.sha256)) await platform.projects.removeAsset(projectId, a.sha256);
        }
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e)); // the plan is still used, without its sketch
    }
    usePlan({ ...draft, plan: { ...draft.plan, sourceSha } });
    setSketch(null);
  };
  useRoomDrop(!inScene ? null : busy || planDraft || sketch || surface ? "busy" : readSketch);
  // What does not fit, for the plan window (as the plan would place the units) and the Room tab (as they stand).
  const fitText = useCallback((i: FitIssue, plan: RoomPlan) => {
    const f = t.roomPlan.fit;
    const name = nameOf(i.unit);
    const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);
    switch (i.kind) {
      case "wider": case "narrower": case "deeper": case "tall": return f[i.kind](name, fig(i.by));
      case "wall": return f.wall(name);
      case "built": return f.built(name, t.roomPlan.kinds[i.what]);
      case "front": return f.front(name, `${p.room.column(i.front.column + 1)} · ${frontName(i.front, p.room)}`);
      case "swing": return f.swing(t.roomPlan.numbered(t.roomPlan.kinds.door, piecesOf(plan).find((q) => q.id === i.item)?.n ?? 1), name);
    }
  }, [t, p, intl, nameOf]);
  const planChecks = useCallback(({ plan, height }: PlanDraft) => {
    const s = withPlan(settings, { ...plan, active: true }, height);
    const boxes = meubles.filter((m) => placementOf(s, m.id).visible).map((m) => ({ id: m.id, bounds: sceneBounds(m.layout), placement: placementOf(s, m.id) }));
    return roomFit(roomLayout({ ...s.room, props: false }, boxes), plan, meubles).map((i, n) => ({ key: `${i.unit}${i.kind}${n}`, text: fitText(i, plan), item: plan.spots.find((q) => q.meuble === i.unit)?.id ?? null }));
  }, [settings, meubles, fitText]);
  const misfits = useMemo(() => (inScene && settings.room.plan?.active ? roomFit(layout, settings.room.plan, meubles).map((i) => ({ unit: i.unit, text: fitText(i, settings.room.plan!) })) : []), [inScene, layout, settings.room.plan, meubles, fitText]);
  const panelRef = useRef(panel);
  panelRef.current = panel;
  const ks = KEYMAP.scene;
  const kr = KEYMAP.render;
  const a = t.keys.a;
  const cycle = <T,>(list: readonly T[], value: T, step: 1 | -1) => list[(list.indexOf(value) + step + list.length) % list.length]!;
  const room = (step: 1 | -1) => () => {
    const preset = cycle(ROOM_PRESETS, settings.room.preset, step);
    const spec = ROOM_SPECS[preset];
    update((s) => ({ ...s, room: { ...s.room, preset, wallColor: spec.wallColor, floor: spec.floor, floorTexture: null, wallTexture: null, window: spec.window, width: null, depth: null } }));
  };
  const light = (step: 1 | -1) => () => set("environment", { id: cycle(ENVIRONMENTS, settings.environment.id, step) });
  const traced = settings.render.engine === "pathtraced";
  const cycleFronts = () => {
    const mode = frontsMode(placement);
    if (mode === "closed") setPlacement(selId, { doorsOpen: true, openFronts: null });
    else if (mode === "open") setPlacement(selId, { doorsOpen: true, openFronts: openAllEntries(frontInfo) });
    else setPlacement(selId, { doorsOpen: false });
  };
  const tm = t.meubles;
  const nextView = (current: CameraPreset, free: unknown) => cycle(CAMERA_PRESETS.filter((x) => x !== "free" || free), current, 1);
  // Both steps: Esc stops a render under way (keeping the image so far), O the fronts (closed, open, custom).
  const shared: ShortcutDef[] = [
    { id: "stop", keys: kr.stop, label: a.stop, group: "render", when: () => busy, run: () => {
      if (traced && progress?.stage === "rendering") stopRender();
      else cancelRender();
    } },
    ...(frontInfo.length ? [{ id: "fronts", keys: kr.cycleFronts, label: a.cycleFronts, group: "render" as const, run: () => {
      // A render shows the fronts as they were when it started: they stay put until it ends.
      if (busy) return false;
      cycleFronts();
    } }] : []),
    { id: "decor", keys: kr.decor, label: t.objects.toggle, group: "view", run: () => (busy ? false : setDecor(!settings.decor)) },
  ];
  const onObject = inScene && panel === "objects" ? object : null;
  // Scene: R/M the tabs, P the plan, G and ⇧G the textures, [ ] the room, V the view, T, ⇧T, H, Z and W the selected unit.
  const sceneKeys = (): ShortcutDef[] => [
    { id: "tab.room", keys: ks.room, label: a.roomTab, group: "view", run: () => setPanel("room") },
    { id: "tab.meubles", keys: ks.meubles, label: tm.tab, group: "view", run: () => setPanel("meubles") },
    { id: "tab.objects", keys: ks.objects, label: t.objects.tab, group: "view", run: () => setPanel("objects") },
    { id: "look.next", keys: ks.nextView, label: a.nextView, group: "view", run: () => (busy ? false : setLook((l) => ({ ...l, preset: nextView(l.preset, l.free) }))) },
    ...(onObject ? [
      { id: "object.turn", keys: ks.turn, label: tm.turn, group: "render" as const, run: () => (busy ? false : applyObject(turnObject(objects, onObject.id, 90, layout))) },
      { id: "object.turnBack", keys: ks.turnBack, label: tm.turnBack, group: "render" as const, run: () => (busy ? false : applyObject(turnObject(objects, onObject.id, -90, layout))) },
      { id: "object.toggle", keys: ks.toggleMeuble, label: t.objects.toggleOne, group: "render" as const, run: () => (busy ? false : toggleObject(onObject.id)) },
      { id: "object.remove", keys: ks.removeObject, label: t.objects.remove, group: "render" as const, run: () => (busy ? false : dropObject(onObject.id)) },
      { id: "object.leave", keys: ks.leaveObject, label: t.objects.leave, group: "view" as const, when: () => !busy, run: () => {
        const was = onObject.id;
        leftBy(() => setObjectId(was));
        setObjectId(null);
      } },
    ] : []),
    ...(sel && !onObject ? [
      { id: "meuble.turn", keys: ks.turn, label: tm.turn, group: "render" as const, run: () => (busy ? false : turnSelected(90)) },
      { id: "meuble.turnBack", keys: ks.turnBack, label: tm.turnBack, group: "render" as const, run: () => (busy ? false : turnSelected(-90)) },
      { id: "meuble.toggle", keys: ks.toggleMeuble, label: tm.toggle, group: "render" as const, run: () => (busy ? false : toggleVisible(selId)) },
      { id: "meuble.wall", keys: ks.wallMeuble, label: tm.reset, group: "render" as const, run: () => (busy || !placement.visible ? false : placeSelected({ x: null, y: null, rotation: 0 })) },
      { id: "meuble.focus", keys: ks.focusMeuble, label: tm.focus, group: "render" as const, run: () => (busy || !placement.visible ? false : frameMeuble(selId)) },
    ] : []),
    { id: "room.plan", keys: ks.plan, label: settings.room.plan ? t.roomPlan.edit : t.roomPlan.draw, group: "render", run: () => (busy ? false : openPlan()) },
    { id: "room.sketch", keys: [], label: t.roomPlan.read, group: "render", run: () => (busy ? false : picker.open()) },
    { id: "room.floor", keys: ks.floorTexture, label: p.room.chooseFloor, group: "render", run: () => (busy ? false : openSurface("floor")) },
    { id: "room.walls", keys: ks.wallTexture, label: p.room.chooseWalls, group: "render", run: () => (busy ? false : openSurface("walls")) },
    { id: "room.previous", keys: ks.previousRoom, label: a.previousRoom, group: "render", run: room(-1) },
    { id: "room.next", keys: ks.nextRoom, label: a.nextRoom, group: "render", run: room(1) },
  ];
  // Render: ⌘↵ renders, 1–4 the quality, L/C the tabs, , . the light, V the camera view, F the engine.
  const renderKeys = (): ShortcutDef[] => [
    { id: "render", keys: kr.render, label: a.render, group: "render", run: () => {
      if (busy || !gpu || readOnly) return false;
      void render();
    } },
    ...(traced ? SAMPLE_COUNTS.map((n, i) => ({
      id: `quality.${n}`, keys: [kr.draft, kr.standard, kr.high, kr.best][i]!, label: a.quality(p.render.qualities[n]!), group: "render" as const,
      run: () => set("render", { samples: n }),
    })) : []),
    ...(settings.views.length ? [{ id: "render.all", keys: [], label: t.views.renderAll(settings.views.length), group: "render" as const, run: () => {
      if (busy || !gpu || readOnly) return false;
      void renderAll();
    } }] : []),
    { id: "view.save", keys: [], label: t.views.save, group: "view", run: () => (busy ? false : update((s) => ({ ...s, views: saveView(s.views, s.camera, t.views.defaultName).views }))) },
    ...settings.views.map((v) => ({ id: `view.${v.id}`, keys: [], label: t.views.go(v.name), group: "view" as const, run: () => (busy ? false : set("camera", v.camera)) })),
    { id: "tab.light", keys: kr.light, label: a.lightTab, group: "view", run: () => setRenderTab("light") },
    { id: "tab.camera", keys: kr.camera, label: a.cameraTab, group: "view", run: () => setRenderTab("camera") },
    { id: "light.previous", keys: kr.previousLight, label: a.previousLight, group: "render", run: light(-1) },
    { id: "light.next", keys: kr.nextLight, label: a.nextLight, group: "render", run: light(1) },
    { id: "view.next", keys: kr.nextView, label: a.nextView, group: "render", run: () => set("camera", { preset: nextView(settings.camera.preset, settings.camera.free) }) },
    { id: "engine", keys: kr.engine, label: a.engine, group: "render", run: () => set("render", { engine: traced ? "fast" : "pathtraced" }) },
  ];
  useShortcuts("step", [...shared, ...(inScene ? sceneKeys() : renderKeys())], t.keys.steps[mode]);

  // Right click: in the view, what the 3D scene says was hit; in the panel, the row.
  const commands = useCommands();
  const hit3d = useRef<SceneHit | null>(null);
  const menuOf = (hit: SceneHit) => {
    flushSync(() => {
      if (hit.kind === "object") pickObject(hit.id);
      else if (hit.kind === "unit") {
        onSelect(hit.id);
        setObjectId(null);
      }
    });
    const names = objectNames(objects, t);
    return sceneMenu({
      t, mode, busy, command: commands(),
      units: meubles.map((m) => ({ id: m.id, name: m.name, visible: placementOf(settings, m.id).visible, fronts: infoOf(m.id).length ? (frontsMode(placementOf(settings, m.id)) === "closed" ? "closed" : "open") : null })),
      objects: objects.map((o) => ({ id: o.id, name: names.get(o.id)!, visible: o.visible, kind: o.kind })),
      kinds: PROP_KINDS.map((kind) => ({ kind, name: t.objects.kinds[kind] })).sort((x, y) => x.name.localeCompare(y.name, intl)),
      views: settings.views,
      onAdd: (kind) => {
        newObject(kind);
        setPanel("objects");
      },
      onFronts: (id, open) => setPlacement(id, open ? { doorsOpen: true, openFronts: null } : { doorsOpen: false }),
      onShowUnit: toggleVisible, onShowObject: toggleObject, onEdit,
      // What is on screen: in Scene, its own look.
      onSaveView: () => {
        const made = saveView(settings.views, viewed.camera, t.views.defaultName);
        update((s) => ({ ...s, views: made.views }));
        toast.success(t.cm.scene.viewSaved(made.views[made.views.length - 1]!.name));
      },
    }, hit);
  };
  const chosen = (): SceneHit => (onObject ? { kind: "object", id: onObject.id } : inScene && sel ? { kind: "unit", id: selId } : { kind: "empty" });
  const viewArea = useMenuArea((ask) => {
    const hit = hit3d.current;
    hit3d.current = null;
    if (ask.keyboard) return menuOf(chosen());
    return ask.target.tagName === "CANVAS" ? menuOf(hit ?? { kind: "empty" }) : null;
  });
  const sideArea = useMenuArea((ask) => {
    const row = ask.target.closest("[data-scene-unit],[data-scene-object]");
    const object = row?.getAttribute("data-scene-object");
    const unit = row?.getAttribute("data-scene-unit");
    return object ? menuOf({ kind: "object", id: object }) : unit ? menuOf({ kind: "unit", id: unit }) : null;
  });
  useMenuFallback(() => menuOf(chosen()));

  /** Makes one image with a camera and adds it to the project; null: cancelled. */
  const shoot = async (used: SceneSettings, name?: string) => {
    const hdName = hdFile(used.environment.id);
    const hdBytes = used.render.engine === "pathtraced" && hd.present.has(hdName) ? await platform.sceneAssets.read(hdName).catch(() => null) : null;
    const image = await view.current!.render(setProgress, hdBytes);
    if (!image) return null;
    const record: Omit<RenderRecord, "sha256" | "mediaType"> = {
      id: newRenderId(), width: image.width, height: image.height, createdAt: new Date().toISOString(), engine: used.render.engine,
      samples: image.samples, denoised: image.denoised, durationMs: Math.round(image.durationMs), settings: recordSettings(used), ...(name ? { name } : {}),
    };
    await flush();
    const project = await addRender(projectId, { bytes: image.png, mediaType: "image/png", name: `${record.id}.png` }, record, profile);
    setGallery({ renders: project.scene.renders, thumbnailRender: project.scene.thumbnailRender });
    onSceneChange(project.scene);
    return image;
  };
  const starting = (samples: number): RenderProgress => ({ stage: "building", samples: 0, target: samples, elapsed: 0 });
  const failed = (e: unknown) => {
    const reason = e instanceof Error ? e.message : String(e);
    setError(reason);
    toast.error(p.render.failed(reason));
  };
  /** Cancelled, or asked to end at the image under way. */
  const halted = useRef(false);
  useEffect(() => () => { halted.current = true; }, []);
  /** Waits for the 3D view, still loading just after the step opens; false: cancelled meanwhile. */
  const viewReady = async () => {
    while (!view.current && !halted.current) await frames(1);
    return !halted.current;
  };
  const render = async () => {
    if (busy) return;
    setError(null);
    halted.current = false;
    const used = settings;
    setProgress(starting(used.render.samples));
    try {
      const image = (await viewReady()) && (await shoot(used));
      if (!image) return;
      setStill({ url: URL.createObjectURL(new Blob([image.png as BlobPart], { type: "image/png" })), key: JSON.stringify(used) });
      toast.success(p.render.saved);
    } catch (e) {
      failed(e);
    } finally {
      setProgress(null);
    }
  };
  // Every saved view, one after the other; Stop keeps the image under way and ends there, Cancel leaves it out.
  const [batch, setBatch] = useState<{ name: string; at: number; of: number } | null>(null);
  const stopRender = () => {
    halted.current = true;
    view.current?.stop();
  };
  const cancelRender = () => {
    halted.current = true;
    view.current?.cancel();
  };
  const renderAll = async () => {
    if (busy || !settings.views.length) return;
    setError(null);
    halted.current = false;
    const used = settings;
    let made = 0;
    try {
      for (const [i, v] of used.views.entries()) {
        setProgress(starting(used.render.samples));
        setBatch({ name: v.name, at: i + 1, of: used.views.length });
        setShot(v.camera);
        if (!(await viewReady())) break;
        // The view shows that camera, and hides the walls in front of it, before it is drawn.
        await frames(6);
        if (halted.current || !(await shoot({ ...used, camera: v.camera }, v.name))) break;
        made += 1;
        if (halted.current) break;
      }
    } catch (e) {
      failed(e);
    } finally {
      setShot(null);
      setBatch(null);
      setProgress(null);
      if (made) toast.success(t.views.saved(made));
    }
  };

  const galleryAction = async (action: () => Promise<{ scene: Scene }>) => {
    try {
      const project = await action();
      setGallery({ renders: project.scene.renders, thumbnailRender: project.scene.thumbnailRender });
      onSceneChange(project.scene);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const tabsList = "w-full [&>button]:min-w-0 [&>button]:overflow-hidden [&>button]:px-1 [&>button]:text-xs";
  const StepIcon = inScene ? Armchair : Aperture;
  const side = (
    <aside {...sideArea} aria-label={inScene ? p.tabs.label : p.tabs.renderLabel} className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border-soft px-5 short:h-11">
        <h2 className="flex items-center gap-1.5 text-base font-semibold"><StepIcon className="size-4 text-muted-foreground" />{t.keys.steps[mode]}</h2>
      </div>
      {inScene ? (
        <Tabs key="scene" value={panel} onValueChange={(v) => setPanel(v as typeof panel)} className="flex min-h-0 flex-1 flex-col gap-0">
          <div className="shrink-0 px-5 pt-3">
            <TabsList aria-label={p.tabs.label} className={tabsList}>
              <KeyTab value="room" label={p.tabs.room} keys={ks.room} />
              <KeyTab value="meubles" label={tm.tab} keys={ks.meubles} />
              <KeyTab value="objects" label={t.objects.tab} keys={ks.objects} />
            </TabsList>
          </div>
          <ScrollArea type="always" className="min-h-0 flex-1">
            <TabsContent value="room" className="grid gap-4 px-5 pt-3 pb-6"><RoomPanel misfits={misfits} onMisfit={(id) => { onSelect(id); setPanel("meubles"); }} settings={settings} set={set} update={update} onSurface={openSurface} onPlan={openPlan} onSketch={picker.open} disabled={busy} /></TabsContent>
            <TabsContent value="meubles" className="grid gap-4 px-5 pt-3 pb-6">
              <MeublesPanel lit={lit?.kind === "unit" ? lit.id : null} meubles={meubles} selected={selId} onSelect={onSelect} settings={settings} placed={placed} blocked={blocked} disabled={busy}
                onToggle={toggleVisible} onFocus={(id) => { onSelect(id); frameMeuble(id); }}
                onTurn={turnSelected} onPlace={placeSelected} onStyling={(v) => setPlacement(selId, { styling: v })}
                fronts={sel && (
                  <FrontsControl placement={placement} onChange={(patch) => setPlacement(selId, patch)} furniture={sel} resolved={fronts} disabled={busy}
                    resolve={(open) => resolvers.current.get(selId)?.(open) ?? null} refused={refused?.meuble === selId ? refused : null}
                    onRefuse={(source, r) => refuseFront(selId, source, r)} />
                )} />
            </TabsContent>
            <TabsContent value="objects" className="grid gap-4 px-5 pt-3 pb-6">
              <ObjectsPanel lit={lit?.kind === "object" ? lit.id : null} objects={objects} automatic={settings.objects === null && settings.room.props} decor={settings.decor} room={layout} selected={object?.id ?? null} blocked={blocked} disabled={busy}
                onDecor={setDecor} onSelect={setObjectId} onToggle={toggleObject} onRemove={dropObject} onAdd={newObject}
                onAutomatic={() => { update((s) => ({ ...s, objects: null, room: { ...s.room, props: true } })); setObjectId(null); }}
                onPlace={(id, at) => applyObject(placeObject(objects, id, at, layout))} onTurn={(by) => object && applyObject(turnObject(objects, object.id, by, layout))} />
            </TabsContent>
          </ScrollArea>
        </Tabs>
      ) : (
        <Tabs key="render" value={renderTab} onValueChange={(v) => setRenderTab(v as typeof renderTab)} className="flex min-h-0 flex-1 flex-col gap-0">
          <div className="shrink-0 px-5 pt-3">
            <TabsList aria-label={p.tabs.renderLabel} className={tabsList}>
              <KeyTab value="light" label={p.tabs.light} keys={kr.light} />
              <KeyTab value="camera" label={p.tabs.camera} keys={kr.camera} />
            </TabsList>
          </div>
          <ScrollArea type="always" className="min-h-0 flex-1">
            <TabsContent value="light" className="grid gap-4 px-5 pt-3 pb-6"><LightPanel settings={settings} set={set} hd={hd} /></TabsContent>
            <TabsContent value="camera" className="grid gap-4 px-5 pt-3 pb-6">
              <CameraPanel settings={settings} set={set} />
              <Separator />
              <SavedViews views={settings.views} camera={settings.camera} disabled={busy} onChange={(views) => update((s) => ({ ...s, views }))} onGo={(v) => set("camera", v.camera)} />
            </TabsContent>
          </ScrollArea>
        </Tabs>
      )}
      {inScene
        ? progress && <div className="shrink-0 border-t px-5 py-3"><RenderStatus progress={progress} traced={traced} batch={batch} onStop={stopRender} onCancel={cancelRender} /></div>
        : <RenderPanel settings={settings} set={set} progress={progress} error={error} disabled={!gpu || readOnly}
            onRender={() => void render()} onRenderAll={settings.views.length > 0 ? () => void renderAll() : undefined} views={settings.views.length} batch={batch} onStop={stopRender} onCancel={cancelRender} />}
    </aside>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <WorkPanels layoutId="render">
        <ResizablePanel id="present-side" panelRef={sideRef} defaultSize={320} minSize={280} maxSize={420} collapsible collapsedSize={0} className="flex min-h-0 flex-col">{side}</ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="present-main" minSize={420} className="relative flex min-h-0 flex-col">
          <section {...viewArea} onContextMenuCapture={() => void (hit3d.current = null)} aria-label={p.viewport} className="canvas-grid relative min-h-0 flex-1 overflow-hidden">
            {gpu ? (
              <Viewport settings={viewed} meubles={meubles} handle={view} busy={busy}
                still={!busy && shownStill ? { url: shownStill.url, label: p.render.shown } : null} onLeaveStill={leaveStill}
                onFreeCamera={(pose) => (inScene ? setLook({ preset: "free", free: pose }) : set("camera", { preset: "free", free: pose }))} onFronts={onFronts} onFrontClick={clickFront} onFrontDrag={dragFront} onFrontRefuse={refuseFront}
                onSelectMeuble={onSelect} onPlaceMeuble={inScene ? placeMeuble : undefined} onRoom={setRoomShown}
                object={onObject?.id ?? null} lit={lit} onSelectObject={pickObject} onObjects={inScene ? setObjects : undefined} onMenu={(hit) => void (hit3d.current = hit)} />
            ) : (
              <p className="absolute inset-x-4 top-4 text-sm text-foreground" role="status">{p.unavailable}</p>
            )}
            {gpu && (
              <div role="toolbar" aria-label={p.viewport} className="floating absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1 p-1">
                {inScene && <Segmented label={p.camera.view} value={look.preset} onChange={(v) => !busy && setLook((l) => ({ ...l, preset: v }))}
                  options={CAMERA_PRESETS.filter((x) => x !== "free").map((x) => ({ value: x, label: p.camera.presets[x], keys: ks.nextView }))} />}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Toggle size="sm" pressed={settings.decor} disabled={busy} onPressedChange={setDecor} aria-keyshortcuts={ariaKeys(ks.decor)}
                      className="gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground aria-pressed:bg-primary-soft aria-pressed:text-primary-ink"><Flower2 />{t.objects.show}</Toggle>
                  </TooltipTrigger>
                  <TooltipContent><TipWithKeys label={t.objects.toggle} keys={ks.decor} /></TooltipContent>
                </Tooltip>
              </div>
            )}
          </section>
          {!inScene && <Gallery projectId={projectId} projectName={projectName} renders={gallery.renders} thumbnail={gallery.thumbnailRender} intl={intl} readOnly={readOnly}
            onDelete={(id) => void galleryAction(() => deleteRender(projectId, id, profile))}
            onThumbnail={(id) => void galleryAction(() => setThumbnailRender(projectId, id, profile))}
            onUseSettings={(used) => update((s) => reuseSettings(s, used))} />}
        </ResizablePanel>
      </WorkPanels>
      {surface && <SurfacePickerDialog surface={surface} room={settings.room} onClose={() => setSurface(null)} onChange={(patch) => set("room", patch)} />}
      {planDraft && <RoomPlanDialog start={planDraft} units={shownUnits} checks={planChecks} onUse={usePlan} onClose={() => setPlanDraft(null)}
        sketch={planDraft.plan.sourceSha ? <KeptSketch projectId={projectId} sha={planDraft.plan.sourceSha} /> : undefined} />}
      {picker.input}
      {sketch && <SketchReader key={sketch.key} file={sketch.file} units={shownUnits} preset={settings.room.preset === "studio" ? "living" : settings.room.preset} checks={planChecks} onUse={(d, s) => void useSketch(d, s)}
        onByHand={() => { setSketch(null); openPlan(); }} onClose={() => setSketch(null)} />}
    </div>
  );
}

/** Values changed by a slider, by typing or by moving the camera: a run of changes to one of them is one step. */
const STEADY = new Set(["environment/rotation", "environment/intensity", "room/width", "room/depth", "room/height"]);
const steadyKey = (changes: readonly Change[]): string | null => {
  const paths = changes.map((c) => c.path.join("/"));
  if (paths.includes("camera/free") && paths.every((p) => p === "camera/free" || p === "camera/preset")) return "camera";
  return paths.length === 1 && STEADY.has(paths[0]!) ? paths[0]! : null;
};

/** Where the Scene step looks from. */
type Look = Pick<SceneSettings["camera"], "preset" | "free">;

/** Lets the view draw itself `n` times. */
const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
};

/** The settings kept in groups, changed field by field. */
type Group = "room" | "environment" | "camera" | "render";
type Set = <K extends Group>(key: K, patch: Partial<SceneSettings[K]>) => void;

/** A label over its control, with an explanation behind an info tip. */
function Row({ label, hint, htmlFor, children, aside }: { label: string; hint?: string; htmlFor?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex min-w-0 items-center gap-1">
        <Label htmlFor={htmlFor} className="min-w-0 truncate">{label}</Label>
        {hint && <InfoTip label={label}>{hint}</InfoTip>}
        {aside && <span className="ml-auto text-xs text-muted-foreground tabular-nums">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

function SwitchRow({ id, label, hint, checked, disabled, onChange }: { id: string; label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Label htmlFor={id} className="min-w-0 truncate">{label}</Label>
      {hint && <InfoTip label={label}>{hint}</InfoTip>}
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} className="ml-auto" />
    </div>
  );
}

const chip = "h-8 min-w-0 rounded-md border bg-card px-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:border-highlight data-[state=on]:bg-primary-soft data-[state=on]:text-primary-ink data-[state=on]:ring-1 data-[state=on]:ring-highlight";

function RoomPanel({ misfits, onMisfit, settings, set, update, onSurface, onPlan, onSketch, disabled }: {
  /** Lines about the units that do not fit the plan. */
  misfits: ReadonlyArray<{ unit: string; text: string }>;
  onMisfit: (unit: string) => void;
  settings: SceneSettings;
  set: Set;
  update: (c: (s: SceneSettings) => SceneSettings) => void;
  onSurface: (which: Surface) => void;
  onPlan: () => void;
  onSketch: () => void;
  disabled: boolean;
}) {
  const { t, intl } = useI18n();
  const pl = t.roomPlan;
  const r = t.present.room;
  const room = settings.room;
  const choosePreset = (preset: RoomPreset) => {
    const spec = ROOM_SPECS[preset];
    // A preset brings its walls, floor and window; the sizes go back to automatic.
    update((s) => ({ ...s, room: { ...s.room, preset, wallColor: spec.wallColor, floor: spec.floor, floorTexture: null, wallTexture: null, window: spec.window, width: null, depth: null } }));
  };
  const onPlanNow = !!room.plan?.active;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);
  const planSize = useMemo(() => {
    if (!room.plan) return "";
    const { outline } = planShell(room.plan, room.height);
    const span = (i: 0 | 1) => Math.max(...outline.map((p) => p[i])) - Math.min(...outline.map((p) => p[i]));
    return pl.size(fig(span(0)), fig(span(1)), fig(room.height));
  }, [room.plan, room.height, pl]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <section aria-label={pl.title} className="grid gap-3">
        <div className="grid min-w-0 gap-0.5">
          <h3 className="min-w-0 truncate text-sm font-semibold">{onPlanNow ? pl.mine : pl.title}</h3>
          {onPlanNow && <p className="text-xs text-muted-foreground tabular-nums">{planSize}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Tooltip>
            <TooltipTrigger asChild><Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onSketch}><ScanText />{pl.read}</Button></TooltipTrigger>
            <TooltipContent className="max-w-64">{pl.readHint}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="sm" disabled={disabled} aria-keyshortcuts={ariaKeys(KEYMAP.scene.plan)} onClick={onPlan}><DraftingCompass />{room.plan ? pl.edit : pl.draw}</Button>
            </TooltipTrigger>
            <TooltipContent className="grid max-w-64 gap-1">{!room.plan && <span>{pl.drawHint}</span>}<TipWithKeys label={room.plan ? pl.edit : pl.draw} keys={KEYMAP.scene.plan} /></TooltipContent>
          </Tooltip>
          {room.plan && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => update((s) => withPlan(s, { ...s.room.plan!, active: !s.room.plan!.active }))}>{onPlanNow ? pl.standard : pl.usePlan}</Button>
              </TooltipTrigger>
              {onPlanNow && <TooltipContent>{pl.standardHint}</TooltipContent>}
            </Tooltip>
          )}
        </div>
        {misfits.length > 0 && (
          <ul aria-label={pl.fit.label} className="grid gap-1.5">
            {misfits.map((m, i) => (
              <li key={i} className="flex min-w-0 items-start gap-2 text-xs">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <button type="button" onClick={() => onMisfit(m.unit)} className="min-w-0 flex-1 rounded-sm text-left outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring">{m.text}</button>
              </li>
            ))}
          </ul>
        )}
        {onPlanNow && <SwitchRow id="present-cutaway" label={pl.cutaway} hint={pl.cutawayHint} checked={room.plan!.cutaway} onChange={(v) => set("room", { plan: { ...room.plan!, cutaway: v } })} />}
      </section>
      <Separator />
      <Row label={r.preset}>
        <ToggleGroup type="single" value={room.preset} aria-label={r.preset} spacing={1.5} onValueChange={(v) => v && choosePreset(v as RoomPreset)} className="grid w-full grid-cols-2 gap-1.5">
          {ROOM_PRESETS.filter((x) => !onPlanNow || x !== "studio").map((x) => <ToggleGroupItem key={x} value={x} className={cn(chip, "justify-start")}>{r.presets[x]}</ToggleGroupItem>)}
        </ToggleGroup>
      </Row>
      <Row label={r.walls}>
        <div className="grid gap-2">
        <SurfaceButton surface="walls" room={room} keys={KEYMAP.scene.wallTexture} disabled={disabled} onOpen={() => onSurface("walls")} />
        {!room.wallTexture && <ToggleGroup type="single" value={room.wallColor} aria-label={r.walls} spacing={1} onValueChange={(v) => v && set("room", { wallColor: v })} className="flex flex-wrap gap-1.5">
          {WALL_COLOURS.map((c) => (
            <ToggleGroupItem key={c} value={c} aria-label={r.wallColour(c)}
              className="size-7 min-w-0 rounded-full border p-0 data-[state=on]:ring-2 data-[state=on]:ring-highlight data-[state=on]:ring-offset-2 data-[state=on]:ring-offset-card"
              style={{ background: c }} />
          ))}
        </ToggleGroup>}
        </div>
      </Row>
      <Row label={r.floor}>
        <SurfaceButton surface="floor" room={room} keys={KEYMAP.scene.floorTexture} disabled={disabled} onOpen={() => onSurface("floor")} />
      </Row>
      {/* A room from a plan has its sizes, windows and doors on the plan. */}
      {!onPlanNow && <Row label={r.size} hint={r.sizeHint}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label={r.width} unit="mm" integer value={room.width ?? undefined} placeholder={r.auto}
            onChange={(v) => v === undefined ? set("room", { width: null }) : v >= 1500 && v <= 20000 && set("room", { width: Math.round(v) })} />
          <NumberField label={r.depth} unit="mm" integer value={room.depth ?? undefined} placeholder={r.auto}
            onChange={(v) => v === undefined ? set("room", { depth: null }) : v >= 1500 && v <= 20000 && set("room", { depth: Math.round(v) })} />
          <NumberField label={r.height} unit="mm" integer value={room.height}
            onChange={(v) => v !== undefined && v >= 2200 && v <= 5000 && set("room", { height: Math.round(v) })} />
        </div>
      </Row>}
      {!onPlanNow && room.preset !== "studio" && (
        <div className="grid gap-3">
          <SwitchRow id="present-window" label={r.window} checked={room.window} onChange={(v) => set("room", { window: v })} />
          <SwitchRow id="present-door" label={r.door} checked={room.door} onChange={(v) => set("room", { door: v })} />
        </div>
      )}
    </>
  );
}

/**
 * The Units tab: every meuble with its eye (shown in the room or not) and Frame; then the selected one's place (across,
 * from the back wall, turn), its fronts and its dressing. A move or turn into a wall or another meuble is refused and
 * says what is in the way.
 */
function MeublesPanel({ lit, meubles, selected, onSelect, settings, placed, blocked, disabled, onToggle, onFocus, onTurn, onPlace, onStyling, fronts }: {
  /** Pointed at in the history. */
  lit: string | null;
  meubles: readonly FurnitureInput[];
  selected: string;
  onSelect: (id: string) => void;
  settings: SceneSettings;
  placed: readonly PlacedMeuble[];
  blocked: string | null;
  disabled: boolean;
  onToggle: (id: string) => void;
  onFocus: (id: string) => void;
  onTurn: (by: number) => void;
  onPlace: (at: { x: number | null; y: number | null; rotation: number }) => void;
  onStyling: (v: boolean) => void;
  fronts: ReactNode;
}) {
  const { t, intl } = useI18n();
  const m = t.meubles;
  const r = t.present.room;
  const kr = KEYMAP.scene;
  const sel = meubles.find((x) => x.id === selected) ?? null;
  const p = placementOf(settings, selected);
  const at = placed.find((x) => x.id === selected) ?? null;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0 }).format(v);
  if (!sel) return <p className="text-sm text-muted-foreground">{m.none}</p>;
  return (
    <>
      {meubles.length > 1 && (
        <ul aria-label={m.label} className="-mx-2 grid gap-0.5">
          {meubles.map((x, i) => {
            const visible = placementOf(settings, x.id).visible;
            const current = x.id === selected;
            return (
              <li key={x.id} data-scene-unit={x.id} className={cn("flex min-w-0 items-center gap-1 rounded-md pr-1", current && "bg-primary-soft", lit === x.id && "ring-2 ring-highlight ring-inset")}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" onClick={() => onSelect(x.id)} aria-current={current ? "true" : undefined} aria-keyshortcuts={i < MEUBLE_KEYS.length ? ariaKeys(MEUBLE_KEYS[i]!) : undefined}
                      className={cn("h-9 min-w-0 flex-1 truncate rounded-md px-2 text-left text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                        current ? "font-medium text-primary-ink" : "text-foreground hover:bg-accent", !visible && "text-muted-foreground")}>
                      {x.name}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{i < MEUBLE_KEYS.length ? <TipWithKeys label={x.name} keys={MEUBLE_KEYS[i]!} /> : x.name}</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" disabled={disabled || !visible}
                      aria-label={m.focusHint(x.name)} onClick={() => onFocus(x.id)}><ScanSearch /></Button>
                  </TooltipTrigger>
                  <TooltipContent>{current ? <TipWithKeys label={m.focusHint(x.name)} keys={kr.focusMeuble} /> : m.focusHint(x.name)}</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" disabled={disabled}
                      aria-pressed={visible} aria-label={visible ? m.hide(x.name) : m.show(x.name)} onClick={() => onToggle(x.id)}>
                      {visible ? <Eye /> : <EyeOff />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{current ? <TipWithKeys label={visible ? m.hide(x.name) : m.show(x.name)} keys={kr.toggleMeuble} /> : visible ? m.hide(x.name) : m.show(x.name)}</TooltipContent>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      )}
      {meubles.length > 1 && <Separator />}
      <div className="flex min-w-0 items-center gap-1">
        <h3 className="min-w-0 truncate text-sm font-semibold">{m.place}</h3>
        <InfoTip label={m.place}>{m.placeHint}</InfoTip>
        {!p.visible && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{m.hidden}</span>}
      </div>
      <div className={cn("grid gap-3", !p.visible && "opacity-60")}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label={m.x} unit="mm" integer revert value={p.x ?? undefined} placeholder={at ? `${m.auto} · ${fig(at.x)}` : m.auto}
            onChange={(v) => !disabled && p.visible && (v === undefined ? onPlace({ x: null, y: p.y, rotation: p.rotation }) : Math.abs(v) <= 20000 && onPlace({ x: Math.round(v), y: p.y, rotation: p.rotation }))} />
          <NumberField label={m.y} unit="mm" integer revert value={p.y ?? undefined} placeholder={m.againstWall}
            onChange={(v) => !disabled && p.visible && (v === undefined ? onPlace({ x: p.x ?? at?.x ?? 0, y: null, rotation: p.rotation }) : v >= 0 && v <= 20000 && onPlace({ x: p.x ?? at?.x ?? 0, y: Math.round(v), rotation: p.rotation }))} />
        </div>
        <div className="flex min-w-0 items-end gap-2">
          <NumberField label={m.angle} unit="°" integer revert value={p.rotation} className="min-w-0 flex-1"
            onChange={(v) => !disabled && p.visible && v !== undefined && Math.abs(v) <= 360 && onPlace({ x: p.x ?? at?.x ?? 0, y: p.y, rotation: Math.round(v) })} />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={m.turnBack} disabled={disabled || !p.visible} onClick={() => onTurn(-90)}><RotateCcw /></Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={m.turnBack} keys={kr.turnBack} /></TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={m.turn} disabled={disabled || !p.visible} onClick={() => onTurn(90)}><RotateCw /></Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={m.turn} keys={kr.turn} /></TooltipContent>
          </Tooltip>
        </div>
        {(p.x !== null || p.y !== null || p.rotation !== 0) && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="justify-self-start" disabled={disabled || !p.visible}
                aria-keyshortcuts={ariaKeys(kr.wallMeuble)} onClick={() => onPlace({ x: null, y: null, rotation: 0 })}>{m.reset}</Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={m.reset} keys={kr.wallMeuble} /></TooltipContent>
          </Tooltip>
        )}
        {blocked && <p className="text-xs font-medium text-foreground" role="status">{blocked}</p>}
      </div>
      <Separator />
      {fronts}
      <SwitchRow id="present-styling" label={r.styling} hint={settings.decor ? r.stylingHint : t.objects.off} disabled={!settings.decor} checked={p.styling} onChange={onStyling} />
    </>
  );
}

/** The 4k file of an environment (Poly Haven's name). */
const hdFile = (id: EnvironmentId) => `${ENVIRONMENT_SPECS[id].hdri}_4k.hdr`;

interface HdEnvironments {
  available: boolean;
  present: ReadonlySet<string>;
  /** 0–1 while a file downloads. */
  progress: Readonly<Record<string, number>>;
  error: string | null;
  download(id: EnvironmentId): void;
}

/** The 4k HDRIs: which are on disk, and their download (verified, resumable; desktop only). */
function useHdEnvironments(): HdEnvironments {
  const api = platform.sceneAssets;
  const [present, setPresent] = useState<ReadonlySet<string>>(new Set());
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (api.available) void api.present().then((names) => setPresent(new Set(names))).catch(() => {});
  }, [api]);
  const download = (id: EnvironmentId) => {
    const spec = ENVIRONMENT_SPECS[id];
    const name = hdFile(id);
    setError(null);
    setProgress((p) => ({ ...p, [name]: 0 }));
    void api.download({ name, url: hdUrl(spec.hdri), size: spec.hd.size, sha256: spec.hd.sha256 }, (e) => {
      if (e.event === "progress") setProgress((p) => ({ ...p, [name]: e.total ? e.downloaded / e.total : 0 }));
    }).then(() => setPresent((s) => new Set([...s, name]))).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e))).finally(() => {
      setProgress((p) => {
        const { [name]: _, ...rest } = p;
        return rest;
      });
    });
  };
  return { available: api.available, present, progress, error, download };
}

function LightPanel({ settings, set, hd }: { settings: SceneSettings; set: Set; hd: HdEnvironments }) {
  const { t, intl } = useI18n();
  const l = t.present.light;
  const env = settings.environment;
  const fig = (v: number, d = 0) => new Intl.NumberFormat(intl, { maximumFractionDigits: d, minimumFractionDigits: d }).format(v);
  return (
    <>
      <Row label={l.environment}>
        <ToggleGroup type="single" value={env.id} aria-label={l.environment} spacing={1.5} onValueChange={(v) => v && set("environment", { id: v as typeof env.id })} className="grid w-full grid-cols-2 gap-1.5">
          {ENVIRONMENTS.map((id) => (
            <ToggleGroupItem key={id} value={id} aria-label={l.environments[id]}
              className="group/env flex h-auto min-w-0 flex-col items-stretch gap-1 rounded-lg border bg-card p-1 text-xs text-foreground hover:bg-accent data-[state=on]:border-highlight data-[state=on]:bg-primary-soft data-[state=on]:ring-1 data-[state=on]:ring-highlight">
              <img src={hdriPreviewUrl(ENVIRONMENT_SPECS[id].hdri)} alt="" className="aspect-2/1 w-full rounded-md object-cover" draggable={false} />
              <span className="truncate px-0.5 pb-0.5 text-left">{l.environments[id]}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Row>
      <Row label={l.rotation} hint={l.rotationHint} aside={`${fig(env.rotation)}°`}>
        <Slider min={-180} max={180} step={5} value={[env.rotation]} aria-label={l.rotation} onValueChange={([v]) => v !== undefined && set("environment", { rotation: v })} />
      </Row>
      <Row label={l.intensity} aside={`× ${fig(env.intensity, 1)}`}>
        <Slider min={0.2} max={3} step={0.1} value={[env.intensity]} aria-label={l.intensity} onValueChange={([v]) => v !== undefined && set("environment", { intensity: Math.round(v * 10) / 10 })} />
      </Row>
      <Row label={l.background} hint={l.backgroundHint}>
        <Segmented label={l.background} value={env.background} onChange={(v) => set("environment", { background: v })} className="w-full [&>*]:flex-1"
          options={BACKGROUNDS.map((b) => ({ value: b, label: l.backgrounds[b] }))} />
      </Row>
      <Separator />
      <HdRow id={env.id} hd={hd} />
    </>
  );
}

function HdRow({ id, hd }: { id: EnvironmentId; hd: HdEnvironments }) {
  const { t, intl } = useI18n();
  const l = t.present.light;
  const name = hdFile(id);
  const loading = hd.progress[name];
  const mb = new Intl.NumberFormat(intl, { style: "unit", unit: "megabyte", maximumFractionDigits: 0 }).format(ENVIRONMENT_SPECS[id].hd.size / 1e6);
  return (
    <div className="grid gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <span className="min-w-0 truncate text-sm font-semibold">{l.hd}</span>
        <InfoTip label={l.hd}>{l.hdHint}</InfoTip>
        <span className="ml-auto shrink-0">
          {!hd.available ? (
            <span className="text-xs text-muted-foreground">{l.hdBrowser}</span>
          ) : hd.present.has(name) ? (
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3.5" />{l.hdReady}</span>
          ) : (
            <Button type="button" variant="outline" size="sm" disabled={loading !== undefined} onClick={() => hd.download(id)}><Download />{l.hdDownload(mb)}</Button>
          )}
        </span>
      </div>
      {loading !== undefined && <Progress value={loading * 100} aria-label={l.hd} />}
      {hd.error && <p className="text-xs text-foreground" role="alert">{l.hdFailed(hd.error)}</p>}
    </div>
  );
}

function CameraPanel({ settings, set }: { settings: SceneSettings; set: Set }) {
  const { t, intl } = useI18n();
  const c = t.present.camera;
  const cam = settings.camera;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1 }).format(v);
  return (
    <>
      <Row label={c.view} hint={c.freeHint}>
        <ToggleGroup type="single" value={cam.preset} aria-label={c.view} spacing={1.5} onValueChange={(v) => v && (v !== "free" || cam.free) && set("camera", { preset: v as CameraPreset })} className="grid w-full grid-cols-2 gap-1.5">
          {CAMERA_PRESETS.map((x) => (
            <ToggleGroupItem key={x} value={x} aria-disabled={x === "free" && !cam.free ? true : undefined} data-tip={x === "free" && !cam.free ? c.freeHint : undefined} className={cn(chip, "justify-start aria-disabled:cursor-not-allowed aria-disabled:opacity-60")}>{c.presets[x]}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Row>
      <Row label={c.focal}>
        <ToggleGroup type="single" value={String(cam.focalLength)} aria-label={c.focal} spacing={1} onValueChange={(v) => v && set("camera", { focalLength: Number(v) })} className="grid w-full grid-cols-5 gap-1">
          {FOCALS.map((f) => <ToggleGroupItem key={f} value={String(f)} aria-label={`${fig(f)} mm`} className={cn(chip, "px-1 tabular-nums")}>{fig(f)}</ToggleGroupItem>)}
        </ToggleGroup>
      </Row>
      <Row label={c.aspect}>
        <Segmented label={c.aspect} value={cam.aspect} onChange={(v: Aspect) => set("camera", { aspect: v })} className="w-full [&>*]:flex-1"
          options={ASPECTS.map((a) => ({ value: a, label: c.aspects[a] }))} />
      </Row>
      <SwitchRow id="present-dof" label={c.dof} hint={c.dofHint} checked={cam.depthOfField} onChange={(v) => set("camera", { depthOfField: v })} />
      {cam.depthOfField && (
        <Row label={c.aperture}>
          <ToggleGroup type="single" value={String(cam.fStop)} aria-label={c.aperture} spacing={1} onValueChange={(v) => v && set("camera", { fStop: Number(v) })} className="grid w-full grid-cols-5 gap-1">
            {F_STOPS.map((f) => <ToggleGroupItem key={f} value={String(f)} aria-label={`${fig(f)} mm`} className={cn(chip, "px-1 tabular-nums")}>{`f/${fig(f)}`}</ToggleGroupItem>)}
          </ToggleGroup>
        </Row>
      )}
    </>
  );
}

/** A duration as m:ss (or s under a minute). */
function duration(ms: number, intl: string): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${new Intl.NumberFormat(intl).format(s)} s`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** How far a render is, with Stop and Cancel. */
function RenderStatus({ progress, batch, traced, onStop, onCancel }: { progress: RenderProgress; batch: { name: string; at: number; of: number } | null; traced: boolean; onStop: () => void; onCancel: () => void }) {
  const { t, intl } = useI18n();
  const r = t.present.render;
  const num = (v: number) => new Intl.NumberFormat(intl).format(v);
  const rate = progress.samples > 0 ? progress.elapsed / progress.samples : 0;
  return (
    <div className="grid gap-2" role="status" aria-live="polite">
      {batch && <p className="truncate text-sm font-medium">{t.views.progress(batch.name, batch.at, batch.of)}</p>}
      <Progress value={progress.target ? (100 * progress.samples) / progress.target : 0} aria-label={r.stages[progress.stage]} />
      <p className="flex min-w-0 justify-between gap-2 text-xs text-muted-foreground tabular-nums">
        <span className="truncate">{progress.stage === "rendering" ? r.progress(num(progress.samples), num(progress.target)) : r.stages[progress.stage]}</span>
        <span className="shrink-0">
          {rate > 0 && progress.stage === "rendering" ? r.remaining(duration(rate * (progress.target - progress.samples), intl)) : progress.elapsed > 0 ? r.elapsed(duration(progress.elapsed, intl)) : ""}
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        {traced && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" onClick={onStop} disabled={progress.stage !== "rendering"}><Square />{r.stop}</Button>
            </TooltipTrigger>
            <TooltipContent className="grid max-w-64 gap-1"><span>{r.stopHint}</span><TipWithKeys label={r.stop} keys={KEYMAP.render.stop} /></TooltipContent>
          </Tooltip>
        )}
        <Button type="button" variant="ghost" onClick={onCancel} className={cn(!traced && "col-span-2")}>{r.cancel}</Button>
      </div>
    </div>
  );
}

function RenderPanel({ settings, set, progress, batch, error, disabled, views, onRender, onRenderAll, onStop, onCancel }: {
  settings: SceneSettings;
  set: Set;
  progress: RenderProgress | null;
  /** The view being rendered, of all those saved. */
  batch: { name: string; at: number; of: number } | null;
  error: string | null;
  disabled: boolean;
  views: number;
  onRender: () => void;
  onRenderAll: (() => void) | undefined;
  onStop: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const r = t.present.render;
  const s = settings.render;
  const traced = s.engine === "pathtraced";
  const size = outputSize(settings.camera.aspect, s.size);
  return (
    <div className="grid shrink-0 gap-3 border-t px-5 py-3">
      <div className="flex min-w-0 items-center gap-1">
        <Segmented label={r.engine} value={s.engine} onChange={(v) => set("render", { engine: v })} className="flex-1 [&>*]:flex-1"
          options={(["pathtraced", "fast"] as const).map((e) => ({ value: e, label: r.engines[e], keys: KEYMAP.render.engine }))} />
        <InfoTip label={r.engine}>{r.engineHint}</InfoTip>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {traced && (
          <SelectField label={r.quality} value={String(s.samples)} onChange={(v) => set("render", { samples: Number(v) })}
            choices={SAMPLE_COUNTS.map((n) => ({ value: String(n), label: r.qualities[n] }))} />
        )}
        <SelectField label={r.size} value={String(s.size)} onChange={(v) => set("render", { size: Number(v) as typeof s.size })}
          choices={OUTPUT_SIZES.map((n) => ({ value: String(n), label: r.sizes[n] }))} />
      </div>
      {traced && <SwitchRow id="present-denoise" label={r.denoise} hint={r.denoiseHint} checked={s.denoise} onChange={(v) => set("render", { denoise: v })} />}
      {progress ? (
        <RenderStatus progress={progress} batch={batch} traced={traced} onStop={onStop} onCancel={onCancel} />
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" onClick={onRender} disabled={disabled} className="w-full">
              <Aperture />{r.start}
              <span className="ml-auto text-xs font-normal text-primary-foreground/90 tabular-nums">{size.width} × {size.height}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={r.start} keys={KEYMAP.render.render} /></TooltipContent>
        </Tooltip>
      )}
      {onRenderAll && !progress && (
        <Tooltip>
          <TooltipTrigger asChild><Button type="button" variant="outline" disabled={disabled} onClick={onRenderAll}>{t.views.renderAll(views)}</Button></TooltipTrigger>
          <TooltipContent className="max-w-64">{t.views.renderAllHint}</TooltipContent>
        </Tooltip>
      )}
      {error && !progress && <p className="text-xs text-foreground" role="alert">{r.failed(error)}</p>}
    </div>
  );
}

/** Reads a render's image once (an object URL kept while Present is open). */
function useRenderImages(projectId: string, renders: readonly RenderRecord[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const made = useRef(new Map<string, string>());
  useEffect(() => {
    for (const r of renders) {
      if (made.current.has(r.sha256)) continue;
      made.current.set(r.sha256, "");
      void platform.projects.readAsset(projectId, r.sha256).then((bytes) => {
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: r.mediaType }));
        made.current.set(r.sha256, url);
        setUrls((u) => ({ ...u, [r.sha256]: url }));
      }).catch(() => made.current.delete(r.sha256));
    }
  }, [projectId, renders]);
  useEffect(() => () => made.current.forEach((u) => u && URL.revokeObjectURL(u)), []);
  return urls;
}

function Gallery({ projectId, projectName, renders, thumbnail, intl, readOnly, onDelete, onThumbnail, onUseSettings }: {
  projectId: string;
  projectName: string;
  renders: readonly RenderRecord[];
  thumbnail: string | null;
  intl: string;
  readOnly: boolean;
  onDelete: (id: string) => void;
  onThumbnail: (id: string | null) => void;
  onUseSettings: (s: SceneSettings) => void;
}) {
  const { t } = useI18n();
  const g = t.present.gallery;
  const urls = useRenderImages(projectId, renders);
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const shown = renders.find((r) => r.id === open) ?? null;
  const titleOf = (r: RenderRecord) => (r.name ? `${g.open(index(r.id))} · ${r.name}` : g.open(index(r.id)));
  const index = (id: string) => renders.length - renders.findIndex((r) => r.id === id);
  // In the viewer, ← and → step through the renders (newest first).
  const step = (by: 1 | -1) => () => {
    const i = renders.findIndex((r) => r.id === open);
    const next = renders[i + by];
    if (!next) return false;
    setOpen(next.id);
  };
  useShortcuts("tool", shown ? [
    { id: "render.previous", keys: KEYMAP.tool.previousRender, label: t.keys.a.previousRender, group: "view", run: step(-1) },
    { id: "render.next", keys: KEYMAP.tool.nextRender, label: t.keys.a.nextRender, group: "view", run: step(1) },
  ] : null, g.label);
  const samples = (r: RenderRecord) => (r.engine === "fast" ? g.fast : `${t.present.render.samples(new Intl.NumberFormat(intl).format(r.samples))}${r.denoised ? `, ${g.denoised}` : ""}`);

  const area = useMenuArea((ask) => {
    const r = renders.find((x) => x.id === ask.target.closest("[data-render]")?.getAttribute("data-render"));
    return r ? {
      label: titleOf(r),
      items: [
        { id: "open", label: t.cm.lists.open, icon: ImageIcon, run: () => setOpen(r.id) },
        "-",
        { id: "png", label: g.exportPng, icon: Download, run: () => void exportImage(r, "png") },
        { id: "jpeg", label: g.exportJpeg, icon: Download, run: () => void exportImage(r, "jpeg") },
        "-",
        { id: "thumbnail", label: thumbnail === r.id ? g.clearThumbnail : g.setThumbnail, icon: Star, disabled: readOnly, run: () => onThumbnail(thumbnail === r.id ? null : r.id) },
        { id: "settings", label: g.useSettings, run: () => onUseSettings(r.settings) },
        "-",
        { id: "delete", label: g.delete, icon: Trash2, disabled: readOnly, run: () => setConfirm(r.id) },
      ],
    } : null;
  });

  const exportImage = async (r: RenderRecord, type: "png" | "jpeg") => {
    const bytes = await platform.projects.readAsset(projectId, r.sha256);
    let out = bytes;
    if (type === "jpeg") {
      const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: r.mediaType }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
      out = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.92 })).arrayBuffer());
    }
    const extension = type === "png" ? "png" : "jpg";
    await saveDocument(t, { name: exportName(projectName, `${g.file}-${index(r.id)}${r.name ? `-${slug(r.name)}` : ""}`, extension), type: `image/${type}`, filter: { name: type.toUpperCase(), extension }, bytes: out });
  };

  return (
    <section {...area} aria-label={g.label} className="shrink-0 border-t border-border-soft bg-card px-3 py-2">
      {renders.length === 0 ? (
        <p className="flex h-16 items-center gap-2 text-xs text-muted-foreground"><ImageIcon className="size-4" />{g.empty}</p>
      ) : (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {renders.map((r) => (
            <li key={r.id} data-render={r.id} className="shrink-0">
              <button type="button" onClick={() => setOpen(r.id)} aria-label={thumbnail === r.id ? `${titleOf(r)}, ${g.thumbnail}` : titleOf(r)}
                className="relative block h-16 overflow-hidden rounded-md border bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
                // A width of its own: an aspect ratio alone can come out 0 wide in a shrink-to-fit list (WebKit).
                style={{ width: Math.round((64 * r.width) / r.height) }}>
                {urls[r.sha256] && <img src={urls[r.sha256]} alt="" className="size-full object-cover" draggable={false} />}
                {thumbnail === r.id && <Star className="absolute top-1 right-1 size-3.5 fill-current text-white drop-shadow" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!shown} onOpenChange={(o) => !o && setOpen(null)}>
        {shown && (
          <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-[min(92vw,1400px)]">
            <DialogHeader>
              <DialogTitle>{titleOf(shown)}</DialogTitle>
              <DialogDescription className="tabular-nums">
                {g.details(shown.width, shown.height, samples(shown), duration(shown.durationMs, intl))} · {new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(new Date(shown.createdAt))}
              </DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md bg-muted">
              {urls[shown.sha256] && <img src={urls[shown.sha256]} alt={titleOf(shown)} className="max-h-[70vh] max-w-full object-contain" />}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void exportImage(shown, "png")}><Download />{g.exportPng}</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void exportImage(shown, "jpeg")}><Download />{g.exportJpeg}</Button>
              <Button type="button" variant="outline" size="sm" disabled={readOnly} onClick={() => onThumbnail(thumbnail === shown.id ? null : shown.id)}>
                <Star className={cn(thumbnail === shown.id && "fill-current")} />{thumbnail === shown.id ? g.clearThumbnail : g.setThumbnail}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => { onUseSettings(shown.settings); setOpen(null); }}>{g.useSettings}</Button>
              <div className="flex-1" />
              <Button type="button" variant="ghost" size="sm" disabled={readOnly} onClick={() => setConfirm(shown.id)}><Trash2 />{g.delete}</Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{g.deleteTitle}</AlertDialogTitle>
            <AlertDialogDescription>{g.deleteHint}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{g.keep}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => {
              if (confirm) onDelete(confirm);
              setConfirm(null);
              setOpen(null);
            }}>{g.deleteConfirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
