import { boardUse, edgeUse, parseDesign, type Build, type CompanyProfile, type Design, type DesignInput, type EngineMessage, type InputIssue } from "@timbr/engine";
import { Aperture, FileImage, FileScan, LibraryBig, PencilRuler } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { BoardLegend } from "../components/BoardLegend";
import { Chip } from "../components/Chip";
import type { SaveStatus } from "../components/DesignEditor";
import { EditorWorkspace } from "../components/editor/EditorWorkspace";
import { Elevation } from "../components/Elevation";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ExportMenu } from "../components/ExportMenu";
import { Segmented } from "../components/Field";
import { PartsList } from "../components/PartsList";
import { ProjectFileMenu, type FileSaveState } from "../components/ProjectFileMenu";
import { SourceView } from "../components/SourceView";
import { FILE_EVENT, type FileCommand } from "../lib/project-files";
import { SheetsView } from "../components/SheetsView";
import { SimilarList } from "../components/SimilarJobs";
import { useSimilarJobs } from "../lib/library/use-similar-jobs";
import { IconButton, Screen, TopBar, type Crumb } from "../components/shell/TopBar";
import { evaluate } from "../lib/evaluate";
import { jobText } from "../lib/library/job-text";
import { addProjectToLibrary } from "../lib/library/service";
import { mm } from "../lib/format";
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from "../lib/history";
import { useI18n, type Messages } from "../i18n";
import { issueText, messageText } from "../lib/labels";
import { useNav, type InspectorTab } from "../lib/nav";
import { useNesting } from "../lib/nesting";
import type { ProjectAsset, ProjectInput } from "../lib/projects";
import type { Scene } from "@timbr/project-file";
import { useSession } from "../lib/session";

/** three.js is large: the 3D view is its own chunk, loaded the first time 3D is chosen. */
const Preview3D = lazy(() => import("../components/Preview3D"));
/** Present mode: three.js WebGPU, the path tracer and the room assets load only when it opens. */
const PresentWorkspace = lazy(() => import("../components/present/PresentWorkspace"));

const SAVE_DELAY_MS = 700;

/**
 * Saves valid designs a short time after the last change, and at once on `flush` (before leaving for intake or the
 * library) and when the screen
 * closes. Invalid designs are never saved: the stored design stays the last valid one.
 */
function useAutosave(design: DesignInput, valid: boolean, save: ((d: DesignInput) => Promise<unknown>) | undefined) {
  const [status, setStatus] = useState<Exclude<SaveStatus, "invalid">>("saved");
  const stored = useRef(design);
  const pending = useRef<DesignInput | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const d = pending.current;
    if (!d || !saveRef.current) return;
    pending.current = null;
    setStatus("saving");
    try {
      await saveRef.current(d);
      stored.current = d;
      setStatus(pending.current ? "pending" : "saved");
    } catch (e) {
      setStatus({ error: e instanceof Error ? e.message : String(e) });
    }
  }, []);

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

  return { status: (valid ? status : "invalid") as SaveStatus, flush };
}

/**
 * The project screen (DESIGN.md: Project screen): a top bar, the drawing canvas with floating controls, and the
 * inspector with the project summary, tabs (Parts, Design, Checks, Similar) and a line of build figures. The engine's
 * build of the design (parts, layout, cutting plan) is shown live; no cost and no price (pricing is out of the
 * interface for now).
 */
export function ProjectScreen({ project, projectId, profile, crumbs, onSaveDesign, onReadDrawing, initialTab, file, sources, readAsset, scene: storedScene }: {
  project: ProjectInput;
  /** The presentation scene stored with the project (room, light, camera, renders). */
  scene: Scene;
  /** Stored id of the project: past jobs added to the library point back to it. */
  projectId: string;
  profile: CompanyProfile;
  /** Breadcrumb before the project's own name. */
  crumbs: Crumb[];
  /** Stores the design of the project (autosave of the editor). */
  onSaveDesign: (design: DesignInput) => Promise<unknown>;
  /** Opens drawing intake for this project. */
  onReadDrawing: () => void;
  initialTab?: InspectorTab | undefined;
  /** The project file: its path (null: not saved as a file), Save and Save as. */
  file: { path: string | null; onSave: () => Promise<unknown>; onSaveAs: () => Promise<unknown> };
  /** Source drawings kept by intake (the first is shown in the Source tab). */
  sources: ProjectAsset[];
  readAsset: (sha256: string) => Promise<Uint8Array>;
}) {
  const { t } = useI18n();
  const [board, setBoard] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const nav = useNav();

  // The design being edited, with its undo history.
  const [history, setHistory] = useState<History<DesignInput>>(() => initHistory(project.design));
  const design = history.present;
  const session = useSession();
  // "design" is the editing mode (the editor workspace takes the screen); the inspector keeps its other tabs.
  const [editing, setEditing] = useState(initialTab === "design");
  // Present mode takes the screen like the editor; its scene is kept here between openings.
  const [presenting, setPresenting] = useState(false);
  const [scene, setScene] = useState(storedScene);
  const [tab, setTab] = useState<InspectorTab>(() => (initialTab && initialTab !== "design" && (initialTab !== "source" || sources.length > 0) ? initialTab : "parts"));
  const source = sources.find((a) => a.role === "source") ?? null;
  const [cabinetIndex, setCabinetIndex] = useState(0);
  const [view, setView] = useState<"2d" | "3d" | "sheets">(() => session.current().canvasView);
  const nesting = useNesting();
  // Reopened at the next launch: the project's tab, and the canvas view everywhere.
  useEffect(() => session.update({ inspectorTab: editing ? "design" : tab }), [session, tab, editing]);
  useEffect(() => session.update({ canvasView: view }), [session, view]);

  const result = useMemo(
    () => evaluate(design, profile, nesting.resolve),
    // `nesting.version` changes when a cutting plan arrives from the worker.
    [design, profile, nesting.resolve, nesting.version], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // While the design is invalid the screen keeps the last valid build, marked as not current.
  const lastValid = useRef<Build | null>(null);
  if (result.build) lastValid.current = result.build;
  const build = result.build ?? lastValid.current;
  const current = result.build !== null;
  // While the cutting plan of the design is computed, the Sheets view keeps the last plan, dimmed.
  const lastPlan = useRef<Build["nesting"]>(null);
  if (build?.nesting) lastPlan.current = build.nesting;
  const planPending = current && !!build && build.nesting === null;
  const autosave = useAutosave(design, current, onSaveDesign);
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

  // Save (⌘S) writes the last change at once; Save as (⇧⌘S) asks where. Autosave writes the file after every change.
  const [manual, setManual] = useState<FileSaveState>("saved");
  const fileRef = useRef(file);
  fileRef.current = file;
  const saveFile = useCallback(async (command: FileCommand) => {
    setManual("saving");
    try {
      await autosave.flush();
      await (command === "saveAs" ? fileRef.current.onSaveAs() : fileRef.current.onSave());
      setManual("saved");
    } catch (e) {
      setManual({ error: e instanceof Error ? e.message : String(e) });
    }
  }, [autosave.flush]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      // A dialog (width change, colour or handle picker) applies to the design it was opened on.
      if (document.querySelector("[role=dialog]")) return;
      void saveFile(e.shiftKey ? "saveAs" : "save");
    };
    const onCommand = (e: Event) => void saveFile((e as CustomEvent<FileCommand>).detail);
    window.addEventListener("keydown", onKey);
    window.addEventListener(FILE_EVENT, onCommand);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(FILE_EVENT, onCommand);
    };
  }, [saveFile]);
  const auto = autosave.status;
  const fileState: FileSaveState = typeof manual === "object" ? manual
    : typeof auto === "object" ? auto
    : manual === "saving" || auto === "saving" || auto === "pending" ? "saving" : "saved";

  const change = useCallback((next: DesignInput, key: string | null) => setHistory((h) => record(h, next, key, Date.now())), []);
  const doUndo = useCallback(() => setHistory(undo), []);
  const doRedo = useCallback(() => setHistory(redo), []);

  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) outside text fields, which keep their own undo.
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      // A dialog (width change, colour or handle picker) applies to the design it was opened on.
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) doUndo();
      else if ((k === "z" && e.shiftKey) || k === "y") doRedo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, doUndo, doRedo]);

  const similarText = useMemo(() => jobText({ title: project.name, customer: project.customer, tags: [], notes: project.notes, design }), [project.name, project.customer, project.notes, design]);
  const similar = useSimilarJobs({ design: current ? design : null, text: similarText, profile });

  // The parts list's machining preview: the parts shown and the profile they were derived with.
  const machiningSource = useMemo(() => (build && result.build ? { build, profile } : null), [build, result.build, profile]);
  const boards = useMemo(() => (build ? boardUse(build, profile) : []), [build, profile]);
  if (!build) return <InvalidDesign crumbs={crumbs} name={project.name} issues={result.issues} />;

  const cabIndex = Math.min(cabinetIndex, build.cabinets.length - 1);
  const cab = build.cabinets[cabIndex]!;
  const messages = current ? build.messages : [];
  const attention = messages.filter((m) => m.level !== "info");
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const flagged = new Set(attention.map((m) => m.partId).filter(Boolean));

  const parts = build.parts.filter((p) => (!board || p.boardId === board) && (!flaggedOnly || flagged.has(p.id)));
  const partOfSource = hoveredSource ? build.parts.find((p) => p.sources.includes(hoveredSource))?.id ?? null : null;
  const activePart = hoveredPart ?? partOfSource;
  const highlight = new Set(build.parts.find((p) => p.id === activePart)?.sources ?? []);
  const bandThickness = (id: string) => profile.edgeBands.find((e) => e.id === id)?.thickness;
  const front = profile.boards.find((b) => b.id === cab.frontBoardId)?.color;

  /** Keeps the design as a draft past job, then offers to open it. */
  const toLibrary = async () => {
    try {
      await autosave.flush();
      const job = await addProjectToLibrary({ projectId, name: project.name, customer: project.customer, design, quote: null, notes: t.library.fromProjectNotes(project.name) });
      toast.success(t.library.addedToLibrary(job.title), { action: { label: t.library.openInLibrary, onClick: () => nav.openLibrary({ kind: "job", id: job.id }) } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const status = !current ? (
    <Badge variant="outline" className="shrink-0" title={t.editor.incompleteHint}>{t.editor.incomplete}</Badge>
  ) : attention.length > 0 ? (
    <Badge asChild variant={blocking ? "block" : "warn"} className={cn("shrink-0 cursor-pointer", flaggedOnly && "ring-2 ring-current/40")}>
      <button type="button" aria-pressed={flaggedOnly} title={attention.map((m) => messageText(t, m)).join("\n")}
        onClick={() => { setFlaggedOnly((v) => !v); setTab("parts"); }}>
        {blocking ? t.project.blocking(blocking) : t.project.warnings(attention.length)}
        {flaggedOnly ? t.project.showing : ""}
      </button>
    </Badge>
  ) : (
    <Badge variant="outline" className="shrink-0 text-muted-foreground">{t.project.noWarnings}</Badge>
  );

  const top = (
    <TopBar crumbs={[...crumbs, { label: project.name }]} status={status}>
      <ProjectFileMenu path={file.path} state={fileState} onSave={() => void saveFile("save")} onSaveAs={() => void saveFile("saveAs")} />
      <IconButton label={t.project.readDrawing} hint={t.project.readDrawingHint}
        onClick={async () => { await autosave.flush(); onReadDrawing(); }}>
        <FileScan />
      </IconButton>
      <IconButton label={t.library.addToLibrary} hint={t.library.addToLibraryHint} onClick={() => void toLibrary()}>
        <LibraryBig />
      </IconButton>
      <IconButton label={t.present.open} hint={t.present.openHint} aria-pressed={presenting}
        onClick={async () => { await autosave.flush(); setEditing(false); setPresenting((v) => !v); }}
        className={cn(presenting && "bg-primary-soft text-primary-ink hover:bg-primary-soft hover:text-primary-ink")}>
        <Aperture />
      </IconButton>
      <IconButton label={t.editor.edit} aria-pressed={editing} onClick={() => { setPresenting(false); setEditing((e) => !e); }}
        className={cn(editing && "bg-primary-soft text-primary-ink hover:bg-primary-soft hover:text-primary-ink")}>
        <PencilRuler />
      </IconButton>
      <ExportMenu project={project.name} build={build} profile={profile}
        sheet={{ customer: project.customer, renders: scene.renders, thumbnail: scene.thumbnailRender, readAsset }}
        disabled={current ? null : t.editor.incompleteHint} planReason={t.sheets.optimising} />
    </TopBar>
  );

  const partsList = (
    <PartsList parts={parts} total={build.parts.length} boards={profile.boards} messages={messages}
      hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} machining={machiningSource}
      before={<BoardLegend boards={profile.boards} use={boards} selected={board} onSelect={setBoard} />} />
  );

  if (presenting) {
    return (
      <Screen top={top}>
        <ErrorBoundary fallback={<p className="p-4 text-sm text-foreground" role="status">{t.present.unavailable}</p>}>
          <Suspense fallback={<p className="p-4 text-sm text-muted-foreground" role="status">{t.present.loading}</p>}>
            <PresentWorkspace projectId={projectId} projectName={project.name} scene={scene} build={build} profile={profile}
              onClose={() => setPresenting(false)} onSceneChange={setScene} />
          </Suspense>
        </ErrorBoundary>
      </Screen>
    );
  }

  if (editing && lastParsed.current) {
    return (
      <Screen top={top}>
        <EditorWorkspace design={lastParsed.current} profile={profile} build={build} current={current}
          onChange={(next) => change(next as DesignInput, null)} onClose={() => setEditing(false)}
          undo={{ canUndo: canUndo(history), canRedo: canRedo(history), onUndo: doUndo, onRedo: doRedo }}
          parts={partsList} />
      </Screen>
    );
  }

  return (
    <Screen top={top}>
      <div className="flex min-h-0 min-w-0 flex-1 gap-3">
        {/* Canvas ------------------------------------------------------------------------------------------ */}
        <section aria-label={t.project.drawing} className="@container/canvas canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border">
          <div className={cn("absolute inset-0", !current && "opacity-50")}>
            {view === "sheets" ? (
              <SheetsView nesting={build.nesting ?? lastPlan.current} parts={build.parts} boards={profile.boards}
                activePart={activePart} onHoverPart={setHoveredPart} pending={planPending} caption={current} />
            ) : view === "3d" ? (
              <ErrorBoundary fallback={<p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>}>
                <Suspense fallback={<p className="absolute inset-x-4 top-16 text-xs text-muted-foreground" role="status">{t.preview3d.loading}</p>}>
                  <Preview3D layout={build.layout} cabinets={build.cabinets} boards={profile.boards} activePart={activePart} onHoverPart={setHoveredPart} />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <div className="absolute inset-x-3 top-14 bottom-7">
                <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource} />
              </div>
            )}
          </div>

          <div className="floating absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 p-1">
            <Segmented label={t.preview3d.view} value={view} onChange={setView} className="border-0"
              options={[{ value: "2d", label: t.preview3d.twoD }, { value: "3d", label: t.preview3d.threeD }, { value: "sheets", label: t.sheets.mode }]} />
            {view === "2d" && build.cabinets.length > 1 && (
              <Select value={String(cabIndex)} onValueChange={(v) => setCabinetIndex(Number(v))}>
                <SelectTrigger size="sm" aria-label={t.editor.cabinet} className="min-w-0 border-0 shadow-none dark:bg-transparent"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {build.cabinets.map((c, k) => <SelectItem key={c.id} value={String(k)}>{t.editor.cabinetOption(k + 1, c.name || c.id)}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>

          {(view === "2d" || !current) && (
            <p className={cn("absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs", current ? "text-muted-foreground" : "font-medium text-foreground")}>
              {!current ? t.editor.lastValid : t.project.elevationCaption}
            </p>
          )}
          {view === "3d" && current && (
            <p className="absolute right-4 bottom-4 hidden truncate text-2xs text-muted-foreground @[600px]/canvas:block">{t.preview3d.caption}</p>
          )}
        </section>

        {/* Inspector ---------------------------------------------------------------------------------------- */}
        <aside aria-label={t.inspector.label} className="panel @container flex min-h-0 w-[clamp(380px,36vw,560px)] shrink-0 flex-col overflow-hidden">
          <div className="flex items-start gap-4 px-6 pt-5 pb-4 short:pt-3 short:pb-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl leading-tight font-semibold short:text-lg" title={project.name}>{project.name}</h2>
              {project.customer && <p className="mt-1 truncate text-xs text-muted-foreground">{project.customer}</p>}
              <p className="truncate text-xs text-muted-foreground">
                {cab.width} × {cab.height} × {cab.depth} mm · {t.project.columns(cab.columns.length)}
              </p>
            </div>
            <Chip color={front} size="header" />
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as InspectorTab)} className="min-h-0 flex-1 gap-0">
            <TabsList variant="line" className="h-11! w-full shrink-0 justify-start gap-0 border-b px-2 py-0 short:h-10! @[440px]:gap-1 @[440px]:px-4">
              <TabTrigger value="parts" label={t.inspector.tabs.parts} count={build.parts.length} />
              <TabTrigger value="checks" label={t.inspector.tabs.checks} count={messages.length}
                tone={blocking ? "block" : attention.length ? "warn" : undefined} />
              <TabTrigger value="similar" label={t.inspector.tabs.similar} count={similar.ranked?.length} icon={<LibraryBig />} />
              {source && <TabTrigger value="source" label={t.files.source.tab} icon={<FileImage />} />}
            </TabsList>

            <TabsContent value="parts" className="flex min-h-0 flex-col">
              <div className={cn("flex min-h-0 flex-1 flex-col", !current && "opacity-50")}>
                {/* The legend and the flagged parts scroll with the table, so a short window gives the rows the room. */}
                <PartsList parts={parts} total={build.parts.length} boards={profile.boards} messages={messages}
                  hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} machining={machiningSource}
                  before={<>
                    <BoardLegend boards={profile.boards} use={boards} selected={board} onSelect={setBoard} />
                    {flaggedOnly && <MessageList t={t} messages={attention} parts={build.parts} onHover={setHoveredPart} compact />}
                  </>} />
              </div>
            </TabsContent>

            <TabsContent value="checks" className="min-h-0 overflow-auto">
              {!current ? (
                <p className="px-6 py-4 text-xs font-medium text-foreground">{t.editor.incompleteHint}</p>
              ) : messages.length === 0 ? (
                <p className="px-6 py-4 text-xs text-muted-foreground">{t.inspector.noChecks}</p>
              ) : (
                <MessageList t={t} messages={messages} parts={build.parts} onHover={setHoveredPart} />
              )}
            </TabsContent>

            {source && (
              <TabsContent value="source" className="flex min-h-0 flex-col">
                <SourceView asset={source} read={readAsset} />
              </TabsContent>
            )}

            <TabsContent value="similar" className="min-h-0 overflow-auto px-6 py-4">
              <SimilarList ranked={similar.ranked} loading={similar.loading} model={similar.model} design={current ? design : null} prices={false} />
            </TabsContent>
          </Tabs>

          <BuildSummary build={build} use={boards} current={current} pending={planPending} profile={profile} />
        </aside>
      </div>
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
      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground tabular-nums" title={pending ? t.sheets.estimate : undefined}>
        {figures.join(" · ")}
      </p>
      <p className="hidden shrink-0 text-2xs text-faint @[400px]:block">{t.project.engine(build.engineVersion)}</p>
    </footer>
  );
}

function TabTrigger({ value, label, count, tone, icon }: {
  value: InspectorTab;
  label: string;
  count?: number | undefined;
  tone?: "warn" | "block" | undefined;
  /** Shown instead of the label while the inspector is narrow (the label stays for screen readers and the tooltip). */
  icon?: ReactNode;
}) {
  return (
    <TabsTrigger value={value} title={icon ? label : undefined} className="h-full min-w-0 flex-[0_1_auto] gap-1 px-1 text-xs after:bottom-[-1px]! @[440px]:gap-1.5 @[440px]:px-1.5 @[500px]:px-2">
      {icon && <span aria-hidden="true" className="@[500px]:hidden">{icon}</span>}
      {/* Shrinks with an ellipsis rather than pushing the last tab out of a narrow inspector with long labels. */}
      <span className={cn("min-w-0 truncate", icon && "sr-only @[500px]:not-sr-only")}>{label}</span>
      {count !== undefined && count > 0 && (
        <Badge variant={tone ?? "count"} className={cn("min-w-5 px-1.5 text-2xs leading-5 tabular-nums", tone && "py-0", icon && "hidden @[500px]:inline-flex")}>{count}</Badge>
      )}
    </TabsTrigger>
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
function InvalidDesign({ crumbs, name, issues }: { crumbs: Crumb[]; name: string; issues: InputIssue[] }) {
  const { t } = useI18n();
  return (
    <Screen top={<TopBar crumbs={[...crumbs, { label: name }]} />}>
      <section className="panel max-w-3xl px-6 py-5">
        <p className="leading-relaxed text-foreground" role="alert">{t.editor.noDesign}</p>
        <ul className="mt-2 grid gap-0.5 text-xs text-muted-foreground">
          {issues.map((i, k) => <li key={k}>{i.path} · {issueText(t, i)}</li>)}
        </ul>
      </section>
    </Screen>
  );
}
