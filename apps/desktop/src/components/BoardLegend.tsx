import { materialKey, type Board, type BoardUse } from "@timbr/engine";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { area } from "../lib/format";
import { decorNames, materialName } from "../lib/textures/decor";
import { useTexturesVersion } from "../lib/textures/service";
import { Chip } from "./Chip";

interface Props {
  boards: Board[];
  /** The boards in use, from the engine (`boardUse`). */
  use: BoardUse[];
  /** The material shown alone (`materialKey`: a board, in one decor). */
  selected: string | null;
  onSelect: (material: string | null) => void;
}

/**
 * The boards in use, one line each, and one more for each texture a board is cut in: chip, code and thickness, name (when the inspector is wide enough), net area,
 * sheets and how full they are (an ink blue bar), from the cutting plan or the area estimate (≈ while the plan is
 * computed). Selecting one filters the parts list.
 */
export function BoardLegend({ boards, use, selected, onSelect }: Props) {
  const { t, intl } = useI18n();
  useTexturesVersion();
  const decorName = decorNames(t);
  const rows = use.flatMap((u) => {
    const b = boards.find((x) => x.id === u.boardId);
    return b ? [{ b, decor: u.decor, key: materialKey(u), net: u.netM2, sheets: u.sheets, fill: u.usage, estimated: u.estimated }] : [];
  });
  return (
    <ul className="grid gap-0.5 border-b border-border-soft px-4 py-3 short:py-1" aria-label={t.boards.inUse}>
      {rows.map(({ b, decor, key, net, sheets, fill, estimated }) => {
        const on = selected === key;
        const pct = Math.round(fill * 100);
        return (
          <li key={key}>
            <button type="button" aria-pressed={on} onClick={() => onSelect(on ? null : key)}
              data-tip={`${materialName(b.name, decor, decorName)} · ${t.boards.sheetsUsed(pct)}${estimated ? ` · ${t.sheets.estimate}` : ""}`}
              className={cn("flex w-full items-center gap-2 rounded-md border border-transparent px-2 py-1 text-left text-xs whitespace-nowrap transition-colors short:py-0.5",
                on ? "border-highlight bg-primary-soft ring-1 ring-highlight" : "hover:bg-accent")}>
              <Chip color={b.color} textureId={decor ?? b.finish?.textureId} size="legend" className="h-3.5 w-[21px]" />
              <span className="font-semibold">{b.supplierRef ?? b.id} · {b.thickness}</span>
              {decor && <span className="min-w-0 truncate">{decorName(decor)}</span>}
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
