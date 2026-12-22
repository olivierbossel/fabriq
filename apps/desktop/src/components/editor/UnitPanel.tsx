import { setUnitPieceBoard, trimIdOfSource, unitPieceBoard, type Design, type PieceRef } from "@timbr/engine";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n, type Messages } from "../../i18n";
import { boardsForSlot } from "../../lib/editor/finish";
import { ColourPicker } from "./ColourField";
import { useEditor } from "./context";

/**
 * The panel of a piece of the unit (fascia, filler, worktop, plinth front): its usual board (the cabinet's fronts, the
 * carcass for a plinth) or one of its own. Its texture stays.
 */

/** The piece of the unit among `pieces`, by its id; null when they are pieces of a cabinet. */
export const unitPieceOf = (pieces: readonly PieceRef[]): string | null => (pieces.length ? trimIdOfSource(pieces[0]!.source) : null);

/** The name of a piece of the unit: Fascia, Filler, Worktop or Plinth front. */
export function unitPieceName(t: Messages, design: Design, id: string): string {
  const trim = design.trims?.find((x) => x.id === id);
  return trim ? t.ed.unit[trim.kind] : t.ed.unit.plinth;
}

/** The "Board" select of a piece of the unit, in its side panel. */
export function UnitBoardField({ id }: { id: string }) {
  const api = useEditor();
  const { t } = useI18n();
  const u = t.ed.unit;
  const b = unitPieceBoard(api.design, api.build.cabinets, id);
  if (!b) return null;
  const usual = api.profile.boards.find((x) => x.id === b.usual);
  const plinth = !api.design.trims?.some((x) => x.id === id);
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{u.board}</Label>
      <Select value={b.own ? b.boardId : "default"} onValueChange={(v) => api.apply(setUnitPieceBoard(api.design, id, v === "default" ? undefined : v))}>
        <SelectTrigger size="sm" aria-label={u.board} className="w-full min-w-0"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="default">{(plinth ? u.boardCarcass : u.boardDefault)(usual?.name ?? b.usual)}</SelectItem>
          {boardsForSlot(api.profile.boards, "front").map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

/** The panel picker for piece of the unit `id`. */
export function UnitPanelDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const api = useEditor();
  const { t } = useI18n();
  const b = unitPieceBoard(api.design, api.build.cabinets, id);
  if (!b) return null;
  return (
    <ColourPicker sel={null} slot="front" title={unitPieceName(t, api.design, id)} current={b.boardId} inherited={!b.own}
      boards={boardsForSlot(api.profile.boards, "front")} onClose={onClose}
      onApply={(boardId) => {
        api.apply(setUnitPieceBoard(api.design, id, boardId));
        if (boardId) api.rememberBoard({ boardId });
      }} />
  );
}
