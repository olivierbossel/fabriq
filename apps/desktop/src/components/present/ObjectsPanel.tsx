import type { SceneObject } from "@timbr/project-file";
import { Eye, EyeOff, Plus, RotateCcw, RotateCw, Trash2, WandSparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { hiddenByUnit, placedObject } from "../../lib/scene/objects";
import { PROP_KINDS, type PropKind } from "../../lib/scene/presets";
import type { RoomLayout } from "../../lib/scene/room";
import { ariaKeys, KEYMAP, type Keys } from "../../lib/shortcuts";
import { NumberField } from "../Field";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";

/** Each object's name, numbered when there are several of its kind. */
export function objectNames(list: readonly SceneObject[], t: ReturnType<typeof useI18n>["t"]): ReadonlyMap<string, string> {
  const seen = new Map<string, number>();
  return new Map(list.map((o) => {
    const n = (seen.get(o.kind) ?? 0) + 1;
    seen.set(o.kind, n);
    const name = t.objects.kinds[o.kind as PropKind];
    return [o.id, list.filter((x) => x.kind === o.kind).length > 1 ? t.objects.numbered(name, n) : name];
  }));
}

/**
 * The Objects tab (DESIGN.md: Scene, Objects): the switch for everything that only dresses the scene, the room's objects
 * with their eye and Remove, Add, then the chosen one's place.
 */
export function ObjectsPanel({ lit, objects, automatic, decor, room, selected, blocked, disabled, onDecor, onSelect, onToggle, onRemove, onAdd, onAutomatic, onPlace, onTurn }: {
  objects: readonly SceneObject[];
  /** Nothing was changed by hand. */
  automatic: boolean;
  decor: boolean;
  room: RoomLayout;
  selected: string | null;
  /** Pointed at in the history. */
  lit: string | null;
  blocked: string | null;
  disabled: boolean;
  onDecor: (v: boolean) => void;
  onSelect: (id: string | null) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: (kind: PropKind) => void;
  onAutomatic: () => void;
  onPlace: (id: string, at: { x: number; y: number | null; rotation: number }) => void;
  onTurn: (by: number) => void;
}) {
  const { t, intl } = useI18n();
  const o = t.objects;
  const m = t.meubles;
  const ks = KEYMAP.scene;
  const names = objectNames(objects, t);
  const sel = objects.find((x) => x.id === selected) ?? null;
  const at = sel && placedObject(sel);
  const kinds = [...PROP_KINDS].sort((a, b) => o.kinds[a].localeCompare(o.kinds[b], intl));
  const icon = (label: string, keys: Keys | undefined, child: ReactNode, run: () => void, pressed?: boolean) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" disabled={disabled} aria-label={label} aria-pressed={pressed}
          aria-keyshortcuts={keys ? ariaKeys(keys) : undefined} onClick={run}>{child}</Button>
      </TooltipTrigger>
      <TooltipContent>{keys ? <TipWithKeys label={label} keys={keys} /> : label}</TooltipContent>
    </Tooltip>
  );
  return (
    <>
      <div className="flex min-w-0 items-center gap-2">
        <Label htmlFor="scene-decor" className="min-w-0 truncate">{o.show}</Label>
        <InfoTip label={o.show}>{o.showHint}</InfoTip>
        <Switch id="scene-decor" className="ml-auto" checked={decor} aria-keyshortcuts={ariaKeys(ks.decor)} disabled={disabled} onCheckedChange={onDecor} />
      </div>
      <Separator />
      <div className="flex min-w-0 items-baseline gap-2">
        <h3 className="min-w-0 truncate text-sm font-semibold">{o.list}</h3>
        {automatic && objects.length > 0 && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{o.auto}</span>}
      </div>
      {objects.length === 0 ? <p className="text-sm text-muted-foreground">{o.none}</p> : (
        <ul aria-label={o.list} className={cn("-mx-2 grid gap-0.5", !decor && "opacity-60")}>
          {objects.map((x) => {
            const name = names.get(x.id)!;
            const current = x.id === selected;
            const under = x.visible && hiddenByUnit(x, room);
            return (
              <li key={x.id} data-scene-object={x.id} className={cn("flex min-w-0 items-center gap-1 rounded-md pr-1", current && "bg-primary-soft", lit === x.id && "ring-2 ring-highlight ring-inset")}>
                <button type="button" onClick={() => onSelect(current ? null : x.id)} aria-current={current ? "true" : undefined}
                  className={cn("flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                    current ? "font-medium text-primary-ink" : "text-foreground hover:bg-accent", (!x.visible || under) && "text-muted-foreground")}>
                  <span className="min-w-0 truncate">{name}</span>
                  {under && <span className="ml-auto min-w-0 truncate text-xs font-normal">{o.underUnit}</span>}
                </button>
                {icon(x.visible ? o.hideOne(name) : o.showOne(name), current ? ks.toggleMeuble : undefined, x.visible ? <Eye /> : <EyeOff />, () => onToggle(x.id), x.visible)}
                {icon(o.removeOne(name), current ? ks.removeObject : undefined, <Trash2 />, () => onRemove(x.id))}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="sm" disabled={disabled}><Plus />{o.add}</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 min-w-48 overflow-y-auto">
            {kinds.map((k) => <DropdownMenuItem key={k} onSelect={() => onAdd(k)}>{o.kinds[k]}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        {!automatic && (
          <Tooltip>
            <TooltipTrigger asChild><Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={onAutomatic}><WandSparkles />{o.autoAgain}</Button></TooltipTrigger>
            <TooltipContent className="max-w-64">{o.autoHint}</TooltipContent>
          </Tooltip>
        )}
      </div>
      {sel && at && (
        <>
          <Separator />
          <section aria-label={names.get(sel.id)} className="grid gap-3">
            <div className="flex min-w-0 items-center gap-1">
              <h3 className="min-w-0 truncate text-sm font-semibold">{names.get(sel.id)}</h3>
              <InfoTip label={o.place}>{o.placeHint}</InfoTip>
            </div>
            {sel.kind !== "mirror" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField key={`${sel.id}x`} label={m.x} unit="mm" integer revert value={Math.round(at.x)} onChange={(v) => !disabled && v !== undefined && Math.abs(v) <= 20000 && v !== Math.round(at.x) && onPlace(sel.id, { x: v, y: at.y, rotation: sel.rotation })} />
                  <NumberField key={`${sel.id}y`} label={m.y} unit="mm" integer revert value={Math.round(at.y)} onChange={(v) => !disabled && v !== undefined && Math.abs(v) <= 20000 && v !== Math.round(at.y) && onPlace(sel.id, { x: at.x, y: v, rotation: sel.rotation })} />
                </div>
                <div className="flex min-w-0 items-end gap-2">
                  <NumberField key={`${sel.id}r`} label={m.angle} unit="°" integer revert value={Math.round(sel.rotation)} className="min-w-0 flex-1"
                    onChange={(v) => !disabled && v !== undefined && Math.abs(v) <= 360 && v !== Math.round(sel.rotation) && onTurn(v - sel.rotation)} />
                  <Tooltip>
                    <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={m.turnBack} disabled={disabled} onClick={() => onTurn(-90)}><RotateCcw /></Button></TooltipTrigger>
                    <TooltipContent><TipWithKeys label={m.turnBack} keys={ks.turnBack} /></TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={m.turn} disabled={disabled} onClick={() => onTurn(90)}><RotateCw /></Button></TooltipTrigger>
                    <TooltipContent><TipWithKeys label={m.turn} keys={ks.turn} /></TooltipContent>
                  </Tooltip>
                </div>
              </>
            )}
            {blocked && <p className="text-xs font-medium text-foreground" role="status">{blocked}</p>}
          </section>
        </>
      )}
    </>
  );
}
