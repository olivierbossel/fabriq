import { EDGE_SIDES, type Build, type CompanyProfile, type Design, type EdgeChoice, type PieceRef } from "@timbr/engine";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "../../i18n";
import { choiceOf, choiceValue, sideFamily } from "../../lib/edge-sides";
import { followRules, kindInCabinet, pieceEdgeState, setPieceEdge } from "../../lib/editor/piece-edges";
import { bandChoices } from "./band-choices";
import { EdgePicture } from "./EdgePicture";

/**
 * The edges of a piece: a box per edge to band it, and its band. A change applies at once (one step of the history);
 * "Follow the workshop rules" gives the piece its kind's edges back.
 */
export function PieceEdgesDialog({ design, profile, build, pieces, onApply, onClose }: {
  design: Design;
  profile: CompanyProfile;
  build: Pick<Build, "parts">;
  pieces: readonly PieceRef[];
  onApply: (next: Design) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const e = t.edging;
  const first = pieces[0]!;
  const kind = t.role[first.role];
  const all = kindInCabinet(build, first);
  const [scope, setScope] = useState<"piece" | "kind">("piece");
  const target = scope === "kind" ? all : pieces;
  const state = pieceEdgeState(design, profile, build, pieces);
  const names = e.sides[sideFamily(first.role)];
  const choices = bandChoices(t, profile);
  const id = useId();
  if (!state) return null;
  const banded = Object.fromEntries(EDGE_SIDES.map((s) => [s, state.choices[s] !== "none"])) as Record<(typeof EDGE_SIDES)[number], boolean>;
  const shown = EDGE_SIDES.filter((s) => banded[s]).map((s) => names[s]).join(", ");
  /** What an edge takes when it is ticked: the band of a banded edge of the piece, else the carcass band. */
  const usual: EdgeChoice = EDGE_SIDES.map((s) => state.choices[s]).find((c) => c !== "none") ?? "carcass";
  const set = (side: (typeof EDGE_SIDES)[number], choice: EdgeChoice) => onApply(setPieceEdge(design, profile, build, target, side, choice));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{e.piece.title(pieces.length > 1 ? `${kind} × ${pieces.length}` : kind)}</DialogTitle>
          <DialogDescription>{e.piece.intro}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex items-center gap-3">
            <EdgePicture banded={banded} label={e.piece.picture(kind, shown)} className="h-14 w-24" />
            <span className="text-sm text-muted-foreground">{state.own ? e.piece.own : e.piece.rules}</span>
          </div>
          <div className="grid gap-2">
            {EDGE_SIDES.map((s) => (
              <div key={s} className="grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)] items-center gap-3">
                <span className="flex items-center gap-2">
                  <Checkbox id={`${id}-${s}`} checked={banded[s]} onCheckedChange={(v) => set(s, v === true ? usual : "none")} />
                  <Label htmlFor={`${id}-${s}`} className="font-normal">{names[s]}</Label>
                </span>
                <Select value={choiceValue(state.choices[s])} onValueChange={(v) => set(s, choiceOf(v))}>
                  <SelectTrigger size="sm" aria-label={e.piece.band(names[s])} className="w-full min-w-0"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {choices.map((c) => (
                      <SelectItem key={c.value} value={c.value} textValue={c.label}>
                        {c.label}{c.detail && <span className="text-muted-foreground in-data-[slot=select-value]:hidden">{c.detail}</span>}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </div>
          {all.length > 1 && (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 text-sm">
              <span className="text-muted-foreground">{e.piece.scope}</span>
              <Select value={scope} onValueChange={(v) => setScope(v as "piece" | "kind")}>
                <SelectTrigger size="sm" aria-label={e.piece.scope} className="w-full min-w-0"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="piece">{e.piece.scopePiece}</SelectItem>
                  <SelectItem value="kind">{e.piece.scopeKind(kind)}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <Button type="button" variant="ghost" disabled={!state.own} onClick={() => onApply(followRules(design, target))}>{e.piece.follow}</Button>
          <Button type="button" onClick={onClose}>{e.piece.done}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
