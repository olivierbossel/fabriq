import type { Board, CostLine } from "@timbr/engine";
import { useI18n } from "../i18n";
import { area } from "../lib/format";
import { Chip } from "./Chip";

interface Props {
  boards: Board[];
  material: CostLine[];
  selected: string | null;
  onSelect: (boardId: string | null) => void;
}

/** The boards in use, each with its chip, decor, net area and how full its sheets are. Selecting one filters the list. */
export function BoardLegend({ boards, material, selected, onSelect }: Props) {
  const { t, intl } = useI18n();
  const rows = material.flatMap((line) => {
    const b = boards.find((x) => x.id === line.key);
    if (!b) return [];
    const net = line.details?.netM2 ?? 0;
    const sheets = line.details?.sheets ?? 1;
    const usable = ((b.sheetLength - 2 * b.sheetTrim) * (b.sheetWidth - 2 * b.sheetTrim)) / 1e6;
    return [{ b, net, sheets, fill: Math.min(1, (net * (1 + b.wasteFactor)) / (sheets * usable)) }];
  });
  return (
    <>
    {/* Narrow windows: one line per board, so the parts list keeps its rows. */}
    <ul className="grid gap-0.5 border-b border-line-soft px-2 py-1.5 min-[1100px]:hidden" aria-label={t.boards.inUse}>
      {rows.map(({ b, net, sheets, fill }) => {
        const on = selected === b.id;
        return (
          <li key={b.id}>
            <button type="button" aria-pressed={on} onClick={() => onSelect(on ? null : b.id)} title={b.name}
              className={`flex w-full items-center gap-2 rounded px-1.5 py-0.5 text-left text-xs whitespace-nowrap ${on ? "bg-accent-soft font-semibold" : "hover:bg-line-row"}`}>
              <Chip color={b.color} />
              <span className="font-semibold">{b.supplierRef ?? b.id} · {b.thickness}</span>
              <span className="flex-1" />
              <span className="text-ink-muted">{area(net, intl)} · {t.boards.sheets(sheets)} · {Math.round(fill * 100)} %</span>
            </button>
          </li>
        );
      })}
    </ul>
    <div className="hidden grid-cols-[repeat(auto-fit,minmax(132px,1fr))] gap-2 border-b border-line-soft px-3.5 py-3 min-[1100px]:grid" role="group" aria-label={t.boards.inUse}>
      {material.map((line) => {
        const b = boards.find((x) => x.id === line.key);
        if (!b) return null;
        const net = line.details?.netM2 ?? 0;
        const sheets = line.details?.sheets ?? 1;
        const usable = ((b.sheetLength - 2 * b.sheetTrim) * (b.sheetWidth - 2 * b.sheetTrim)) / 1e6;
        const fill = Math.min(1, (net * (1 + b.wasteFactor)) / (sheets * usable));
        const on = selected === b.id;
        return (
          <button
            key={b.id}
            type="button"
            aria-pressed={on}
            title={`${b.name} · ${t.boards.sheetsUsed(Math.round(fill * 100))}`}
            onClick={() => onSelect(on ? null : b.id)}
            className={`flex min-w-0 flex-col gap-0.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
              on ? "border-accent bg-sheet ring-1 ring-accent" : "border-line-soft hover:border-line"
            }`}
          >
            <span className="mb-1 flex items-start justify-between gap-2">
              <Chip color={b.color} size="legend" />
              <span className="text-xs whitespace-nowrap text-ink-muted">{area(net, intl)}</span>
            </span>
            <span className="font-semibold whitespace-nowrap">{b.supplierRef ?? b.id} · {b.thickness}</span>
            <span className="truncate text-xs text-ink-muted">{b.name}</span>
            <span className="mt-1 flex items-center gap-2 text-2xs whitespace-nowrap text-ink-muted">
              <span className="h-1 min-w-6 flex-1 overflow-hidden rounded-sm bg-line-soft">
                <span className="block h-full bg-accent" style={{ width: `${fill * 100}%` }} />
              </span>
              {t.boards.sheets(sheets)} · {Math.round(fill * 100)} %
            </span>
          </button>
        );
      })}
    </div>
    </>
  );
}
