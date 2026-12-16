import { ChevronLeft, ChevronRight, Folder, FolderPlus, HardDrive, LoaderCircle, Network, Plus, type LucideIcon } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "../../i18n";
import { foldersApi, type ConnectedFolder, type SmbLogin, type SmbShare } from "../../lib/folders/api";
import { folderErrorCode, type FolderErrorCode } from "../../lib/folders/errors";
import { keysTouched, sharesTouched } from "../../lib/workspace/events";
import { focusDialog, InfoTip } from "../InfoTip";
import { SmbLoginForm } from "./SmbLoginForm";

type Step =
  | { at: "where" }
  /** A new server, or another login for a share that refused the one it has. */
  | { at: "login"; share?: SmbShare }
  | { at: "shares"; login: SmbLogin; names: string[] }
  | { at: "folder"; share: SmbShare; path: string; dirs: string[] };

/**
 * Connects a folder: one of this computer (the system's dialog) or one of an SMB share. The shares set up in the
 * settings open without a login; a new one is kept there. `again` finds a known folder at a new place; it keeps its id.
 */
export function FolderDialog({ title, hint, again, explain, progress, onClose, onConnected }: {
  title: string;
  hint: string;
  again?: ConnectedFolder | undefined;
  onClose: () => void;
  /** Rejects when the folder is not a right one: the dialog says why (`explain`) and stays. */
  onConnected: (f: ConnectedFolder) => void | Promise<void>;
  explain?: (e: unknown) => string;
  /** How far `onConnected` is, when it takes long. */
  progress?: string | null;
}) {
  const { t } = useI18n();
  const x = t.folders.dialog;
  const ids = useId();
  const [known, setKnown] = useState<SmbShare[]>([]);
  const [step, setStep] = useState<Step>({ at: "where" });
  const [typed, setTyped] = useState("");
  /** The name of a folder being made; null: none is. */
  const [made, setMade] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** What went wrong, and the share it was with. */
  const [error, setError] = useState<{ code: FolderErrorCode; share?: SmbShare | undefined; text?: string | undefined } | null>(null);
  useEffect(() => {
    if (step.at === "where") void foldersApi.shares.list().then(setKnown, () => {});
  }, [step.at]);

  const run = async (work: () => Promise<void>, share?: SmbShare) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError({ code: folderErrorCode(e), share, text: explain?.(e) });
    } finally {
      setBusy(false);
    }
  };
  const go = (s: Step) => {
    setError(null);
    setMade(null);
    setStep(s);
  };
  const open = async (share: SmbShare, path: string) => {
    const dirs = await foldersApi.shares.browse(share.id, path);
    setMade(null);
    setStep({ at: "folder", share, path, dirs });
  };
  const browse = (share: SmbShare, path: string) => run(() => open(share, path), share);

  const pickLocal = () => run(async () => {
    const f = await foldersApi.pickLocal(again?.id);
    if (f) await onConnected(f);
  });
  const login = async (l: SmbLogin) => {
    if (step.at === "login" && step.share) {
      const share = await foldersApi.shares.update(step.share.id, l);
      sharesTouched.emit();
      keysTouched.emit();
      return open(share, "");
    }
    setStep({ at: "shares", login: l, names: await foldersApi.shares.onServer(l) });
  };
  /** A share of the server just logged in to: kept, then opened. */
  const take = (l: SmbLogin, name: string) => run(async () => {
    const [share] = await foldersApi.shares.add(l, [name]);
    if (share) await open(share, "");
  });
  const alert = error && (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="text-sm font-medium" role="alert">{error.code === "auth" && error.share ? `${error.share.share}: ${t.folders.errors.auth}` : error.text ?? t.folders.errors[error.code]}</p>
      {error.share && (error.code === "auth" || error.code === "denied" || error.code === "offline") && (
        <Button type="button" variant="outline" size="sm" onClick={() => go({ at: "login", share: error.share! })}>{t.folders.shares.edit}</Button>
      )}
    </div>
  );
  const choice = (key: string, Icon: LucideIcon, name: string, note: string, act: () => void) => (
    <button key={key} type="button" disabled={busy} onClick={act}
      className="flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      <span className="grid min-w-0 gap-0.5">
        <span className="truncate font-medium">{name}</span>
        <span className="truncate text-xs text-muted-foreground">{note}</span>
      </span>
    </button>
  );
  /** The shares of a server or the folders of a share, with the way back. */
  const list = (place: string, label: string, Icon: LucideIcon, names: string[], none: string, act: (name: string) => void) => (
    <>
      <p className="truncate text-sm text-muted-foreground">{place}</p>
      <ul className="h-64 overflow-auto rounded-lg border p-1" aria-label={label} aria-busy={busy}>
        {names.map((name) => (
          <li key={name}>
            <button type="button" disabled={busy} onClick={() => act(name)}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60">
              <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
            </button>
          </li>
        ))}
        {names.length === 0 && <li className="px-2.5 py-2 text-muted-foreground">{none}</li>}
      </ul>
    </>
  );
  const make = (share: SmbShare, path: string[], name: string) => run(async () => {
    await foldersApi.shares.createDir(share.id, path.join("/"), name);
    await open(share, [...path, name].join("/"));
  }, share);
  const parts = step.at === "folder" ? step.path.split("/").filter(Boolean) : [];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} onEscapeKeyDown={(e) => {
        if (made === null) return;
        e.preventDefault(); // first the field of the new folder
        setError(null);
        setMade(null);
      }} className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)] gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{title}<InfoTip label={title}>{hint}</InfoTip></DialogTitle>
          <DialogDescription className="sr-only">{hint}</DialogDescription>
        </DialogHeader>
        {step.at === "where" && (
          <div className="grid min-h-0 content-start gap-2 overflow-auto p-1 -m-1">
            {choice("local", HardDrive, x.local, x.localHint, () => void pickLocal())}
            {known.map((s) => choice(s.id, Network, s.share, `${s.server} · ${s.username || t.folders.shares.guest}`, () => void browse(s, "")))}
            {choice("smb", Plus, x.smb, x.smbHint, () => go({ at: "login" }))}
            {alert}
          </div>
        )}
        {step.at === "login" && <SmbLoginForm key={step.share?.id} known={step.share} back={x.back} onBack={() => go({ at: "where" })} onLogin={login} />}
        {step.at === "shares" && (
          <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-3">
            {list(x.shares(step.login.server), x.share, Network, step.names, x.noShares, (name) => void take(step.login, name))}
            {/* Some servers hide their shares; the name still opens them. */}
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) void take(step.login, typed.trim()); }}>
              <div className="grid min-w-0 flex-1 gap-1.5">
                <Label htmlFor={`${ids}t`}>{x.typeShare}</Label>
                <Input id={`${ids}t`} value={typed} spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
              </div>
              <Button type="submit" variant="outline" disabled={busy || !typed.trim()}>{x.open}</Button>
            </form>
            {alert}
            <DialogFooter className="sm:justify-start">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => go({ at: "where" })}><ChevronLeft />{x.back}</Button>
            </DialogFooter>
          </div>
        )}
        {step.at === "folder" && (
          <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto_auto_auto] gap-3">
            {list([step.share.server, step.share.share, ...parts].join(" › "), x.folders, Folder, step.dirs, x.noFolders, (name) => void browse(step.share, [...parts, name].join("/")))}
            {made === null ? (
              <Button type="button" variant="ghost" size="sm" className="justify-self-start" disabled={busy} onClick={() => setMade("")}><FolderPlus />{x.newFolder}</Button>
            ) : (
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (made.trim()) void make(step.share, parts, made.trim()); }}>
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <Label htmlFor={`${ids}n`}>{x.folderName}</Label>
                  <Input id={`${ids}n`} value={made} autoFocus maxLength={120} spellCheck={false} onChange={(e) => setMade(e.target.value)} />
                </div>
                <Button type="submit" variant="outline" disabled={busy || !made.trim()}>{x.makeFolder}</Button>
              </form>
            )}
            {busy && progress ? <p className="text-sm text-muted-foreground tabular-nums" role="status">{progress}</p> : null}
            {alert}
            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => (parts.length ? void browse(step.share, parts.slice(0, -1).join("/")) : go({ at: "where" }))}><ChevronLeft />{x.back}</Button>
              <Button type="button" className="min-w-0" disabled={busy} onClick={() => void run(async () => void (await onConnected(await foldersApi.addSmb(step.share.id, step.path, again?.id))), step.share)}>
                {busy && <LoaderCircle className="animate-spin" />}<span className="max-w-56 truncate">{x.use(parts[parts.length - 1] ?? step.share.share)}</span>
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
