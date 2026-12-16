import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "../../i18n";
import { sharingErrorText, useProfiles } from "../../lib/sharing/context";

/** Asks once for the password of a profile's keys. Skipped, the app works without those keys. */
export function PasswordDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const { t } = useI18n();
  const x = t.sharing.password;
  const { sync } = useProfiles();
  const id = useId();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sync.unlock(password);
      toast.success(x.done);
      onClose();
    } catch (err) {
      setError(String(err instanceof Error ? err.message : err).startsWith("wrong_password") ? x.wrong : sharingErrorText(t, err));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{x.title}</DialogTitle>
          <DialogDescription>{x.hint(name)}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(e) => void open(e)}>
          <div className="grid gap-1.5">
            <Label htmlFor={id}>{x.label}</Label>
            <Input id={id} type="password" value={password} autoFocus autoComplete="off" onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} />
            {error && <p className="text-sm font-medium" role="alert">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{x.skip}</Button>
            <Button type="submit" disabled={busy || !password}>{x.open}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
