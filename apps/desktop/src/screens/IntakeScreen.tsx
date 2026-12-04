import { pathExists, resolveRoute, runIntake, type IntakeProblem, type IntakeProgress, type IntakeResult, type ProviderConfig } from "@timbr/ai";
import { parseProfile, type CompanyProfileInput, type DesignInput } from "@timbr/engine";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DesignEditor } from "../components/DesignEditor";
import { Elevation } from "../components/Elevation";
import { Switch } from "../components/Field";
import { ScanViewer } from "../components/ScanViewer";
import { useI18n } from "../i18n";
import { useAiSettings } from "../lib/ai-settings";
import { selectionOfPath, type Selection } from "../lib/design-edit";
import { ACCEPT, baseName, DrawingFileError, openDrawing, type OpenedDrawing, type PreparedDrawing } from "../lib/drawing-file";
import { defaultChannel, evaluate } from "../lib/evaluate";
import { costMoney, money } from "../lib/format";
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from "../lib/history";
import { messageText, problemText } from "../lib/labels";
import { platform } from "../lib/platform";
import type { Project, ProjectInput } from "../lib/projects";

const primary = "shrink-0 rounded-md border border-accent bg-accent px-3.5 py-1.5 font-medium text-white hover:bg-accent-hover disabled:border-line disabled:bg-line disabled:text-ink-muted";
const secondary = "shrink-0 rounded-md border border-line bg-sheet px-3 py-1.5 font-medium text-ink hover:border-ink-faint disabled:text-ink-faint disabled:hover:border-line";
const sheet = "rounded-lg border border-line bg-sheet";
const heading = "text-xs font-semibold text-ink-muted";

interface Props {
  project: Project;
  quoteCount: number;
  profileInput: CompanyProfileInput;
  onBack: () => void;
  onOpenModels: () => void;
  /** Replaces the project's design; quotes are untouched. */
  onApply: (design: DesignInput) => Promise<void>;
  onCreate: (input: ProjectInput) => Promise<void>;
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
}

export function IntakeScreen({ project, quoteCount, profileInput, onBack, onOpenModels, onApply, onCreate }: Props) {
  const { t } = useI18n();
  const ai = useAiSettings();
  const profile = useMemo(() => parseProfile(profileInput), [profileInput]);
  const route = resolveRoute(ai.settings, "drawing_intake", (id) => !!ai.keys[id]);

  const [opened, setOpened] = useState<OpenedDrawing | null>(null);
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
    const result = await runIntake({
      transport: platform.transport, provider: route.provider, model: route.route.model, image: drawing.image, profile,
      signal: controller.signal,
      onProgress: (progress) => !controller.signal.aborted && setStage({ kind: "reading", progress, started }),
    });
    if (abort.current !== controller) return; // a newer run or the screen closed
    abort.current = null;
    if (result.status !== "ok") return setStage({ kind: "failed", result });
    setProposal({ notes: result.notes, attempts: result.attempts.length, seconds: Math.round((Date.now() - started) / 1000), model: route.route.model });
    setHistory(initHistory<DesignInput>(result.design));
    setGuessed(new Set(result.uncertain));
    setStage({ kind: "review" });
  };

  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    setStage({ kind: "failed", result: { status: "cancelled", attempts: [] } });
  };

  if (!ai.loaded) return <main />;

  if (stage.kind === "review" && history && proposal && drawing) {
    return (
      <Review project={project} quoteCount={quoteCount} profile={profile} drawing={drawing} proposal={proposal}
        history={history} setHistory={setHistory} guessed={guessed} setGuessed={setGuessed}
        onDiscard={onBack} onApply={onApply} onCreate={onCreate} />
    );
  }

  const busy = stage.kind === "reading";
  return (
    <main className="grid min-h-0 min-w-0 grid-rows-[58px_minmax(0,1fr)]">
      <header className="flex min-w-0 items-center gap-3.5 border-b border-line px-5">
        <BackButton label={project.name} onClick={onBack} />
        <h1 className="min-w-0 truncate text-[17px] leading-tight font-semibold">{t.intake.title}</h1>
        <span className="flex-1" />
        {route.ok && (
          <span className="hidden min-w-0 truncate text-xs text-ink-muted min-[1100px]:inline">{t.intake.model(route.route.model, route.provider.name)}</span>
        )}
        {route.ok && (
          <button type="button" className={primary} disabled={!drawing || busy || loading} onClick={() => void read()}>
            {stage.kind === "failed" ? t.intake.tryAgain : t.intake.read}
          </button>
        )}
      </header>

      {!route.ok ? (
        <NoModel reason={route} provider={ai.settings.providers.find((p) => p.id === route.route?.providerId)} onOpenModels={onOpenModels} />
      ) : (
        <DropArea disabled={busy} onFile={(f) => void open(f)}>
          {(choose) => (
            <div className="grid min-h-0 gap-3.5 px-5 py-3.5 grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
              <section aria-label={t.intake.scan} className={`${sheet} relative min-h-0 overflow-hidden`}>
                {drawing ? (
                  <>
                    <p className="absolute inset-x-3.5 top-2.5 z-10 truncate text-2xs text-ink-muted">{t.intake.scanCaption(drawing.fileName, drawing.width, drawing.height)}</p>
                    <div className="absolute inset-x-2 top-9 bottom-2"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.intake.scanAlt(drawing.fileName)} /></div>
                  </>
                ) : (
                  <button type="button" onClick={choose} disabled={loading}
                    className="grid h-full w-full place-items-center rounded-lg border-2 border-dashed border-line text-center hover:border-ink-faint">
                    <span className="grid gap-1.5 px-6">
                      <span className="text-[15px] font-semibold text-ink">{loading ? t.intake.opening : t.intake.drop}</span>
                      <span className="text-ink-muted">{t.intake.orChoose}</span>
                      <span className="text-xs text-ink-faint">{t.intake.accepted}</span>
                    </span>
                  </button>
                )}
              </section>

              <aside className={`${sheet} grid min-h-0 content-start gap-3 overflow-auto px-4 py-3.5`}>
                {stage.kind === "pick" && (
                  <>
                    <p className="leading-relaxed text-ink-muted">{t.intake.intro}</p>
                    <FileFacts opened={opened} drawing={drawing} disabled={loading} onPage={(p) => void choosePage(p)} onChoose={choose} />
                    {fileError && <p className="font-medium text-ink" role="alert">{fileError}</p>}
                  </>
                )}
                {stage.kind === "reading" && <Reading stage={stage} onCancel={cancel} />}
                {stage.kind === "failed" && (
                  <>
                    <Failed result={stage.result} />
                    <FileFacts opened={opened} drawing={drawing} disabled={loading} onPage={(p) => void choosePage(p)} onChoose={choose} />
                    {fileError && <p className="font-medium text-ink" role="alert">{fileError}</p>}
                  </>
                )}
              </aside>
            </div>
          )}
        </DropArea>
      )}
    </main>
  );
}

function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="max-w-48 shrink-0 truncate rounded-md text-ink-muted hover:text-ink">
      <span aria-hidden="true">‹ </span>{label}
    </button>
  );
}

/** The work area accepts a dropped file anywhere; `choose` opens the file chooser. */
function DropArea({ disabled, onFile, children }: { disabled: boolean; onFile: (f: File) => void; children: (choose: () => void) => ReactNode }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const choose = useCallback(() => input.current?.click(), []);
  return (
    <div className={`relative grid min-h-0 ${over ? "bg-accent-soft" : ""}`}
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
          <dt className="text-ink-muted">{t.intake.file}</dt>
          <dd className="truncate font-medium" title={drawing.fileName}>{drawing.fileName}</dd>
          <dt className="text-ink-muted">{t.intake.sent}</dt>
          <dd className="font-medium">{t.intake.pixels(drawing.width, drawing.height)}</dd>
        </dl>
      )}
      {opened?.kind === "pdf" && opened.pages > 1 && (
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          {t.intake.page}
          <select className="rounded-md border border-line bg-sheet py-0.5 pr-6 pl-2 text-sm font-medium text-ink hover:border-ink-faint" disabled={disabled}
            value={drawing?.page ?? 1} onChange={(e) => onPage(Number(e.target.value))}>
            {Array.from({ length: opened.pages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          {t.intake.pageOf(opened.pages)}
        </label>
      )}
      <div>
        <button type="button" className={secondary} disabled={disabled} onClick={onChoose}>{drawing ? t.intake.chooseOther : t.intake.choose}</button>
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
    <div className="px-5 py-3.5">
      <section className={`${sheet} grid max-w-2xl gap-3 px-5 py-4`} role="status">
        <h2 className="font-semibold">{t.intake.noModel}</h2>
        <p className="leading-relaxed text-ink-muted">{t.intake.noModelHint}</p>
        <p className="font-medium text-ink">
          {provider && reason.route?.model ? `${provider.name} · ${reason.route.model} · ` : ""}{why}
        </p>
        <div>
          <button type="button" className={primary} onClick={onOpenModels}>{t.intake.openModels}</button>
        </div>
      </section>
    </div>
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
        <p className="text-xs text-ink-muted tabular-nums">{t.intake.elapsed(Math.max(0, Math.round((now - stage.started) / 1000)))}</p>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-line-row" aria-hidden="true">
        <div className="h-full rounded-full bg-scale transition-[width]" style={{ width: `${(attempt / maxAttempts) * 100}%` }} />
      </div>
      {correcting.length > 0 && <Problems title={t.intake.correctingWhat} problems={correcting} />}
      <p className="text-xs text-ink-muted">{t.intake.slow}</p>
      <div>
        <button type="button" className={secondary} onClick={onCancel}>{t.intake.cancel}</button>
      </div>
    </div>
  );
}

function Problems({ title, problems }: { title: string; problems: IntakeProblem[] }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-1">
      <p className={heading}>{title}</p>
      <ul className="grid gap-0.5 text-xs text-ink">
        {problems.slice(0, 8).map((p, i) => <li key={i}>{problemText(t, p)}</li>)}
        {problems.length > 8 && <li className="text-ink-muted">{t.intake.more(problems.length - 8)}</li>}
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
      {result.status === "provider_error" && <p className="text-xs break-words text-ink">{result.error}</p>}
      {result.status === "invalid" && <Problems title={t.intake.remaining} problems={result.problems} />}
      <p className="text-xs text-ink-muted">{t.intake.failed.next}</p>
    </div>
  );
}

/* Review ------------------------------------------------------------------------------------------ */

function Review({ project, quoteCount, profile, drawing, proposal, history, setHistory, guessed, setGuessed, onDiscard, onApply, onCreate }: {
  project: Project;
  quoteCount: number;
  profile: ReturnType<typeof parseProfile>;
  drawing: PreparedDrawing;
  proposal: Proposal;
  history: History<DesignInput>;
  setHistory: (f: (h: History<DesignInput> | null) => History<DesignInput> | null) => void;
  guessed: ReadonlySet<string>;
  setGuessed: (f: (s: ReadonlySet<string>) => ReadonlySet<string>) => void;
  onDiscard: () => void;
  onApply: (design: DesignInput) => Promise<void>;
  onCreate: (input: ProjectInput) => Promise<void>;
}) {
  const { t } = useI18n();
  const design = history.present;
  const market = profile.pricing.markets[0]!.code;
  const channel = defaultChannel(profile);
  const result = useMemo(() => evaluate(design, profile, market, channel), [design, profile, market, channel]);
  const lastValid = useRef(result.quote);
  if (result.quote) lastValid.current = result.quote;
  const quote = result.quote ?? lastValid.current;
  const current = result.quote !== null;

  const [selection, setSelection] = useState<Selection>({ cabinet: 0, column: 0, section: null });
  const [pane, setPane] = useState<"values" | "elevation">("values");
  const [confirming, setConfirming] = useState(false);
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
  const apply = () => {
    if (quoteCount > 0 && !confirming) return setConfirming(true);
    void act(() => onApply(design));
  };
  const create = () => void act(() => onCreate({
    name: baseName(drawing.fileName),
    customer: project.customer,
    notes: t.intake.newNotes(drawing.fileName, proposal.model),
    design,
  }));

  const cabIndex = Math.min(selection.cabinet, (quote?.cabinets.length ?? 1) - 1);
  const cab = quote?.cabinets[cabIndex];
  const attention = current && quote ? quote.messages.filter((m) => m.level !== "info") : [];
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const partCount = quote ? quote.parts.reduce((n, p) => n + p.quantity, 0) : 0;
  const left = guessed.size;

  const paneSwitch = (
    <Switch label={t.intake.panes} value={pane} className="min-[1400px]:hidden"
      options={[{ value: "values", label: t.intake.paneValues }, { value: "elevation", label: t.intake.paneElevation }]} onChange={setPane} />
  );
  const elevation = (
    <>
      <div className="absolute inset-x-3.5 top-2.5 flex items-center gap-2">
        <span className="min-[1400px]:hidden">{paneSwitch}</span>
        <p className={`min-w-0 flex-1 truncate text-2xs ${current ? "text-ink-muted" : "font-medium text-ink"}`}>{current ? t.intake.elevationCaption : t.editor.lastValid}</p>
      </div>
      {cab && (
        <div className={`absolute inset-x-2 top-10 bottom-2 ${current ? "" : "opacity-50"}`}>
          <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={new Set()} onHoverSource={() => {}}
            onSelectSource={current ? (src) => {
              const hit = selectionOfPath(design, src);
              if (hit) { setSelection({ cabinet: hit.cabinet, column: hit.column ?? 0, section: hit.column === null ? null : hit.section }); setPane("values"); }
            } : undefined}
            selected={current ? { column: selection.column, section: selection.section } : null} />
        </div>
      )}
    </>
  );

  return (
    <main className={`grid min-h-0 min-w-0 ${confirming ? "grid-rows-[58px_auto_minmax(0,1fr)_64px]" : "grid-rows-[58px_minmax(0,1fr)_64px]"}`}>
      <header className="flex min-w-0 items-center gap-3.5 border-b border-line px-5">
        <button type="button" onClick={onDiscard} disabled={busy} title={t.intake.discardHint(project.name)} className="shrink-0 rounded-md text-ink-muted hover:text-ink">
          <span aria-hidden="true">‹ </span>{t.intake.discard}
        </button>
        <h1 className="min-w-0 truncate text-[17px] leading-tight font-semibold">{t.intake.reviewTitle}</h1>
        <span title={t.intake.toCheckHint}
          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${left ? "border-dashed border-ink-faint text-ink" : "border-line text-ink-muted"}`}>
          {t.intake.toCheck(left)}
        </span>
        <span className="flex-1" />
        <button type="button" className={secondary} onClick={create} disabled={!current || busy} title={t.intake.createHint}>{t.intake.create}</button>
        <button type="button" className={primary} onClick={apply} disabled={!current || busy || confirming} title={t.intake.applyHint}>{t.intake.apply}</button>
      </header>

      {confirming && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-line-soft px-5 py-2 text-xs" role="alertdialog" aria-label={t.intake.apply}>
          <span className="mr-auto text-ink">{t.intake.confirmReplace(quoteCount)}</span>
          <button type="button" className={secondary} disabled={busy} onClick={() => void act(() => onApply(design))}>{t.intake.replace}</button>
          <button type="button" className={secondary} autoFocus disabled={busy} onClick={() => setConfirming(false)}>{t.intake.cancel}</button>
        </div>
      )}

      <div className="grid min-h-0 gap-3.5 px-5 py-3.5 grid-cols-[minmax(0,1fr)_minmax(20rem,23rem)] min-[1400px]:grid-cols-[minmax(0,1fr)_23rem_minmax(0,26%)]">
        <section aria-label={t.intake.scan} className={`${sheet} relative min-h-0 overflow-hidden`}>
          <p className="absolute inset-x-3.5 top-2.5 z-10 truncate text-2xs text-ink-muted">{t.intake.scanCaption(drawing.fileName, drawing.width, drawing.height)}</p>
          <div className="absolute inset-x-2 top-9 bottom-2"><ScanViewer src={drawing.url} width={drawing.width} height={drawing.height} alt={t.intake.scanAlt(drawing.fileName)} /></div>
        </section>

        <section aria-label={t.intake.paneValues} className={`min-h-0 min-w-0 flex-col ${sheet} ${pane === "values" ? "flex" : "hidden min-[1400px]:flex"}`}>
          <DesignEditor design={design} resolved={current && quote ? quote.cabinets : null} messages={current && quote ? quote.messages : []} issues={result.issues}
            boards={profile.boards} defaults={profile.construction} selection={{ ...selection, cabinet: cabIndex }} onSelect={setSelection}
            onChange={change} status="draft" lead={paneSwitch}
            undo={{ canUndo: canUndo(history), canRedo: canRedo(history), onUndo: () => setHistory((h) => h && undo(h)), onRedo: () => setHistory((h) => h && redo(h)) }}
            guesses={{ paths: guessed, onConfirm: confirm }}
            intro={<Notes proposal={proposal} />} />
        </section>

        <section aria-label={t.intake.paneElevation}
          className={`relative min-h-0 overflow-hidden ${sheet} ${pane === "elevation" ? "block" : "hidden min-[1400px]:block"}`}>
          {elevation}
        </section>
      </div>

      <footer className="flex min-w-0 items-center gap-4 border-t border-line bg-strip px-5 lg:gap-7">
        {error ? (
          <p className="font-medium text-ink" role="alert">{t.projects.error(error)}</p>
        ) : !current || !quote ? (
          <p className="font-medium text-ink">{t.intake.invalid}</p>
        ) : (
          <>
            <Stat label={t.project.partsList} value={t.parts.parts(partCount)} />
            <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${blocking ? "border-block-line bg-block-bg text-block-ink" : attention.length ? "border-warn-line bg-warn-bg text-warn-ink" : "border-line text-ink-muted"}`}
              title={attention.map((m) => messageText(t, m)).join("\n")}>
              {blocking ? t.project.blocking(blocking) : attention.length ? t.project.warnings(attention.length) : t.project.noWarnings}
            </span>
            <Stat label={t.project.productionCost} value={costMoney(quote.totalCost, quote.costCurrency)} />
            {quote.price ? <Stat label={t.intake.total(quote.market.code, quote.channel)} value={money(quote.price.gross, quote.market)} total />
              : <p className="font-medium text-block-ink">{t.project.noPrice}</p>}
          </>
        )}
        <span className="flex-1" />
        <span className="hidden text-xs text-ink-muted min-[1100px]:inline">{t.intake.engineDecides}</span>
      </footer>
    </main>
  );
}

function Notes({ proposal }: { proposal: Proposal }) {
  const { t } = useI18n();
  return (
    <section aria-labelledby="intake-notes-h" className="grid gap-1 border-b border-line-soft px-3.5 py-2.5">
      <h2 id="intake-notes-h" className={heading}>{t.intake.notes}</h2>
      {proposal.notes.length > 0 ? (
        <ul className="grid list-disc gap-0.5 pl-4 text-xs text-ink">{proposal.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      ) : (
        <p className="text-xs text-ink-muted">{t.intake.noNotes}</p>
      )}
      <p className="text-2xs text-ink-muted">{t.intake.readBy(proposal.model, proposal.attempts, proposal.seconds)}</p>
    </section>
  );
}

function Stat({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  return (
    <div className="flex shrink-0 flex-col">
      <span className="text-2xs text-ink-muted">{label}</span>
      <strong className={total ? "text-xl leading-tight font-semibold text-accent-ink" : "text-[15px] leading-tight font-semibold"}>{value}</strong>
    </div>
  );
}

