import { HARDWARE_ROLES, roleOf, STANDARD_HARDWARE, type Hardware } from "@timbr/engine";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "../../i18n";
import { specText } from "./HardwarePicker";

/**
 * The standard catalog (Blum, Hettich, Grass and generic parts), to copy an item into the workshop's own list, where
 * its price and order reference can be set. Items already there are left out.
 */
export function CatalogDialog({ own, onAdd, onClose }: { own: ReadonlySet<string>; onAdd: (h: Hardware) => void; onClose: () => void }) {
  const { t } = useI18n();
  const groups = HARDWARE_ROLES.map((role) => ({ role, items: STANDARD_HARDWARE.filter((h) => roleOf(h) === role && !own.has(h.id)) })).filter((g) => g.items.length > 0);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-3 p-0 sm:max-w-xl">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>{t.hw.catalog.title}</DialogTitle>
          <DialogDescription>{t.hw.catalog.hint}</DialogDescription>
        </DialogHeader>
        <Command className="border-t" filter={(value, search) => (value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder={t.hw.picker.search} autoFocus />
          <CommandList className="max-h-[min(60vh,28rem)]">
            <CommandEmpty>{t.hw.picker.none}</CommandEmpty>
            {groups.map((g) => (
              <CommandGroup key={g.role} heading={t.hw.roles[g.role]}>
                {g.items.map((h) => {
                  const spec = specText(t, h);
                  return (
                    <CommandItem key={h.id} value={`${h.name} ${h.brand ?? ""} ${h.series ?? ""} ${spec} ${t.hw.roles[g.role]} ${h.id}`} onSelect={() => { onAdd(h); onClose(); }}>
                      <span className="min-w-0 flex-1 truncate">{h.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{spec}</span>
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
