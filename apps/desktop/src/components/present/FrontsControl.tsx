import type { PartLayout, ResolvedCabinet } from "@timbr/engine";
import type { MeublePlacement } from "@timbr/project-file";
import { useMemo } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { pct } from "../../lib/format";
import { cn } from "../../lib/utils";
import { frontList, frontsMode, openAllEntries, refusalOf, toggleFront, type FrontInfo, type FrontsMode, type OpenEntry, type Refusal, type ResolvedFronts } from "../../lib/editor/open-fronts";
import { Segmented } from "../Field";
import { KEYMAP } from "../../lib/shortcuts";
import { InfoTip } from "../InfoTip";

type Placement = MeublePlacement;

/**
 * Which fronts of the presented furniture are open: all closed, all open, or a chosen set listed by cabinet and column
 * (a front can also be clicked or dragged in the scene). A front set partly open shows how far; fronts the resolver opened
 * less or kept closed are marked. Nothing changes while a render runs (`disabled`).
 */
export function FrontsControl({ placement, onChange, furniture, resolved, disabled = false, resolve, refused = null, onRefuse }: {
  placement: Placement;
  onChange: (patch: Partial<Placement>) => void;
  furniture: { layout: PartLayout; cabinets: readonly ResolvedCabinet[] };
  /** The poses the viewport resolved (null until it has). */
  resolved: ResolvedFronts | null;
  disabled?: boolean;
  /** The viewport's resolver: a front switched on that cannot open at all is refused instead of listed. */
  resolve?: ((open: readonly OpenEntry[]) => ResolvedFronts | null) | undefined;
  /** The front last refused, and why (its row is marked). */
  refused?: { source: string; why: Refusal } | null;
  onRefuse?: ((source: string, r: ResolvedFronts) => void) | undefined;
}) {
  const { t, intl } = useI18n();
  const r = t.present.room;
  const mode = frontsMode(placement);
  const list = useMemo(() => frontList(furniture.cabinets, furniture.layout), [furniture.cabinets, furniture.layout]);
  const groups = useMemo(() => {
    const out: Array<{ key: string; title: string; fronts: FrontInfo[] }> = [];
    const many = new Set(list.map((f) => f.cabinetId)).size > 1;
    for (const f of list) {
      const key = `${f.cabinetId}/${f.column}`;
      let g = out.find((x) => x.key === key);
      if (!g) {
        g = { key, title: many ? `${f.cabinetName ?? f.cabinetId} · ${r.column(f.column + 1)}` : r.column(f.column + 1), fronts: [] };
        out.push(g);
      }
      g.fronts.push(f);
    }
    return out;
  }, [list, r]);
  if (list.length === 0) return null;

  const amounts = new Map((placement.openFronts ?? []).map((e) => [e.source, e.amount]));
  const chosen = new Set(amounts.keys());
  const setMode = (m: FrontsMode) => {
    if (m === "closed") onChange({ doorsOpen: false });
    else if (m === "open") onChange({ doorsOpen: true, openFronts: null });
    // Custom starts from what is shown: every front when all were open, none when all were closed.
    else onChange({ doorsOpen: true, openFronts: mode === "open" ? openAllEntries(list) : placement.openFronts ?? [] });
  };
  const adjusted = resolved ? list.filter((f) => resolved.status.has(f.source) && resolved.status.get(f.source) !== "open") : [];
  const allChosen = list.every((f) => (amounts.get(f.source) ?? 0) >= 1);
  // A door opened only for the drawer, pull-out or clothes rail behind it shows as open, with what it is open for.
  const autoFor = (f: FrontInfo) => {
    if (!resolved?.auto.has(f.source)) return null;
    const behind = new Set(list.filter((x) => x.behind.includes(f.source) && chosen.has(x.source)).map((x) => x.kind));
    return behind.has("inner") ? r.forDrawer : behind.has("rail") && !behind.has("pullout") ? r.forRail : r.forPullout;
  };
  const columnOf = (f: FrontInfo) => groups.find((g) => g.key === `${f.cabinetId}/${f.column}`)?.title ?? "";
  const toggle = (f: FrontInfo, on: boolean) => {
    const next = toggleFront(placement.openFronts ?? [], f.source, !on, list);
    // Switched on, the front is the user's last action: when it cannot open even so, nothing changes but the mark.
    const r = on ? resolve?.(next) : null;
    if (r && refusalOf(r, f.source)) onRefuse?.(f.source, r);
    else onChange({ openFronts: next });
  };

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <Label className="min-w-0 truncate">{r.fronts}</Label>
        <InfoTip label={r.fronts}>{r.frontsHint}</InfoTip>
        {mode !== "closed" && adjusted.length > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className="ml-auto rounded-sm text-xs text-muted-foreground tabular-nums outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">{r.adjusted(adjusted.length)}</button>
            </TooltipTrigger>
            <TooltipContent className="grid gap-0.5">
              {adjusted.map((f) => (
                <span key={f.source}>{columnOf(f)} · {frontName(f, r)} · {resolved?.byDoor.has(f.source) ? r.byDoor : resolved?.status.get(f.source) === "closed" ? r.keptClosed : r.limited}</span>
              ))}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
      <Segmented label={r.fronts} value={mode} onChange={setMode} disabled={disabled} className="w-full [&>*]:flex-1"
        options={(["closed", "open", "custom"] as const).map((m) => ({ value: m, label: r.frontsModes[m], keys: KEYMAP.scene.cycleFronts }))} />
      {mode === "custom" && (
        <div className="grid gap-2 rounded-md bg-muted/60 p-2">
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground" disabled={disabled || allChosen} onClick={() => onChange({ openFronts: openAllEntries(list) })}>{r.openAll}</Button>
            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground" disabled={disabled || chosen.size === 0} onClick={() => onChange({ openFronts: [] })}>{r.closeAll}</Button>
          </div>
          {groups.map((g) => (
            <div key={g.key} role="group" aria-label={g.title} className="grid gap-0.5">
              <p className="px-1 text-xs font-medium text-muted-foreground">{g.title}</p>
              {g.fronts.map((f) => {
                const id = `front-${f.source.replace(/[^a-zA-Z0-9]/g, "-")}`;
                const auto = chosen.has(f.source) ? null : autoFor(f);
                const shown = chosen.has(f.source) || auto !== null;
                const st = shown ? resolved?.status.get(f.source) : undefined;
                const asked = amounts.get(f.source) ?? 0;
                const shownAmount = resolved?.amounts.get(f.source) ?? asked;
                const no = refused?.source === f.source && !shown ? refused.why : null;
                const note = no ? null : auto ?? (st === "limited" ? r.limited : st === "closed" ? (resolved?.byDoor.has(f.source) ? r.byDoor : r.keptClosed)
                  : shown && asked < 1 ? r.partly(pct(shownAmount, intl)) : null);
                return (
                  <div key={f.source} aria-disabled={disabled || undefined} className={cn("flex h-9 min-w-0 items-center gap-2 rounded-sm px-1", disabled ? "[&>:not(button)]:opacity-50" : "hover:bg-card")}>
                    <Label htmlFor={id} className="min-w-0 flex-1 truncate text-sm font-normal text-foreground">{frontName(f, r)}</Label>
                    {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
                    {no && (
                      <span className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-warn-foreground">
                        {r.cannotOpen}
                        <InfoTip label={r.cannotOpen}>{no === "door" ? r.refusedDoor : r.refusedBlocked}</InfoTip>
                      </span>
                    )}
                    <Switch id={id} checked={shown} disabled={disabled} onCheckedChange={(on) => toggle(f, on)} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type RoomStrings = ReturnType<typeof useI18n>["t"]["present"]["room"];

/** The toast for a front that cannot open: its name and column, and why. */
export function refusalToast(t: ReturnType<typeof useI18n>["t"], f: FrontInfo, why: Refusal) {
  const r = t.present.room;
  toast.warning(r.refused(`${r.column(f.column + 1)} · ${frontName(f, r)}`), { description: why === "door" ? r.refusedDoor : r.refusedBlocked });
}

/** "Left door", "Drawer 2", "Flap"…: the front's name within its column. */
export function frontName(f: FrontInfo, r: RoomStrings): string {
  const n = f.ordinal > 0 ? f.ordinal : undefined;
  switch (f.kind) {
    case "door": return r.frontNames.door(f.leaf, n);
    case "flap": return r.frontNames.flap(n);
    case "drawer": return r.frontNames.drawer(f.ordinal);
    case "inner": return r.frontNames.inner(f.ordinal);
    case "pullout": return r.frontNames.pullout(f.ordinal);
    case "rail": return r.frontNames.rail(f.ordinal);
  }
}
