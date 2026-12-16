import { sampleSwissWorkshop } from "@timbr/engine";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useI18n } from "../../i18n";
import { sharingErrorText, useProfiles } from "../../lib/sharing/context";
import type { Slot } from "../../lib/sharing/sync";

/** The name of a profile: a new one (with what it starts from), or another name for the one in use. */
export function NameDialog({ slot, rename, onClose }: { slot: Slot; rename: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const x = t.sharing.name;
  const { sync } = useProfiles();
  const ids = useId();
  const [name, setName] = useState(rename ? slot.name : "");
  const [from, setFrom] = useState<"copy" | "sample">("copy");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      if (rename) await sync.rename(slot.id, name);
      else {
        await sync.create(name, from === "sample" ? sampleSwissWorkshop : null);
        toast.success(t.sharing.used(name.trim()));
      }
      onClose();
    } catch (err) {
      toast.error(sharingErrorText(t, err));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{rename ? x.renameTitle : x.newTitle}</DialogTitle></DialogHeader>
        <form className="grid gap-5" onSubmit={(e) => void submit(e)}>
          <div className="grid gap-1.5">
            <Label htmlFor={`${ids}n`}>{x.label}</Label>
            <Input id={`${ids}n`} value={name} maxLength={200} autoFocus autoComplete="off" onChange={(e) => setName(e.target.value)} />
          </div>
          {!rename && (
            <div className="grid gap-2">
              <span id={`${ids}f`} className="text-sm font-medium">{x.from}</span>
              <RadioGroup aria-labelledby={`${ids}f`} value={from} onValueChange={(v) => setFrom(v as "copy" | "sample")}>
                <Label className="font-normal"><RadioGroupItem value="copy" /><span className="truncate">{x.copy(slot.name)}</span></Label>
                <Label className="font-normal"><RadioGroupItem value="sample" />{x.sample}</Label>
              </RadioGroup>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t.sharing.cancel}</Button>
            <Button type="submit" disabled={busy || !name.trim()}>{rename ? x.save : x.create}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
