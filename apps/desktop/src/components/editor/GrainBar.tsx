import { MoveHorizontal, RotateCwSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import type { GrainTarget } from "../../lib/editor/grain";
import { mm } from "../../lib/format";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { TipWithKeys } from "../shell/Keys";

/** The targeted piece over the 3D view: its name, length × width (the length is the grain) and the keys that turn it. */
export function GrainBar({ target, onTurn, onTurnFronts }: { target: GrainTarget; onTurn: () => void; onTurnFronts: (() => void) | null }) {
  const { t, intl } = useI18n();
  const g = t.ed.grain;
  const k = KEYMAP.design;
  const { line, oversize } = target;
  return (
    <div role="group" aria-label={g.label} className="floating absolute bottom-16 left-3 flex max-w-[calc(100%-1.5rem)] flex-col gap-1 p-1 pl-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{t.role[line.role]}</span>
        <span className="flex items-center gap-1 tabular-nums text-muted-foreground" title={g.lengthIsGrain}>
          <MoveHorizontal className="size-3.5" aria-hidden />{mm(line.length, intl)} × {mm(line.width, intl)}
        </span>
        <span className="flex items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="sm" aria-pressed={!!line.turned} aria-keyshortcuts={ariaKeys(k.turnGrain)} disabled={!target.turnable} onClick={onTurn}
                className="gap-1.5 text-xs aria-pressed:bg-primary-soft aria-pressed:text-primary-ink"><RotateCwSquare />{g.turn}</Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={g.turnHint} keys={k.turnGrain} /></TooltipContent>
          </Tooltip>
          {onTurnFronts && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="sm" className="text-xs" aria-keyshortcuts={ariaKeys(k.turnFronts)} onClick={onTurnFronts}>{g.allFronts}</Button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={g.allFrontsHint} keys={k.turnFronts} /></TooltipContent>
            </Tooltip>
          )}
        </span>
      </div>
      {!target.turnable && <p className="pb-1 text-muted-foreground">{g.fixed}</p>}
      {oversize && (
        <p role="status" className="pb-1 font-medium text-block-foreground">
          {g.oversize(mm(Number(oversize.params.sheetLength), intl), mm(Number(oversize.params.sheetWidth), intl))}
        </p>
      )}
    </div>
  );
}
