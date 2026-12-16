import { CircleCheck, LoaderCircle, Network, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SmbLoginForm } from "../../components/folders/SmbLoginForm";
import { focusDialog, InfoTip } from "../../components/InfoTip";
import { useI18n } from "../../i18n";
import { foldersApi, type ConnectedFolder, type SmbLogin, type SmbShare } from "../../lib/folders/api";
import { folderErrorCode, type FolderErrorCode } from "../../lib/folders/errors";
import { useNav } from "../../lib/nav";
import { useWorkspace } from "../../lib/workspace/context";
import { keysTouched, sharesTouched } from "../../lib/workspace/events";
import { loadTextureFolders, useTextureFolders } from "../../lib/textures/folders";

type Status = "checking" | "ok" | FolderErrorCode;

/** Settings › SMB shares: the servers this computer uses, with their logins. Folders elsewhere are chosen on them. */
export function SharesPage() {
  const { t } = useI18n();
  const x = t.folders.shares;
  const [shares, setShares] = useState<SmbShare[] | null>(null);
  const [folders, setFolders] = useState<ConnectedFolder[]>([]);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<SmbShare | null>(null);
  const [remove, setRemove] = useState<SmbShare | null>(null);
  const textures = useTextureFolders();
  const { state } = useWorkspace();

  const check = useCallback(async (id: string) => {
    const put = (s: Status) => setStatus((all) => ({ ...all, [id]: s }));
    put("checking");
    await foldersApi.shares.browse(id, "").then(() => put("ok"), (e) => put(folderErrorCode(e)));
  }, []);
  const load = useCallback(async () => {
    const list = await foldersApi.shares.list();
    setShares(list);
    setFolders(await foldersApi.locations());
    return list;
  }, []);
  const failed = useCallback((e: unknown) => toast.error(t.folders.errors[folderErrorCode(e)]), [t]);
  const shown = useNav().overlay === "settings";
  useEffect(() => {
    if (!foldersApi.available || !shown) return;
    void loadTextureFolders();
    load().then((list) => list.forEach((s) => void check(s.id)), failed);
    // Each time the page is shown: the overlay keeps its tabs, and folders are connected on the others.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  if (!foldersApi.available) return <p className="text-muted-foreground">{x.desktopOnly}</p>;
  /** What is on a share, by name. */
  const usedBy = (s: SmbShare): string => {
    const on = new Set(folders.filter((f) => f.connection === s.id).map((f) => f.id));
    const names = textures.filter((f) => on.has(f.folder.id)).map((f) => f.folder.name);
    if (state.folder && on.has(state.folder.id)) names.push(x.workspace);
    return names.join(", ");
  };
  return (
    <div className="max-w-3xl">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-1">{x.title}<InfoTip label={t.localModels.info}>{x.hint}</InfoTip></CardTitle>
          <CardAction><Button variant="outline" size="sm" onClick={() => setAdding(true)}><Plus />{x.add}</Button></CardAction>
        </CardHeader>
        <CardContent>
          {shares?.length === 0 && <p className="text-muted-foreground">{x.empty}</p>}
          {!!shares?.length && (
            <ul className="divide-y divide-border-soft" aria-label={x.title}>
              {shares.map((s) => {
                const st = status[s.id];
                const used = usedBy(s);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                    <Network aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                    <span className="grid min-w-48 flex-1 gap-0.5">
                      <span className="truncate font-medium">{s.share}</span>
                      <span className="truncate text-xs text-muted-foreground">{s.server} · {s.username || x.guest}</span>
                      <span className="text-xs text-muted-foreground">{used ? x.used(used) : x.unused}</span>
                    </span>
                    <span role="status" className="flex max-w-64 items-center gap-1.5 text-sm text-muted-foreground">
                      {st === "checking" ? <><LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin" />{x.checking}</>
                        : st === "ok" ? <><CircleCheck aria-hidden="true" className="size-4 shrink-0" />{x.connected}</>
                        : st ? <><TriangleAlert aria-hidden="true" className="size-4 shrink-0" /><span className="text-foreground">{t.folders.errors[st]}</span></> : null}
                    </span>
                    <span className="flex gap-1">
                      {st && st !== "ok" && st !== "checking" && <Button variant="ghost" size="sm" onClick={() => void check(s.id)}>{x.retry}</Button>}
                      <Button variant="ghost" size="sm" aria-label={x.editOf(s.share)} onClick={() => setEdit(s)}>{x.edit}</Button>
                      <Button variant="ghost" size="sm" aria-label={x.removeOf(s.share)} onClick={() => setRemove(s)}>{x.remove}</Button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
      {adding && (
        <AddSharesDialog onClose={() => setAdding(false)} onAdded={(added) => {
          setAdding(false);
          added.forEach((s) => void check(s.id));
          // A share added again takes the new password, also for the folders on it.
          if (added.some((s) => folders.some((f) => f.connection === s.id))) {
            sharesTouched.emit();
            keysTouched.emit();
          }
          void load().catch(failed);
        }} />
      )}
      {edit && (
        <Dialog open onOpenChange={(o) => !o && setEdit(null)}>
          <DialogContent onOpenAutoFocus={focusDialog} className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{x.editTitle(edit.share)}</DialogTitle>
              <DialogDescription>{x.editHint}</DialogDescription>
            </DialogHeader>
            <SmbLoginForm known={edit} back={t.folders.dialog.cancel} onBack={() => setEdit(null)} onLogin={async (login) => {
              await foldersApi.shares.update(edit.id, login);
              setEdit(null);
              if (folders.some((f) => f.connection === edit.id)) {
                sharesTouched.emit();
                keysTouched.emit();
              }
              void check(edit.id);
              void load().catch(failed);
            }} />
          </DialogContent>
        </Dialog>
      )}
      <AlertDialog open={!!remove} onOpenChange={(o) => !o && setRemove(null)}>
        {remove && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{x.removeTitle(remove.share)}</AlertDialogTitle>
              <AlertDialogDescription>{usedBy(remove) ? x.removeUsed(usedBy(remove)) : x.removeHint}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.folders.dialog.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => void foldersApi.shares.remove(remove.id).then(() => {
                sharesTouched.emit();
                return load();
              }).catch(failed)}>{x.removeConfirm}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}

/** Logs in to a server, then keeps the shares ticked. */
function AddSharesDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (added: SmbShare[]) => void }) {
  const { t } = useI18n();
  const x = t.folders.shares;
  const d = t.folders.dialog;
  const ids = useId();
  const [server, setServer] = useState<{ login: SmbLogin; names: string[] } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FolderErrorCode | null>(null);
  const names = [...new Set([...picked, ...(typed.trim() ? [typed.trim()] : [])])];
  const add = async () => {
    if (!server || busy || !names.length) return;
    setBusy(true);
    setError(null);
    try {
      onAdded(await foldersApi.shares.add(server.login, names));
    } catch (e) {
      setError(folderErrorCode(e));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{x.addTitle}</DialogTitle>
          <DialogDescription className="sr-only">{x.hint}</DialogDescription>
        </DialogHeader>
        {!server ? (
          <SmbLoginForm back={d.cancel} onBack={onClose} onLogin={async (login) => {
            const found = await foldersApi.shares.onServer(login);
            setPicked(found.length === 1 ? found : []);
            setServer({ login, names: found });
          }} />
        ) : (
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void add(); }}>
            <p className="truncate text-sm text-muted-foreground">{d.shares(server.login.server)}</p>
            {server.names.length === 0 ? <p className="text-muted-foreground">{d.noShares}</p> : (
              <ul className="max-h-64 overflow-auto rounded-lg border p-1" aria-label={x.choose}>
                {server.names.map((name) => (
                  <li key={name}>
                    <Label className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-normal text-foreground hover:bg-accent">
                      <Checkbox checked={picked.includes(name)} onCheckedChange={(v) => setPicked(v === true ? [...picked, name] : picked.filter((n) => n !== name))} />
                      <span className="min-w-0 truncate">{name}</span>
                    </Label>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor={`${ids}t`}>{d.typeShare}</Label>
              <Input id={`${ids}t`} value={typed} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
            </div>
            {error && <p className="text-sm font-medium" role="alert">{t.folders.errors[error]}</p>}
            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => { setError(null); setServer(null); }}>{d.back}</Button>
              <Button type="submit" disabled={busy || !names.length}>{busy && <LoaderCircle className="animate-spin" />}{x.keep(names.length)}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
