import { Layers, MoveHorizontal, Paintbrush, RotateCwSquare, SquareDashed, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import type { GrainTarget } from "../../lib/editor/grain";
import { mm } from "../../lib/format";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { TipWithKeys } from "../shell/Keys";

/**
 * The targeted piece over the 3D view: its name, length × width (the length is the grain), the keys that turn it and its
 * texture. `texture`: the piece has one of its own; null: it takes none (glass).
 */
export function PieceBar({ target, onTurn, onTurnFronts, texture, onTexture, onGroupTexture, onPanel, onEdges, onDelete }: {
  target: GrainTarget;
  onTurn: () => void;
  onTurnFronts: (() => void) | null;
  texture: { own: boolean } | null;
  onTexture: () => void;
  onGroupTexture: () => void;
  /** Opens the panel picker of a piece of the unit; null for a piece of a cabinet. */
  onPanel: (() => void) | null;
  onEdges: () => void;
  onDelete: () => void;
}) {
  const { t, intl } = useI18n();
  const g = t.ed.grain;
  const k = KEYMAP.design;
  const { line, oversize } = target;
  return (
    <div role="group" aria-label={t.ed.piece.label} className="floating absolute bottom-16 left-3 flex max-w-[calc(100%-1.5rem)] flex-col gap-1 p-1 pl-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{t.role[line.role]}</span>
        <span className="flex items-center gap-1 tabular-nums text-muted-foreground" data-tip={g.lengthIsGrain}>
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
                <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-xs" aria-keyshortcuts={ariaKeys(k.turnFronts)} onClick={onTurnFronts}><RotateCwSquare />{g.allFronts}</Button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={g.allFrontsHint} keys={k.turnFronts} /></TooltipContent>
            </Tooltip>
          )}
          {texture && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="sm" aria-keyshortcuts={ariaKeys(k.pieceTexture)} onClick={onTexture} className="gap-1.5 text-xs"><Paintbrush />{t.ed.piece.texture}</Button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={t.ed.piece.textureHint} keys={k.pieceTexture} /></TooltipContent>
            </Tooltip>
          )}
          {onPanel && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="ghost" size="sm" onClick={onPanel} className="gap-1.5 text-xs"><Layers />{t.ed.piece.panel}</Button>
              </TooltipTrigger>
              <TooltipContent>{t.ed.piece.panelHint}</TooltipContent>
            </Tooltip>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="sm" onClick={onEdges} className="gap-1.5 text-xs"><SquareDashed />{t.edging.piece.button}</Button>
            </TooltipTrigger>
            <TooltipContent>{t.edging.piece.hint}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={t.ed.piece.delete} aria-keyshortcuts={ariaKeys(k.remove)} onClick={onDelete}><Trash2 /></Button>
            </TooltipTrigger>
            <TooltipContent><TipWithKeys label={t.ed.piece.delete} keys={k.remove} /></TooltipContent>
          </Tooltip>
        </span>
      </div>
      {texture?.own && (
        <p className="flex items-center gap-2 pb-0.5 text-muted-foreground">{t.ed.piece.own}
          <Button type="button" variant="link" size="xs" className="h-auto p-0" onClick={onGroupTexture}>{t.ed.piece.group}</Button>
        </p>
      )}
      {!target.turnable && <p className="pb-1 text-muted-foreground">{g.fixed}</p>}
      {oversize && (
        <p role="status" className="pb-1 font-medium text-block-foreground">
          {g.oversize(mm(Number(oversize.params.sheetLength), intl), mm(Number(oversize.params.sheetWidth), intl))}
        </p>
      )}
    </div>
  );
}
