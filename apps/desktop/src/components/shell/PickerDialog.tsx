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
export function PickerDialog({ open, onOpenChange, title, placeholder, items, current, onPick }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  placeholder: string;
  items: PickerItem[];
  current: string | null;
  onPick: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={title} description={placeholder}>
      <CommandInput placeholder={placeholder} />
      <CommandList>
        <CommandEmpty>{t.palette.empty}</CommandEmpty>
        <CommandGroup heading={title}>
          {items.map((it) => (
            <CommandItem key={it.id} value={`${it.id} ${it.label} ${it.detail ?? ""}`} onSelect={() => { onOpenChange(false); setTimeout(() => onPick(it.id), 0); }}>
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
