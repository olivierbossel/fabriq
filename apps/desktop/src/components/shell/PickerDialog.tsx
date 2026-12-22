import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useI18n } from "../../i18n";

export interface PickerItem {
  id: string;
  label: string;
  /** A second, muted line (sizes). */
  detail?: string | undefined;
  /** A picture at the start of the row (a unit's front view). */
  picture?: ReactNode;
}

/**
 * A palette that picks one thing (⌘P a cabinet, ⇧⌘P a unit): the command palette's look, one group, the current item
 * ticked, typing filters by name.
 */
export function PickerDialog({ open, onOpenChange, title, placeholder, items, current, onPick, onPoint }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  placeholder: string;
  items: PickerItem[];
  current: string | null;
  onPick: (id: string) => void;
  /** The item under the pointer or reached with the arrows (a cabinet the views light); null once closed. */
  onPoint?: (id: string | null) => void;
}) {
  const { t } = useI18n();
  const valueOf = (it: PickerItem) => `${it.id} ${it.label} ${it.detail ?? ""}`;
  const point = onPoint && ((value: string) => onPoint(items.find((it) => valueOf(it).trim().toLowerCase() === value.trim().toLowerCase())?.id ?? null));
  return (
    <CommandDialog open={open} onOpenChange={(o) => { if (!o) onPoint?.(null); onOpenChange(o); }} title={title} description={placeholder} {...(point ? { onHighlight: point } : {})}>
      <CommandInput placeholder={placeholder} />
      <CommandList>
        <CommandEmpty>{t.palette.empty}</CommandEmpty>
        <CommandGroup heading={title}>
          {items.map((it) => (
            <CommandItem key={it.id} value={valueOf(it)} onSelect={() => { onOpenChange(false); setTimeout(() => onPick(it.id), 0); }}>
              {it.picture}
              <span className="grid min-w-0 flex-1">
                <span className="truncate">{it.label}</span>
                {it.detail && <span className="truncate text-xs text-muted-foreground tabular-nums">{it.detail}</span>}
              </span>
              {current === it.id && <Check aria-hidden="true" className="shrink-0 text-muted-foreground" />}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
