import type { Board, CostLine } from "@craft/engine";
import { area } from "../lib/format";
import { Chip } from "./Chip";

interface Props {
  boards: Board[];
  material: CostLine[];
  selected: string | null;
  onSelect: (boardId: string | null) => void;
}

/** The boards in use, each with its chip, net area and how full its sheets are. Selecting one filters the list. */
export function BoardLegend({ boards, material, selected, onSelect }: Props) {
  return (
    <div className="flex gap-2.5 overflow-x-auto border-b border-line-soft px-3.5 py-3" role="group" aria-label="Boards in use">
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
            title={b.name}
            onClick={() => onSelect(on ? null : b.id)}
            className={`grid min-w-[132px] flex-1 grid-cols-[30px_1fr] gap-x-2.5 gap-y-0.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
              on ? "border-accent bg-sheet ring-1 ring-accent" : "border-line-soft hover:border-line"
            }`}
          >
            <Chip color={b.color} size="legend" className="row-span-2 mt-0.5" />
            <span className="truncate font-semibold">{b.supplierRef ?? b.id}</span>
            <span className="truncate text-xs text-ink-muted">{b.thickness} mm · {area(net)}</span>
            <span className="col-span-2 mt-1.5 flex items-center gap-2 text-2xs text-ink-muted">
              <span className="h-1 flex-1 overflow-hidden rounded-sm bg-line-soft">
                <span className="block h-full bg-accent" style={{ width: `${fill * 100}%` }} />
              </span>
              <span className="shrink-0">{sheets} {sheets === 1 ? "sheet" : "sheets"} · {Math.round(fill * 100)} %</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
