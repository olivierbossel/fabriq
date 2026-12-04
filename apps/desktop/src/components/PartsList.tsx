import type { Board, EngineMessage, PartLine } from "@timbr/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n, type Messages } from "../i18n";
import { mm } from "../lib/format";
import { messageText } from "../lib/labels";
import { Chip } from "./Chip";

interface Props {
  bandThickness: (edgeBandId: string) => number | undefined;
  parts: PartLine[];
  total: number;
  boards: Board[];
  messages: EngineMessage[];
  hovered: string | null;
  onHover: (partId: string | null) => void;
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

/** Parts list with guide words (first and last part in view) and lengths drawn to scale against the sheet. */
export function PartsList({ parts, total, boards, messages, hovered, onHover, bandThickness }: Props) {
  const { t, intl } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<[number, number]>([0, 0]);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const head = el.querySelector("thead")?.getBoundingClientRect().height ?? 0;
    const top = el.scrollTop + head;
    const bottom = el.scrollTop + el.clientHeight;
    const rows = Array.from(el.querySelectorAll<HTMLTableRowElement>("tbody tr"));
    let first = -1;
    let last = -1;
    rows.forEach((r, i) => {
      const mid = r.offsetTop + r.offsetHeight / 2;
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

  return (
    <>
      <div className="flex justify-between gap-4 border-b border-line-soft px-3.5 py-2 text-xs text-ink-muted" aria-live="polite">
        <span className="truncate">{parts.length > 0 ? `${label(parts[range[0]])} — ${label(parts[range[1]])}` : t.parts.none}</span>
        <span className="shrink-0">
          {parts.length === total ? t.parts.lines(total) : t.parts.linesOf(parts.length, total)} · {t.parts.parts(shown)}
        </span>
      </div>
      <div ref={scroller} onScroll={measure} className="relative min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10 bg-sheet">
            <tr className="text-left text-2xs font-semibold text-ink-muted">
              {[t.parts.head.part, t.parts.head.board, t.parts.head.length, t.parts.head.width, t.parts.head.qty, t.parts.head.scale, t.parts.head.edges].map((h, i) => (
                <th key={h} scope="col"
                  className={`border-b border-line-soft px-2 py-1.5 font-semibold whitespace-nowrap min-[1100px]:px-2.5 ${i >= 2 && i <= 4 ? "text-right" : ""} ${i === 5 ? "hidden min-[1240px]:table-cell" : ""} ${i === 6 ? "hidden min-[1100px]:table-cell" : ""}`}>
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
              const tone = hovered === p.id ? "bg-accent-soft" : blocking ? "bg-block-row" : warning ? "bg-warn-row" : "";
              const usable = b ? b.sheetLength - 2 * b.sheetTrim : p.length;
              return (
                <tr
                  key={p.id}
                  tabIndex={0}
                  onMouseEnter={() => onHover(p.id)}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(p.id)}
                  onBlur={() => onHover(null)}
                  className={`whitespace-nowrap outline-offset-[-2px] ${tone}`}
                  title={msgs.map((m) => messageText(t, m)).join("\n") || undefined}
                >
                  <td className="border-b border-line-row px-2 py-1.5 whitespace-normal min-[1100px]:px-2.5">
                    <span className="whitespace-nowrap"><span className="text-ink-muted">{p.id}</span> {t.role[p.role]}</span>
                    {msgs.map((m, i) => (
                      <span key={`${m.code}${i}`} className={`ml-1.5 inline-block rounded-sm px-1 whitespace-nowrap text-2xs font-semibold ${m.level === "blocking" ? "bg-block-bg text-block-ink" : m.level === "warning" ? "bg-warn-bg text-warn-ink" : "bg-line-soft text-ink-muted"}`}>
                        {t.flag[m.code]}
                      </span>
                    ))}
                  </td>
                  <td className="border-b border-line-row px-2 py-1.5 min-[1100px]:px-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Chip color={b?.color} />
                      <span className="hidden min-[1100px]:inline">{(b?.supplierRef ?? p.boardId).split(" ")[0]} · </span>
                      {p.thickness}
                    </span>
                  </td>
                  <td className="border-b border-line-row px-2 py-1.5 min-[1100px]:px-2.5 text-right">{mm(p.length, intl)}</td>
                  <td className="border-b border-line-row px-2 py-1.5 min-[1100px]:px-2.5 text-right">{mm(p.width, intl)}</td>
                  <td className="border-b border-line-row px-2 py-1.5 min-[1100px]:px-2.5 text-right font-semibold">{p.quantity}</td>
                  <td className="hidden w-[72px] border-b min-[1400px]:w-[96px] border-line-row px-2 py-1.5 min-[1100px]:px-2.5 min-[1240px]:table-cell">
                    <span className="block h-1.5 rounded-[1px] bg-scale" style={{ width: `${Math.max(1, Math.min(100, (p.length / usable) * 100))}%` }} />
                  </td>
                  <td className="hidden border-b border-line-row px-2 py-1.5 min-[1100px]:px-2.5 min-[1100px]:table-cell">{edgeSummary(t, intl, p, bandThickness)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
