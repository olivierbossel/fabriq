import { LoaderCircle } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "../../i18n";
import { useAiSettings } from "../../lib/ai-settings";
import { foldersApi } from "../../lib/folders/api";
import { useProfile } from "../../lib/profile-context";
import { sharingErrorText, useProfiles } from "../../lib/sharing/context";
import type { SharedVersion } from "../../lib/sharing/files";
import { changeCount, ConflictError, type Slot } from "../../lib/sharing/sync";
import { useTextureFolders } from "../../lib/textures/folders";
import { focusDialog, InfoTip } from "../InfoTip";
import { ChangesView } from "../profile/history";

/** Publishes the profile in use as the next version: what changed, a note, who signs, and the password of its keys. */
export function PublishDialog({ slot, over: accepted, onClose, onSee }: {
  slot: Slot;
  /** A newer version the user chose to publish on top of. */
  over: number;
  onClose: () => void;
  onSee: (v: SharedVersion) => void;
}) {
  const { t } = useI18n();
  const x = t.sharing;
  const p = x.publishing;
  const ids = useId();
  const { sync, state } = useProfiles();
  const { published } = useProfile();
  const { settings, keys } = useAiSettings();
  const folders = useTextureFolders();
  const [note, setNote] = useState("");
  const [author, setAuthor] = useState(state.author);
  const [password, setPassword] = useState("");
  const [change, setChange] = useState(false);
  const [known, setKnown] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ConflictError | null>(null);
  const [over, setOver] = useState(accepted);

  useEffect(() => {
    void sync.settle().catch(() => {});
    void foldersApi.keys.hasPassword(slot.id).then(setKnown, () => setKnown(false));
  }, [sync, slot.id]);

  const link = slot.shared;
  const changes = state.changes;
  const hasKeys = settings.providers.some((s) => keys[s.id]) || folders.some((f) => f.folder.location.kind === "smb" && f.folder.location.username) || !!link?.secrets;
  const locked = !!link?.locked;
  const askPassword = hasKeys && !locked && (known === false || change);
  const next = Math.max(link?.number ?? 0, over, state.found?.find((f) => f.id === slot.id)?.numbers[0] ?? 0) + 1;
  const nothing = !!link && changeCount(changes) === 0 && !password && !over;
  const also = changes ? [...(changes.name ? [x.profileName] : []), ...(changes.keys ? [x.keys] : []), ...changes.settings.map((k) => x.settings[k])] : [];

  const publish = async (on: number) => {
    setBusy(true);
    setError(null);
    setConflict(null);
    setOver(on);
    try {
      const v = await sync.publish({ note, author, over: on, ...(askPassword && password ? { password } : {}) });
      toast.success(p.done(v.name, v.number));
      onClose();
    } catch (e) {
      if (e instanceof ConflictError) setConflict(e);
      else setError(sharingErrorText(t, e));
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && !nothing && !changes?.draft && !conflict) void publish(over);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} className="max-h-[calc(100vh-4rem)] sm:max-w-2xl">
        <form className="grid max-h-[calc(100vh-7rem)] min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-5" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-1">{p.title(slot.name)}<InfoTip label={p.title(slot.name)}>{p.hint}</InfoTip></DialogTitle>
            <DialogDescription className="sr-only">{p.hint}</DialogDescription>
          </DialogHeader>
          <div className="-mx-1 grid min-w-0 content-start gap-5 overflow-auto px-1">
            {link && published ? (
              nothing ? <p className="text-muted-foreground">{p.none}</p>
                : <div className="max-h-64 overflow-auto"><ChangesView before={link.base.profile} after={published.profile} title={p.changes} empty={p.none} also={also} /></div>
            ) : <p className="text-muted-foreground">{p.first}</p>}
            <div className="grid gap-1.5">
              <Label htmlFor={`${ids}n`}>{p.note}</Label>
              <Textarea id={`${ids}n`} rows={2} value={note} maxLength={5000} placeholder={p.notePlaceholder} autoFocus onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid content-start gap-1.5">
                <Label htmlFor={`${ids}a`} className="h-6">{p.author}</Label>
                <Input id={`${ids}a`} value={author} maxLength={200} autoComplete="off" onChange={(e) => setAuthor(e.target.value)} />
              </div>
              {askPassword && (
                <div className="grid content-start gap-1.5">
                  <span className="flex h-6 items-center gap-1"><Label htmlFor={`${ids}p`}>{change ? p.newPassword : p.password}</Label><InfoTip label={p.password}>{p.passwordHint}</InfoTip></span>
                  <Input id={`${ids}p`} type="password" value={password} autoComplete="new-password" autoFocus={change} onChange={(e) => setPassword(e.target.value)} />
                </div>
              )}
            </div>
            {hasKeys && locked && <p className="text-muted-foreground">{p.keysLocked}</p>}
            {hasKeys && !locked && known && !change && (
              <p className="flex flex-wrap items-center gap-x-3 text-muted-foreground">{p.keysIncluded}
                <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => setChange(true)}>{p.changePassword}</Button>
              </p>
            )}
            {changes?.draft && <p className="font-medium" role="alert">{p.draft}</p>}
            {error && <p className="font-medium" role="alert">{error}</p>}
            {conflict && (
              <div className="grid gap-3 rounded-lg border px-4 py-3" role="alert">
                <p><span className="font-medium">{p.conflict(conflict.number, conflict.latest?.author ?? "")}</span> {p.conflictHint}</p>
                <div className="flex flex-wrap gap-2">
                  {conflict.latest && <Button type="button" variant="outline" size="sm" onClick={() => onSee(conflict.latest!)}>{p.see}</Button>}
                  <Button type="button" variant="outline" size="sm" onClick={() => void publish(conflict.number)}>{p.onTop}</Button>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{x.cancel}</Button>
            <Button type="submit" disabled={busy || nothing || !!changes?.draft || !!conflict}>
              {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" />}{busy ? p.publishing : p.publish(next)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
