import { ChevronLeft, ChevronRight, Folder, HardDrive, LoaderCircle, Network } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "../../i18n";
import { foldersApi, type ConnectedFolder, type SmbLogin } from "../../lib/folders/api";
import { folderErrorCode } from "../../lib/folders/errors";
import { focusDialog, InfoTip } from "../InfoTip";

/**
 * Connects a folder: one of this computer (the system's dialog) or one of an SMB share (login, then the share and the
 * folder in it). `again` finds a known folder at a new place or with a new login; it keeps its id.
 */
export function FolderDialog({ title, hint, again, onClose, onConnected }: {
  title: string;
  hint: string;
  again?: ConnectedFolder | undefined;
  onClose: () => void;
  onConnected: (f: ConnectedFolder) => void;
}) {
  const { t } = useI18n();
  const x = t.folders.dialog;
  const ids = useId();
  const [step, setStep] = useState<"where" | "login" | "browse">(again?.kind === "smb" ? "login" : "where");
  const [login, setLogin] = useState<SmbLogin>({ server: again?.kind === "smb" ? again.server : "", username: again?.kind === "smb" ? again.username : "", password: "" });
  const [guest, setGuest] = useState(again?.kind === "smb" && !again.username);
  const [shares, setShares] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  /** The share and path open in the browser; null: the list of shares. */
  const [at, setAt] = useState<{ share: string; path: string; dirs: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(t.folders.errors[folderErrorCode(e)]);
    } finally {
      setBusy(false);
    }
  };
  const used: SmbLogin = guest ? { server: login.server.trim(), username: "", password: "" } : { ...login, server: login.server.trim(), username: login.username.trim() };

  const pickLocal = () => run(async () => {
    const f = await foldersApi.pickLocal(again?.id);
    if (f) onConnected(f);
  });
  const browse = (share: string, path: string) => run(async () => setAt({ share, path, dirs: await foldersApi.smbBrowse(used, share, path) }));
  const connect = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      setShares(await foldersApi.smbShares(used));
      setAt(null);
      setStep("browse");
    });
  };
  const use = () => at && run(async () => onConnected(await foldersApi.addSmb(used, at.share, at.path, again?.id)));
  const up = () => {
    setError(null);
    if (!at) setStep("login");
    else if (at.path) void browse(at.share, at.path.split("/").slice(0, -1).join("/"));
    else setAt(null);
  };
  const here = at ? at.path.split("/").filter(Boolean).pop() ?? at.share : "";
  const alert = error && <p className="text-sm font-medium" role="alert">{error}</p>;
  const row = "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60";

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)] gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{title}<InfoTip label={title}>{hint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{hint}</DialogDescription>
        </DialogHeader>
        {step === "where" ? (
          <div className="grid gap-2">
            {([["local", HardDrive, pickLocal], ["smb", Network, () => setStep("login")]] as const).map(([kind, Icon, go]) => (
              <button key={kind} type="button" disabled={busy} onClick={() => void go()}
                className="flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60">
                <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                <span className="grid gap-0.5">
                  <span className="font-medium">{x[kind]}</span>
                  <span className="text-xs text-muted-foreground">{x[`${kind}Hint`]}</span>
                </span>
              </button>
            ))}
            {alert}
          </div>
        ) : step === "login" ? (
          <form className="grid gap-4" onSubmit={connect}>
            <div className="grid gap-1.5">
              <Label htmlFor={`${ids}s`}>{x.server}</Label>
              <Input id={`${ids}s`} value={login.server} autoFocus={!again} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={x.serverPlaceholder} onChange={(e) => setLogin({ ...login, server: e.target.value })} />
            </div>
            {!guest && (
              <div className="grid grid-cols-2 gap-4">
                <div className="grid content-start gap-1.5">
                  <Label htmlFor={`${ids}u`} className="h-6">{x.user}</Label>
                  <Input id={`${ids}u`} value={login.username} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" onChange={(e) => setLogin({ ...login, username: e.target.value })} />
                </div>
                <div className="grid content-start gap-1.5">
                  <span className="flex h-6 items-center gap-1"><Label htmlFor={`${ids}p`}>{x.password}</Label><InfoTip label={x.password}>{x.passwordHint}</InfoTip></span>
                  <Input id={`${ids}p`} type="password" value={login.password} autoFocus={!!again} autoComplete="off" onChange={(e) => setLogin({ ...login, password: e.target.value })} />
                </div>
              </div>
            )}
            <Label className="flex items-center gap-2 font-normal text-foreground"><Checkbox checked={guest} onCheckedChange={(v) => setGuest(v === true)} />{x.guest}</Label>
            {alert}
            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" onClick={() => { setError(null); setStep("where"); }}><ChevronLeft />{x.back}</Button>
              <Button type="submit" disabled={busy || !used.server || (!guest && !used.username)}>
                {busy && <LoaderCircle className="animate-spin" />}{busy ? x.connecting : x.connect}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-3">
            <p className="truncate text-sm text-muted-foreground">{at ? [used.server, at.share, ...at.path.split("/").filter(Boolean)].join(" › ") : x.shares(used.server)}</p>
            <ul className="h-64 overflow-auto rounded-lg border p-1" aria-label={at ? x.folders : x.share} aria-busy={busy}>
              {(at ? at.dirs : shares).map((name) => (
                <li key={name}>
                  <button type="button" className={row} disabled={busy} onClick={() => void (at ? browse(at.share, at.path ? `${at.path}/${name}` : name) : browse(name, ""))}>
                    {at ? <Folder aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /> : <Network aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
                  </button>
                </li>
              ))}
              {(at ? at.dirs : shares).length === 0 && <li className="px-2.5 py-2 text-muted-foreground">{at ? x.noFolders : x.noShares}</li>}
            </ul>
            {!at && (
              // Some servers hide their shares; the name still opens them.
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) void browse(typed.trim(), ""); }}>
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <Label htmlFor={`${ids}t`}>{x.typeShare}</Label>
                  <Input id={`${ids}t`} value={typed} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
                </div>
                <Button type="submit" variant="outline" disabled={busy || !typed.trim()}>{x.open}</Button>
              </form>
            )}
            {alert}
            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" disabled={busy} onClick={up}><ChevronLeft />{x.back}</Button>
              {at && <Button type="button" className="min-w-0" disabled={busy} onClick={() => void use()}>{busy && <LoaderCircle className="animate-spin" />}<span className="max-w-56 truncate">{x.use(here)}</span></Button>}
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
