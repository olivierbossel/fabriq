import type { Board, CostLine } from "@timbr/engine";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { area } from "../lib/format";
import { Chip } from "./Chip";

interface Props {
  boards: Board[];
  material: CostLine[];
  selected: string | null;
  onSelect: (boardId: string | null) => void;
}

/**
 * The boards in use, one line each: chip, code and thickness, decor name (when the inspector is wide enough), net area,
 * sheets and how full they are (a forest bar), from the cutting plan or the area estimate (≈ while the plan of an
 * optimised profile is computed). Selecting one filters the parts list.
 */
export function BoardLegend({ boards, material, selected, onSelect }: Props) {
  const { t, intl } = useI18n();
  const rows = material.flatMap((line) => {
    const b = boards.find((x) => x.id === line.key);
    if (!b) return [];
    const net = line.details?.netM2 ?? 0;
    const sheets = line.details?.sheets ?? 1;
    const usable = ((b.sheetLength - 2 * b.sheetTrim) * (b.sheetWidth - 2 * b.sheetTrim)) / 1e6;
    // Usage from the engine (the cutting plan's, or the area estimate's); older stored quotes lack it.
    const fill = line.details?.usage ?? Math.min(1, (net * (1 + b.wasteFactor)) / (sheets * usable));
    return [{ b, net, sheets, fill, estimated: line.details?.estimated === 1 }];
  });
  return (
    <ul className="grid gap-0.5 border-b border-border-soft px-4 py-3 short:py-1" aria-label={t.boards.inUse}>
      {rows.map(({ b, net, sheets, fill, estimated }) => {
        const on = selected === b.id;
        const pct = Math.round(fill * 100);
        return (
          <li key={b.id}>
            <button type="button" aria-pressed={on} onClick={() => onSelect(on ? null : b.id)}
              title={`${b.name} · ${t.boards.sheetsUsed(pct)}${estimated ? ` · ${t.sheets.estimate}` : ""}`}
              className={cn("flex w-full items-center gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-xs whitespace-nowrap transition-colors short:py-0.5",
                on ? "border-highlight bg-primary-soft ring-1 ring-highlight" : "hover:bg-accent")}>
              <Chip color={b.color} size="legend" className="h-3.5 w-[21px]" />
              <span className="font-semibold">{b.supplierRef ?? b.id} · {b.thickness}</span>
              <span className="hidden min-w-0 truncate text-muted-foreground @[520px]:inline">{b.name}</span>
              <span className="flex-1" />
              <span className="text-muted-foreground">{area(net, intl)}</span>
              <span className="hidden h-1 w-10 overflow-hidden rounded-full bg-border-soft @[500px]:block" aria-hidden="true">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${fill * 100}%` }} />
              </span>
              <span className="shrink-0 text-right text-muted-foreground">{estimated && "≈ "}{t.boards.sheets(sheets)} · {pct}{"\u00a0"}%</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
