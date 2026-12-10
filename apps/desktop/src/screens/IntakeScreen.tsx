import { pathExists, resolveRoute, runIntake, type IntakeExample, type IntakeProblem, type IntakeProgress, type IntakeResult, type ProviderConfig } from "@timbr/ai";
import { parseProfile, projectOf, type CompanyProfile, type DesignInput } from "@timbr/engine";
import { FileUp } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { DesignEditor } from "../components/DesignEditor";
import { Elevation } from "../components/Elevation";
import { ScanViewer } from "../components/ScanViewer";
import { TipWithKeys } from "../components/shell/Keys";
import { Screen } from "../components/shell/TopBar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { IntakeFrame } from "./ProjectScreen";
import { KEYMAP, useShortcuts } from "../lib/shortcuts";
import { InfoTip } from "../components/InfoTip";
import { useI18n } from "../i18n";
import { useAiSettings } from "../lib/ai-settings";
import { selectionOfPath, type Selection } from "../lib/design-edit";
import { useNativeFileDrop } from "@/hooks/use-file-drop";
import { ACCEPT, baseName, DrawingFileError, openDrawing, type OpenedDrawing, type PreparedDrawing } from "../lib/drawing-file";
import { evaluate } from "../lib/evaluate";
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from "../lib/history";
import { messageText, problemText } from "../lib/labels";
import { exampleOf } from "../lib/library/job-text";
import { pickExamples } from "../lib/library/service";
import { platform } from "../lib/platform";
import type { Project, ProjectInput } from "../lib/projects";

const heading = "text-xs font-semibold text-muted-foreground";
/** The side panel of the intake screens (DESIGN.md: Inspector). */
const side = "flex min-h-0 w-[clamp(320px,30vw,440px)] shrink-0 flex-col overflow-hidden border-l bg-card";

interface Props extends IntakeFrame {
  project: Project;
  profile: CompanyProfile;
  onOpenModels: () => void;
  /** Replaces the project's design; `source` is the drawing file read, kept with the project. */
  onApply: (design: DesignInput, source: File) => Promise<void>;
  onCreate: (input: ProjectInput, source: File) => Promise<void>;
}

type Stage =
  | { kind: "pick" }
  | { kind: "reading"; progress: IntakeProgress; started: number }
  | { kind: "failed"; result: Exclude<IntakeResult, { status: "ok" }> }
  | { kind: "review" };

interface Proposal {
  notes: string[];
  attempts: number;
  seconds: number;
  model: string;
  /** Titles of the past jobs shown as examples; null when the setting is off. */
  examples: string[] | null;
}

/**
 * Drawing intake inside the Drawing step of a project: drop or choose a drawing (or read the stored one again), let the
 * model read it, review the proposal and apply it. The project's top bar carries intake's status and actions.
 */
export function IntakeScreen({ project, profile, top, initialFile, autoRead, onClose, onOpenModels, onApply, onCreate }: Props) {
  const { t } = useI18n();
  const ai = useAiSettings();
  const route = resolveRoute(ai.settings, "drawing_intake", (id) => !!ai.keys[id]);

  const [opened, setOpened] = useState<OpenedDrawing | null>(null);
  /** The file chosen, unchanged: kept as the project's source when the proposal is used. */
  const [source, setSource] = useState<File | null>(null);
  const [drawing, setDrawing] = useState<PreparedDrawing | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const abort = useRef<AbortController | null>(null);

  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [history, setHistory] = useState<History<DesignInput> | null>(null);
  const [guessed, setGuessed] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => () => abort.current?.abort(), []);

  const open = async (file: File) => {
    setFileError(null);
    setLoading(true);
    try {
      const o = await openDrawing(file);
      setOpened(o);
      setSource(file);
      setDrawing(o.kind === "image" ? o.prepared : await o.render(1));
      setStage({ kind: "pick" });
    } catch (e) {
      setFileError(e instanceof DrawingFileError && e.code === "unsupported" ? t.intake.unsupported(file.name) : t.intake.unreadable(file.name));
    } finally {
      setLoading(false);
    }
  };

  const choosePage = async (page: number) => {
    if (opened?.kind !== "pdf") return;
    setLoading(true);
    try {
      setDrawing(await opened.render(page));
    } catch {
      setFileError(t.intake.unreadable(opened.fileName));
    } finally {
      setLoading(false);
    }
  };

  const read = async () => {
    if (!route.ok || !drawing) return;
    const controller = new AbortController();
    abort.current = controller;
    const started = Date.now();
    setStage({ kind: "reading", progress: { attempt: 1, maxAttempts: 3, correcting: [] }, started });
    let examples: IntakeExample[] = [];
    let titles: string[] | null = null;
    if (ai.settings.intakeExamples) {
      try {
        const jobs = await pickExamples(ai.settings, (id) => !!ai.keys[id], [project.name, project.customer, project.notes, baseName(drawing.fileName)].join(" "));
        const picked = jobs.flatMap((j) => { const e = exampleOf(j); return e ? [{ e, title: j.title }] : []; });
        examples = picked.map((x) => x.e);
        titles = picked.map((x) => x.title);
      } catch {
        titles = [];
      }
    }
    const result = await runIntake({
      ...(examples.length ? { examples } : {}),
      transport: platform.transport, provider: route.provider, model: route.route.model, image: drawing.image, profile,
      signal: controller.signal,
      onProgress: (progress) => !controller.signal.aborted && setStage({ kind: "reading", progress, started }),
    });
    if (abort.current !== controller) return; // a newer run or the screen closed
    abort.current = null;
    if (result.status !== "ok") return setStage({ kind: "failed", result });
    setProposal({ notes: result.notes, attempts: result.attempts.length, seconds: Math.round((Date.now() - started) / 1000), model: route.route.model, examples: titles });
    setHistory(initHistory<DesignInput>(result.design));
    setGuessed(new Set(result.uncertain));
    setStage({ kind: "review" });
  };

  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    setStage({ kind: "failed", result: { status: "cancelled", attempts: [] } });
  };

  // The stored drawing, opened once (Read again); read at once when asked for with R.
  const startRef = useRef({ initialFile, autoRead, started: false });
  useEffect(() => {
    const f = startRef.current.initialFile;
    if (!f) return;
    void f().then((file) => open(file)).catch(() => setFileError(t.intake.unreadable(project.name)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const readRef = useRef(read);
  readRef.current = read;
  useEffect(() => {
    if (!startRef.current.autoRead || startRef.current.started || !drawing || !ai.loaded || !route.ok) return;
    startRef.current.started = true;
    void readRef.current();
  }, [drawing, ai.loaded, route.ok]);

  const busy = stage.kind === "reading";
  const canRead = route.ok && !!drawing && !busy && !loading && ai.loaded && stage.kind !== "review";
  useShortcuts("step", [
    { id: "read", keys: KEYMAP.drawing.read, label: t.keys.a.read, group: "tools", when: () => canRead, run: () => void read() },
    ...(onClose && stage.kind !== "reading" && stage.kind !== "review" ? [{ id: "backToSource", keys: [] as string[], label: t.files.source.tab, group: "view" as const, run: onClose }] : []),
  ], t.keys.steps.drawing);

  if (!ai.loaded) return <Screen top={top({})} full>{null}</Screen>;

  if (stage.kind === "review" && history && proposal && drawing && source) {
    return (
      <Review project={project} profile={profile} drawing={drawing} proposal={proposal}
        history={history} setHistory={setHistory} guessed={guessed} setGuessed={setGuessed}
        top={top} onDiscard={onClose ?? (() => { setStage({ kind: "pick" }); setProposal(null); setHistory(null); })}
        onApply={(d) => onApply(d, source)} onCreate={(i) => onCreate(i, source)} />
    );
  }

  return (
    <Screen top={top({
      actions: route.ok && (
        <>
          <span className="hidden min-w-0 truncate text-xs text-muted-foreground min-[1400px]:inline">{t.intake.model(route.route.model, route.provider.name)}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="sm" className="shrink-0" disabled={!drawing || busy || loading} onClick={() => void read()}>
                {stage.kind === "failed" ? t.intake.tryAgain : t.intake.read}
              </Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={t.keys.a.read} keys={KEYMAP.drawing.read} /></TooltipContent>
          </Tooltip>
        </>
      ),
    })} full>
      {!route.ok ? (
        <NoModel reason={route} provider={ai.settings.providers.find((p) => p.id === route.route?.providerId)} onOpenModels={onOpenModels} />
      ) : (
        <DropArea disabled={busy} onFile={(f) => void open(f)}>
          {(choose) => (
            <>
              <section aria-label={t.intake.scan} className="canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden">
                {drawing ? (
                  <>
                    <div className="absolute inset-0"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.intake.scanAlt(drawing.fileName)} /></div>
                    <p className="pointer-events-none absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs text-muted-foreground">{t.intake.scanCaption(drawing.fileName, drawing.width, drawing.height)}</p>
                  </>
                ) : (
                  <button type="button" onClick={choose} disabled={loading}
                    className="absolute inset-3 grid place-items-center rounded-lg border-2 border-dashed border-input text-center transition-colors hover:border-faint hover:bg-card/50">
                    <span className="grid justify-items-center gap-1.5 px-6">
                      <FileUp aria-hidden="true" className="mb-1 size-6 text-muted-foreground" />
                      <span className="text-base font-semibold text-foreground">{loading ? t.intake.opening : t.intake.drop}</span>
                      <span className="text-muted-foreground">{t.intake.orChoose}</span>
                      <span className="text-xs text-faint">{t.intake.accepted}</span>
                    </span>
                  </button>
                )}
              </section>

              <aside className={cn(side, "grid content-start gap-3.5 overflow-auto px-6 py-4")}>
                {stage.kind === "pick" && (
                  <>
                    <div className="flex items-center gap-2"><h2 className="font-semibold">{t.project.drawing}</h2><InfoTip label={t.project.drawing}>{t.intake.intro}</InfoTip></div>
                    <FileFacts opened={opened} drawing={drawing} disabled={loading} onPage={(p) => void choosePage(p)} onChoose={choose} />
                    {fileError && <p className="font-medium text-foreground" role="alert">{fileError}</p>}
                  </>
                )}
                {stage.kind === "reading" && <Reading stage={stage} onCancel={cancel} />}
                {stage.kind === "failed" && (
                  <>
                    <Failed result={stage.result} />
                    <FileFacts opened={opened} drawing={drawing} disabled={loading} onPage={(p) => void choosePage(p)} onChoose={choose} />
                    {fileError && <p className="font-medium text-foreground" role="alert">{fileError}</p>}
                  </>
                )}
              </aside>
            </>
          )}
        </DropArea>
      )}
    </Screen>
  );
}

/** The work area accepts a dropped file anywhere; `choose` opens the file chooser. */
function DropArea({ disabled, onFile, children }: { disabled: boolean; onFile: (f: File) => void; children: (choose: () => void) => ReactNode }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [htmlOver, setOver] = useState(false);
  const choose = useCallback(() => input.current?.click(), []);
  // In the desktop app the drop comes through Tauri's drag-drop event (HTML5 drops never reach the web view there).
  const box = useRef<HTMLDivElement>(null);
  const nativeOver = useNativeFileDrop(box, { disabled, onFiles: (files) => files[0] && onFile(files[0]) });
  const over = htmlOver || nativeOver;
  return (
    <div ref={box} className={cn("relative flex min-h-0 flex-1 transition-colors", over && "bg-primary-soft ring-2 ring-highlight ring-inset")}
      onDragOver={(e) => { if (disabled) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setOver(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f && !disabled) onFile(f);
      }}>
      <input ref={input} type="file" accept={ACCEPT} className="sr-only" aria-label={t.intake.choose} tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }} />
      {children(choose)}
    </div>
  );
}

function FileFacts({ opened, drawing, disabled, onPage, onChoose }: {
  opened: OpenedDrawing | null;
  drawing: PreparedDrawing | null;
  disabled: boolean;
  onPage: (p: number) => void;
  onChoose: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-2.5">
      {drawing && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
          <dt className="text-muted-foreground">{t.intake.file}</dt>
          <dd className="truncate font-medium" title={drawing.fileName}>{drawing.fileName}</dd>
          <dt className="text-muted-foreground">{t.intake.sent}</dt>
          <dd className="font-medium">{t.intake.pixels(drawing.width, drawing.height)}</dd>
        </dl>
      )}
      {opened?.kind === "pdf" && opened.pages > 1 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span id="intake-page">{t.intake.page}</span>
          <Select disabled={disabled} value={String(drawing?.page ?? 1)} onValueChange={(v) => onPage(Number(v))}>
            <SelectTrigger size="sm" aria-labelledby="intake-page" className="min-w-16"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: opened.pages }, (_, i) => <SelectItem key={i} value={String(i + 1)}>{i + 1}</SelectItem>)}
            </SelectContent>
          </Select>
          {t.intake.pageOf(opened.pages)}
        </div>
      )}
      <div>
        <Button variant="outline" disabled={disabled} onClick={onChoose}><FileUp />{drawing ? t.intake.chooseOther : t.intake.choose}</Button>
      </div>
    </div>
  );
}

function NoModel({ reason, provider, onOpenModels }: {
  reason: Extract<ReturnType<typeof resolveRoute>, { ok: false }>;
  provider: ProviderConfig | undefined;
  onOpenModels: () => void;
}) {
  const { t } = useI18n();
  const why = reason.reason === "capability_failed"
    ? t.ai.reason.capability_failed((reason.missing ?? []).map((c) => t.ai.capability[c]).join(", "))
    : reason.route && !reason.route.model ? t.ai.reason.no_model : t.ai.reason[reason.reason];
  return (
    <section className="canvas-grid flex min-h-0 flex-1 flex-col items-center justify-center p-6" role="status">
      <div className="grid max-w-md justify-items-center gap-3 text-center">
        <div className="flex items-center gap-2"><h2 className="text-base font-semibold">{t.intake.noModel}</h2><InfoTip label={t.intake.noModel}>{t.intake.noModelHint}</InfoTip></div>
        <p className="text-muted-foreground">
          {provider && reason.route?.model ? `${provider.name} · ${reason.route.model} · ` : ""}{why}
        </p>
        <Button onClick={onOpenModels}>{t.intake.openModels}</Button>
      </div>
    </section>
  );
}

function Reading({ stage, onCancel }: { stage: Extract<Stage, { kind: "reading" }>; onCancel: () => void }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const { attempt, maxAttempts, correcting } = stage.progress;
  return (
    <div className="grid gap-3">
      <div role="status" aria-live="polite" className="grid gap-1">
        <p className="font-semibold">{attempt === 1 ? t.intake.reading(attempt, maxAttempts) : t.intake.correcting(attempt, maxAttempts)}</p>
        <p className="text-xs text-muted-foreground tabular-nums">{t.intake.elapsed(Math.max(0, Math.round((now - stage.started) / 1000)))}</p>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-border-soft" aria-hidden="true">
        <div className="h-full rounded-full bg-scale transition-[width]" style={{ width: `${(attempt / maxAttempts) * 100}%` }} />
      </div>
      {correcting.length > 0 && <Problems title={t.intake.correctingWhat} problems={correcting} />}
      <p className="text-xs text-muted-foreground">{t.intake.slow}</p>
      <div>
        <Button variant="outline" onClick={onCancel}>{t.intake.cancel}</Button>
      </div>
    </div>
  );
}

function Problems({ title, problems }: { title: string; problems: IntakeProblem[] }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-1">
      <p className={heading}>{title}</p>
      <ul className="grid gap-0.5 text-xs text-foreground">
        {problems.slice(0, 8).map((p, i) => <li key={i}>{problemText(t, p)}</li>)}
        {problems.length > 8 && <li className="text-muted-foreground">{t.intake.more(problems.length - 8)}</li>}
      </ul>
    </div>
  );
}

function Failed({ result }: { result: Exclude<IntakeResult, { status: "ok" }> }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-2" role="alert">
      <p className="font-semibold">
        {result.status === "invalid" ? t.intake.failed.invalid(result.attempts.length)
          : result.status === "provider_error" ? t.intake.failed.provider
          : t.intake.failed.cancelled}
      </p>
      {result.status === "provider_error" && <p className="text-xs break-words text-foreground">{result.error}</p>}
      {result.status === "invalid" && <Problems title={t.intake.remaining} problems={result.problems} />}
      <p className="text-xs text-muted-foreground">{t.intake.failed.next}</p>
    </div>
  );
}

/* Review ------------------------------------------------------------------------------------------ */

function Review({ project, profile, drawing, proposal, history, setHistory, guessed, setGuessed, top, onDiscard, onApply, onCreate }: {
  project: Project;
  profile: ReturnType<typeof parseProfile>;
  drawing: PreparedDrawing;
  proposal: Proposal;
  history: History<DesignInput>;
  setHistory: (f: (h: History<DesignInput> | null) => History<DesignInput> | null) => void;
  guessed: ReadonlySet<string>;
  setGuessed: (f: (s: ReadonlySet<string>) => ReadonlySet<string>) => void;
  top: IntakeFrame["top"];
  onDiscard: () => void;
  onApply: (design: DesignInput) => Promise<void>;
  onCreate: (input: ProjectInput) => Promise<void>;
}) {
  const { t } = useI18n();
  const design = history.present;
  // No cutting plan here: the review shows the elevation, the parts count and the checks.
  const result = useMemo(() => evaluate(design, profile, false), [design, profile]);
  const lastValid = useRef(result.build);
  if (result.build) lastValid.current = result.build;
  const build = result.build ?? lastValid.current;
  const current = result.build !== null;

  const [selection, setSelection] = useState<Selection>({ cabinet: 0, column: 0, section: null });
  const [pane, setPane] = useState<"values" | "elevation">("values");
  const wide = useMediaQuery("(min-width: 1400px)");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const change = useCallback((next: DesignInput, key: string | null) => {
    setHistory((h) => h && record(h, next, key, Date.now()));
    // A structural change can remove elements: their marks go with them.
    if (key === null) setGuessed((g) => new Set([...g].filter((p) => pathExists(next, p))));
  }, [setHistory, setGuessed]);
  const confirm = useCallback((path: string) => setGuessed((g) => new Set([...g].filter((p) => p !== path))), [setGuessed]);

  const act = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const apply = () => void act(() => onApply(design));
  const create = () => void act(() => onCreate({
    name: baseName(drawing.fileName),
    customer: project.customer,
    notes: t.intake.newNotes(drawing.fileName, proposal.model),
    design: projectOf(design, baseName(drawing.fileName)),
  }));

  useShortcuts("step", [
    { id: "apply", keys: KEYMAP.drawing.apply, label: t.keys.a.apply, group: "file", when: () => current && !busy, run: apply },
  ], t.keys.steps.drawing);

  const cabIndex = Math.min(selection.cabinet, (build?.cabinets.length ?? 1) - 1);
  const cab = build?.cabinets[cabIndex];
  const attention = current && build ? build.messages.filter((m) => m.level !== "info") : [];
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const partCount = build ? build.parts.reduce((n, p) => n + p.quantity, 0) : 0;
  const left = guessed.size;

  const elevation = (
    <div className="canvas-grid relative h-full min-h-0 overflow-hidden">
      {cab && (
        <div className={cn("absolute inset-x-3 top-6 bottom-7", !current && "opacity-50")}>
          <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={new Set()} onHoverSource={() => {}}
            onSelectSource={current ? (src) => {
              const hit = selectionOfPath(design, src);
              if (hit) { setSelection({ cabinet: hit.cabinet, column: hit.column ?? 0, section: hit.column === null ? null : hit.section }); setPane("values"); }
            } : undefined}
            selected={current ? { column: selection.column, section: selection.section } : null} />
        </div>
      )}
      <p className={cn("absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs", current ? "text-muted-foreground" : "font-medium text-foreground")}>
        {current ? t.intake.elevationCaption : t.editor.lastValid}
      </p>
    </div>
  );

  const editor = (
    <DesignEditor design={design} resolved={current && build ? build.cabinets : null} messages={current && build ? build.messages : []} issues={result.issues}
      boards={profile.boards} defaults={profile.construction} selection={{ ...selection, cabinet: cabIndex }} onSelect={setSelection}
      onChange={change} status="draft"
      undo={{ canUndo: canUndo(history), canRedo: canRedo(history), onUndo: () => setHistory((h) => h && undo(h)), onRedo: () => setHistory((h) => h && redo(h)) }}
      guesses={{ paths: guessed, onConfirm: confirm }}
      intro={<Notes proposal={proposal} />} />
  );

  return (
    <Screen top={top({
      status: (
        <Badge variant="outline" title={t.intake.toCheckHint}
          className={cn("shrink-0", left ? "border-dashed border-faint text-foreground" : "text-muted-foreground")}>
          {t.intake.toCheck(left)}
        </Badge>
      ),
      actions: (
        <>
          <Button variant="ghost" size="sm" className="shrink-0 text-muted-foreground" onClick={onDiscard} disabled={busy} title={t.intake.discardHint(project.name)}>
            {t.intake.discard}
          </Button>
          <Button variant="outline" size="sm" className="shrink-0" onClick={create} disabled={!current || busy} title={t.intake.createHint}>{t.intake.create}</Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="sm" className="shrink-0" onClick={apply} disabled={!current || busy}>{t.intake.apply}</Button>
            </TooltipTrigger>
            <TooltipContent className="max-w-72"><TipWithKeys label={t.intake.applyHint} keys={KEYMAP.drawing.apply} /></TooltipContent>
          </Tooltip>
        </>
      ),
    })} full>
      <div className="flex min-h-0 min-w-0 flex-1">
        <section aria-label={t.intake.scan} className="canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <div className="absolute inset-0"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.intake.scanAlt(drawing.fileName)} /></div>
          <p className="pointer-events-none absolute bottom-2.5 left-4 max-w-[calc(100%-2rem)] truncate text-2xs text-muted-foreground">{t.intake.scanCaption(drawing.fileName, drawing.width, drawing.height)}</p>
        </section>

        <section aria-label={t.intake.paneElevation} className="hidden min-h-0 min-w-0 flex-1 border-l min-[1400px]:block">{elevation}</section>

        <aside aria-label={t.intake.paneValues} className={cn(side, "@container")}>
          {/* On wide windows the elevation has its own column: the panel always shows the values. */}
          <Tabs value={wide ? "values" : pane} onValueChange={(v) => setPane(v as typeof pane)} className="min-h-0 flex-1 gap-0">
            <TabsList variant="line" className="h-10! w-full shrink-0 justify-start gap-1 border-b px-3 py-0 min-[1400px]:hidden">
              <TabsTrigger value="values" className="h-full flex-none px-2 text-xs after:bottom-[-1px]!">{t.intake.paneValues}</TabsTrigger>
              <TabsTrigger value="elevation" className="h-full flex-none px-2 text-xs after:bottom-[-1px]!">{t.intake.paneElevation}</TabsTrigger>
            </TabsList>
            <TabsContent value="values" className="flex min-h-0 flex-col">{editor}</TabsContent>
            <TabsContent value="elevation" className="min-h-0 p-3 min-[1400px]:hidden">{elevation}</TabsContent>
          </Tabs>

          <section aria-label={t.project.build} className="grid gap-2 border-t px-6 pt-3 pb-4">
            {error ? (
              <p className="font-medium text-foreground" role="alert">{t.projects.error(error)}</p>
            ) : !current || !build ? (
              <p className="font-medium text-foreground">{t.intake.invalid}</p>
            ) : (
              <div className="flex items-center gap-2">
                <span className="mr-auto text-xs font-semibold text-muted-foreground">{t.parts.parts(partCount)}</span>
                <Badge variant={blocking ? "block" : attention.length ? "warn" : "outline"} className={cn(!attention.length && "text-muted-foreground")}
                  title={attention.map((m) => messageText(t, m)).join("\n")}>
                  {blocking ? t.project.blocking(blocking) : attention.length ? t.project.warnings(attention.length) : t.project.noWarnings}
                </Badge>
              </div>
            )}
          </section>
        </aside>
      </div>
    </Screen>
  );
}

function Notes({ proposal }: { proposal: Proposal }) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="intake-notes-h" className="grid gap-1 border-b border-border-soft bg-muted/50 px-6 py-3">
      <h2 id="intake-notes-h" className={heading}>{t.intake.notes}</h2>
      {proposal.notes.length > 0 ? (
        <ul className="grid list-disc gap-0.5 pl-4 text-xs text-foreground">{proposal.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      ) : (
        <p className="text-xs text-muted-foreground">{t.intake.noNotes}</p>
      )}
      {proposal.examples && (
        <p className="text-2xs text-muted-foreground">
          {proposal.examples.length ? t.library.examples.used(proposal.examples.join(", ")) : t.library.examples.none}
        </p>
      )}
      <p className="text-2xs text-muted-foreground">{t.intake.readBy(proposal.model, proposal.attempts, proposal.seconds)}</p>
    </section>
  );
}
