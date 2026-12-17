import { GENERIC_PANELS, STANDARD_BOARDS } from "@timbr/engine";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useI18n } from "../i18n";
import { Chip } from "./Chip";

/** The generic panels to add to the company profile, all ticked; the ones already there are shown as such. */
export function GenericPanelsDialog({ own, onAdd, onClose }: { own: ReadonlySet<string>; onAdd: (ids: ReadonlySet<string>) => void | Promise<void>; onClose: () => void }) {
  const { t } = useI18n();
  const p = t.panels;
  const free = STANDARD_BOARDS.filter((b) => !own.has(b.id));
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set(free.map((b) => b.id)));
  const [busy, setBusy] = useState(false);
  const toggle = (id: string, on: boolean) => setIds((s) => {
    const next = new Set(s);
    if (on) next.add(id);
    else next.delete(id);
    return next;
  });
  const all = ids.size === free.length;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{p.title}</DialogTitle>
          <DialogDescription>{p.hint}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 content-start gap-4 overflow-auto">
          {GENERIC_PANELS.map((type) => {
            const items = STANDARD_BOARDS.filter((b) => b.generic === type);
            const b = items[0]!;
            return (
              <fieldset key={type} className="grid gap-1.5">
                <legend className="mb-1.5 flex items-center gap-2 text-sm font-medium">
                  <Chip color={b.color} />{p.types[type]}
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">{b.sheetLength} × {b.sheetWidth} {t.editor.mm}</span>
                </legend>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-x-3 gap-y-1">
                  {items.map((x) => {
                    const has = own.has(x.id);
                    return (
                      <label key={x.id} data-tip={has ? p.present : undefined} className={cn("flex min-h-8 items-center gap-2 rounded-md px-1.5 text-sm tabular-nums", has ? "text-muted-foreground" : "cursor-pointer hover:bg-accent")}>
                        <Checkbox checked={has || ids.has(x.id)} disabled={has} onCheckedChange={(v) => toggle(x.id, v === true)}
                          aria-label={`${p.types[type]} ${x.thickness} ${t.editor.mm}${has ? ` · ${p.present}` : ""}`} />
                        {x.thickness} {t.editor.mm}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>
        <DialogFooter className="items-center gap-2 sm:justify-between">
          <Button type="button" variant="ghost" disabled={!free.length} onClick={() => setIds(new Set(all ? [] : free.map((b) => b.id)))}>{all ? p.none : p.all}</Button>
          <span className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{p.cancel}</Button>
            <Button type="button" disabled={ids.size === 0 || busy} onClick={() => {
              setBusy(true);
              void Promise.resolve(onAdd(ids)).finally(onClose);
            }}>{p.submit(ids.size)}</Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
