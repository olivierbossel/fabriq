import { meubleDesign, type CompanyProfile, type DesignInput, type ProjectDesignInput } from "@timbr/engine";
import { sceneFittings } from "../../lib/editor/scene-fittings";
import { finishOfDesign } from "../../lib/textures/service";
import {
  ASPECTS, BACKGROUNDS, CAMERA_PRESETS, ENVIRONMENTS, OUTPUT_SIZES, placementOf, ROOM_PRESETS, SAMPLE_COUNTS, sceneSettings,
  type Aspect, type CameraPreset, type EnvironmentId, type MeublePlacement, type RenderRecord, type RoomPreset, type Scene, type SceneSettings,
} from "@timbr/project-file";
import { Aperture, Check, Download, Eye, EyeOff, ImageIcon, RotateCcw, RotateCw, ScanSearch, Square, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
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
import { ariaKeys, KEYMAP, useShortcuts, type ShortcutDef } from "../../lib/shortcuts";
import { KeyTab, TipWithKeys } from "../shell/Keys";
import { FrontsControl, refusalToast } from "./FrontsControl";
import { SurfaceButton, SurfacePickerDialog, type Surface } from "./SurfacePicker";
import type { RenderProgress } from "./render";
import { evaluate } from "../../lib/evaluate";
import { obbOverlap } from "../../lib/editor/open-fronts";
import { sceneBounds } from "../../lib/preview3d";
import { placeAt, type Blocked, type PlacedMeuble } from "../../lib/scene/placement";
import { MEUBLE_KEYS } from "../project/MeubleSwitcher";
import { Viewport, type FurnitureInput, type ViewportHandle } from "./Viewport";

/**
 * Present mode (lazy chunk): the furniture in a room for the customer. The side panel sets the room, the light and the
 * camera, and starts renders (path traced by default); the viewport shows the scene framed at the output's format; the
 * gallery under it keeps the renders of the project (export, thumbnail, delete). Every change of the scene is saved
 * with the project (and its file) a moment after it is made.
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

export default function PresentWorkspace({ projectId, projectName, scene: initial, project, selected, onSelect, profile, onSceneChange, revision, readOnly }: {
  projectId: string;
  projectName: string;
  scene: Scene;
  /** Every meuble of the project: their finishes (textures per element, type or cabinet) reach the renders. */
  project: ProjectDesignInput;
  /** The selected meuble (the Units tab, its fronts, T, H and Z act on it). */
  selected: string;
  onSelect: (id: string) => void;
  profile: CompanyProfile;
  /** The scene as saved (kept by the project screen for the next time Present opens). */
  onSceneChange: (scene: Scene) => void;
  /** Grows when the scene was changed from elsewhere: it is shown again as stored. */
  revision: number;
  /** Someone else has the project open: the room can be looked at and moved about, nothing is kept. */
  readOnly: boolean;
}) {
  const { t, intl } = useI18n();
  // ⌘\ folds the settings panel.
  const sideRef = usePanelRef();
  usePanelKeys(t.keys.steps.render, { ref: sideRef, size: 320 });
  const p = t.present;
  const [settings, setSettings] = useState<SceneSettings>(() => sceneSettings(initial));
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
    setSettings(sceneSettings(initialRef.current));
    setGallery({ renders: initialRef.current.renders, thumbnailRender: initialRef.current.thumbnailRender });
  }, [revision, readOnly]);
  const update = useCallback((change: (s: SceneSettings) => SceneSettings) => {
    setSettings((s) => {
      const next = change(s);
      if (readOnlyRef.current) return next;
      pending.current = next;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
      return next;
    });
  }, [flush]);
  const set = <K extends Group>(key: K, patch: Partial<SceneSettings[K]>) => update((s) => ({ ...s, [key]: { ...s[key], ...patch } }));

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
  // The last render stays over the preview, until the view is acted on or the scene changes.
  const [still, setStill] = useState<{ url: string; key: string } | null>(null);
  const leaveStill = useCallback(() => setStill(null), []);
  useEffect(() => () => { if (still) URL.revokeObjectURL(still.url); }, [still]);
  const sceneKey = JSON.stringify(settings);
  const shownStill = still && still.key === sceneKey ? still : null;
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
    });
  }, [update, infoOf, onSelect]);

  // Meubles in the room: where each stands (from the viewport), and what stopped the last move.
  const [placed, setPlaced] = useState<readonly PlacedMeuble[]>([]);
  const [blocked, setBlocked] = useState<string | null>(null);
  useEffect(() => setBlocked(null), [selId]);
  const blockedText = useCallback((b: Blocked) => (b.by === "wall" ? t.meubles.blockedWall : b.by === "built" ? t.meubles.blockedBuilt : t.meubles.blockedMeuble(nameOf(b.id))), [t, nameOf]);
  const placeMeuble = useCallback((id: string, at: Pick<MeublePlacement, "x" | "y">, b: Blocked | null) => {
    setPlacement(id, at);
    setBlocked(b ? blockedText(b) : null);
  }, [setPlacement, blockedText]);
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
  const frameSelected = () => {
    const pose = view.current?.frame(selId);
    if (pose) set("camera", { preset: "free", free: pose });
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

  // Render keys: ⌘↵ renders, Esc stops (keeping the image so far), 1–4 the quality, R/L/C the tabs, [ ] the room,
  // , . the light, V the camera view, F the engine, O the fronts (closed, open, custom).
  const [panel, setPanel] = useState<"room" | "meubles" | "light" | "camera">("room");
  // The floor's or the walls' texture picker (G, ⇧G).
  const [surface, setSurface] = useState<Surface | null>(null);
  const openSurface = (which: Surface) => {
    setPanel("room");
    setSurface(which);
  };
  const panelRef = useRef(panel);
  panelRef.current = panel;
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
  const renderKeys: ShortcutDef[] = [
    { id: "render", keys: kr.render, label: a.render, group: "render", run: () => {
      if (busy || !gpu || readOnly) return false;
      void render();
    } },
    { id: "stop", keys: kr.stop, label: a.stop, group: "render", when: () => busy, run: () => {
      if (traced && progress?.stage === "rendering") view.current?.stop();
      else view.current?.cancel();
    } },
    ...(traced ? SAMPLE_COUNTS.map((n, i) => ({
      id: `quality.${n}`, keys: [kr.draft, kr.standard, kr.high, kr.best][i]!, label: a.quality(p.render.qualities[n]!), group: "render" as const,
      run: () => set("render", { samples: n }),
    })) : []),
    { id: "tab.room", keys: kr.room, label: a.roomTab, group: "view", run: () => setPanel("room") },
    { id: "tab.light", keys: kr.light, label: a.lightTab, group: "view", run: () => setPanel("light") },
    { id: "tab.camera", keys: kr.camera, label: a.cameraTab, group: "view", run: () => setPanel("camera") },
    { id: "tab.meubles", keys: kr.meubles, label: tm.tab, group: "view", run: () => setPanel("meubles") },
    ...(sel ? [
      { id: "meuble.turn", keys: kr.turn, label: tm.turn, group: "render" as const, run: () => (busy ? false : turnSelected(90)) },
      { id: "meuble.turnBack", keys: kr.turnBack, label: tm.turnBack, group: "render" as const, run: () => (busy ? false : turnSelected(-90)) },
      { id: "meuble.toggle", keys: kr.toggleMeuble, label: tm.toggle, group: "render" as const, run: () => (busy ? false : toggleVisible(selId)) },
      { id: "meuble.wall", keys: kr.wallMeuble, label: tm.reset, group: "render" as const, run: () => (busy || !placement.visible ? false : placeSelected({ x: null, y: null, rotation: 0 })) },
      { id: "meuble.focus", keys: kr.focusMeuble, label: tm.focus, group: "render" as const, run: () => (busy || !placement.visible ? false : frameSelected()) },
    ] : []),
    { id: "room.floor", keys: kr.floorTexture, label: p.room.chooseFloor, group: "render", run: () => (busy ? false : openSurface("floor")) },
    { id: "room.walls", keys: kr.wallTexture, label: p.room.chooseWalls, group: "render", run: () => (busy ? false : openSurface("walls")) },
    { id: "room.previous", keys: kr.previousRoom, label: a.previousRoom, group: "render", run: room(-1) },
    { id: "room.next", keys: kr.nextRoom, label: a.nextRoom, group: "render", run: room(1) },
    { id: "light.previous", keys: kr.previousLight, label: a.previousLight, group: "render", run: light(-1) },
    { id: "light.next", keys: kr.nextLight, label: a.nextLight, group: "render", run: light(1) },
    { id: "view.next", keys: kr.nextView, label: a.nextView, group: "render", run: () => {
      const views = CAMERA_PRESETS.filter((x) => x !== "free" || settings.camera.free);
      set("camera", { preset: cycle(views, settings.camera.preset, 1) });
    } },
    { id: "engine", keys: kr.engine, label: a.engine, group: "render", run: () => set("render", { engine: traced ? "fast" : "pathtraced" }) },
    ...(frontInfo.length ? [{ id: "fronts", keys: kr.cycleFronts, label: a.cycleFronts, group: "render" as const, run: () => {
      // A render shows the fronts as they were when it started: they stay put until it ends.
      if (busy) return false;
      cycleFronts();
    } }] : []),
  ];
  useShortcuts("step", renderKeys, t.keys.steps.render);

  const render = async () => {
    if (!view.current || busy) return;
    setError(null);
    const used = settings;
    setProgress({ stage: "building", samples: 0, target: used.render.samples, elapsed: 0 });
    try {
      const hdName = hdFile(used.environment.id);
      const hdBytes = used.render.engine === "pathtraced" && hd.present.has(hdName) ? await platform.sceneAssets.read(hdName).catch(() => null) : null;
      const image = await view.current.render(setProgress, hdBytes);
      if (!image) return;
      setStill({ url: URL.createObjectURL(new Blob([image.png as BlobPart], { type: "image/png" })), key: JSON.stringify(used) });
      const record: Omit<RenderRecord, "sha256" | "mediaType"> = {
        id: newRenderId(), width: image.width, height: image.height, createdAt: new Date().toISOString(), engine: used.render.engine,
        samples: image.samples, denoised: image.denoised, durationMs: Math.round(image.durationMs), settings: used,
      };
      await flush();
      const project = await addRender(projectId, { bytes: image.png, mediaType: "image/png", name: `${record.id}.png` }, record, profile);
      setGallery({ renders: project.scene.renders, thumbnailRender: project.scene.thumbnailRender });
      onSceneChange(project.scene);
      toast.success(p.render.saved);
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      setError(reason);
      toast.error(p.render.failed(reason));
    } finally {
      setProgress(null);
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

  const side = (
    <aside aria-label={p.tabs.label} className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border-soft px-5 short:h-11">
        <h2 className="flex items-center gap-1.5 text-base font-semibold"><Aperture className="size-4 text-muted-foreground" />{p.title}</h2>
      </div>
      <Tabs value={panel} onValueChange={(v) => setPanel(v as typeof panel)} className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="shrink-0 px-5 pt-3">
          <TabsList aria-label={p.tabs.label} className="w-full [&>button]:min-w-0 [&>button]:overflow-hidden [&>button]:px-1 [&>button]:text-xs">
            <KeyTab value="room" label={p.tabs.room} keys={kr.room} />
            <KeyTab value="meubles" label={tm.tab} keys={kr.meubles} />
            <KeyTab value="light" label={p.tabs.light} keys={kr.light} />
            <KeyTab value="camera" label={p.tabs.camera} keys={kr.camera} />
          </TabsList>
        </div>
        <ScrollArea type="always" className="min-h-0 flex-1">
          <TabsContent value="room" className="grid gap-4 px-5 pt-3 pb-6"><RoomPanel settings={settings} set={set} update={update} onSurface={openSurface} disabled={busy} /></TabsContent>
          <TabsContent value="meubles" className="grid gap-4 px-5 pt-3 pb-6">
            <MeublesPanel meubles={meubles} selected={selId} onSelect={onSelect} settings={settings} placed={placed} blocked={blocked} disabled={busy}
              onToggle={toggleVisible} onFocus={(id) => { onSelect(id); const pose = view.current?.frame(id); if (pose) set("camera", { preset: "free", free: pose }); }}
              onTurn={turnSelected} onPlace={placeSelected} onStyling={(v) => setPlacement(selId, { styling: v })}
              fronts={sel && (
                <FrontsControl placement={placement} onChange={(patch) => setPlacement(selId, patch)} furniture={sel} resolved={fronts} disabled={busy}
                  resolve={(open) => resolvers.current.get(selId)?.(open) ?? null} refused={refused?.meuble === selId ? refused : null}
                  onRefuse={(source, r) => refuseFront(selId, source, r)} />
              )} />
          </TabsContent>
          <TabsContent value="light" className="grid gap-4 px-5 pt-3 pb-6"><LightPanel settings={settings} set={set} hd={hd} /></TabsContent>
          <TabsContent value="camera" className="grid gap-4 px-5 pt-3 pb-6"><CameraPanel settings={settings} set={set} /></TabsContent>
        </ScrollArea>
      </Tabs>
      <RenderPanel settings={settings} set={set} progress={progress} error={error} disabled={!gpu || readOnly}
        onRender={() => void render()} onStop={() => view.current?.stop()} onCancel={() => view.current?.cancel()} />
    </aside>
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <WorkPanels layoutId="render">
        <ResizablePanel id="present-side" panelRef={sideRef} defaultSize={320} minSize={280} maxSize={420} collapsible collapsedSize={0} className="flex min-h-0 flex-col">{side}</ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="present-main" minSize={420} className="relative flex min-h-0 flex-col">
          <section aria-label={p.viewport} className="canvas-grid relative min-h-0 flex-1 overflow-hidden">
            {gpu ? (
              <Viewport settings={settings} meubles={meubles} handle={view} busy={busy}
                still={!busy && shownStill ? { url: shownStill.url, label: p.render.shown } : null} onLeaveStill={leaveStill}
                onFreeCamera={(pose) => set("camera", { preset: "free", free: pose })} onFronts={onFronts} onFrontClick={clickFront} onFrontDrag={dragFront} onFrontRefuse={refuseFront}
                onSelectMeuble={onSelect} onPlaceMeuble={placeMeuble} onPlaced={setPlaced} />
            ) : (
              <p className="absolute inset-x-4 top-4 text-sm text-foreground" role="status">{p.unavailable}</p>
            )}
          </section>
          <Gallery projectId={projectId} projectName={projectName} renders={gallery.renders} thumbnail={gallery.thumbnailRender} intl={intl} readOnly={readOnly}
            onDelete={(id) => void galleryAction(() => deleteRender(projectId, id, profile))}
            onThumbnail={(id) => void galleryAction(() => setThumbnailRender(projectId, id, profile))}
            onUseSettings={(s) => update(() => s)} />
        </ResizablePanel>
      </WorkPanels>
      {surface && <SurfacePickerDialog surface={surface} room={settings.room} onClose={() => setSurface(null)} onChange={(patch) => set("room", patch)} />}
    </div>
  );
}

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

function SwitchRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Label htmlFor={id} className="min-w-0 truncate">{label}</Label>
      {hint && <InfoTip label={label}>{hint}</InfoTip>}
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="ml-auto" />
    </div>
  );
}

const chip = "h-8 min-w-0 rounded-md border bg-card px-2 text-xs text-muted-foreground hover:text-foreground data-[state=on]:border-highlight data-[state=on]:bg-primary-soft data-[state=on]:text-primary-ink data-[state=on]:ring-1 data-[state=on]:ring-highlight";

function RoomPanel({ settings, set, update, onSurface, disabled }: {
  settings: SceneSettings;
  set: Set;
  update: (c: (s: SceneSettings) => SceneSettings) => void;
  onSurface: (which: Surface) => void;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const r = t.present.room;
  const room = settings.room;
  const choosePreset = (preset: RoomPreset) => {
    const spec = ROOM_SPECS[preset];
    // A preset brings its walls, floor and window; the sizes go back to automatic.
    update((s) => ({ ...s, room: { ...s.room, preset, wallColor: spec.wallColor, floor: spec.floor, floorTexture: null, wallTexture: null, window: spec.window, width: null, depth: null } }));
  };
  return (
    <>
      <Row label={r.preset}>
        <ToggleGroup type="single" value={room.preset} aria-label={r.preset} spacing={1.5} onValueChange={(v) => v && choosePreset(v as RoomPreset)} className="grid w-full grid-cols-2 gap-1.5">
          {ROOM_PRESETS.map((x) => <ToggleGroupItem key={x} value={x} className={cn(chip, "justify-start")}>{r.presets[x]}</ToggleGroupItem>)}
        </ToggleGroup>
      </Row>
      <Row label={r.walls}>
        <div className="grid gap-2">
        <SurfaceButton surface="walls" room={room} keys={KEYMAP.render.wallTexture} disabled={disabled} onOpen={() => onSurface("walls")} />
        {!room.wallTexture && <ToggleGroup type="single" value={room.wallColor} aria-label={r.walls} spacing={1} onValueChange={(v) => v && set("room", { wallColor: v })} className="flex flex-wrap gap-1.5">
          {WALL_COLOURS.map((c) => (
            <ToggleGroupItem key={c} value={c} aria-label={r.wallColour(c)} title={c}
              className="size-7 min-w-0 rounded-full border p-0 data-[state=on]:ring-2 data-[state=on]:ring-highlight data-[state=on]:ring-offset-2 data-[state=on]:ring-offset-card"
              style={{ background: c }} />
          ))}
        </ToggleGroup>}
        </div>
      </Row>
      <Row label={r.floor}>
        <SurfaceButton surface="floor" room={room} keys={KEYMAP.render.floorTexture} disabled={disabled} onOpen={() => onSurface("floor")} />
      </Row>
      <Row label={r.size} hint={r.sizeHint}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label={r.width} unit="mm" integer value={room.width ?? undefined} placeholder={r.auto}
            onChange={(v) => v === undefined ? set("room", { width: null }) : v >= 1500 && v <= 20000 && set("room", { width: Math.round(v) })} />
          <NumberField label={r.depth} unit="mm" integer value={room.depth ?? undefined} placeholder={r.auto}
            onChange={(v) => v === undefined ? set("room", { depth: null }) : v >= 1500 && v <= 20000 && set("room", { depth: Math.round(v) })} />
          <NumberField label={r.height} unit="mm" integer value={room.height}
            onChange={(v) => v !== undefined && v >= 2200 && v <= 5000 && set("room", { height: Math.round(v) })} />
        </div>
      </Row>
      {room.preset !== "studio" && (
        <div className="grid gap-3">
          <SwitchRow id="present-window" label={r.window} checked={room.window} onChange={(v) => set("room", { window: v })} />
          <SwitchRow id="present-door" label={r.door} checked={room.door} onChange={(v) => set("room", { door: v })} />
        </div>
      )}
      <SwitchRow id="present-props" label={r.props} hint={r.propsHint} checked={room.props} onChange={(v) => set("room", { props: v })} />
    </>
  );
}

/**
 * The Units tab: every meuble with its eye (shown in the room or not) and Frame; then the selected one's place (across,
 * from the back wall, turn), its fronts and its dressing. A move or turn into a wall or another meuble is refused and
 * says what is in the way.
 */
function MeublesPanel({ meubles, selected, onSelect, settings, placed, blocked, disabled, onToggle, onFocus, onTurn, onPlace, onStyling, fronts }: {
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
  const kr = KEYMAP.render;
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
              <li key={x.id} className={cn("flex min-w-0 items-center gap-1 rounded-md pr-1", current && "bg-primary-soft")}>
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
      <SwitchRow id="present-styling" label={r.styling} hint={r.stylingHint} checked={p.styling} onChange={onStyling} />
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
            <ToggleGroupItem key={x} value={x} aria-disabled={x === "free" && !cam.free ? true : undefined} title={x === "free" && !cam.free ? c.freeHint : undefined} className={cn(chip, "justify-start aria-disabled:cursor-not-allowed aria-disabled:opacity-60")}>{c.presets[x]}</ToggleGroupItem>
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

function RenderPanel({ settings, set, progress, error, disabled, onRender, onStop, onCancel }: {
  settings: SceneSettings;
  set: Set;
  progress: RenderProgress | null;
  error: string | null;
  disabled: boolean;
  onRender: () => void;
  onStop: () => void;
  onCancel: () => void;
}) {
  const { t, intl } = useI18n();
  const r = t.present.render;
  const s = settings.render;
  const traced = s.engine === "pathtraced";
  const size = outputSize(settings.camera.aspect, s.size);
  const num = (v: number) => new Intl.NumberFormat(intl).format(v);
  const rate = progress && progress.samples > 0 ? progress.elapsed / progress.samples : 0;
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
        <div className="grid gap-2" role="status" aria-live="polite">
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
    await saveDocument(t, { name: exportName(projectName, `${g.file}-${index(r.id)}`, extension), type: `image/${type}`, filter: { name: type.toUpperCase(), extension }, bytes: out });
  };

  return (
    <section aria-label={g.label} className="shrink-0 border-t border-border-soft bg-card px-3 py-2">
      {renders.length === 0 ? (
        <p className="flex h-16 items-center gap-2 text-xs text-muted-foreground"><ImageIcon className="size-4" />{g.empty}</p>
      ) : (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {renders.map((r) => (
            <li key={r.id} className="shrink-0">
              <button type="button" onClick={() => setOpen(r.id)} aria-label={thumbnail === r.id ? `${g.open(index(r.id))}, ${g.thumbnail}` : g.open(index(r.id))}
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
              <DialogTitle>{g.open(index(shown.id))}</DialogTitle>
              <DialogDescription className="tabular-nums">
                {g.details(shown.width, shown.height, samples(shown), duration(shown.durationMs, intl))} · {new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(new Date(shown.createdAt))}
              </DialogDescription>
            </DialogHeader>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md bg-muted">
              {urls[shown.sha256] && <img src={urls[shown.sha256]} alt={g.open(index(shown.id))} className="max-h-[70vh] max-w-full object-contain" />}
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
