import { createQuote, layoutParts, type CompanyProfile, type DesignInput, type EngineMessage, type InputIssue, type Quote } from "@timbr/engine";
import { ChevronRight, FileScan, FileText, Info, LibraryBig, Lock, PencilRuler } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { BoardLegend } from "../components/BoardLegend";
import { Chip } from "../components/Chip";
import { DesignEditor, type SaveStatus } from "../components/DesignEditor";
import { Elevation } from "../components/Elevation";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ExportMenu } from "../components/ExportMenu";
import { QuotePdfDialog, type PdfTarget } from "../components/QuotePdfDialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Segmented } from "../components/Field";
import { PartsList } from "../components/PartsList";
import { SheetsView } from "../components/SheetsView";
import { SimilarList } from "../components/SimilarJobs";
import { useSimilarJobs } from "../lib/library/use-similar-jobs";
import { IconButton, Screen, TopBar, type Crumb } from "../components/shell/TopBar";
import { selectionOfPath, type Selection } from "../lib/design-edit";
import { defaultChannel, evaluate } from "../lib/evaluate";
import { jobText } from "../lib/library/job-text";
import { priceSanity, type PriceSanity } from "../lib/library/rank";
import { addProjectToLibrary, addQuoteToLibrary } from "../lib/library/service";
import { costMoney, money, pct, percent } from "../lib/format";
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from "../lib/history";
import { useI18n, type Messages } from "../i18n";
import { issueText, messageText } from "../lib/labels";
import { useNav, type InspectorTab } from "../lib/nav";
import { useNesting } from "../lib/nesting";
import { platform } from "../lib/platform";
import { pricedWith } from "../lib/priced-with";
import type { ProjectInput, QuoteSummary, StoredQuote } from "../lib/projects";
import { useSession } from "../lib/session";
import { useMediaQuery } from "../hooks/use-media-query";

/** three.js is large: the 3D view is its own chunk, loaded the first time 3D is chosen. */
const Preview3D = lazy(() => import("../components/Preview3D"));

/** Live: the engine computes the quote from the project's design; "Create quote" stores it. */
interface Live {
  stored?: undefined;
  /** Stored quotes of the project, newest first (undefined while loading). */
  quotes: QuoteSummary[] | undefined;
  onCreateQuote: (quote: Quote) => Promise<QuoteSummary>;
  onOpenQuote: (quote: QuoteSummary) => void;
  /** Stores the design of the project (autosave of the editor). */
  onSaveDesign: (design: DesignInput) => Promise<unknown>;
  /** Opens drawing intake for this project. */
  onReadDrawing: () => void;
  initialTab?: InspectorTab | undefined;
}
/** Stored: a quote snapshot shown as stored, read-only and never recomputed. */
interface Stored {
  stored: StoredQuote;
  /** Back to the project, on its Quotes tab. */
  onBack: () => void;
}

const SAVE_DELAY_MS = 700;

/**
 * Saves valid designs a short time after the last change, and at once on `flush` (before a quote) and when the screen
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
 * inspector with the project summary, tabs (Parts, Design, Checks, Quotes) and the cost summary with Create quote.
 */
export function ProjectScreen({ project, projectId, profile, crumbs, ...mode }: {
  project: ProjectInput;
  /** Stored id of the project: quote documents are numbered from it. */
  projectId: string;
  profile: CompanyProfile;
  /** Breadcrumb before the project's own name. */
  crumbs: Crumb[];
} & (Live | Stored)) {
  const { t, intl } = useI18n();
  const stored = mode.stored;
  const live = stored ? null : (mode as Live);
  const [market, setMarket] = useState(profile.pricing.markets[0]!.code);
  const channels = Object.keys(profile.pricing.channels);
  const [channel, setChannel] = useState(() => defaultChannel(profile));
  const [board, setBoard] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pdfTarget, setPdfTarget] = useState<PdfTarget | null>(null);
  const nav = useNav();

  // The design being edited, with its undo history; a stored quote shows its own design.
  const [history, setHistory] = useState<History<DesignInput>>(() => initHistory(project.design));
  const design = stored ? stored.quote.design : history.present;
  const session = useSession();
  const [tab, setTab] = useState<InspectorTab>(() => live?.initialTab ?? "parts");
  const editing = !!live && tab === "design";
  const [selection, setSelection] = useState<Selection>({ cabinet: 0, column: 0, section: null });
  const [view, setView] = useState<"2d" | "3d" | "sheets">(() => session.current().canvasView);
  const nesting = useNesting();
  // Reopened at the next launch: the live project's tab, and 2D/3D everywhere.
  useEffect(() => {
    if (!stored) session.update({ inspectorTab: tab });
  }, [session, stored, tab]);
  useEffect(() => session.update({ canvasView: view }), [session, view]);

  const result = useMemo(
    () => (stored ? { quote: stored.quote, issues: [] } : evaluate(design, profile, market, channel, nesting.resolve)),
    // `nesting.version` changes when a cutting plan arrives from the worker.
    [stored, design, profile, market, channel, nesting.resolve, nesting.version],
  );
  // While the design is invalid the screen keeps the last valid result, marked as not current.
  const lastValid = useRef<Quote | null>(null);
  if (result.quote) lastValid.current = result.quote;
  const quote = result.quote ?? lastValid.current;
  const current = result.quote !== null;
  // While the cutting plan of the design is computed, the screen keeps the last result that had one (its sheets, and
  // in optimised mode its price), dimmed: the total does not jump to the area estimate and back.
  const lastPlanned = useRef<Quote | null>(null);
  if (quote?.nesting) lastPlanned.current = quote;
  const planPending = !stored && current && !!quote && quote.nesting === null;
  const optimised = profile.nesting.mode === "optimised";
  const priceQuote = planPending && optimised && lastPlanned.current ? lastPlanned.current : quote;
  const autosave = useAutosave(design, current, live?.onSaveDesign);
  const layout = useMemo(() => (view === "3d" && quote ? layoutParts(quote, profile) : null), [view, quote, profile]);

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
  const machiningSource = useMemo(() => (quote && result.quote ? { quote, profile } : null), [quote, result.quote, profile]);
  if (!quote) return <InvalidDesign crumbs={crumbs} name={project.name} issues={result.issues} />;

  const cabIndex = Math.min(selection.cabinet, quote.cabinets.length - 1);
  const cab = quote.cabinets[cabIndex]!;
  const messages = current ? quote.messages : [];
  const attention = messages.filter((m) => m.level !== "info");
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const flagged = new Set(attention.map((m) => m.partId).filter(Boolean));
  const priced = current && quote.price !== null;

  const parts = quote.parts.filter((p) => (!board || p.boardId === board) && (!flaggedOnly || flagged.has(p.id)));
  const partOfSource = hoveredSource ? quote.parts.find((p) => p.sources.includes(hoveredSource))?.id ?? null : null;
  const activePart = hoveredPart ?? partOfSource;
  const highlight = new Set(quote.parts.find((p) => p.id === activePart)?.sources ?? []);
  const material = quote.costLines.filter((l) => l.category === "material");
  const bandThickness = (id: string) => profile.edgeBands.find((e) => e.id === id)?.thickness;
  const front = profile.boards.find((b) => b.id === cab.frontBoardId)?.color;

  const selectSource = (src: string) => {
    const hit = selectionOfPath(design, src);
    if (!hit) return;
    setSelection((sel) => ({ cabinet: hit.cabinet, column: hit.column ?? (hit.cabinet === sel.cabinet ? sel.column : 0), section: hit.column === null ? null : hit.section }));
  };

  const create = async (): Promise<QuoteSummary | null> => {
    if (!live || !priced || saving || planPending) return null;
    setSaving(true);
    try {
      await autosave.flush();
      const snapshot = createQuote(design, profile, { market, channel, now: new Date(), nesting: nesting.resolve });
      if (!snapshot.nesting) return null; // the plan is still being computed (Create quote waits for it)
      const saved = await live.onCreateQuote(snapshot);
      setSaveError(null);
      toast.success(t.quotes.saved(saved.number), { action: { label: t.inspector.viewQuote, onClick: () => live.onOpenQuote(saved) } });
      return saved;
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setSaving(false);
    }
  };
  const details = { id: projectId, name: project.name, customer: project.customer };
  const sanity = current && quote.price && similar.ranked ? priceSanity({ net: quote.price.net, currency: quote.market.currency, design }, similar.ranked) : null;
  /** Keeps the design (or a stored quote) as a draft past job, then offers to open it. */
  const toLibrary = async (summary?: QuoteSummary) => {
    try {
      let job;
      if (summary) {
        const full = await platform.projects.getQuote(summary.id);
        if (!full) return;
        job = await addQuoteToLibrary({ projectId, name: project.name, customer: project.customer, stored: full, notes: t.library.fromQuoteNotes(full.number, project.name) });
      } else {
        await autosave.flush();
        job = await addProjectToLibrary({ projectId, name: project.name, customer: project.customer, design, quote: current && !(planPending && optimised) ? quote : null, notes: t.library.fromProjectNotes(project.name) });
      }
      toast.success(t.library.addedToLibrary(job.title), { action: { label: t.library.openInLibrary, onClick: () => nav.openLibrary({ kind: "job", id: job.id }) } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };
  /** Opens the PDF dialog for a stored quote of this project, with the profile version it was priced with. */
  const openPdf = async (summary: QuoteSummary) => {
    try {
      const full = await platform.projects.getQuote(summary.id);
      if (!full) return;
      setPdfTarget({ stored: full, project: details, priced: (await pricedWith(full, profile)) ?? profile });
    } catch (e) {
      toast.error(t.pdf.error(e instanceof Error ? e.message : String(e)));
    }
  };
  const createAndPdf = async () => {
    const saved = await create();
    if (saved) await openPdf(saved);
  };
  const dateTime = (iso: string) => new Date(iso).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" });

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

  const pdfItem = stored ? (
    <DropdownMenuItem disabled={!stored.quote.price} onSelect={() => setPdfTarget({ stored, project: details, priced: profile })}>
      <FileText />{t.exports.quotePdf}
    </DropdownMenuItem>
  ) : (
    <DropdownMenuItem disabled={!priced || saving || planPending} onSelect={() => void createAndPdf()}>
      <FileText />{t.exports.createQuotePdf}
    </DropdownMenuItem>
  );
  const pdfReason = stored ? (stored.quote.price ? null : t.exports.noPdf) : priced ? (planPending ? t.sheets.optimising : null) : current ? t.project.resolveBlocking : t.editor.incompleteHint;
  const exportMenu = (
    <ExportMenu project={project.name} quote={quote} quoteNumber={stored ? stored.number : null} profiles={[profile]} layoutProfile={profile}
      disabled={current ? null : t.editor.incompleteHint}
      cuttingPlan={quote.nesting ? { nesting: quote.nesting, date: quote.createdAt } : null}
      cuttingPlanReason={stored ? t.sheets.storedWithoutPlan : t.sheets.optimising}
      pdf={<>{pdfItem}{pdfReason && current && <p className="px-2 py-1 text-2xs text-muted-foreground">{pdfReason}</p>}</>} />
  );

  const top = (
    <TopBar crumbs={stored ? [...crumbs, { label: project.name, onClick: (mode as Stored).onBack }, { label: t.quotes.number(stored.number) }] : [...crumbs, { label: project.name }]} status={status}>
      {stored ? (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="outline" className="min-w-0 shrink text-muted-foreground" tabIndex={0}>
                <Lock aria-hidden="true" />
                <span className="truncate">{t.inspector.readOnly}</span>
              </Badge>
            </TooltipTrigger>
            <TooltipContent>{t.quotes.readOnly(dateTime(stored.createdAt))}</TooltipContent>
          </Tooltip>
          {exportMenu}
        </>
      ) : (
        <>
          <IconButton label={t.project.readDrawing} hint={t.project.readDrawingHint}
            onClick={async () => { await autosave.flush(); live!.onReadDrawing(); }}>
            <FileScan />
          </IconButton>
          <IconButton label={t.library.addToLibrary} hint={t.library.addToLibraryHint} onClick={() => void toLibrary()}>
            <LibraryBig />
          </IconButton>
          <IconButton label={t.editor.edit} aria-pressed={editing} onClick={() => setTab(editing ? "parts" : "design")}
            className={cn(editing && "bg-primary-soft text-primary-ink hover:bg-primary-soft hover:text-primary-ink")}>
            <PencilRuler />
          </IconButton>
          {exportMenu}
        </>
      )}
    </TopBar>
  );

  return (
    <Screen top={top}>
      <div className="flex min-h-0 min-w-0 flex-1 gap-3">
        {/* Canvas ------------------------------------------------------------------------------------------ */}
        <section aria-label={t.project.drawing} className="@container/canvas canvas-grid relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border">
          <div className={cn("absolute inset-0", !current && "opacity-50")}>
            {view === "sheets" ? (
              <SheetsView nesting={stored ? stored.quote.nesting : (quote.nesting ?? lastPlanned.current?.nesting)} parts={quote.parts} boards={profile.boards}
                activePart={activePart} onHoverPart={setHoveredPart} pending={planPending} storedWithoutPlan={!!stored && !stored.quote.nesting} caption={current} />
            ) : view === "3d" && layout ? (
              <ErrorBoundary fallback={<p className="absolute inset-x-4 top-16 text-xs text-foreground" role="status">{t.preview3d.unavailable}</p>}>
                <Suspense fallback={<p className="absolute inset-x-4 top-16 text-xs text-muted-foreground" role="status">{t.preview3d.loading}</p>}>
                  <Preview3D layout={layout} boards={profile.boards} activePart={activePart} onHoverPart={setHoveredPart}
                    onSelectSource={editing && current ? selectSource : undefined} />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <div className="absolute inset-x-3 top-14 bottom-7">
                <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource}
                  onSelectSource={editing && current ? selectSource : undefined}
                  selected={editing && current ? { column: selection.column, section: selection.section } : null} />
              </div>
            )}
          </div>

          <div className="floating absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 p-1">
            <Segmented label={t.preview3d.view} value={view} onChange={setView} className="border-0"
              options={[{ value: "2d", label: t.preview3d.twoD }, { value: "3d", label: t.preview3d.threeD }, { value: "sheets", label: t.sheets.mode }]} />
            {view === "2d" && quote.cabinets.length > 1 && (
              <Select value={String(cabIndex)} onValueChange={(v) => setSelection({ cabinet: Number(v), column: 0, section: null })}>
                <SelectTrigger size="sm" aria-label={t.editor.cabinet} className="min-w-0 border-0 shadow-none dark:bg-transparent"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {quote.cabinets.map((c, k) => <SelectItem key={c.id} value={String(k)}>{t.editor.cabinetOption(k + 1, c.name || c.id)}</SelectItem>)}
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
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {stored ? `${t.quotes.number(stored.number)} · ${dateTime(stored.createdAt)}` : project.customer}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {cab.width} × {cab.height} × {cab.depth} mm · {t.project.columns(cab.columns.length)}
              </p>
            </div>
            <Chip color={front} size="header" />
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as InspectorTab)} className="min-h-0 flex-1 gap-0">
            <TabsList variant="line" className="h-11! w-full shrink-0 justify-start gap-0 border-b px-2 py-0 short:h-10! @[440px]:gap-1 @[440px]:px-4">
              <TabTrigger value="parts" label={t.inspector.tabs.parts} count={quote.parts.length} />
              {live && <TabTrigger value="design" label={t.inspector.tabs.design} />}
              <TabTrigger value="checks" label={t.inspector.tabs.checks} count={messages.length}
                tone={blocking ? "block" : attention.length ? "warn" : undefined} />
              {live && <TabTrigger value="quotes" label={t.inspector.tabs.quotes} count={live.quotes?.length} />}
              <TabTrigger value="similar" label={t.inspector.tabs.similar} count={similar.ranked?.length} icon={<LibraryBig />} />
            </TabsList>

            <TabsContent value="parts" className="flex min-h-0 flex-col">
              <div className={cn("flex min-h-0 flex-1 flex-col", !current && "opacity-50")}>
                {/* The legend and the flagged parts scroll with the table, so a short window gives the rows the room. */}
                <PartsList parts={parts} total={quote.parts.length} boards={profile.boards} messages={messages}
                  hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} machining={machiningSource}
                  before={<>
                    <BoardLegend boards={profile.boards} material={material} selected={board} onSelect={setBoard} />
                    {flaggedOnly && <MessageList t={t} messages={attention} parts={quote.parts} onHover={setHoveredPart} compact />}
                  </>} />
              </div>
            </TabsContent>

            {live && (
              <TabsContent value="design" className="flex min-h-0 flex-col">
                <DesignEditor design={design} resolved={current ? quote.cabinets : null} messages={messages} issues={result.issues}
                  boards={profile.boards} defaults={profile.construction} selection={{ ...selection, cabinet: cabIndex }} onSelect={setSelection}
                  onChange={change} status={autosave.status}
                  undo={{ canUndo: canUndo(history), canRedo: canRedo(history), onUndo: doUndo, onRedo: doRedo }} />
              </TabsContent>
            )}

            <TabsContent value="checks" className="min-h-0 overflow-auto">
              {!current ? (
                <p className="px-6 py-4 text-xs font-medium text-foreground">{t.editor.incompleteHint}</p>
              ) : messages.length === 0 ? (
                <p className="px-6 py-4 text-xs text-muted-foreground">{t.inspector.noChecks}</p>
              ) : (
                <MessageList t={t} messages={messages} parts={quote.parts} onHover={setHoveredPart} />
              )}
            </TabsContent>

            {live && (
              <TabsContent value="quotes" className="min-h-0 overflow-auto">
                <QuoteList quotes={live.quotes} onOpen={live.onOpenQuote} onPdf={(q) => void openPdf(q)} onLibrary={(q) => void toLibrary(q)} />
              </TabsContent>
            )}

            <TabsContent value="similar" className="min-h-0 overflow-auto px-6 py-4">
              <SimilarList ranked={similar.ranked} loading={similar.loading} model={similar.model} design={current ? design : null}
                net={current ? (quote.price?.net ?? null) : null} currency={quote.market.currency} />
            </TabsContent>
          </Tabs>

          <CostSummary quote={priceQuote ?? quote} current={current} stored={!!stored} editing={editing} sanity={sanity} onSimilar={() => setTab("similar")}
            settling={planPending && optimised}
            market={market} channel={channel} channels={channels} markets={profile.pricing.markets}
            onMarket={setMarket} onChannel={setChannel}>
            {live && (
              <>
                <CreateQuote priced={priced && !planPending} saving={saving}
                  reason={priced ? (planPending ? t.sheets.optimising : null) : current ? t.project.resolveBlocking : t.editor.incompleteHint} onCreate={() => void create()} />
                {saveError && <p className="text-xs font-medium text-foreground" role="alert">{t.quotes.saveError(saveError)}</p>}
              </>
            )}
          </CostSummary>
        </aside>
      </div>
      <QuotePdfDialog target={pdfTarget} onClose={() => setPdfTarget(null)} onOpenProfile={() => { setPdfTarget(null); nav.go("profile"); }} />
    </Screen>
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
  parts: Quote["parts"];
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

function QuoteList({ quotes, onOpen, onPdf, onLibrary }: {
  quotes: QuoteSummary[] | undefined;
  onOpen: (q: QuoteSummary) => void;
  onPdf: (q: QuoteSummary) => void;
  onLibrary: (q: QuoteSummary) => void;
}) {
  const { t, intl } = useI18n();
  if (!quotes) return null;
  if (quotes.length === 0) return <p className="px-6 py-4 text-xs leading-relaxed text-muted-foreground">{t.quotes.none}</p>;
  return (
    <div className="grid gap-1 px-4 py-3">
      <p className="px-2 pb-2 text-xs leading-relaxed text-muted-foreground">{t.quotes.intro}</p>
      <ul className="grid gap-0.5" aria-label={t.quotes.title}>
        {quotes.map((q) => (
          <li key={q.id} className="group flex items-center gap-1 rounded-lg transition-colors hover:bg-accent">
            <button type="button" onClick={() => onOpen(q)} aria-label={t.quotes.open(q.number)}
              className="grid min-w-0 flex-1 gap-0.5 rounded-lg px-2 py-2.5 text-left">
              <span className="flex items-baseline gap-2">
                <span className="font-semibold">{t.quotes.number(q.number)}</span>
                <span className="flex-1" />
                <span className={cn("font-semibold", q.gross === null && "font-normal text-muted-foreground")}>
                  {q.gross === null ? t.quotes.noPrice : money(q.gross, { code: q.market, currency: q.currency })}
                </span>
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {new Date(q.createdAt).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" })} · {q.market} · {q.currency} · {q.channel}
              </span>
              <span className="truncate text-2xs text-faint">{t.quotes.versions(q.engineVersion, q.profileId, q.profileVersion)}</span>
            </button>
            {q.gross !== null && (
              <IconButton label={`${t.exports.quotePdf.replace(/…$/, "")} · ${t.quotes.number(q.number)}`} hint={t.exports.quotePdf} size="icon-sm"
                className="mr-1.5" onClick={() => onPdf(q)}>
                <FileText />
              </IconButton>
            )}
            <IconButton label={t.library.addQuoteToLibrary(q.number)} hint={t.library.addToLibraryHint} size="icon-sm"
              className={cn(q.gross === null ? "mr-1.5" : "-ml-1 mr-1.5")} onClick={() => onLibrary(q)}>
              <LibraryBig />
            </IconButton>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Foot of the inspector: market and channel, cost lines and the total (DESIGN.md: Cost summary), then the action. */
/** The cost lines are shown by default from this window height; below it the summary starts with the total only. */
const TALL_WINDOW = "(min-height: 761px)";

function CostSummary({ quote, current, stored, editing, sanity, onSimilar, market, channel, markets, channels, onMarket, onChannel, settling = false, children }: {
  quote: Quote;
  /** The cutting plan of the design is being computed: the amounts shown are the last ones priced with a plan. */
  settling?: boolean;
  /** Neutral note when the net is far from similar past jobs (informational; never engine colours). */
  sanity: PriceSanity | null;
  onSimilar: () => void;
  current: boolean;
  stored: boolean;
  /** While editing the design: only the total, so the editor keeps its height. */
  editing: boolean;
  market: string;
  channel: string;
  markets: Array<{ code: string; currency: string }>;
  channels: string[];
  onMarket: (m: string) => void;
  onChannel: (c: string) => void;
  children?: ReactNode;
}) {
  const { t, intl } = useI18n();
  // The cost lines fold away on short windows (the parts list needs the height) and while editing; the user's choice
  // holds once made.
  const tall = useMediaQuery(TALL_WINDOW);
  const [opened, setOpened] = useState<boolean | null>(null);
  const details = opened ?? tall;
  const compact = editing || !details;
  const detailsId = useId();
  return (
    <section aria-label={t.inspector.price} className="grid gap-3 border-t px-6 pt-4 pb-5 short:gap-1.5 short:pt-2.5 short:pb-3.5">
      <div className="flex min-w-0 items-center gap-1.5">
        <h3 className="mr-auto text-xs font-semibold text-muted-foreground">{t.inspector.price}</h3>
        {!editing && current && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-expanded={details} aria-controls={detailsId} aria-label={details ? t.inspector.hideDetails : t.inspector.showDetails}
                className="-order-1 -ml-1.5 text-muted-foreground" onClick={() => setOpened(!details)}>
                <ChevronRight className={cn("transition-transform", details && "rotate-90")} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{details ? t.inspector.hideDetails : t.inspector.showDetails}</TooltipContent>
          </Tooltip>
        )}
        {stored ? (
          <span className="truncate text-xs text-muted-foreground">
            <span className="sr-only">{t.project.market} </span>{quote.market.code} · {quote.market.currency}
            {" · "}<span className="sr-only">{t.project.channel} </span>{quote.channel}
          </span>
        ) : (
          <>
            <Select value={market} onValueChange={onMarket}>
              <SelectTrigger size="sm" aria-label={t.project.market} className="min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent>
                {markets.map((m) => <SelectItem key={m.code} value={m.code}>{m.code} · {m.currency}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={channel} onValueChange={onChannel}>
              <SelectTrigger size="sm" aria-label={t.project.channel} className="min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent>
                {channels.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {settling && <p className="-mb-1 text-2xs text-muted-foreground" role="status">{t.sheets.optimising}</p>}
      {!current ? (
        <p className="font-medium text-foreground">{t.editor.noPrice}</p>
      ) : compact ? (
        quote.price ? (
          <dl className={cn("flex items-baseline justify-between gap-4 transition-opacity", settling && "opacity-50")}>
            <dt className="truncate font-medium">{t.project.totalInclVat}</dt>
            <dd className="text-xl font-semibold text-primary-ink">{money(quote.price.gross, quote.market)}</dd>
          </dl>
        ) : <p className="font-medium text-block-foreground">{t.project.noPrice}</p>
      ) : (
        <dl id={detailsId} className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 transition-opacity", settling && "opacity-50")} aria-busy={settling || undefined}>
          <dt className="truncate text-muted-foreground">{t.project.productionCost}</dt>
          <dd className="text-right">{costMoney(quote.totalCost, quote.costCurrency)}</dd>
          {quote.price ? (
            <>
              <dt className="truncate text-muted-foreground">{t.project.net(quote.channel, quote.coefficient)}</dt>
              <dd className="text-right">{money(quote.price.net, quote.market)}</dd>
              <dt className="truncate text-muted-foreground">{t.project.vat(percent(quote.price.vatRate, intl))}</dt>
              <dd className="text-right">{money(quote.price.vat, quote.market)}</dd>
              <div className="col-span-2 mt-1.5 flex items-baseline justify-between gap-4 border-t pt-2">
                <dt className="truncate font-medium">{t.project.totalInclVat}</dt>
                <dd className="text-2xl font-semibold text-primary-ink">{money(quote.price.gross, quote.market)}</dd>
              </div>
            </>
          ) : (
            <dd className="col-span-2 mt-1 font-medium text-block-foreground">{t.project.noPrice}</dd>
          )}
        </dl>
      )}
      {sanity && current && quote.price && !compact && <SanityNote sanity={sanity} market={quote.market} onSimilar={onSimilar} />}
      <p className={cn("hidden text-2xs text-faint", !compact && "@[400px]:block")}>
        {quote.weightKg} kg · {stored ? t.quotes.versions(quote.engineVersion, quote.profileId, quote.profileVersion) : t.project.engine(quote.engineVersion)}
      </p>
      {children}
    </section>
  );
}

/** How far the net is from similar past jobs: a neutral note that opens the Similar tab. */
function SanityNote({ sanity, market, onSimilar }: { sanity: PriceSanity; market: Quote["market"]; onSimilar: () => void }) {
  const { t, intl } = useI18n();
  const share = pct(Math.abs(sanity.deviation), intl);
  const text = sanity.deviation > 0 ? t.library.similar.sanityAbove(share, sanity.jobs) : t.library.similar.sanityBelow(share, sanity.jobs);
  return (
    <button type="button" onClick={onSimilar} title={t.library.similar.sanityHint(money(sanity.expected, market))}
      className="flex min-w-0 items-start gap-1.5 rounded-md bg-muted px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
      <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0">{text}<span className="sr-only">. {t.library.similar.sanityHint(money(sanity.expected, market))}</span></span>
    </button>
  );
}

/** The screen's one primary action. Without a price it stays focusable and says why in a tooltip. */
function CreateQuote({ priced, saving, reason, onCreate }: { priced: boolean; saving: boolean; reason: string | null; onCreate: () => void }) {
  const { t } = useI18n();
  const reasonId = useId();
  const button = (
    <Button size="lg" className="w-full short:h-10 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      aria-disabled={!priced || saving || undefined} aria-describedby={reason ? reasonId : undefined}
      onClick={() => priced && !saving && onCreate()}>
      {saving ? t.quotes.saving : t.project.createQuote}
    </Button>
  );
  if (!reason) return button;
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
      <span id={reasonId} className="sr-only">{reason}</span>
    </>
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
