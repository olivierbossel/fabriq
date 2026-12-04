import { createQuote, layoutParts, parseProfile, type CompanyProfileInput, type DesignInput, type InputIssue, type Quote } from "@timbr/engine";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoardLegend } from "../components/BoardLegend";
import { Chip } from "../components/Chip";
import { DesignEditor, type SaveStatus } from "../components/DesignEditor";
import { Elevation } from "../components/Elevation";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Switch } from "../components/Field";
import { PartsList } from "../components/PartsList";
import { selectionOfPath, type Selection } from "../lib/design-edit";
import { defaultChannel, evaluate } from "../lib/evaluate";
import { costMoney, money, percent } from "../lib/format";
import { canRedo, canUndo, initHistory, record, redo, undo, type History } from "../lib/history";
import { useI18n } from "../i18n";
import { issueText, messageText } from "../lib/labels";
import type { ProjectInput, QuoteSummary, StoredQuote } from "../lib/projects";

/** three.js is large: the 3D view is its own chunk, loaded the first time 3D is chosen. */
const Preview3D = lazy(() => import("../components/Preview3D"));

const selectClass =
  "rounded-md border border-line bg-sheet py-1 pr-6 pl-2 text-sm font-medium text-ink hover:border-ink-faint";

/** Live: the engine computes the quote from the project's design; "Create quote" stores it. */
interface Live {
  stored?: undefined;
  quoteCount: number;
  onCreateQuote: (quote: Quote) => Promise<QuoteSummary>;
  onOpenQuotes: () => void;
  /** Stores the design of the project (autosave of the editor). */
  onSaveDesign: (design: DesignInput) => Promise<unknown>;
  /** Opens drawing intake for this project. */
  onReadDrawing: () => void;
}
/** Stored: a quote snapshot shown as stored, read-only and never recomputed. */
interface Stored {
  stored: StoredQuote;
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

export function ProjectScreen({ project, profileInput, back, ...mode }: {
  project: ProjectInput;
  profileInput: CompanyProfileInput;
  back: { label: string; onClick: () => void };
} & (Live | Stored)) {
  const { t, intl } = useI18n();
  const stored = mode.stored;
  const live = stored ? null : (mode as Live);
  const profile = useMemo(() => parseProfile(profileInput), [profileInput]);
  const [market, setMarket] = useState(profile.pricing.markets[0]!.code);
  const channels = Object.keys(profile.pricing.channels);
  const [channel, setChannel] = useState(() => defaultChannel(profile));
  const [board, setBoard] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<QuoteSummary | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // The design being edited, with its undo history; a stored quote shows its own design.
  const [history, setHistory] = useState<History<DesignInput>>(() => initHistory(project.design));
  const design = stored ? stored.quote.design : history.present;
  const [editing, setEditing] = useState(false);
  const [pane, setPane] = useState<"design" | "parts">("design");
  const [selection, setSelection] = useState<Selection>({ cabinet: 0, column: 0, section: null });
  const [view, setView] = useState<"2d" | "3d">("2d");

  const result = useMemo(
    () => (stored ? { quote: stored.quote, issues: [] } : evaluate(design, profile, market, channel)),
    [stored, design, profile, market, channel],
  );
  // While the design is invalid the screen keeps the last valid result, marked as not current.
  const lastValid = useRef<Quote | null>(null);
  if (result.quote) lastValid.current = result.quote;
  const quote = result.quote ?? lastValid.current;
  const current = result.quote !== null;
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

  if (!quote) return <InvalidDesign back={back} name={project.name} issues={result.issues} />;

  const cabIndex = Math.min(selection.cabinet, quote.cabinets.length - 1);
  const cab = quote.cabinets[cabIndex]!;
  const attention = current ? quote.messages.filter((m) => m.level !== "info") : [];
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const flagged = new Set(attention.map((m) => m.partId).filter(Boolean));
  const cabinetNotes = current ? quote.messages.filter((m) => !m.partId) : [];
  const priced = current && quote.price !== null;

  const parts = quote.parts.filter((p) => (!board || p.boardId === board) && (!flaggedOnly || flagged.has(p.id)));
  const partOfSource = hoveredSource ? quote.parts.find((p) => p.sources.includes(hoveredSource))?.id ?? null : null;
  const activePart = hoveredPart ?? partOfSource;
  const highlight = new Set(quote.parts.find((p) => p.id === activePart)?.sources ?? []);
  const material = quote.costLines.filter((l) => l.category === "material");
  const bandThickness = (id: string) => profile.edgeBands.find((e) => e.id === id)?.thickness;
  const columns = cab.columns.length;

  const selectSource = (src: string) => {
    const hit = selectionOfPath(design, src);
    if (!hit) return;
    setSelection((sel) => ({ cabinet: hit.cabinet, column: hit.column ?? (hit.cabinet === sel.cabinet ? sel.column : 0), section: hit.column === null ? null : hit.section }));
  };
  const paneSwitch = (
    <Switch label={t.editor.panes} value={pane} className="min-[1536px]:hidden"
      options={[{ value: "design", label: t.editor.paneDesign }, { value: "parts", label: t.editor.paneParts }]} onChange={setPane} />
  );

  const create = async () => {
    if (!live || !current) return;
    setSaving(true);
    try {
      await autosave.flush();
      setSaved(await live.onCreateQuote(createQuote(design, profile, { market, channel, now: new Date() })));
      setSaveError(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };
  const dateTime = (iso: string) => new Date(iso).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" });

  return (
    <main className="grid min-h-0 min-w-0 grid-rows-[58px_minmax(0,1fr)_64px]">
      <header className="flex min-w-0 items-center gap-3.5 border-b border-line px-5">
        <button type="button" onClick={back.onClick} className="shrink-0 rounded-md text-ink-muted hover:text-ink">
          <span aria-hidden="true">‹ </span>{back.label}
        </button>
        <Chip color={profile.boards.find((b) => b.id === cab.frontBoardId)?.color} size="header" />
        <h1 className="min-w-[6rem] truncate text-[17px] leading-tight font-semibold">{project.name}</h1>
        {stored && <span className="shrink-0 font-semibold">{t.quotes.number(stored.number)}</span>}
        <span className="hidden min-w-0 truncate text-ink-muted lg:inline">
          {project.customer} · {cab.width} × {cab.height} × {cab.depth} mm · {t.project.columns(columns)}
        </span>
        {!current ? (
          <span title={t.editor.incompleteHint}
            className="shrink-0 rounded-full border border-ink-faint px-2.5 py-0.5 text-xs font-medium text-ink">{t.editor.incomplete}</span>
        ) : attention.length > 0 ? (
          <button
            type="button"
            aria-pressed={flaggedOnly}
            onClick={() => setFlaggedOnly((v) => !v)}
            title={attention.map((m) => messageText(t, m)).join("\n")}
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              blocking ? "border-block-line bg-block-bg text-block-ink" : "border-warn-line bg-warn-bg text-warn-ink"
            } ${flaggedOnly ? "ring-2 ring-current/40" : ""}`}
          >
            {blocking ? t.project.blocking(blocking) : t.project.warnings(attention.length)}
            {flaggedOnly ? t.project.showing : ""}
          </button>
        ) : (
          <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-ink-muted">{t.project.noWarnings}</span>
        )}
        <span className="flex-1" />
        {stored ? (
          <span className="min-w-0 truncate text-xs text-ink-muted">{t.quotes.readOnly(dateTime(stored.createdAt))}</span>
        ) : (
          <>
            {/* Below 1100px the confirmation is announced only: the Quotes count shows it. Errors always show. */}
            <span className={`shrink-0 text-xs text-ink-muted ${saveError ? "" : "sr-only min-[1100px]:not-sr-only"}`} role="status">
              {saveError ? <span className="font-medium text-ink">{t.quotes.saveError(saveError)}</span>
                : saving ? t.quotes.saving
                : saved ? <>{t.quotes.saved(saved.number)}<span className="hidden xl:inline"> · {new Date(saved.createdAt).toLocaleTimeString(intl, { hour: "2-digit", minute: "2-digit" })}</span></>
                : null}
            </span>
            <button type="button" title={t.project.readDrawingHint}
              onClick={async () => { await autosave.flush(); live!.onReadDrawing(); }}
              className="shrink-0 rounded-md border border-line bg-sheet px-3 py-1.5 font-medium text-ink hover:border-ink-faint">
              <span className="min-[1240px]:hidden">{t.project.readDrawingShort}</span>
              <span className="hidden min-[1240px]:inline">{t.project.readDrawing}</span>
            </button>
            <button type="button" onClick={live!.onOpenQuotes}
              className="shrink-0 rounded-md border border-line bg-sheet px-3 py-1.5 font-medium text-ink hover:border-ink-faint">
              {t.quotes.button(live!.quoteCount)}
            </button>
            <button type="button" aria-pressed={editing} onClick={() => setEditing((v) => !v)} title={editing ? t.editor.close : t.editor.edit}
              className={`shrink-0 rounded-md border bg-sheet px-3 py-1.5 font-medium text-ink hover:border-ink-faint ${editing ? "border-accent ring-1 ring-accent" : "border-line"}`}>
              <span className="min-[1100px]:hidden">{editing ? t.editor.closeShort : t.editor.editShort}</span>
              <span className="hidden min-[1100px]:inline">{editing ? t.editor.close : t.editor.edit}</span>
            </button>
            <button type="button" onClick={create} disabled={!priced || saving}
              title={priced ? undefined : current ? t.project.resolveBlocking : t.editor.incompleteHint}
              className="shrink-0 rounded-md border border-accent bg-accent px-3.5 py-1.5 font-medium text-white hover:bg-accent-hover disabled:border-line disabled:bg-line disabled:text-ink-muted">
              {t.project.createQuote}
            </button>
          </>
        )}
      </header>

      <div className={`grid min-h-0 gap-3.5 px-5 py-3.5 ${editing
        ? "grid-cols-[minmax(220px,36%)_minmax(0,1fr)] min-[1100px]:grid-cols-[minmax(260px,33%)_minmax(0,1fr)] min-[1536px]:grid-cols-[minmax(280px,30%)_23rem_minmax(0,1fr)]"
        : "grid-cols-[minmax(220px,36%)_minmax(0,1fr)] min-[1100px]:grid-cols-[minmax(260px,33%)_minmax(0,1fr)] min-[1400px]:grid-cols-[minmax(280px,38%)_minmax(0,1fr)]"}`}>
        <section aria-label={t.project.drawing} className="relative min-h-0 overflow-hidden rounded-lg border border-line bg-sheet">
          <div className="absolute inset-x-3.5 top-2.5 z-10 flex items-center gap-2">
            <p className={`min-w-0 flex-1 truncate text-2xs ${current ? "text-ink-muted" : "font-medium text-ink"}`}>
              {!current ? t.editor.lastValid : view === "3d" ? t.preview3d.caption : t.project.elevationCaption}
            </p>
            {view === "2d" && quote.cabinets.length > 1 && (
              <select aria-label={t.editor.cabinet} value={cabIndex}
                className="min-w-0 rounded-md border border-line bg-sheet py-0.5 pr-6 pl-2 text-xs font-medium text-ink hover:border-ink-faint"
                onChange={(e) => setSelection({ cabinet: Number(e.target.value), column: 0, section: null })}>
                {quote.cabinets.map((c, k) => <option key={c.id} value={k}>{t.editor.cabinetOption(k + 1, c.name || c.id)}</option>)}
              </select>
            )}
            <Switch label={t.preview3d.view} value={view} onChange={setView}
              options={[{ value: "2d", label: t.preview3d.twoD }, { value: "3d", label: t.preview3d.threeD }]} />
          </div>
          <div className={`absolute inset-x-2 top-10 bottom-2 ${current ? "" : "opacity-50"}`}>
            {view === "3d" && layout ? (
              <ErrorBoundary fallback={<p className="px-1.5 text-xs text-ink" role="status">{t.preview3d.unavailable}</p>}>
                <Suspense fallback={<p className="px-1.5 text-xs text-ink-muted" role="status">{t.preview3d.loading}</p>}>
                  <Preview3D layout={layout} boards={profile.boards} activePart={activePart} onHoverPart={setHoveredPart}
                    onSelectSource={editing && current ? selectSource : undefined} />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource}
                onSelectSource={editing && current ? selectSource : undefined}
                selected={editing && current ? { column: selection.column, section: selection.section } : null} />
            )}
          </div>
        </section>

        {editing && live && (
          <section aria-label={t.editor.title}
            className={`min-h-0 min-w-0 flex-col rounded-lg border border-line bg-sheet ${pane === "design" ? "flex" : "hidden min-[1536px]:flex"}`}>
            <DesignEditor design={design} resolved={current ? quote.cabinets : null} messages={current ? quote.messages : []} issues={result.issues}
              boards={profile.boards} defaults={profile.construction} selection={{ ...selection, cabinet: cabIndex }} onSelect={setSelection}
              onChange={change} status={autosave.status} lead={paneSwitch}
              undo={{ canUndo: canUndo(history), canRedo: canRedo(history), onUndo: doUndo, onRedo: doRedo }} />
          </section>
        )}

        <section aria-label={t.project.partsList}
          className={`min-h-0 min-w-0 flex-col rounded-lg border border-line bg-sheet ${editing && pane === "design" ? "hidden min-[1536px]:flex" : "flex"}`}>
          {editing && <div className="border-b border-line-soft px-3.5 py-2 min-[1536px]:hidden">{paneSwitch}</div>}
          <div className={`flex min-h-0 flex-1 flex-col ${current ? "" : "opacity-50"}`}>
            <BoardLegend boards={profile.boards} material={material} selected={board} onSelect={setBoard} />
            {(cabinetNotes.length > 0 || flaggedOnly) && (
              <ul className="border-b border-line-soft px-3.5 py-2 text-xs" aria-label={t.project.checks}>
                {cabinetNotes.map((m, i) => <li key={`c${i}`} className="text-ink-muted">{messageText(t, m)}</li>)}
                {flaggedOnly && attention.filter((m) => m.partId).map((m, i) => {
                  const part = quote.parts.find((p) => p.id === m.partId);
                  return (
                    <li key={`p${i}`} className={m.level === "blocking" ? "text-block-ink" : "text-warn-ink"}>
                      <span className="font-semibold">{m.partId} {part ? t.role[part.role] : ""}</span> · {messageText(t, m)}
                    </li>
                  );
                })}
              </ul>
            )}
            <PartsList parts={parts} total={quote.parts.length} boards={profile.boards} messages={current ? quote.messages : []}
              hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} />
          </div>
        </section>
      </div>

      <footer className="flex min-w-0 items-center gap-4 border-t lg:gap-7 border-line bg-strip px-5">
        {current && <Amount label={t.project.productionCost} value={costMoney(quote.totalCost, quote.costCurrency)} />}
        {!current ? (
          <p className="font-medium text-ink">{t.editor.noPrice}</p>
        ) : quote.price ? (
          <>
            <Amount label={t.project.net(quote.channel, quote.coefficient)} value={money(quote.price.net, quote.market)} />
            <Amount label={t.project.vat(percent(quote.price.vatRate, intl))} value={money(quote.price.vat, quote.market)} />
            <Amount label={t.project.totalInclVat} value={money(quote.price.gross, quote.market)} total />
          </>
        ) : (
          <p className="font-medium text-block-ink">{t.project.noPrice}</p>
        )}
        <span className="flex-1" />
        {stored ? (
          <>
            <p className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="sr-only lg:not-sr-only">{t.project.market}</span>
              <span className="text-sm font-medium text-ink">{quote.market.code} · {quote.market.currency}</span>
            </p>
            <p className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="sr-only lg:not-sr-only">{t.project.channel}</span>
              <span className="text-sm font-medium text-ink">{quote.channel}</span>
            </p>
          </>
        ) : (
          <>
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="sr-only lg:not-sr-only">{t.project.market}</span>
              <select className={selectClass} value={market} onChange={(e) => setMarket(e.target.value)}>
                {profile.pricing.markets.map((m) => <option key={m.code} value={m.code}>{m.code} · {m.currency}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="sr-only lg:not-sr-only">{t.project.channel}</span>
              <select className={selectClass} value={channel} onChange={(e) => setChannel(e.target.value)}>
                {channels.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </>
        )}
        <span className="hidden text-xs text-ink-muted min-[1400px]:inline">{quote.weightKg} kg · {stored ? t.quotes.versions(quote.engineVersion, quote.profileId, quote.profileVersion) : t.project.engine(quote.engineVersion)}</span>
      </footer>
    </main>
  );
}

/** A stored design the engine rejects and no valid result to show: the issues, and the way back. */
function InvalidDesign({ back, name, issues }: { back: { label: string; onClick: () => void }; name: string; issues: InputIssue[] }) {
  const { t } = useI18n();
  return (
    <main className="min-h-0 overflow-auto px-8 py-7">
      <button type="button" onClick={back.onClick} className="rounded-md text-ink-muted hover:text-ink">
        <span aria-hidden="true">‹ </span>{back.label}
      </button>
      <h1 className="mt-2 text-[17px] leading-tight font-semibold">{name}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed text-ink" role="alert">{t.editor.noDesign}</p>
      <ul className="mt-2 grid gap-0.5 text-xs text-ink-muted">
        {issues.map((i, k) => <li key={k}>{i.path} · {issueText(t, i)}</li>)}
      </ul>
    </main>
  );
}

function Amount({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  return (
    <div className="flex shrink-0 flex-col">
      <span className="text-2xs text-ink-muted">{label}</span>
      <strong className={total ? "text-xl leading-tight font-semibold text-accent-ink" : "text-[15px] leading-tight font-semibold"}>{value}</strong>
    </div>
  );
}
