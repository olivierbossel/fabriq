import { LoaderCircle } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "../../i18n";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useWorkspace, workspaceErrorText, type WorkspaceDialog } from "../../lib/workspace/context";
import { isCode } from "../../lib/workspace/files";
import { createIn, openFolder, placeIn } from "../../lib/workspace/service";
import { FolderDialog } from "../folders/FolderDialog";
import { HistoryDialog } from "./HistoryDialog";

/** The dialogs of the workspace, opened from its menu, the palette or the start screen. */
export function WorkspaceDialogs({ dialog, onClose }: { dialog: WorkspaceDialog | null; onClose: () => void }) {
  const { t } = useI18n();
  const x = t.workspace;
  const { sync, state } = useWorkspace();
  const explain = (e: unknown) => workspaceErrorText(t, e);
  switch (dialog) {
    case "open": return <FolderDialog title={x.openTitle} hint={x.openDialogHint} explain={explain} onClose={onClose} onConnected={openFolder} />;
    case "new": return <NewDialog onClose={onClose} />;
    case "place": return <PlaceDialog onClose={onClose} />;
    case "rename": return (
      <NameDialog title={x.renameTitle} submit={x.save} initial={state.workspace?.name ?? ""} onClose={onClose} onSubmit={(name) => {
        onClose();
        void sync.rename(name).catch((e) => toast.error(explain(e)));
      }} />
    );
    case "password": return <PasswordDialog onClose={onClose} />;
    case "history": return <HistoryDialog onClose={onClose} />;
    case null: return null;
  }
}

/** The folder of the workspace: its first one, or another one, where everything goes along. */
function PlaceDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const x = t.workspace;
  const { state } = useWorkspace();
  // As it was when the dialog opened: the state changes while everything is copied.
  const [from] = useState(state.folder);
  const [unreachable] = useState(!!state.folder && state.phase === "offline");
  const [lost, setLost] = useState(false);
  if (unreachable && !lost) return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{x.lost.title}</AlertDialogTitle>
          <AlertDialogDescription>{x.lost.hint}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{x.cancel}</AlertDialogCancel>
          <AlertDialogAction onClick={(e) => { e.preventDefault(); setLost(true); }}>{x.lost.go}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  const p = state.progress;
  return (
    <FolderDialog title={x.placeTitle} hint={from ? x.moveHint : x.placeHint} explain={(e) => workspaceErrorText(t, e)} progress={p?.total ? x.copying(p.done, p.total) : null} onClose={onClose}
      onConnected={async (f) => {
        await placeIn(f, lost);
        onClose();
        toast.success(x.placed);
      }} />
  );
}

/** A new workspace: its name, then where it is kept. */
function NewDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const x = t.workspace.new;
  const [name, setName] = useState<string | null>(null);
  if (name === null) return <NameDialog title={x.title} hint={x.hint} submit={x.next} initial="" onClose={onClose} onSubmit={setName} />;
  return <FolderDialog title={x.folderTitle} hint={x.hint} explain={(e) => workspaceErrorText(t, e)} onClose={onClose} onConnected={(f) => createIn(f, name)} />;
}

function NameDialog({ title, hint, submit, initial, onClose, onSubmit }: {
  title: string; hint?: string; submit: string; initial: string; onClose: () => void; onSubmit: (name: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [name, setName] = useState(initial);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" {...(hint ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {hint && <DialogDescription>{hint}</DialogDescription>}
        </DialogHeader>
        <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSubmit(name.trim()); }}>
          <div className="grid gap-1.5">
            <Label htmlFor={id}>{t.workspace.new.name}</Label>
            <Input id={id} value={name} maxLength={120} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t.workspace.cancel}</Button>
            <Button type="submit" disabled={!name.trim()}>{submit}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const x = t.workspace.keys;
  const { state } = useWorkspace();
  // As it was when the dialog opened: it becomes "protected" while this one is being set.
  const [hint] = useState(() => (state.locked ? x.unlockHint(state.workspace?.name ?? "") : state.protected ? x.changeHint : x.setHint));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{x.title}</DialogTitle>
          <DialogDescription>{hint}</DialogDescription>
        </DialogHeader>
        <PasswordForm onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** Types the password of the keys: the one they have when this computer cannot read them, else a new one. */
export function PasswordForm({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const x = t.workspace.keys;
  const { sync, state } = useWorkspace();
  const id = useId();
  const [unlocking] = useState(state.locked);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await (unlocking ? sync.unlock(password) : sync.setPassword(password));
      toast.success(unlocking ? x.ready : x.done);
      onClose();
    } catch (err) {
      setError(isCode(err, "wrong_password") ? x.wrong : workspaceErrorText(t, err));
      setBusy(false);
    }
  };
  return (
    <form className="grid gap-5" onSubmit={(e) => void submit(e)}>
      <div className="grid gap-1.5">
        <Label htmlFor={id}>{state.protected && !unlocking ? x.newLabel : x.label}</Label>
        <Input id={id} type="password" value={password} autoFocus autoComplete="off" onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} />
        {error && <p className="text-sm font-medium" role="alert">{error}</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>{unlocking ? x.skip : t.workspace.cancel}</Button>
        <Button type="submit" disabled={busy || !password}>{busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" />}{unlocking ? x.unlock : x.set}</Button>
      </div>
    </form>
  );
}
