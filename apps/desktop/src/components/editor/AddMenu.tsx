import type { ResolvedCabinet } from "@timbr/engine";
import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { addItems, type AddItem } from "../../lib/editor/add-items";
import type { OpeningTarget } from "../../lib/editor/hits";
import { useEditor } from "./context";
import { cardClass } from "./OptionCards";
import { Picture } from "./pictures";
import { dividerThickness } from "../../lib/thicknesses";

/**
 * The add popover of a clicked niche: picture cards grouped by kind, for the tab in use. Shelves, rails and drawers land
 * at the clicked height; fronts cover the niche; the back tab adds a back panel or a hole where it was clicked.
 */
export function AddMenu({ opening, at, u, cabinet, onDone }: { opening: OpeningTarget; at: number; u: number; cabinet: ResolvedCabinet; onDone: () => void }) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const a = t.ed.add;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);
  const groups = addItems({ design: api.design, profile: api.profile, opening, at, u, thickness: dividerThickness(api.design, cabinet.id, api.profile), hasGlass: api.hasGlass, t })[api.tab];

  return (
    <div className="grid max-h-[min(34rem,calc(100vh-6rem))] gap-3 overflow-auto p-3" role="group" aria-label={a.title}>
      <p className="flex items-baseline justify-between gap-2 px-1">
        <span className="text-sm font-semibold">{a.title}</span>
        {api.tab === "interior" && <span className="text-2xs text-muted-foreground tabular-nums">{a.atHeight(fig(at))}</span>}
      </p>
      {groups.map((g) => (
        <section key={g.id} className="grid gap-1.5" aria-label={g.title}>
          <h3 className="px-1 text-xs font-medium text-muted-foreground">{g.title}</h3>
          <div className="grid grid-cols-3 gap-1.5">
            {g.items.map((it) => (
              <Card key={it.key} item={it} onRun={() => {
                const r = it.run();
                if (r) api.apply(r.design, r.select);
                onDone();
              }} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Card({ item, onRun }: { item: AddItem; onRun: () => void }) {
  const button = (
    <button type="button" aria-disabled={item.disabled ? true : undefined} className={cn(cardClass, "w-full")}
      onClick={() => !item.disabled && onRun()}>
      <Picture name={item.picture} className="h-8! w-12! shrink-0" />
      <span className="line-clamp-2 w-full text-center text-balance break-words" data-tip-cut={item.label}>{item.label}</span>
    </button>
  );
  return item.disabled ? <Tip text={item.disabled}>{button}</Tip> : button;
}

function Tip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="max-w-64">{text}</TooltipContent>
    </Tooltip>
  );
}
