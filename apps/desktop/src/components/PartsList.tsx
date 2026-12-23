import { machineParts, type Board, type CompanyProfile, type EngineMessage, type PartLine, type ResolvedCabinet } from "@timbr/engine";
import { ArrowLeftRight, Box, Copy, Drill, Paintbrush, MoveDiagonal, MoveHorizontal, MoveVertical } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useI18n, type Messages } from "../i18n";
import { writeClipboardText } from "../lib/clipboard";
import { mm } from "../lib/format";
import { messageText } from "../lib/labels";
import { decorNames, materialName } from "../lib/textures/decor";
import type { GrainAxis } from "../lib/textures/flat";
import { useTexturesVersion } from "../lib/textures/service";
import { cn } from "@/lib/utils";
import { Chip } from "./Chip";
import { useMenuArea } from "./context-menu/context";
import { InfoTip } from "./InfoTip";
import { MachiningPreview } from "./MachiningPreview";

/** Table cell; the scroller adds 12px so the text lines up with the inspector's 20px padding. */
const cell = "border-b border-border-soft px-1 py-2 short:py-1 @[420px]:px-1.5 @[480px]:px-2";

interface Props {
  bandThickness: (edgeBandId: string) => number | undefined;
  parts: PartLine[];
  total: number;
  boards: Board[];
  messages: EngineMessage[];
  hovered: string | null;
  onHover: (partId: string | null) => void;
  /** The build's cabinets and parts and the profile they were derived with: a selected line shows its machining. */
  machining?: { build: { cabinets: ResolvedCabinet[]; parts: PartLine[] }; profile: CompanyProfile } | null;
  /** Shown above the guide words inside the scrolling area (the board legend): it scrolls away to give the rows room. */
  before?: ReactNode;
  /** Which way a line's grain runs in the furniture, while textures are shown on the drawings. */
  grainOf?: ((line: PartLine) => GrainAxis | null) | null | undefined;
  /** Turns the grain of a line's pieces (its length and width swap); without it, lines only show theirs. */
  onTurn?: ((line: PartLine) => void) | undefined;
  /** Lines whose grain can turn (not glass, not a sloped top). */
  canTurn?: ((line: PartLine) => boolean) | undefined;
  /** Chooses the texture of a line's pieces. */
  onTexture?: ((line: PartLine) => void) | undefined;
  /** Lines that take a texture (not glass). */
  canTexture?: ((line: PartLine) => boolean) | undefined;
  /** Shows a line's pieces in the 3D view. */
  onShow3d?: ((line: PartLine) => void) | undefined;
}

const SIDES = ["length1", "length2", "width1", "width2"] as const;

function edgeSummary(t: Messages, intl: string, p: PartLine, bandThickness: (id: string) => number | undefined): string {
  const sides = SIDES.filter((k) => p.edges[k] !== null);
  if (sides.length === 0) return "—";
  const first = p.edges[sides[0]!];
  const th = first ? bandThickness(first) : undefined;
  const where = sides.length === 4 ? t.parts.edgesAll : sides.map((k) => t.parts.side[k]).join(" ");
  return th === undefined ? where : `${where} · ${mm(th, intl)}`;
}

const GRAIN_ICON = { upright: MoveVertical, across: MoveHorizontal, depth: MoveDiagonal } as const;

/** The way the grain runs on the piece in the furniture; lines without a grain keep the place empty. */
function GrainMark({ axis }: { axis: GrainAxis | null }) {
  const { t } = useI18n();
  if (!axis) return <span aria-hidden="true" className="size-3.5 shrink-0" />;
  const Icon = GRAIN_ICON[axis];
  return <span role="img" aria-label={t.flat.grain[axis]} data-tip={t.flat.grain[axis]} className="shrink-0 text-muted-foreground"><Icon className="size-3.5" /></span>;
}

/** Parts list with guide words (first and last part in view) and lengths drawn to scale against the sheet. */
export function PartsList({ parts, total, boards, messages, hovered, onHover, bandThickness, machining, before, grainOf, onTurn, canTurn, onTexture, canTexture, onShow3d }: Props) {
  const { t, intl } = useI18n();
  useTexturesVersion();
  const decor = decorNames(t);
  const scroller = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<[number, number]>([0, 0]);
  const [selected, setSelected] = useState<string | null>(null);
  // Computed only while a line is selected; a line that left the list closes the preview.
  const programs = useMemo(() => {
    if (!machining || selected === null || !machining.build.parts.some((p) => p.id === selected)) return null;
    try {
      return machineParts(machining.build, machining.profile).programs.filter((g) => g.partId === selected);
    } catch {
      return null;
    }
  }, [machining, selected]);
  const selectedPart = programs ? parts.find((p) => p.id === selected) : undefined;
  const open = (id: string) => machining && setSelected(id);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    // Rows whose middle is in view below the sticky guide words and table head.
    const box = el.getBoundingClientRect();
    const head = el.querySelector("thead")?.getBoundingClientRect().bottom ?? box.top;
    const top = Math.max(head, box.top);
    const bottom = box.bottom;
    const rows = Array.from(el.querySelectorAll<HTMLTableRowElement>("tbody tr"));
    let first = -1;
    let last = -1;
    rows.forEach((r, i) => {
      const rect = r.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (mid >= top && mid <= bottom) {
        if (first < 0) first = i;
        last = i;
      }
    });
    setRange([Math.max(0, first), Math.max(0, last)]);
  }, []);

  useEffect(() => {
    measure();
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, parts]);

  const byPart = new Map<string, EngineMessage[]>();
  for (const m of messages) if (m.partId) byPart.set(m.partId, [...(byPart.get(m.partId) ?? []), m]);
  const boardOf = (id: string) => boards.find((b) => b.id === id);
  const label = (p: PartLine | undefined) => (p ? `${p.id} ${t.role[p.role]}` : "");
  const shown = parts.reduce((s, p) => s + p.quantity, 0);

  const area = useMenuArea((a) => {
    const p = parts.find((x) => x.id === a.target.closest("[data-part]")?.getAttribute("data-part"));
    if (!p) return null;
    const b = boardOf(p.boardId);
    return {
      label: label(p),
      items: [
        onShow3d && { id: "3d", label: t.cm.lists.in3d, icon: Box, run: () => onShow3d(p) },
        machining && { id: "machining", label: t.cm.lists.machining, icon: Drill, run: () => setSelected(p.id) },
        "-",
        onTurn && canTurn?.(p) && { id: "turn", label: t.parts.turn, icon: ArrowLeftRight, run: () => onTurn(p) },
        onTexture && canTexture?.(p) && { id: "texture", label: t.parts.texture, icon: Paintbrush, run: () => onTexture(p) },
        "-",
        { id: "copy", label: t.cm.lists.copyLine, icon: Copy, run: () => {
          // Columns a spreadsheet takes.
          const line = [p.id, t.role[p.role], materialName(b?.name ?? p.boardId, p.decor, decor), mm(p.length, intl), mm(p.width, intl), mm(p.thickness, intl), p.quantity, edgeSummary(t, intl, p, bandThickness)].join("\t");
          void writeClipboardText(line).then(() => toast(t.cm.copied(label(p))), () => undefined);
        } },
      ],
    };
  });

  return (
    <>
      <div {...area} ref={scroller} onScroll={measure} className="relative min-h-0 flex-1 overflow-auto">
        {before}
        {/* Guide words, then the table head: both stick to the top once the legend has scrolled away. */}
        <div className="sticky top-0 z-20 flex h-9 items-center justify-between gap-4 border-b border-border-soft bg-card pr-4 pl-6 text-xs text-muted-foreground short:h-8" aria-live="polite">
          <span className="truncate">{parts.length > 0 ? `${label(parts[range[0]])} — ${label(parts[range[1]])}` : t.parts.none}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            {parts.length === total ? t.parts.lines(total) : t.parts.linesOf(parts.length, total)} · {t.parts.parts(shown)}
            {machining && parts.length > 0 && <InfoTip label={t.machining.preview.choose}><span className="inline-flex items-center gap-1.5"><Drill className="size-3.5 shrink-0" />{t.machining.preview.choose}</span></InfoTip>}
          </span>
        </div>
        <table className="mx-4 w-[calc(100%-2rem)] border-collapse">
          <thead className="sticky top-9 z-10 bg-card short:top-8">
            <tr className="text-left text-xs font-medium text-muted-foreground">
              {[t.parts.head.part, t.parts.head.board, t.parts.head.length, t.parts.head.width, t.parts.head.qty, t.parts.head.scale, t.parts.head.edges].map((h, i) => (
                <th key={h} scope="col"
                  className={cn(cell, "border-border-soft py-2 font-medium whitespace-nowrap short:py-1.5", i >= 2 && i <= 4 && "text-right", i === 5 && "hidden @[560px]:table-cell", i === 6 && "hidden @[470px]:table-cell")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => {
              const b = boardOf(p.boardId);
              const msgs = byPart.get(p.id) ?? [];
              const blocking = msgs.some((m) => m.level === "blocking");
              const warning = msgs.some((m) => m.level === "warning");
              const tone = selected === p.id && selectedPart ? "bg-primary-soft shadow-[inset_2px_0_0_var(--color-primary)]" : hovered === p.id ? "bg-primary-soft" : blocking ? "bg-block-row" : warning ? "bg-warn-row" : "";
              const usable = b ? b.sheetLength - 2 * b.sheetTrim : p.length;
              return (
                <tr
                  key={p.id}
                  data-part={p.id}
                  tabIndex={0}
                  onMouseEnter={() => onHover(p.id)}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(p.id)}
                  onBlur={() => onHover(null)}
                  onClick={() => open(p.id)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(p.id); } }}
                  aria-haspopup={machining ? "dialog" : undefined}
                  className={cn("whitespace-nowrap outline-offset-[-2px]", machining && "cursor-pointer", tone)}
                  data-tip={msgs.map((m) => messageText(t, m)).join("\n") || (machining ? t.machining.preview.openHint : undefined)}
                >
                  {/* Long roles (Schubladenrückwand) hyphenate in the interface language rather than widen the table. */}
                  <td className={cn(cell, "whitespace-normal hyphens-auto [overflow-wrap:anywhere]")}>
                    <span className="whitespace-nowrap text-muted-foreground">{p.id}</span> {t.role[p.role]}
                    {p.cuts && (
                      <span className="ml-1.5 inline-block rounded-sm bg-muted px-1 whitespace-nowrap text-2xs font-semibold text-muted-foreground tabular-nums" data-tip={p.cuts.map(t.exports.cut).join("\n")}>
                        {t.parts.angled(p.cuts[0]!.angle)}
                      </span>
                    )}
                    {t.parts.curved(p) && (
                      <span className="ml-1.5 inline-block rounded-sm bg-muted px-1 whitespace-nowrap text-2xs font-semibold text-muted-foreground tabular-nums" data-tip={t.exports.shape(p).split("; ").join("\n")}>
                        {t.parts.curved(p)}
                      </span>
                    )}
                    {msgs.map((m, i) => (
                      <span key={`${m.code}${i}`} className={cn("ml-1.5 inline-block rounded-sm px-1 whitespace-nowrap text-2xs font-semibold", m.level === "blocking" ? "bg-block-soft text-block-foreground" : m.level === "warning" ? "bg-warn-soft text-warn-foreground" : "bg-muted text-muted-foreground")}>
                        {t.flag[m.code]}
                      </span>
                    ))}
                  </td>
                  <td className={cell}>
                    <span className="inline-flex items-center gap-1.5" data-tip={materialName(b?.name ?? p.boardId, p.decor, decor)}>
                      {onTexture && canTexture?.(p) ? (
                        <button type="button" aria-label={`${t.parts.texture} · ${label(p)}`} data-tip={t.parts.texture}
                          onClick={(e) => { e.stopPropagation(); onTexture(p); }} onKeyDown={(e) => e.stopPropagation()}
                          className="-m-1 grid place-items-center rounded-sm p-1 hover:bg-muted">
                          <Chip color={b?.color} textureId={p.decor ?? b?.finish?.textureId} />
                        </button>
                      ) : <Chip color={b?.color} textureId={p.decor ?? b?.finish?.textureId} />}
                      {grainOf && <GrainMark axis={grainOf(p)} />}
                      <span className="hidden @[560px]:inline">{(b?.supplierRef ?? p.boardId).split(" ")[0]} · </span>
                      {p.thickness}
                      {p.decor && <span className="hidden max-w-32 truncate text-muted-foreground @[560px]:inline">{decor(p.decor)}</span>}
                    </span>
                  </td>
                  <td className={cn(cell, "text-right")}>{mm(p.length, intl)}</td>
                  <td className={cn(cell, "text-right")}>
                    <span className="inline-flex items-center justify-end gap-1">
                      {onTurn && canTurn?.(p) && (
                        <button type="button" aria-pressed={!!p.turned} aria-label={`${t.parts.turn} · ${label(p)}`} data-tip={t.parts.turn}
                          onClick={(e) => { e.stopPropagation(); onTurn(p); }} onKeyDown={(e) => e.stopPropagation()}
                          className="-my-1 grid size-6 place-items-center rounded-sm text-faint hover:bg-muted hover:text-foreground aria-pressed:bg-primary-soft aria-pressed:text-primary-ink">
                          <ArrowLeftRight className="size-3.5" />
                        </button>
                      )}
                      <span className={cn(onTurn && "min-w-[3.6em]")}>{mm(p.width, intl)}</span>
                    </span>
                  </td>
                  <td className={cn(cell, "text-right font-semibold")}>{p.quantity}</td>
                  <td className={cn(cell, "hidden w-[72px] @[560px]:table-cell")}>
                    <span className="block h-1.5 rounded-[1px] bg-scale" style={{ width: `${Math.max(1, Math.min(100, (p.length / usable) * 100))}%` }} />
                  </td>
                  <td className={cn(cell, "hidden @[470px]:table-cell")}>{edgeSummary(t, intl, p, bandThickness)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <MachiningPreview partLabel={selectedPart ? label(selectedPart) : null} programs={programs ?? []} onClose={() => setSelected(null)} />
    </>
  );
}
