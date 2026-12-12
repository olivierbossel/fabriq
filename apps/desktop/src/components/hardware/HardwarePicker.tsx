import { hardwareFor, type Hardware, type HardwareRole, type CompanyProfile as Profile } from "@timbr/engine";
import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { useI18n, type Messages } from "../../i18n";

const BRANDS = ["Blum", "Hettich", "Grass"] as const;
type BrandFilter = "all" | "workshop" | (typeof BRANDS)[number];

/** One choice of the list: an item, or a series of runners (one entry for all its lengths). */
interface Choice {
  id: string;
  name: string;
  brand?: string;
  series?: string;
  own: boolean;
  spec: string;
  /** Ids this choice stands for (a series of runners: every length). */
  ids: string[];
}

/** One line of specs: angle, soft close, load, lift type, lengths. */
export function specText(t: Messages, h: Hardware, lengths?: [number, number]): string {
  const s = t.hw.spec;
  const out: string[] = [];
  if (h.angle !== undefined) out.push(s.angle(h.angle));
  if (h.liftType) out.push(s.lift[h.liftType]);
  if (h.softClose) out.push(s.softClose);
  if (h.maxLoadKg !== undefined) out.push(s.load(h.maxLoadKg));
  if (lengths) out.push(t.hw.picker.lengths(lengths[0], lengths[1]));
  return out.join(" · ");
}

/** The choices for a role: runners grouped by series; others one per item. */
export function choicesFor(t: Messages, profile: Profile, role: HardwareRole): Choice[] {
  const own = new Set(profile.hardware.map((h) => h.id));
  const items = hardwareFor(profile, role);
  if (role !== "slide") {
    return items.map((h) => ({ id: h.id, name: h.name, brand: h.brand, series: h.series, own: own.has(h.id), spec: specText(t, h), ids: [h.id] }));
  }
  const bySeries = new Map<string, Hardware[]>();
  const out: Choice[] = [];
  for (const h of items) {
    if (!h.series) {
      out.push({ id: h.id, name: h.name, brand: h.brand, own: own.has(h.id), spec: specText(t, h), ids: [h.id] });
      continue;
    }
    const key = `${h.brand ?? ""}|${h.series}`;
    bySeries.set(key, [...(bySeries.get(key) ?? []), h]);
  }
  for (const list of bySeries.values()) {
    const sorted = [...list].sort((a, b) => (a.slideLength ?? 0) - (b.slideLength ?? 0));
    const first = sorted[0]!;
    const lengths: [number, number] = [first.slideLength ?? 0, sorted[sorted.length - 1]!.slideLength ?? 0];
    out.push({
      id: first.id, name: [first.brand, first.series].filter(Boolean).join(" "), brand: first.brand, series: first.series,
      own: list.some((h) => own.has(h.id)), spec: specText(t, first, lengths), ids: list.map((h) => h.id),
    });
  }
  return out;
}

/** The name of a model as the step shows it (a runner by its series). */
export function modelName(t: Messages, profile: Profile, role: HardwareRole, id: string | undefined): string | undefined {
  if (!id) return undefined;
  return choicesFor(t, profile, role).find((c) => c.ids.includes(id))?.name;
}

/**
 * The model of a role, from the workshop's catalog and the standard ranges of Blum, Hettich and Grass: brand chips,
 * a search over names, series and specs, grouped by brand. The first entry goes back to the workshop's default.
 */
export function HardwarePicker({ role, profile, current, scopes, onPick, onClose }: {
  role: HardwareRole;
  profile: Profile;
  /** The model in use (any id of a runner series marks that series). */
  current: string | undefined;
  /** Where the choice applies: the whole furniture, or one of these cabinets. */
  scopes: Array<{ id: string; name: string }>;
  onPick: (id: string | undefined, cabinetId: string | undefined) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const p = t.hw.picker;
  const [brand, setBrand] = useState<BrandFilter>("all");
  const [scope, setScope] = useState<string>("");
  const choices = useMemo(() => choicesFor(t, profile, role), [t, profile, role]);
  const shown = choices.filter((c) => brand === "all" || (brand === "workshop" ? c.own : c.brand === brand));
  const groups = new Map<string, Choice[]>();
  for (const c of shown) {
    const g = c.own ? p.workshop : c.brand ?? p.all;
    groups.set(g, [...(groups.get(g) ?? []), c]);
  }
  const pick = (id: string | undefined) => {
    onPick(id, scope || undefined);
    onClose();
  };
  const roleName = t.hw.roles[role];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-3 p-0 sm:max-w-xl">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>{p.title(roleName)}</DialogTitle>
          <DialogDescription className="sr-only">{p.change}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-3 px-4">
          <ToggleGroup type="single" value={brand} onValueChange={(v) => v && setBrand(v as BrandFilter)} aria-label={p.all}
            className="h-8 gap-0.5 rounded-md bg-muted p-0.5">
            {(["all", "workshop", ...BRANDS] as BrandFilter[]).map((b) => (
              <ToggleGroupItem key={b} value={b}
                className="h-7 rounded px-2.5 text-xs text-muted-foreground aria-checked:bg-card aria-checked:text-foreground aria-checked:shadow-xs dark:aria-checked:bg-input">
                {b === "all" ? p.all : b === "workshop" ? p.workshop : b}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {scopes.length > 1 && (
            <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              {p.scope}
              <select value={scope} onChange={(e) => setScope(e.target.value)}
                className="h-8 rounded-md border bg-card px-2 text-sm text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <option value="">{p.everywhere}</option>
                {scopes.map((s) => <option key={s.id} value={s.id}>{p.cabinet(s.name)}</option>)}
              </select>
            </label>
          )}
        </div>
        <Command className="border-t" filter={(value, search) => (value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder={p.search} autoFocus />
          <CommandList className="max-h-[min(60vh,28rem)]">
            <CommandEmpty>{p.none}</CommandEmpty>
            <CommandGroup>
              <CommandItem value={`${p.default} ${p.defaultHint}`} onSelect={() => pick(undefined)}>
                <span className="flex-1">{p.default}</span>
                <span className="text-xs text-muted-foreground">{p.defaultHint}</span>
              </CommandItem>
            </CommandGroup>
            {[...groups].map(([g, list]) => (
              <CommandGroup key={g} heading={g}>
                {list.map((c) => {
                  const on = current !== undefined && c.ids.includes(current);
                  return (
                    <CommandItem key={c.id} value={`${c.name} ${c.series ?? ""} ${c.brand ?? ""} ${c.spec} ${c.id}`} onSelect={() => pick(c.id)}>
                      <Check aria-hidden="true" className={cn("size-4 shrink-0", !on && "invisible")} />
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{c.spec}</span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
