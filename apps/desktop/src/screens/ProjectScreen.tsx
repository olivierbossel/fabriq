import {
  addMeuble, boardUse, canTurn, duplicateMeuble, edgeUse, flattenProject, MAX_MEUBLES, meubleDesign, meubleOf, parseDesign, parseProjectDesign, removeMeuble,
  renameMeuble, templateDesign, withMeubleDesign, type Build, type CuttingChoice, type CompanyProfile, type Design, type DesignInput, type EngineMessage, type InputIssue,
  type PartLine, type ProjectDesignInput, materialKey,
} from "@timbr/engine";
import { CabinetSelect } from "../components/CabinetSelect";
import { flatCaption, FlatSection } from "../components/FlatSection";
import { FurnitureElevation } from "../components/FurnitureElevation";
import { FLAT_VIEWS, nextView, ViewSwitch } from "../components/ViewSwitch";
import { Notice, NoticeStack, noticeBody } from "../components/project/Notices";
import { meublePreview } from "../lib/meuble-preview";
import { FileImage, Layers, LibraryBig, TriangleAlert } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { undoToast } from "../lib/undo-toast";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { BoardLegend } from "../components/BoardLegend";
import { Chip } from "../components/Chip";
import type { SaveStatus } from "../components/DesignEditor";
import { EditorWorkspace } from "../components/editor/EditorWorkspace";
import { Elevation } from "../components/Elevation";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { DeleteMeubleDialog, MEUBLE_KEYS, MeubleSwitcher, RenameMeubleDialog } from "../components/project/MeubleSwitcher";
import { ExportMenu } from "../components/ExportMenu";
import { OutsideBadge, OutsideBar } from "../components/project/OutsideBar";
import { ReadOnlyBadge } from "../components/project/ReadOnlyBadge";
import { TipWithKeys } from "../components/shell/Keys";
import { Segmented } from "../components/Field";
import { PartsList } from "../components/PartsList";
import { SHOW_PART_3D_EVENT } from "../components/editor/show-part";
import { turnLine } from "../lib/editor/grain";
import { sceneFittings } from "../lib/editor/scene-fittings";
import { ProjectFileMenu } from "../components/ProjectFileMenu";
import { DiscardDialog } from "../components/project/DiscardDialog";
import { LeaveDialog, type LeaveAnswer } from "../components/project/LeaveDialog";
import { SaveButton, type SaveState } from "../components/project/SaveButton";
import { SourceView } from "../components/SourceView";
import { DrawingStep } from "../components/conversion/DrawingStep";
import { useConversion, useConversionFlush } from "../lib/conversion/context";
import { recordAsset, writeRecord } from "../lib/conversion/commit";
import { editedSince, parseRecord, toCheck, withConfirmed, type ConversionRecord } from "../lib/conversion/record";
import { type FileCommand } from "../lib/project-files";
import { platform } from "../lib/platform";
import { ariaKeys, KEYMAP, leftBy, useShortcuts, type Keys } from "../lib/shortcuts";
import { CuttingMenu } from "../components/CuttingMenu";
import { SheetsView } from "../components/SheetsView";
import { TexturesToggle } from "../components/TexturesToggle";
import { useFlatFills, useLineGrain } from "../components/useFlat";
import { SimilarList } from "../components/SimilarJobs";
import { useSimilarJobs } from "../lib/library/use-similar-jobs";
import { StepTabs } from "../components/shell/StepTabs";
import { Screen, TopBar } from "../components/shell/TopBar";
import { FocusChrome, usePanelKeys, useWorkLayout, WorkLayoutContext, WorkPanels } from "../components/shell/WorkPanels";
import { ResizableHandle, ResizablePanel } from "@/components/ui/resizable";
import { usePanelRef } from "react-resizable-panels";
import { evaluate } from "../lib/evaluate";
import { jobText } from "../lib/library/job-text";
import { addProjectToLibrary } from "../lib/library/service";
import { mm } from "../lib/format";
import { isTarget, labelOf, type ChangeTarget } from "../lib/history-labels";
import { madeOf, projectHistory, useStepHistory, type Made } from "../lib/history-store";
import { openDesign, openScene } from "../lib/project-history";
import { same, type Value } from "../lib/step-history";
import { HistoryControls } from "../components/shell/HistoryControls";
import { useI18n, type Messages } from "../i18n";
import { issueText, messageText } from "../lib/labels";
import { useNav, type InspectorTab } from "../lib/nav";
import { HardwareSummary } from "../components/hardware/HardwareSummary";
import { PickerDialog } from "../components/shell/PickerDialog";
import { useNesting } from "../lib/nesting";
import { meubleSource, type ProjectAsset, type ProjectInput } from "../lib/projects";
import type { Scene } from "@timbr/project-file";
import { useSession, withStep, type Step } from "../lib/session";
import { finishOfDesign, useFinishOf, type FinishOf } from "../lib/textures/service";
import { PieceTextureDialog } from "../components/textures/PieceTextureDialog";
import { piecesOfLine, takesTexture, type PieceEdit } from "../lib/editor/piece-texture";
import { CHECKS_UI, LIBRARY_UI, MACHINING_UI } from "../lib/features";
import { guardLeaving } from "../lib/leave";
import { settleEdits, usePendingSave } from "../lib/pending-saves";
import { isUnsaved, useUnsaved } from "../lib/unsaved";

/** three.js is large: the 3D view is its own chunk, loaded the first time 3D is chosen. */
const Preview3D = lazy(() => import("../components/Preview3D"));
/** Present mode: three.js WebGPU, the path tracer and the room assets load only when it opens. */
const PresentWorkspace = lazy(() => import("../components/present/PresentWorkspace"));

const SAVE_DELAY_MS = 700;

/** Projects whose notice of being outside the workspace was folded in this window. */
const foldedHere = new Set<string>();

/**
 * Keeps valid designs as the project's draft a short time after the last change, and at once on `flush` (before Save,
 * and before leaving for intake or the library) and when the screen closes; only Save makes them count. Invalid designs
 * are never kept: the draft stays the last valid one.
 */
function useAutosave(design: ProjectDesignInput, valid: boolean, save: ((d: ProjectDesignInput) => Promise<unknown>) | undefined) {
  const [status, setStatus] = useState<Exclude<SaveStatus, "invalid">>("saved");
  const stored = useRef(design);
  const pending = useRef<ProjectDesignInput | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const writing = useRef<Promise<void>>(undefined);
  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const d = pending.current;
    if (!d || !saveRef.current) return;
    pending.current = null;
    setStatus("saving");
    const write = (async () => {
      try {
        await saveRef.current?.(d);
        stored.current = d;
        setStatus(pending.current ? "pending" : "saved");
      } catch (e) {
        pending.current ??= d; // the next flush tries again
        setStatus({ error: e instanceof Error ? e.message : String(e) });
      }
    })();
    writing.current = write;
    await write;
  }, []);

  // Before a restart: also waits for a save under way, and for the design's check (`valid` is false while it runs).
  const validRef = useRef(valid);
  validRef.current = valid;
  usePendingSave(async () => {
    for (let i = 0; i < 40 && !validRef.current; i++) await new Promise((r) => setTimeout(r, 50));
    await writing.current;
    await flush();
    if (!validRef.current) return "invalid";
    return pending.current ? "failed" : null;
  });

  useEffect(() => {
    if (!valid) return; // a valid change still pending is saved by its timer
    clearTimeout(timer.current);
    if (design === stored.current) {
      pending.current = null;
      setStatus((s) => (s === "pending" ? "saved" : s));
      return;
    }
    pending.current = design;
    setStatus("pending");
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [design, valid, flush]);

  useEffect(() => () => void flush(), [flush]);

  /** The stored design was replaced by one from elsewhere: there is nothing of it to save. */
  const accept = useCallback((d: ProjectDesignInput) => {
    stored.current = d;
  }, []);

  return { status: (valid ? status : "invalid") as SaveStatus, flush, accept };
}

/**
 * The project screen (DESIGN.md: Project screen): a top bar, the drawing canvas with floating controls, and the
 * inspector with the project summary, tabs (Parts, Design, Checks, Similar while the library is shown) and a line of build figures. The engine's
 * build of the design (parts, layout, cutting plan) is shown live; no cost and no price (pricing is out of the
 * interface for now).
 */
/** A project's screen, with its focus mode (⇧⌘F): no top bar, the side panels folded. */
export function ProjectScreen(props: Parameters<typeof ProjectBody>[0]) {
  const [focus, setFocus] = useState(false);
  const layout = useMemo(() => ({ focus, setFocus }), [focus]);
  return <WorkLayoutContext.Provider value={layout}><ProjectBody {...props} /></WorkLayoutContext.Provider>;
}

function ProjectBody({ project, projectId, profile, onSaveDesign, initialTab, initialStep, initialMeuble, file, draft, sources, readAsset, scene: storedScene, reader }: {
  /** Another object once it was changed from elsewhere (the workspace's folder): then shown, with `scene` and `sources`. */
  project: ProjectInput;
  /** The presentation scene stored with the project (room, light, camera, renders). */
  scene: Scene;
  /** Stored id of the project: past jobs added to the library point back to it. */
  projectId: string;
  profile: CompanyProfile;
  /** Stores the design of the project, every meuble (autosave of the editor). */
  onSaveDesign: (design: ProjectDesignInput) => Promise<unknown>;
  initialTab?: InspectorTab | undefined;
  /** The step to open on (else the one saved for the project, else Design). */
  initialStep?: Step | undefined;
  /** The meuble to open on (else the first). */
  initialMeuble?: string | undefined;
  /** Whether the project has changes since its last save as it was read. */
  draft: { unsaved: boolean; onDiscard: () => Promise<unknown> };
  /** Save, and Save outside the workspace (`at`: what is shown, to go on there); `path`: the file of a project outside it. */
  file: { path: string | null; onSave: () => Promise<unknown>; onSaveAs: (at: { step: Step; meuble: string }) => Promise<unknown> };
  /** The project's assets as opened: source drawings and conversion records (read again after a record changes). */
  sources: ProjectAsset[];
  readAsset: (sha256: string) => Promise<Uint8Array>;
  /** Someone else has the project open: it is shown, not changed. `onEdit` takes it from them. */
  reader: { by: string; onEdit: () => Promise<void> } | null;
}) {
  const { t, intl } = useI18n();
  /** The material shown alone in the parts list (`materialKey`). */
  const [board, setBoard] = useState<string | null>(null);
  /** The parts-list line whose texture is being chosen. */
  const [texturing, setTexturing] = useState<PartLine | null>(null);
  const latestEdit = useRef<((edit: PieceEdit) => void) | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [menuCabinet, setMenuCabinet] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const nav = useNav();

  // The project's design (every meuble). Its changes are in the project's history, kept until the app quits.
  const book = projectHistory(projectId);
  const [projectDesign, setProjectDesign] = useState<ProjectDesignInput>(() => {
    openScene(book, storedScene);
    return openDesign(book, project.design);
  });
  const designRef = useRef(projectDesign);
  const putDesign = useCallback((next: ProjectDesignInput) => {
    designRef.current = next;
    book.left.set("design", next);
    setProjectDesign(next);
  }, [book]);
  // The selected meuble: the editor, Drawing and Build work on it (a meuble is a version 2 design).
  const [meubleChoice, setMeubleChoice] = useState<string | undefined>(initialMeuble);
  const meubleId = projectDesign.meubles.some((m) => m.id === meubleChoice) ? meubleChoice! : projectDesign.meubles[0]!.id;
  const meubleIdRef = useRef(meubleId);
  meubleIdRef.current = meubleId;
  const meuble = meubleOf(projectDesign, meubleId);
  const multi = projectDesign.meubles.length > 1;
  const design = meubleDesign(projectDesign, meubleId);
  const session = useSession();
  // The step takes the work area: Drawing, Design (the editor), Render (Present mode) or Build (canvas and inspector).
  const [step, setStep] = useState<Step>(() => initialStep ?? (initialTab === "design" ? "design" : session.current().steps[projectId] ?? "design"));
  // Render's scene is kept here between visits of the step.
  const [scene, setScene] = useState(storedScene);
  const [sceneRevision, setSceneRevision] = useState(0);
  const [tab, setTab] = useState<InspectorTab>(() => (initialTab && initialTab !== "design" && (initialTab !== "source" || sources.length > 0) && (initialTab !== "similar" || LIBRARY_UI) && (initialTab !== "checks" || CHECKS_UI) ? initialTab : "parts"));
  // The assets change here when a meuble's conversion record is rewritten (a value confirmed in Design).
  const [assets, setAssets] = useState(sources);
  const source = meubleSource(assets, meuble, !multi);
  const convRecord = useMeubleRecord(assets, meubleId, readAsset);
  // Build shows the selected meuble, or every meuble together (A).
  const [allMeubles, setAllMeubles] = useState(false);
  const showAll = step === "build" && allMeubles && multi;
  const buildDesign = useMemo(() => (showAll ? flattenProject(projectDesign) : design), [showAll, projectDesign, design]);
  // Build's 2D view: the whole unit (null), or one cabinet.
  const [cabinetIndex, setCabinetIndex] = useState<number | null>(null);
  const [view, setView] = useState<"2d" | "3d" | "sheets">(() => session.current().canvasView);
  // Textures and grain on the 2D drawings, the cutting plan and their PDFs: one setting, kept between sessions.
  const [flatTextures, setFlatTextures] = useState(() => session.current().flatTextures);
  useEffect(() => session.update({ flatTextures }), [session, flatTextures]);
  const [flatView, setFlatView] = useState(() => session.current().flatView);
  useEffect(() => session.update({ flatView }), [session, flatView]);
  const nesting = useNesting();
  // Reopened at the next launch: the project's tab, and the canvas view everywhere.
  useEffect(() => session.update({ inspectorTab: tab }), [session, tab]);
  useEffect(() => session.update({ steps: withStep(session.current().steps, projectId, step) }), [session, projectId, step]);
  useEffect(() => session.update({ canvasView: view }), [session, view]);

  // With every unit shown, the pieces are named by their unit: their finishes are those of the units together.
  const finishOf = useFinishOf(buildDesign, profile);
  const result = useMemo(
    () => evaluate(buildDesign, profile, nesting.resolve, projectDesign.cutting),
    // `nesting.version` changes when a cutting plan arrives from the worker.
    [buildDesign, profile, nesting.resolve, nesting.version, projectDesign.cutting], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // While the design is invalid the screen keeps the last valid build, marked as not current.
  const lastValid = useRef<Build | null>(null);
  if (result.build) lastValid.current = result.build;
  const build = result.build ?? lastValid.current;
  const current = result.build !== null;
  // The hardware in Build's 3D view (hinges, runners, clothes rails…), as in Design; the rails and feet of its section.
  const withFittings = step === "build" && (view === "3d" || (view === "2d" && flatView === "side"));
  const fittings = useMemo(() => (withFittings && build ? sceneFittings(build, profile) : undefined), [withFittings, build, profile]);
  // While the cutting plan of the design is computed, the Sheets view keeps the last plan, dimmed.
  const lastPlan = useRef<Build["nesting"]>(null);
  if (build?.nesting) lastPlan.current = build.nesting;
  const planPending = current && !!build && build.nesting === null;
  // Only a project whose every meuble is valid is saved (the selected one is checked by its build).
  const projectValid = useMemo(() => {
    try {
      parseProjectDesign(projectDesign, project.name);
      return true;
    } catch {
      return false;
    }
  }, [projectDesign, project.name]);
  const autosave = useAutosave(projectDesign, current && projectValid, onSaveDesign);
  // Read again from the workspace: shown in place, so the step, the selection and the view stay.
  const shownProject = useRef(project);
  const { accept } = autosave;
  useEffect(() => {
    if (shownProject.current === project) return;
    shownProject.current = project;
    setScene(storedScene);
    setSceneRevision((n) => n + 1);
    setAssets(sources);
    openScene(book, storedScene);
    if (same(designRef.current, project.design)) return;
    accept(project.design);
    putDesign(openDesign(book, project.design));
  }, [project, storedScene, sources, accept, book, putDesign]);
  // Every change goes through here: while someone else has the project, it is refused and says why.
  const readOnly = reader !== null;
  const readerRef = useRef(reader);
  readerRef.current = reader;
  const tw = t.workspace.project;
  const refused = useCallback((): boolean => {
    const r = readerRef.current;
    if (r) toast(tw.readOnly(r.by), { id: "read-only", description: tw.hint });
    return r !== null;
  }, [tw]);
  // The editor works on the parsed design (defaults filled in); while the stored one is invalid, on the last valid one.
  const lastParsed = useRef<Design | null>(null);
  // One parsed design per history step, so undo gives the editor back the very object it had (its selection is keyed by it).
  const parsedSteps = useRef(new WeakMap<object, Design | null>());
  const parsed = useMemo(() => {
    const known = parsedSteps.current.get(design);
    if (known !== undefined) return known;
    let p: Design | null;
    try {
      p = parseDesign(design);
    } catch {
      p = null;
    }
    parsedSteps.current.set(design, p);
    return p;
  }, [design]);
  if (parsed) lastParsed.current = parsed;

  // Save (⌘S) makes the draft count, with the field still being edited; Save as (⇧⌘S) asks where.
  const [saving, setSaving] = useState(false);
  // The notice of a project outside the workspace, folded to a badge until the window closes.
  const [folded, setFolded] = useState(foldedHere.has(projectId));
  if (folded) foldedHere.add(projectId);
  else foldedHere.delete(projectId);
  const unsaved = useUnsaved({ id: projectId, unsaved: draft.unsaved });
  const tf = t.files;
  const fileRef = useRef(file);
  fileRef.current = file;
  const shownRef = useRef({ step, meuble: meubleId });
  shownRef.current = { step, meuble: meubleId };
  const saveFile = useCallback(async (command: FileCommand): Promise<boolean> => {
    if (command === "save" && refused()) return false;
    const block = await settleEdits();
    if (block === "invalid" || block === "failed") {
      toast.error(tf.saving[block]);
      return false;
    }
    setSaving(command === "save");
    try {
      await (command === "saveAs" ? fileRef.current.onSaveAs(shownRef.current) : fileRef.current.onSave());
      return true;
    } catch {
      return false; // the host has said why
    } finally {
      setSaving(false);
    }
  }, [refused, tf]);
  const [discarding, setDiscarding] = useState(false);
  const askDiscard = useCallback(() => setDiscarding(true), []);
  const discard = async (): Promise<boolean> => {
    try {
      await settleEdits(); // nothing of it is written afterwards
      await draft.onDiscard();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
      return false;
    }
  };
  // Leaving with something to save asks first; null while nothing is asked.
  const [leaving, setLeaving] = useState<{ invalid: boolean; answer: (a: LeaveAnswer) => void } | null>(null);
  const leave = async (): Promise<boolean> => {
    if (readerRef.current) return true;
    const invalid = (await settleEdits()) === "invalid";
    if (!invalid && !isUnsaved({ id: projectId, unsaved: draft.unsaved })) return true;
    const answer = await new Promise<LeaveAnswer>((resolve) => setLeaving({ invalid, answer: resolve }));
    setLeaving(null);
    if (answer === "save") return saveFile("save");
    return answer === "discard" && discard();
  };
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => guardLeaving(() => leaveRef.current()), []);
  // ⌘S and ⇧⌘S; not while a dialog is open (a width change, colour or handle picker applies to the design it was opened on).
  const native = platform.files.native;
  const unsavedRef = useRef(unsaved);
  unsavedRef.current = unsaved;
  useShortcuts("screen", [
    { id: "save", keys: KEYMAP.project.save, label: t.keys.a.save, group: "file", run: () => void saveFile("save") },
    { id: "saveAs", keys: KEYMAP.project.saveAs, label: !native ? t.keys.a.download : file.path ? t.keys.a.saveAs : tf.outside.save, group: "file", run: () => void saveFile("saveAs") },
    ...(file.path ? [{ id: "addToWorkspace", keys: [], label: tf.outside.add, group: "file" as const, run: () => nav.addToWorkspace(projectId) }] : []),
    { id: "discard", keys: [], label: t.keys.a.discard, group: "file", when: () => unsavedRef.current && !readerRef.current, run: askDiscard },
  ], t.keys.screens.project);
  // Leaving a step writes the last change first (drawing intake replaces the design; Render reads the stored one).
  const flushRef = useRef(autosave.flush);
  flushRef.current = autosave.flush;
  const goStep = useCallback((next: Step) => {
    void flushRef.current().finally(() => setStep(next));
  }, []);
  const { focus, setFocus } = useWorkLayout();
  // A conversion that adds to or updates this project writes its last change first.
  useConversionFlush(autosave.flush);
  const conversion = useConversion();
  const origin = { projectId, projectName: project.name, meubleId, meubleName: meuble.name };
  const readDrawing = () => void (refused() || conversion.choose(origin));

  // Values to check (DESIGN.md: Values to check in Design): the kept version's unsure values not edited or confirmed.
  const marks = useMemo(() => (convRecord ? toCheck(convRecord, design) : []), [convRecord, design]);
  const markSet = useMemo(() => new Set(marks), [marks]);
  const keepRecord = useCallback(async (meubleId: string, next: ConversionRecord) => {
    try {
      await writeRecord(platform.projects, projectId, meubleId, next);
      setAssets(await platform.projects.listAssets(projectId));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [projectId]);
  const confirmMark = useCallback((path: string) => {
    if (refused()) return;
    if (convRecord) void keepRecord(meubleIdRef.current, withConfirmed(convRecord, [path]));
  }, [convRecord, keepRecord, refused]);
  // An edited unsure value is no longer to check, also after undo: the record is rewritten once the edits settle.
  useEffect(() => {
    if (!convRecord || readOnly) return;
    const unsure = new Set(convRecord.versions.find((v) => v.n === convRecord.kept)?.uncertain ?? []);
    const edited = editedSince(convRecord, design).map((c) => c.path).filter((p) => unsure.has(p));
    if (edited.length === 0) return;
    const id = meubleId;
    const timer = setTimeout(() => void keepRecord(id, withConfirmed(convRecord, edited)), 1200);
    return () => clearTimeout(timer);
  }, [convRecord, design, meubleId, keepRecord, readOnly]);
  const [closedNotices, setClosedNotices] = useState<Record<string, string>>({});
  const closedNoticesRef = useRef(closedNotices);
  const p = KEYMAP.project;
  const a = t.keys.a;
  const stepNames = t.keys.steps;
  useShortcuts("screen", [
    { id: "step.drawing", keys: p.drawing, label: stepNames.drawing, group: "steps", run: () => goStep("drawing") },
    { id: "step.design", keys: p.design, label: stepNames.design, group: "steps", run: () => goStep("design") },
    { id: "step.scene", keys: p.scene, label: stepNames.scene, group: "steps", run: () => goStep("scene") },
    { id: "step.render", keys: p.render, label: stepNames.render, group: "steps", run: () => goStep("render") },
    { id: "step.build", keys: p.build, label: stepNames.build, group: "steps", run: () => goStep("build") },
    ...(LIBRARY_UI ? [{ id: "addToLibrary", keys: [], label: a.addToLibrary, group: "file" as const, run: () => void toLibrary() }] : []),
    { id: "notices.show", keys: [], label: t.project.notices.show, group: "view", when: () => Object.keys(closedNoticesRef.current).length > 0, run: () => setClosedNotices({}) },
    // ⌘W on macOS is File › Close in the native menu (the key map keeps ⌘W for the system), which closes the project.
    { id: "closeProject", keys: [], label: a.closeProject, group: "file", run: () => nav.closeProject() },
    { id: "focus", keys: p.focus, label: focus ? t.keys.focus.leave : a.focus, group: "view", run: () => setFocus(!focus) },
    // Esc leaves focus mode only when nothing in the step wants it (a selection, a drag, a render).
    { id: "leaveFocus", keys: p.leaveFocus, label: a.leaveFocus, group: "view", fallback: true, noPalette: true, when: () => focus, run: () => { leftBy(() => setFocus(true)); setFocus(false); } },
  ], t.keys.screens.project);
  const saveState: SaveState = saving ? "saving" : autosave.status === "invalid" ? "invalid" : unsaved || autosave.status !== "saved" ? "dirty" : "saved";

  // The shell holds back the window's close only while there is something to save.
  const holds = saveState !== "saved" && !readOnly;
  useEffect(() => void platform.closing.setUnsaved(holds).catch(() => {}), [holds]);
  useEffect(() => () => void platform.closing.setUnsaved(false).catch(() => {}), []);

  // Every step has its own history (DESIGN.md: Undo and history); the furniture's changes belong to Design too.
  const stepRef = useRef(step);
  stepRef.current = step;
  const stepView = useStepHistory(book, step);
  const [rendering, setRendering] = useState(false);
  /** Puts values back in the scene: given by the Scene and Render workspace, which holds it while it is shown. */
  const sceneApply = useRef<((values: readonly Value[]) => void) | null>(null);
  // Undo and redo show the meuble they change.
  const travel = useCallback((move: () => Value[]) => {
    if (refused()) return;
    if ((stepRef.current === "scene" || stepRef.current === "render") && !sceneApply.current) return; // still loading
    const values = move();
    const before = designRef.current;
    const design = values.filter((v) => v.path[0] === "design").pop();
    if (design) {
      const after = design.value as ProjectDesignInput;
      putDesign(after);
      const changed = changedMeuble(before, after);
      if (changed) setMeubleChoice(changed);
    }
    const scene = values.filter((v) => v.path[0] !== "design");
    if (scene.length) sceneApply.current?.(scene);
  }, [refused, putDesign]);
  const changeProject = useCallback((next: ProjectDesignInput): Made | null => {
    const before = designRef.current;
    if (same(before, next)) return null;
    putDesign(next);
    const id = book.record(stepRef.current, [{ path: ["design"], before, after: next }]);
    return id === null ? null : madeOf(book, id, () => travel(() => book.undoOne(id)));
  }, [book, putDesign, travel]);
  const change = useCallback((next: DesignInput): Made | null => (refused() ? null : changeProject(withMeubleDesign(designRef.current, meubleIdRef.current, next))), [refused, changeProject]);
  /** How this project's sheets are cut; without choices of its own, it follows the workshop. */
  const setCutting = useCallback((next: CuttingChoice | undefined) => {
    const { cutting: _was, ...rest } = designRef.current;
    if (!refused()) changeProject(next ? { ...rest, cutting: next } : rest);
  }, [refused, changeProject]);
  // The element a line of the history is about, lit in the views while the line is pointed at.
  const [pointed, setPointed] = useState<ChangeTarget | null>(null);

  // Meubles: select (⌥⌘1–9), add, duplicate, rename, delete; each change is one undo step.
  const tm = t.meubles;
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const selectMeuble = useCallback((id: string) => {
    setMeubleChoice(id);
    setCabinetIndex(null);
  }, []);
  const addNewMeuble = () => {
    if (refused()) return;
    const p = designRef.current;
    if (p.meubles.length >= MAX_MEUBLES) return void toast.error(tm.tooMany(MAX_MEUBLES));
    const { project: next, id } = addMeuble(p, templateDesign("bookcase"), tm.selectN(p.meubles.length + 1));
    changeProject(next);
    selectMeuble(id);
    toast.success(tm.added(meubleOf(next, id).name));
  };
  const duplicateSelected = () => {
    if (refused()) return;
    const p = designRef.current;
    if (p.meubles.length >= MAX_MEUBLES) return void toast.error(tm.tooMany(MAX_MEUBLES));
    const r = duplicateMeuble(p, meubleIdRef.current);
    if (!r) return;
    changeProject(r.project);
    selectMeuble(r.id);
    toast.success(tm.added(meubleOf(r.project, r.id).name));
  };
  const askRename = () => void (refused() || setRenaming(true));
  const askDelete = () => {
    if (refused()) return;
    if (designRef.current.meubles.length <= 1) return void toast.error(tm.lastOne);
    setDeleting(true);
  };
  const deleteSelected = () => {
    const p = designRef.current;
    const i = p.meubles.findIndex((m) => m.id === meubleIdRef.current);
    const name = p.meubles[i]?.name ?? "";
    const next = removeMeuble(p, meubleIdRef.current);
    if (!next) return;
    const made = changeProject(next);
    selectMeuble(next.meubles[Math.max(0, i - 1)]!.id);
    if (made) undoToast(made, (o) => toast.success(tm.deleted(name), o), t.history.undo);
  };
  const pk = KEYMAP.project;
  const [pickingMeuble, setPickingMeuble] = useState(false);
  useShortcuts("screen", [
    ...projectDesign.meubles.slice(0, MEUBLE_KEYS.length).map((m, i) => ({
      id: `meuble${i + 1}`, keys: MEUBLE_KEYS[i]!, label: tm.select(m.name), group: "view" as const, run: () => selectMeuble(m.id),
    })),
    { id: "pickMeuble", keys: pk.pickMeuble, label: t.palette.pickMeuble, group: "view", run: () => setPickingMeuble(true) },
    { id: "addMeuble", keys: pk.addMeuble, label: tm.add, group: "add", run: addNewMeuble },
    { id: "duplicateMeuble", keys: pk.duplicateMeuble, label: tm.duplicate, group: "add", run: duplicateSelected },
    { id: "renameMeuble", keys: pk.renameMeuble, label: tm.rename, group: "edit", run: askRename },
    { id: "deleteMeuble", keys: pk.deleteMeuble, label: tm.delete, group: "edit", inFields: false, run: askDelete },
  ], t.keys.screens.project);

  // Build: ⌘\ folds the inspector; 2, 3 and S switch the view; ⌥1–4 the inspector's tabs.
  const inspectorRef = usePanelRef();
  usePanelKeys(t.keys.steps.build, step === "build" ? { ref: inspectorRef, size: 460 } : null);
  const kb = KEYMAP.build;
  // [ and ]: the whole unit, then each cabinet in turn.
  const stepCabinet = (by: number) => {
    const n = build?.cabinets.length ?? 0;
    if (n < 2) return false;
    setCabinetIndex((i) => {
      const at = (i === null ? 0 : i + 1) + by;
      const k = ((at % (n + 1)) + n + 1) % (n + 1);
      return k === 0 ? null : k - 1;
    });
    return true;
  };
  const showTab = (next: InspectorTab) => () => {
    if (inspectorRef.current?.isCollapsed()) inspectorRef.current.expand();
    setTab(next);
  };
  useShortcuts("step", (step === "build" || step === "design") && build ? [
    { id: "flatTextures", keys: kb.flatTextures, label: t.flat.hint, group: "view", run: () => setFlatTextures((v) => !v) },
  ] : null, t.keys.steps[step === "design" ? "design" : "build"]);
  const fillOf = useFlatFills(flatTextures, build?.layout, profile.boards, finishOf, flatView);
  const grainOfLine = useLineGrain(flatTextures, build?.layout, profile.boards, finishOf);
  useShortcuts("step", step === "build" && build ? [
    { id: "view.2d", keys: kb.view2d, label: t.preview3d.twoD, group: "view", run: () => setView("2d") },
    { id: "flatView", keys: kb.flatView, label: t.views2d.cycle, group: "view", run: () => { setView("2d"); setFlatView(nextView(flatView)); } },
    ...FLAT_VIEWS.map((v) => ({ id: `flatView.${v}`, keys: [] as readonly string[], label: t.views2d.go[v], group: "view" as const, run: () => { setView("2d"); setFlatView(v); } })),
    { id: "view.3d", keys: kb.view3d, label: t.preview3d.threeD, group: "view", run: () => setView("3d") },
    { id: "view.sheets", keys: kb.sheets, label: t.sheets.mode, group: "view", run: () => setView("sheets") },
    { id: "tab.parts", keys: kb.parts, label: t.inspector.tabs.parts, group: "view", run: showTab("parts") },
    { id: "tab.hardware", keys: kb.hardware, label: t.inspector.tabs.hardware, group: "view", run: showTab("hardware") },
    ...(CHECKS_UI ? [{ id: "tab.checks", keys: kb.checks, label: t.inspector.tabs.checks, group: "view" as const, run: showTab("checks") }] : []),
    ...(LIBRARY_UI ? [{ id: "tab.similar", keys: kb.similar, label: t.inspector.tabs.similar, group: "view" as const, run: showTab("similar") }] : []),
    ...(source ? [{ id: "tab.source", keys: kb.source, label: t.files.source.tab, group: "view" as const, run: showTab("source") }] : []),
    { id: "cabinet.previous", keys: kb.previousCabinet, label: t.project.previousCabinet, group: "view", when: () => view === "2d", run: () => stepCabinet(-1) },
    { id: "cabinet.next", keys: kb.nextCabinet, label: t.project.nextCabinet, group: "view", when: () => view === "2d", run: () => stepCabinet(1) },
    ...(multi ? [{ id: "allMeubles", keys: kb.allMeubles, label: tm.all, group: "view" as const, run: () => { setAllMeubles((v) => !v); setCabinetIndex(null); } }] : []),
  ] : null, t.keys.steps.build);

  const similarText = useMemo(() => jobText({ title: project.name, customer: project.customer, tags: [], notes: project.notes, design }), [project.name, project.customer, project.notes, design]);
  // No search while the library is out of the interface (nothing would show it).
  const similar = useSimilarJobs({ design: LIBRARY_UI && current ? design : null, text: similarText, profile });

  // The parts list's machining preview: the parts shown and the profile they were derived with.
  // The parts list shows a line's machining only while machining is in the interface.
  const machiningSource = useMemo(() => (MACHINING_UI && build && result.build ? { build, profile } : null), [build, result.build, profile]);
  const boards = useMemo(() => (build ? boardUse(build, profile) : []), [build, profile]);
  const messages = CHECKS_UI && current && build ? build.messages : [];
  const attention = messages.filter((m) => m.level !== "info");
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const flagged = new Set(attention.map((m) => m.partId).filter(Boolean));

  /** Keeps the design as a draft past job, then offers to open it. */
  const toLibrary = async () => {
    try {
      await autosave.flush();
      // A job is one meuble: the selected one, named after the project and the meuble when there are several.
      const name = multi ? tm.ofProject(project.name, meuble.name) : project.name;
      const job = await addProjectToLibrary({ projectId, name, customer: project.customer, design, quote: null, notes: t.library.fromProjectNotes(project.name) });
      toast.success(t.library.addedToLibrary(job.title), { action: { label: t.library.openInLibrary, onClick: () => nav.openLibrary({ kind: "job", id: job.id }) } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };


  // Notices at the bottom right: the build's warnings and, in Design, the values to check. A closed one stays closed
  // while what it says is unchanged (its signature).
  closedNoticesRef.current = closedNotices;
  const closeNotice = (id: string, signature: string) => setClosedNotices((c) => ({ ...c, [id]: signature }));
  const warningSig = `${projectId}:${meubleId}:${current}:${blocking}:${attention.length}`;
  const showWarnings = !!build && (!current || attention.length > 0) && closedNotices.warnings !== warningSig;
  const notices = showWarnings && !focus ? (
    <NoticeStack>
      {showWarnings && (!current ? (
        <Notice onClose={() => closeNotice("warnings", warningSig)}>
          <span className={noticeBody} data-tip={t.editor.incompleteHint}>{t.editor.incomplete}</span>
        </Notice>
      ) : (
        <Notice tone={blocking ? "block" : "warn"} onClose={() => closeNotice("warnings", warningSig)}>
          <button type="button" aria-pressed={flaggedOnly} data-tip={attention.map((m) => messageText(t, m)).join("\n")} className={noticeBody}
            onClick={() => { setFlaggedOnly((v) => !v); setTab("parts"); goStep("build"); }}>
            <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
            {blocking ? t.project.blocking(blocking) : t.project.warnings(attention.length)}
            {flaggedOnly ? t.project.showing : ""}
          </button>
        </Notice>
      ))}
    </NoticeStack>
  ) : null;
  const switcher = (
    <MeubleSwitcher meubles={projectDesign.meubles} selected={meubleId} onSelect={selectMeuble} onAdd={addNewMeuble}
      previewOf={(id) => meublePreview(projectDesign, id, profile)}
      onDuplicate={duplicateSelected} onRename={askRename} onDelete={askDelete} />
  );
  const saveDialogs = (
    <>
      <LeaveDialog name={project.name} open={leaving !== null} invalid={leaving?.invalid ?? false} onAnswer={(a) => leaving?.answer(a)} />
      <DiscardDialog name={project.name} open={discarding} onClose={() => setDiscarding(false)} onDiscard={() => void discard()} />
    </>
  );
  const meubleDialogs = (
    <>
      <RenameMeubleDialog name={meuble.name} open={renaming} onClose={() => setRenaming(false)}
        onRename={(name) => changeProject(renameMeuble(designRef.current, meubleIdRef.current, name))} />
      <DeleteMeubleDialog name={meuble.name} open={deleting} onClose={() => setDeleting(false)} onDelete={deleteSelected} />
      <PickerDialog open={pickingMeuble} onOpenChange={setPickingMeuble} title={t.palette.pickMeuble} placeholder={t.palette.pickMeubleHint}
        current={meubleId} onPick={selectMeuble}
        items={pickingMeuble ? projectDesign.meubles.map((m) => {
          const p = meublePreview(projectDesign, m.id, profile);
          return {
            id: m.id, label: m.name,
            detail: p ? `${p.width} × ${p.height} mm` : undefined,
            picture: p ? <img src={p.src} alt="" className="h-9 w-14 shrink-0 rounded-sm border bg-background object-contain p-0.5" /> : undefined,
          };
        }) : []} />
    </>
  );
  const historyControls = (
    <HistoryControls view={stepView} disabled={readOnly || rendering} scope="screen" context={t.keys.screens.project} hidden={focus}
      labelOf={(e) => labelOf({ t, intl, unitName: (id) => projectDesign.meubles.find((m) => m.id === id)?.name ?? t.history.things.unit }, e)}
      onUndo={() => travel(() => book.undo(step))} onRedo={() => travel(() => book.redo(step))} onGo={(id) => travel(() => book.goTo(step, id))} onPoint={setPointed} />
  );
  const top = (bar: { status?: ReactNode; actions?: ReactNode } = {}) => focus ? <><FocusChrome />{historyControls}{saveDialogs}</> : (
    <><TopBar crumbs={[{ label: project.name }]}
      status={<div className="flex min-w-0 items-center gap-2">{switcher}{bar.status}{meubleDialogs}{saveDialogs}{notices}</div>}
      end={readOnly ? undefined : <SaveButton state={saveState} onSave={() => void saveFile("save")} />}
      center={<StepTabs value={step} onChange={goStep} />}>
      {historyControls}
      {bar.actions}
      {file.path && folded && <OutsideBadge path={file.path} onShow={() => setFolded(false)} />}
      {reader && <ReadOnlyBadge by={reader.by} onEdit={reader.onEdit} />}
      <ProjectFileMenu path={file.path} onSave={() => void saveFile("save")} onSaveAs={() => void saveFile("saveAs")} onAdd={file.path ? () => nav.addToWorkspace(projectId) : undefined} onDiscard={unsaved && !readOnly ? askDiscard : undefined}
        onReadDrawing={readDrawing} onAddToLibrary={LIBRARY_UI ? () => void toLibrary() : undefined} />
      {build && (
        <ExportMenu project={showAll || !multi ? project.name : tm.ofProject(project.name, meuble.name)} build={build} profile={profile} finishOf={finishOf} textures={flatTextures}
          meubles={multi ? () => meubleBuilds(projectDesign, profile) : undefined}
          sheet={{ name: project.name, customer: project.customer, renders: scene.renders, thumbnail: scene.thumbnailRender, readAsset }}
          disabled={current ? null : t.editor.incompleteHint} planReason={t.sheets.optimising} />
      )}
    </TopBar>
    {file.path && !folded && <OutsideBar path={file.path} onAdd={() => nav.addToWorkspace(projectId)} onFold={() => setFolded(true)} />}</>
  );

  if (step === "drawing") {
    return (
      <DrawingStep key={meubleId} origin={origin} design={design} profile={profile} source={source} record={source && convRecord?.source === source.sha256 ? convRecord : null}
        readAsset={readAsset} top={top} refused={refused} flush={() => flushRef.current()} onOpenDesign={() => goStep("design")} />
    );
  }
  if (!build) return <InvalidDesign top={top()} issues={result.issues} />;

  const cabIndex = cabinetIndex === null || build.cabinets.length < 2 ? null : Math.min(cabinetIndex, build.cabinets.length - 1);
  const cab = build.cabinets[cabIndex ?? 0]!;
  // The whole unit's size: the extent of its cabinets as placed.
  const placed = build.layout.cabinets;
  const overall = {
    width: Math.round((Math.max(...placed.map((c) => c.x + c.width)) - Math.min(...placed.map((c) => c.x))) * 10) / 10,
    height: Math.round(Math.max(...placed.map((c) => c.z + c.height)) * 10) / 10,
    depth: Math.round(Math.max(...placed.map((c) => c.y + c.depth)) * 10) / 10,
  };

  const parts = build.parts.filter((p) => (!board || materialKey(p) === board) && (!flaggedOnly || flagged.has(p.id)));
  const partOfSource = hoveredSource ? build.parts.find((p) => p.sources.includes(hoveredSource))?.id ?? null : null;
  const activePart = hoveredPart ?? partOfSource;
  const here = pointed?.kind === "piece" && (showAll || pointed.unit === meubleId) ? pointed : null;
  const highlight = new Set([...(build.parts.find((p) => p.id === activePart)?.sources ?? []), ...(here ? build.parts.flatMap((p) => p.sources.filter((src) => isTarget(here, src))) : [])]);
  const litCabinet = menuCabinet ?? (here && !here.source ? here.cabinet ?? null : null);
  const bandThickness = (id: string) => profile.edgeBands.find((e) => e.id === id)?.thickness;
  const front = profile.boards.find((b) => b.id === cab.frontBoardId)?.color;

  const turnable = (p: PartLine) => canTurn(p, profile.boards.find((b) => b.id === p.boardId)?.kind);
  // With every unit shown the lines add up several designs: a piece is turned in its own unit.
  const turnPart = current && result.build && lastParsed.current && !showAll
    && !readOnly ? (p: PartLine) => change(turnLine(lastParsed.current!, build, profile, p) as DesignInput)
    : undefined;
  const texturable = (p: PartLine) => takesTexture(p, profile);
  const textureLine = turnPart ? (p: PartLine) => setTexturing(p) : undefined;
  latestEdit.current = (edit) => {
    const from = lastParsed.current;
    if (!from || !lastValid.current) return;
    const next = edit(from, lastValid.current);
    if (next !== from) change(next as DesignInput);
  };
  const textureDialog = texturing && turnPart && (
    <PieceTextureDialog design={lastParsed.current!} profile={profile} line={texturing} pieces={piecesOfLine(texturing)}
      onApply={(edit) => latestEdit.current?.(edit)} onClose={() => setTexturing(null)} />
  );

  const partsList = (
    <PartsList parts={parts} total={build.parts.length} boards={profile.boards} messages={messages}
      hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} machining={machiningSource} grainOf={grainOfLine} onTurn={turnPart} canTurn={turnable} onTexture={textureLine} canTexture={texturable} onShow3d={(p) => window.dispatchEvent(new CustomEvent(SHOW_PART_3D_EVENT, { detail: p.sources[0] }))}
      before={<BoardLegend boards={profile.boards} use={boards} selected={board} onSelect={setBoard} />} />
  );

  if (step === "scene" || step === "render") {
    return (
      <Screen top={top()} full>
        <ErrorBoundary fallback={<p className="p-4 text-sm text-foreground" role="status">{t.present.unavailable}</p>}>
          <Suspense fallback={<p className="p-4 text-sm text-muted-foreground" role="status">{t.present.loading}</p>}>
            <PresentWorkspace mode={step} projectId={projectId} projectName={project.name} scene={scene} project={projectDesign} profile={profile}
              selected={meubleId} onSelect={selectMeuble} onEdit={(id) => { selectMeuble(id); goStep("design"); }} onSceneChange={setScene} revision={sceneRevision} readOnly={readOnly}
              book={book} applyRef={sceneApply} onBusy={setRendering} pointed={pointed} />
          </Suspense>
        </ErrorBoundary>
      </Screen>
    );
  }

  if (step === "design" && lastParsed.current) {
    return (
      <Screen top={top()} full>
        <EditorWorkspace design={lastParsed.current} profile={profile} build={build} current={current}
          onChange={(next) => change(next as DesignInput)}
          pointed={pointed?.kind === "piece" && pointed.unit === meubleId ? pointed : null}
          flatTextures={flatTextures} onFlatTextures={setFlatTextures} flatView={flatView} onFlatView={setFlatView}
          parts={partsList} guesses={convRecord ? { paths: markSet, onConfirm: confirmMark } : undefined} />
        {textureDialog}
      </Screen>
    );
  }

  return (
    <Screen top={top()} full>
      <WorkPanels layoutId="build">
        <ResizablePanel id="canvas" minSize={400} className="flex min-h-0 min-w-0 flex-col">
        {/* Canvas ------------------------------------------------------------------------------------------ */}
        <section aria-label={t.project.drawing} className="@container/canvas canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <div className={cn("absolute inset-0", !current && "opacity-50")}>
            {view === "sheets" ? (
              <SheetsView nesting={build.nesting ?? lastPlan.current} parts={build.parts} boards={profile.boards}
                activePart={activePart} onHoverPart={setHoveredPart} pending={planPending} caption={current} textures={flatTextures} onTextures={setFlatTextures}
                controls={<CuttingMenu profile={profile} choice={projectDesign.cutting} onChange={readOnly ? undefined : setCutting} />} />
            ) : view === "3d" ? (
              <ErrorBoundary fallback={<p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>}>
                <Suspense fallback={<p className="absolute inset-x-4 top-16 text-xs text-muted-foreground" role="status">{t.preview3d.loading}</p>}>
                  <Preview3D keys="build" layout={build.layout} cabinets={build.cabinets} boards={profile.boards} finishOf={finishOf} fittings={fittings} activePart={activePart} onHoverPart={setHoveredPart} litCabinet={litCabinet} isSelected={here ? (src) => isTarget(here, src) : undefined} />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <div className="absolute inset-x-3 top-14 bottom-7">
                {flatView !== "front"
                  ? <FlatSection build={build} view={flatView} cabinetId={cabIndex === null ? null : cab.id} boards={profile.boards} fittings={fittings}
                      highlight={(src) => highlight.has(src)} litCabinet={litCabinet} onHoverSource={setHoveredSource} fillOf={fillOf} />
                  : cabIndex === null
                  ? <FurnitureElevation cabinets={build.cabinets} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={(src) => highlight.has(src)} litCabinet={litCabinet} onHoverSource={setHoveredSource} fillOf={fillOf} />
                  : <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource} fillOf={fillOf} />}
              </div>
            )}
          </div>

          <div className="floating absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 p-1">
            <Segmented label={t.preview3d.view} value={view} onChange={setView} className="border-0"
              options={[{ value: "2d", label: t.preview3d.twoD, keys: kb.view2d }, { value: "3d", label: t.preview3d.threeD, keys: kb.view3d }, { value: "sheets", label: t.sheets.mode, keys: kb.sheets }]} />
            {view === "2d" && (
              <ViewSwitch narrow value={flatView} onChange={setFlatView} keys={kb.flatView} className="border-0 dark:bg-transparent" />
            )}
            {multi && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" aria-pressed={allMeubles} aria-keyshortcuts={ariaKeys(kb.allMeubles)}
                    onClick={() => { setAllMeubles((v) => !v); setCabinetIndex(null); }}
                    className={cn("shrink-0 text-muted-foreground", allMeubles && "bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary")}>
                    <Layers />{tm.all}
                  </Button>
                </TooltipTrigger>
                <TooltipContent><TipWithKeys label={tm.allHint} keys={kb.allMeubles} /></TooltipContent>
              </Tooltip>
            )}
            {view === "2d" && build.cabinets.length > 1 && (
              <CabinetSelect cabinets={build.cabinets} value={cabIndex === null ? null : build.cabinets[cabIndex]?.id ?? null} onPoint={setMenuCabinet} keys={kb.nextCabinet} className="border-0 dark:bg-transparent"
                onChange={(id) => setCabinetIndex(id === null ? null : build.cabinets.findIndex((c) => c.id === id))} />
            )}
          </div>

          {view === "2d" && (
            <div className="floating absolute top-3 right-3 p-1">
              <TexturesToggle on={flatTextures} onChange={setFlatTextures} labelClass="hidden @[640px]/canvas:inline" />
            </div>
          )}

          {(view === "2d" || !current) && (
            <p className={cn("absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs", current ? "text-muted-foreground" : "font-medium text-foreground")}>
              {!current ? t.editor.lastValid : flatCaption(t, view === "2d" ? flatView : "front", build, cabIndex === null ? null : cab.id, t.project.elevationCaption)}
            </p>
          )}
          {view === "3d" && current && (
            <p className="absolute right-4 bottom-4 hidden truncate text-2xs text-muted-foreground @[600px]/canvas:block">{t.preview3d.caption}</p>
          )}
        </section>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="inspector" panelRef={inspectorRef} defaultSize={460} minSize={380} maxSize={760} collapsible collapsedSize={0} className="flex min-h-0 flex-col">

        {/* Inspector ---------------------------------------------------------------------------------------- */}
        <aside aria-label={t.inspector.label} className="@container flex min-h-0 flex-1 flex-col overflow-hidden bg-card">
          <div className="flex items-start gap-4 px-6 pt-5 pb-4 short:pt-3 short:pb-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl leading-tight font-semibold short:text-lg" data-tip-cut={project.name}>{project.name}</h2>
              {multi && <p className="mt-0.5 truncate text-sm font-medium" data-tip-cut={showAll ? tm.all : meuble.name}>{showAll ? tm.count(projectDesign.meubles.length) : meuble.name}</p>}
              {project.customer && <p className="mt-1 truncate text-xs text-muted-foreground">{project.customer}</p>}
              <p className="truncate text-xs text-muted-foreground">
                {cabIndex === null
                  ? <>{overall.width} × {overall.height} × {overall.depth} mm{build.cabinets.length > 1 ? ` · ${t.project.cabinets(build.cabinets.length)}` : ` · ${t.project.columns(cab.columns.length)}`}</>
                  : <>{cab.name ? `${cab.name} · ` : ""}{cab.width} × {cab.height} × {cab.depth} mm · {t.project.columns(cab.columns.length)}</>}
              </p>
            </div>
            <Chip color={front} size="header" />
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as InspectorTab)} className="min-h-0 flex-1 gap-0">
            <TabsList variant="line" className="h-11! w-full shrink-0 justify-start gap-0 border-b px-2 py-0 short:h-10! @[440px]:gap-1 @[440px]:px-4">
              <TabTrigger value="parts" keys={kb.parts} label={t.inspector.tabs.parts} count={build.parts.length} />
              <TabTrigger value="hardware" keys={kb.hardware} label={t.inspector.tabs.hardware} count={build.hardware.reduce((n, l) => n + l.quantity, 0) || undefined} />
              {CHECKS_UI && <TabTrigger value="checks" keys={kb.checks} label={t.inspector.tabs.checks} count={messages.length}
                tone={blocking ? "block" : attention.length ? "warn" : undefined} />}
              {LIBRARY_UI && <TabTrigger value="similar" keys={kb.similar} label={t.inspector.tabs.similar} count={similar.ranked?.length} icon={<LibraryBig />} />}
              {source && <TabTrigger value="source" keys={kb.source} label={t.files.source.tab} icon={<FileImage />} />}
            </TabsList>

            <TabsContent value="parts" className="flex min-h-0 flex-col">
              <div className={cn("flex min-h-0 flex-1 flex-col", !current && "opacity-50")}>
                {/* The legend and the flagged parts scroll with the table, so a short window gives the rows the room. */}
                <PartsList parts={parts} total={build.parts.length} boards={profile.boards} messages={messages}
                  hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} machining={machiningSource} grainOf={grainOfLine} onTurn={turnPart} canTurn={turnable} onTexture={textureLine} canTexture={texturable} onShow3d={(p) => { setView("3d"); setHoveredPart(p.id); }}
                  before={<>
                    <BoardLegend boards={profile.boards} use={boards} selected={board} onSelect={setBoard} />
                    {flaggedOnly && <MessageList t={t} messages={attention} parts={build.parts} onHover={setHoveredPart} compact />}
                  </>} />
              </div>
            </TabsContent>

            <TabsContent value="hardware" className={cn("min-h-0 overflow-auto", !current && "opacity-50")}>
              <HardwareSummary build={build} design={design} profile={profile} cabinetId={cabIndex === null ? null : cab.id} />
            </TabsContent>

            {CHECKS_UI && <TabsContent value="checks" className="min-h-0 overflow-auto">
              {!current ? (
                <p className="px-6 py-4 text-xs font-medium text-foreground">{t.editor.incompleteHint}</p>
              ) : messages.length === 0 ? (
                <p className="px-6 py-4 text-xs text-muted-foreground">{t.inspector.noChecks}</p>
              ) : (
                <MessageList t={t} messages={messages} parts={build.parts} onHover={setHoveredPart} />
              )}
            </TabsContent>}

            {source && (
              <TabsContent value="source" className="flex min-h-0 flex-col">
                <SourceView asset={source} read={readAsset} />
              </TabsContent>
            )}

            {LIBRARY_UI && (
              <TabsContent value="similar" className="min-h-0 overflow-auto px-6 py-4">
                <SimilarList ranked={similar.ranked} loading={similar.loading} model={similar.model} design={current ? design : null} prices={false} />
              </TabsContent>
            )}
          </Tabs>

          <BuildSummary build={build} use={boards} current={current} pending={planPending} profile={profile} />
        </aside>
        </ResizablePanel>
      </WorkPanels>
      {textureDialog}
    </Screen>
  );
}

/**
 * Foot of the inspector: what the design takes to build (pieces, sheets, edge banding) and the engine version, in one
 * quiet line, live while the design is edited.
 */
function BuildSummary({ build, use, current, pending, profile }: {
  build: Build;
  use: ReturnType<typeof boardUse>;
  current: boolean;
  /** The cutting plan is being computed: sheets are the area estimate. */
  pending: boolean;
  profile: CompanyProfile;
}) {
  const { t, intl } = useI18n();
  const pieces = build.parts.reduce((n, p) => n + p.quantity, 0);
  const sheets = use.reduce((n, u) => n + u.sheets, 0);
  const metres = edgeUse(build.parts, profile).reduce((n, e) => n + e.metres, 0);
  const figures = [
    t.sheets.pieces(pieces),
    `${pending ? "≈ " : ""}${t.boards.sheets(sheets)}`,
    ...(metres > 0 ? [t.project.edging(mm(Math.round(metres * 10) / 10, intl))] : []),
  ];
  return (
    <footer aria-label={t.project.build} className={cn("flex min-w-0 items-baseline gap-3 border-t px-6 py-3.5 short:py-2.5", !current && "opacity-50")}>
      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground tabular-nums" data-tip={pending ? t.sheets.estimate : undefined}>
        {figures.join(" · ")}
      </p>
      <p className="hidden shrink-0 text-2xs text-faint @[400px]:block">{t.project.engine(build.engineVersion)}</p>
    </footer>
  );
}

function TabTrigger({ value, label, count, tone, icon, keys }: {
  value: InspectorTab;
  label: string;
  count?: number | undefined;
  tone?: "warn" | "block" | undefined;
  /** Shown instead of the label while the inspector is narrow (the label stays for screen readers and the tooltip). */
  icon?: ReactNode;
  /** The tab's shortcut, with its name in a tooltip. */
  keys: Keys;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <TabsTrigger value={value} aria-keyshortcuts={ariaKeys(keys)} className="h-full min-w-0 flex-[0_1_auto] gap-1 px-1 text-xs after:bottom-[-1px]! @[440px]:gap-1.5 @[440px]:px-1.5 @[500px]:px-2">
          {icon && <span aria-hidden="true" className="@[500px]:hidden">{icon}</span>}
          {/* Shrinks with an ellipsis rather than pushing the last tab out of a narrow inspector with long labels. */}
          <span className={cn("min-w-0 truncate", icon && "sr-only @[500px]:not-sr-only")}>{label}</span>
          {count !== undefined && count > 0 && (
            <Badge variant={tone ?? "count"} className={cn("min-w-5 px-1.5 text-2xs leading-5 tabular-nums", tone && "py-0", icon && "hidden @[500px]:inline-flex")}>{count}</Badge>
          )}
        </TabsTrigger>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}

/** Engine messages, worst first; pointing at one that names a part lights that part in the drawing. */
function MessageList({ t, messages, parts, onHover, compact = false }: {
  t: Messages;
  messages: EngineMessage[];
  parts: Build["parts"];
  onHover: (partId: string | null) => void;
  compact?: boolean;
}) {
  const rank = { blocking: 0, warning: 1, info: 2 } as const;
  const sorted = [...messages].sort((a, b) => rank[a.level] - rank[b.level]);
  return (
    <ul className={cn("grid", compact ? "gap-1 border-b border-border-soft px-6 py-3 text-xs" : "gap-1 px-4 py-3")} aria-label={t.project.checks}>
      {sorted.map((m, i) => {
        const part = m.partId ? parts.find((p) => p.id === m.partId) : undefined;
        const tone = m.level === "blocking" ? "text-block-foreground" : m.level === "warning" ? "text-warn-foreground" : "text-muted-foreground";
        if (compact) {
          return (
            <li key={i} className={tone}>
              {part && <span className="font-semibold">{part.id} {t.role[part.role]} · </span>}{messageText(t, m)}
            </li>
          );
        }
        return (
          <li key={i} tabIndex={part ? 0 : undefined}
            onMouseEnter={() => part && onHover(part.id)} onMouseLeave={() => onHover(null)}
            onFocus={() => part && onHover(part.id)} onBlur={() => onHover(null)}
            className="grid gap-1 rounded-lg px-2 py-2.5 outline-offset-[-2px] hover:bg-accent">
            <span className="flex items-center gap-2">
              <Badge variant={m.level === "blocking" ? "block" : m.level === "warning" ? "warn" : "count"} className="px-2 py-0 text-2xs leading-5">
                {m.level === "info" ? t.inspector.info : t.flag[m.code]}
              </Badge>
              <span className="truncate text-sm font-semibold">{part ? `${part.id} ${t.role[part.role]}` : m.cabinetId}</span>
            </span>
            <span className={cn("text-sm", m.level === "info" ? "text-muted-foreground" : "text-foreground")}>{messageText(t, m)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** A stored design the engine rejects and no valid result to show: the issues, and the way back. */
function InvalidDesign({ top, issues }: { top: ReactNode; issues: InputIssue[] }) {
  const { t } = useI18n();
  return (
    <Screen top={top}>
      <section className="panel max-w-3xl px-6 py-5">
        <p className="leading-relaxed text-foreground" role="alert">{t.editor.noDesign}</p>
        <ul className="mt-2 grid gap-0.5 text-xs text-muted-foreground">
          {issues.map((i, k) => <li key={k}>{i.path} · {issueText(t, i)}</li>)}
        </ul>
      </section>
    </Screen>
  );
}

/** The meuble an undo or redo step changed (added, restored or edited), when it is still in the project. */
function changedMeuble(before: ProjectDesignInput, after: ProjectDesignInput): string | null {
  const old = new Map(before.meubles.map((m) => [m.id, m]));
  return after.meubles.find((m) => old.get(m.id) !== m)?.id ?? null;
}

/** Every meuble's build with its name (the client sheet's sections); a meuble the engine rejects is left out. */
function meubleBuilds(project: ProjectDesignInput, profile: CompanyProfile): { name: string; build: Build; finishOf: FinishOf }[] {
  return project.meubles.flatMap((m) => {
    const design = meubleDesign(project, m.id);
    const r = evaluate(design, profile, false);
    return r.build ? [{ name: m.name, build: r.build, finishOf: finishOfDesign(design, profile) }] : [];
  });
}

/** The selected meuble's conversion record, read from its asset (null: none, or one this version does not read). */
function useMeubleRecord(assets: readonly ProjectAsset[], meubleId: string, readAsset: (sha256: string) => Promise<Uint8Array>): ConversionRecord | null {
  const asset = recordAsset(assets, meubleId);
  const sha = asset?.sha256 ?? null;
  const [loaded, setLoaded] = useState<{ sha: string; record: ConversionRecord | null } | null>(null);
  useEffect(() => {
    if (!sha) return;
    let live = true;
    readAsset(sha).then((bytes) => live && setLoaded({ sha, record: parseRecord(bytes) }), () => live && setLoaded({ sha, record: null }));
    return () => { live = false; };
  }, [sha, readAsset]);
  return sha && loaded?.sha === sha ? loaded.record : null;
}
