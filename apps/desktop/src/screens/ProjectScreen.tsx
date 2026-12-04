import { createQuote, parseProfile, type CompanyProfileInput, type Quote } from "@craft/engine";
import { useMemo, useState } from "react";
import { BoardLegend } from "../components/BoardLegend";
import { Chip } from "../components/Chip";
import { Elevation } from "../components/Elevation";
import { PartsList } from "../components/PartsList";
import { costMoney, money, percent } from "../lib/format";
import { messageText, ROLE_LABEL } from "../lib/labels";
import type { sampleProject } from "../sample-project";

type Project = typeof sampleProject;

const selectClass =
  "rounded-md border border-line bg-sheet py-1 pr-6 pl-2 text-sm font-medium text-ink hover:border-ink-faint";

export function ProjectScreen({ project, profileInput }: { project: Project; profileInput: CompanyProfileInput }) {
  const profile = useMemo(() => parseProfile(profileInput), [profileInput]);
  const [market, setMarket] = useState(profile.pricing.markets[0]!.code);
  const channels = Object.keys(profile.pricing.channels);
  const [channel, setChannel] = useState(channels.includes("pro") ? "pro" : channels[0]!);
  const [board, setBoard] = useState<string | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const [created, setCreated] = useState<Quote[]>([]);

  const quote = useMemo(() => createQuote(project.design, profile, { market, channel, now: new Date() }), [project, profile, market, channel]);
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

  const create = () => {
    const q = createQuote(project.design, profile, { market, channel, now: new Date() });
    setCreated((list) => [...list, q]);
  };
  const last = created[created.length - 1];

  return (
    <main className="grid min-h-0 min-w-0 grid-rows-[58px_minmax(0,1fr)_64px]">
      <header className="flex min-w-0 items-center gap-3.5 border-b border-line px-5">
        <Chip color={profile.boards.find((b) => b.id === cab.frontBoardId)?.color} size="header" />
        <h1 className="min-w-[9rem] truncate text-[17px] leading-tight font-semibold">{project.name}</h1>
        <span className="hidden min-w-0 truncate text-ink-muted lg:inline">
          {project.customer} · {cab.width} × {cab.height} × {cab.depth} mm · {columns} {columns === 1 ? "column" : "columns"}
        </span>
        {attention.length > 0 ? (
          <button
            type="button"
            aria-pressed={flaggedOnly}
            onClick={() => setFlaggedOnly((v) => !v)}
            title={attention.map(messageText).join("\n")}
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              blocking ? "border-block-line bg-block-bg text-block-ink" : "border-warn-line bg-warn-bg text-warn-ink"
            } ${flaggedOnly ? "ring-2 ring-current/40" : ""}`}
          >
            {blocking ? `${blocking} blocking` : `${attention.length} ${attention.length === 1 ? "warning" : "warnings"}`}
            {flaggedOnly ? " · showing" : ""}
          </button>
        ) : (
          <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-ink-muted">No warnings</span>
        )}
        <span className="flex-1" />
        {last && (
          <span className="shrink-0 text-xs text-ink-muted" role="status">
            Quote {created.length} created<span className="hidden xl:inline"> {new Date(last.createdAt).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" })}</span> · not stored yet
          </span>
        )}
        <button type="button" disabled title="Comes with drawing intake (AI models)"
          className="hidden shrink-0 rounded-md border border-line bg-sheet px-3 py-1.5 font-medium text-ink-faint min-[1100px]:block">
          Read drawing
        </button>
        <button type="button" onClick={create} disabled={!quote.price}
          title={quote.price ? undefined : "Resolve the blocking checks first"}
          className="shrink-0 rounded-md border border-accent bg-accent px-3.5 py-1.5 font-medium text-white hover:bg-accent-hover disabled:border-line disabled:bg-line disabled:text-ink-muted">
          Create quote
        </button>
      </header>

      <div className="grid min-h-0 grid-cols-[minmax(220px,36%)_minmax(0,1fr)] min-[1100px]:grid-cols-[minmax(260px,33%)_minmax(0,1fr)] min-[1400px]:grid-cols-[minmax(280px,38%)_minmax(0,1fr)] gap-3.5 px-5 py-3.5">
        <section aria-label="Drawing" className="relative min-h-0 overflow-hidden rounded-lg border border-line bg-sheet">
          <p className="absolute top-3 left-3.5 text-2xs text-ink-muted">Front elevation · from the design · mm</p>
          <div className="absolute inset-x-2 top-8 bottom-2">
            <Elevation cabinet={cab} doorGap={profile.construction.doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource} />
          </div>
        </section>

        <section aria-label="Parts list" className="flex min-h-0 min-w-0 flex-col rounded-lg border border-line bg-sheet">
          <BoardLegend boards={profile.boards} material={material} selected={board} onSelect={setBoard} />
          {(cabinetNotes.length > 0 || flaggedOnly) && (
            <ul className="border-b border-line-soft px-3.5 py-2 text-xs" aria-label="Checks">
              {cabinetNotes.map((m, i) => <li key={`c${i}`} className="text-ink-muted">{messageText(m)}</li>)}
              {flaggedOnly && attention.filter((m) => m.partId).map((m, i) => {
                const part = quote.parts.find((p) => p.id === m.partId);
                return (
                  <li key={`p${i}`} className={m.level === "blocking" ? "text-block-ink" : "text-warn-ink"}>
                    <span className="font-semibold">{m.partId} {part ? ROLE_LABEL[part.role] : ""}</span> · {messageText(m)}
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
        <Amount label="Production cost" value={costMoney(quote.totalCost, quote.costCurrency)} />
        {quote.price ? (
          <>
            <Amount label={`Net (${channel} × ${quote.coefficient})`} value={money(quote.price.net, quote.market)} />
            <Amount label={`VAT ${percent(quote.price.vatRate)}`} value={money(quote.price.vat, quote.market)} />
            <Amount label="Total incl. VAT" value={money(quote.price.gross, quote.market)} total />
          </>
        ) : (
          <p className="font-medium text-block-ink">No price: the design needs review</p>
        )}
        <span className="flex-1" />
        <label className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span className="sr-only lg:not-sr-only">Market</span>
          <select className={selectClass} value={market} onChange={(e) => setMarket(e.target.value)}>
            {profile.pricing.markets.map((m) => <option key={m.code} value={m.code}>{m.code} · {m.currency}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-ink-muted">
          <span className="sr-only lg:not-sr-only">Channel</span>
          <select className={selectClass} value={channel} onChange={(e) => setChannel(e.target.value)}>
            {channels.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <span className="hidden text-xs text-ink-muted min-[1400px]:inline">{quote.weightKg} kg · engine {quote.engineVersion}</span>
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
