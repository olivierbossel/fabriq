import { createQuote, parseProfile, type CompanyProfileInput, type Quote } from "@timbr/engine";
import { useMemo, useState } from "react";
import { BoardLegend } from "../components/BoardLegend";
import { Chip } from "../components/Chip";
import { Elevation } from "../components/Elevation";
import { PartsList } from "../components/PartsList";
import { costMoney, money, percent } from "../lib/format";
import { useI18n } from "../i18n";
import { messageText } from "../lib/labels";
import type { ProjectInput, QuoteSummary, StoredQuote } from "../lib/projects";

const selectClass =
  "rounded-md border border-line bg-sheet py-1 pr-6 pl-2 text-sm font-medium text-ink hover:border-ink-faint";

/** Live: the engine computes the quote from the project's design; "Create quote" stores it. */
interface Live {
  stored?: undefined;
  quoteCount: number;
  onCreateQuote: (quote: Quote) => Promise<QuoteSummary>;
  onOpenQuotes: () => void;
}
/** Stored: a quote snapshot shown as stored, read-only and never recomputed. */
interface Stored {
  stored: StoredQuote;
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
  const [channel, setChannel] = useState(channels.includes("pro") ? "pro" : channels[0]!);
  const [board, setBoard] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<QuoteSummary | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const quote = useMemo(
    () => stored?.quote ?? createQuote(project.design, profile, { market, channel, now: new Date() }),
    [stored, project, profile, market, channel],
  );
  const cab = quote.cabinets[0]!;
  const attention = quote.messages.filter((m) => m.level !== "info");
  const blocking = attention.filter((m) => m.level === "blocking").length;
  const flagged = new Set(attention.map((m) => m.partId).filter(Boolean));
  const cabinetNotes = quote.messages.filter((m) => !m.partId);

  const parts = quote.parts.filter((p) => (!board || p.boardId === board) && (!flaggedOnly || flagged.has(p.id)));
  const partOfSource = hoveredSource ? quote.parts.find((p) => p.sources.includes(hoveredSource))?.id ?? null : null;
  const activePart = hoveredPart ?? partOfSource;
  const highlight = new Set(quote.parts.find((p) => p.id === activePart)?.sources ?? []);
  const material = quote.costLines.filter((l) => l.category === "material");
  const bandThickness = (id: string) => profile.edgeBands.find((e) => e.id === id)?.thickness;
  const columns = cab.columns.length;

  const create = async () => {
    if (!live) return;
    setSaving(true);
    try {
      setSaved(await live.onCreateQuote(createQuote(project.design, profile, { market, channel, now: new Date() })));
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
        {attention.length > 0 ? (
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
            <span className="shrink-0 text-xs text-ink-muted" role="status">
              {saveError ? <span className="font-medium text-ink">{t.quotes.saveError(saveError)}</span>
                : saving ? t.quotes.saving
                : saved ? <>{t.quotes.saved(saved.number)}<span className="hidden xl:inline"> · {new Date(saved.createdAt).toLocaleTimeString(intl, { hour: "2-digit", minute: "2-digit" })}</span></>
                : null}
            </span>
            <button type="button" disabled title={t.project.readDrawingHint}
              className="hidden shrink-0 rounded-md border border-line bg-sheet px-3 py-1.5 font-medium text-ink-faint min-[1240px]:block">
              {t.project.readDrawing}
            </button>
            <button type="button" onClick={live!.onOpenQuotes}
              className="shrink-0 rounded-md border border-line bg-sheet px-3 py-1.5 font-medium text-ink hover:border-ink-faint">
              {t.quotes.button(live!.quoteCount)}
            </button>
            <button type="button" onClick={create} disabled={!quote.price || saving}
              title={quote.price ? undefined : t.project.resolveBlocking}
              className="shrink-0 rounded-md border border-accent bg-accent px-3.5 py-1.5 font-medium text-white hover:bg-accent-hover disabled:border-line disabled:bg-line disabled:text-ink-muted">
              {t.project.createQuote}
            </button>
          </>
        )}
      </header>

      <div className="grid min-h-0 grid-cols-[minmax(220px,36%)_minmax(0,1fr)] min-[1100px]:grid-cols-[minmax(260px,33%)_minmax(0,1fr)] min-[1400px]:grid-cols-[minmax(280px,38%)_minmax(0,1fr)] gap-3.5 px-5 py-3.5">
        <section aria-label={t.project.drawing} className="relative min-h-0 overflow-hidden rounded-lg border border-line bg-sheet">
          <p className="absolute top-3 left-3.5 text-2xs text-ink-muted">{t.project.elevationCaption}</p>
          <div className="absolute inset-x-2 top-8 bottom-2">
            <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource} />
          </div>
        </section>

        <section aria-label={t.project.partsList} className="flex min-h-0 min-w-0 flex-col rounded-lg border border-line bg-sheet">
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
          <PartsList parts={parts} total={quote.parts.length} boards={profile.boards} messages={quote.messages}
            hovered={activePart} onHover={setHoveredPart} bandThickness={bandThickness} />
        </section>
      </div>

      <footer className="flex min-w-0 items-center gap-4 border-t lg:gap-7 border-line bg-strip px-5">
        <Amount label={t.project.productionCost} value={costMoney(quote.totalCost, quote.costCurrency)} />
        {quote.price ? (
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

function Amount({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  return (
    <div className="flex shrink-0 flex-col">
      <span className="text-2xs text-ink-muted">{label}</span>
      <strong className={total ? "text-xl leading-tight font-semibold text-accent-ink" : "text-[15px] leading-tight font-semibold"}>{value}</strong>
    </div>
  );
}
