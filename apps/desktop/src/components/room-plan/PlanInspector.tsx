import type { PlanInnerWall, PlanOpening, PlanSpot, PlanWall, RoomPlan } from "@timbr/project-file";
import { Plus, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { ariaKeys, KEYMAP } from "../../lib/shortcuts";
import { turnPiece, type Piece } from "../../lib/scene/plan-pieces";
import type { PlanUnit } from "../../lib/scene/plan-scene";
import { assignSpot, backWall, changePiece, setWallLength, splitWall, wallLine } from "../../lib/scene/room-plan";
import { NumberField, Segmented, SelectField } from "../Field";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";

/** The sizes of the piece chosen on the plan (DESIGN.md: Render, Room plan), each typed in mm. */
export function PlanInspector({ plan, piece, pieces, name, height, units, onChange, onSelect, onRemove }: {
  plan: RoomPlan;
  piece: Piece;
  pieces: readonly Piece[];
  name: (p: Piece) => string;
  /** The ceiling's. */
  height: number;
  units: readonly PlanUnit[];
  onChange: (plan: RoomPlan) => void;
  onSelect: (id: string) => void;
  onRemove: () => void;
}) {
  const { t, intl } = useI18n();
  const r = t.roomPlan;
  const fmt = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);
  const { id } = piece;
  /** A length of the piece, kept when it is between `min` and `max`. */
  const mm = (label: string, value: number | null, set: (v: number) => RoomPlan, min: number, max = 50000, auto?: { text: string; plan: () => RoomPlan }) => (
    <NumberField key={`${id}${label}`} label={label} unit="mm" integer revert value={value ?? undefined} placeholder={auto?.text}
      onChange={(v) => (v === undefined ? auto && value !== null && onChange(auto.plan()) : v >= min && v <= max && Math.round(v) !== value && onChange(set(Math.round(v))))} />
  );
  const patch = <T extends object>(p: T) => changePiece(plan, id, p as never);
  const wallChoices = (inner: boolean) => pieces.filter((p) => p.kind === "wall" || (inner && p.kind === "inner")).map((p) => ({ value: p.id, label: name(p) }));
  const w = wallLine(plan, id);
  const wall = plan.walls.find((x) => x.id === id) as PlanWall | undefined;
  const inner = plan.inner.find((x) => x.id === id) as PlanInnerWall | undefined;
  const opening = plan.openings.find((x) => x.id === id) as PlanOpening | undefined;
  const obstacle = plan.obstacles.find((x) => x.id === id);
  const spot = plan.spots.find((x) => x.id === id) as PlanSpot | undefined;

  const turn = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="outline" size="icon" aria-label={r.turn} aria-keyshortcuts={ariaKeys(KEYMAP.roomPlan.turn)} onClick={() => onChange(turnPiece(plan, id))}><RotateCw /></Button>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={r.turn} keys={KEYMAP.roomPlan.turn} /></TooltipContent>
    </Tooltip>
  );
  const angle = (value: number) => (
    <div className="col-span-2 flex items-end gap-2">
      <NumberField key={`${id}angle`} label={r.angle} unit="°" integer revert value={value} className="min-w-0 flex-1" onChange={(v) => v !== undefined && Math.abs(v) <= 360 && v !== value && onChange(patch({ rotation: v }))} />
      {turn}
    </div>
  );

  return (
    <section aria-label={name(piece)} className="grid gap-4">
      <div className="flex min-w-0 items-center gap-1">
        <h3 className="min-w-0 truncate text-sm font-semibold">{name(piece)}</h3>
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">{r.origins[piece.origin]}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-3">
        {w && (wall || inner) && (
          <>
            {mm(r.length, Math.round(w.length), (v) => setWallLength(plan, id, v), 50)}
            {mm(r.thickness, w.thickness, (v) => patch({ thickness: v }), 20, 1500)}
            {inner && mm(r.height, inner.height, (v) => patch({ height: v }), 100, 10000, { text: r.toCeiling, plan: () => patch({ height: null }) })}
          </>
        )}
        {opening && (
          <>
            <SelectField label={r.type} value={opening.kind} choices={(["window", "door", "opening"] as const).map((k) => ({ value: k, label: r.kinds[k] }))}
              onChange={(v) => onChange(patch(v === "window" ? { kind: v, sill: opening.sill || 850, height: opening.kind === "window" ? opening.height : 1300 } : { kind: v, sill: 0, height: opening.kind === "window" ? 2050 : opening.height }))} />
            <SelectField label={r.onWall} value={opening.wall} choices={wallChoices(true)} onChange={(v) => {
              const to = wallLine(plan, v);
              if (to) onChange(patch({ wall: v, width: Math.min(opening.width, Math.round(to.length)), at: Math.max(0, Math.min(opening.at, Math.round(to.length) - opening.width)) }));
            }} />
            {mm(r.fromCorner, opening.at, (v) => patch({ at: v }), 0)}
            {mm(r.width, opening.width, (v) => patch({ width: v }), 50)}
            {opening.kind === "window" && mm(r.sill, opening.sill, (v) => patch({ sill: v }), 0, 5000)}
            {mm(r.height, opening.height, (v) => patch({ height: v }), 50, 10000)}
            {opening.kind === "door" && (
              <>
                <div className="col-span-2 grid gap-1.5"><Label>{r.hinge}</Label><Segmented label={r.hinge} value={opening.hinge} onChange={(v) => onChange(patch({ hinge: v }))} className="w-full [&>*]:flex-1" options={(["start", "end"] as const).map((v) => ({ value: v, label: r.hinges[v] }))} /></div>
                <div className="col-span-2 grid gap-1.5"><Label>{r.swing}</Label><Segmented label={r.swing} value={opening.swing} onChange={(v) => onChange(patch({ swing: v }))} className="w-full [&>*]:flex-1" options={(["in", "out"] as const).map((v) => ({ value: v, label: r.swings[v] }))} /></div>
              </>
            )}
          </>
        )}
        {obstacle?.kind === "slope" && (
          <>
            <SelectField className="col-span-2" label={r.onWall} value={obstacle.wall} choices={wallChoices(false)} onChange={(v) => onChange(patch({ wall: v }))} />
            {mm(r.low, obstacle.low, (v) => patch({ low: v }), 0, Math.max(0, height - 10))}
            {mm(r.reach, obstacle.depth, (v) => patch({ depth: v }), 50)}
          </>
        )}
        {obstacle && obstacle.kind !== "slope" && (
          <>
            {mm(r.width, obstacle.width, (v) => patch({ width: v }), 10)}
            {mm(r.depth, obstacle.depth, (v) => patch({ depth: v }), 10)}
            {mm(r.height, obstacle.height, (v) => patch({ height: v }), 10, 10000, obstacle.kind === "pillar" || obstacle.kind === "chimney" ? { text: r.toCeiling, plan: () => patch({ height: null }) } : undefined)}
            {mm(r.base, obstacle.base, (v) => patch({ base: v }), 0, 10000, { text: obstacle.kind === "beam" ? r.underCeiling : obstacle.kind === "radiator" ? "120" : r.onFloor, plan: () => patch({ base: null }) })}
            {angle(obstacle.rotation)}
          </>
        )}
        {spot && (
          <>
            <div className="col-span-2 grid gap-1.5">
              <div className="flex items-center gap-1"><Label>{r.unit}</Label><InfoTip label={r.unit}>{r.noUnitHint}</InfoTip></div>
              <SelectField hideLabel label={r.unit} value={spot.meuble ?? "none"} choices={[{ value: "none", label: r.noUnit }, ...units.map((u) => ({ value: u.id, label: `${u.name} · ${fmt(u.width)}` }))]}
                onChange={(v) => onChange(assignSpot(plan, id, v === "none" ? null : v))} />
            </div>
            {mm(r.width, spot.width, (v) => patch({ width: v }), 50)}
            {mm(r.depth, spot.depth, (v) => patch({ depth: v }), 50)}
            {angle(spot.rotation)}
          </>
        )}
      </div>
      {wall && (
        <div className="flex min-w-0 items-center gap-2">
          <Label htmlFor="plan-back" className="min-w-0 truncate">{r.back}</Label>
          <InfoTip label={r.back}>{r.backHint}</InfoTip>
          <Switch id="plan-back" className="ml-auto" checked={backWall(plan).id === id} disabled={backWall(plan).id === id && plan.back !== id}
            onCheckedChange={(v) => onChange({ ...plan, back: v ? id : null })} />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {wall && (
          <Button type="button" variant="outline" size="sm" onClick={() => {
            const s = splitWall(plan, id);
            if (!s) return;
            onChange(s.plan);
            onSelect(s.id);
          }}><Plus />{r.kinds.corner}</Button>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="outline" size="sm" disabled={!!wall && plan.walls.length <= 3} aria-keyshortcuts={ariaKeys(KEYMAP.roomPlan.remove)} onClick={onRemove}><Trash2 />{r.remove}</Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={r.remove} keys={KEYMAP.roomPlan.remove} /></TooltipContent>
        </Tooltip>
      </div>
    </section>
  );
}
