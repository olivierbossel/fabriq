import { ChevronLeft, LoaderCircle } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "../../i18n";
import type { SmbLogin } from "../../lib/folders/api";
import { folderErrorCode } from "../../lib/folders/errors";
import { InfoTip } from "../InfoTip";

/**
 * A server with a user name and password, or a guest. What was typed stays when the server refuses it. `known`: the
 * login being changed; its password is never shown, so it is typed again.
 */
export function SmbLoginForm({ known, back, onBack, onLogin }: {
  known?: { server: string; username: string } | undefined;
  back: string;
  onBack: () => void;
  /** Uses the login; a rejection is shown under the fields. */
  onLogin: (login: SmbLogin) => Promise<void>;
}) {
  const { t } = useI18n();
  const x = t.folders.dialog;
  const ids = useId();
  const [login, setLogin] = useState<SmbLogin>({ server: known?.server ?? "", username: known?.username ?? "", password: "" });
  const [guest, setGuest] = useState(!!known && !known.username);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const server = login.server.trim();
  const used: SmbLogin = guest ? { server, username: "", password: "" } : { server, username: login.username.trim(), password: login.password };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onLogin(used);
    } catch (err) {
      const code = folderErrorCode(err);
      setError(code === "exists" ? t.folders.shares.already : t.folders.errors[code]);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="grid gap-4" onSubmit={(e) => void submit(e)}>
      <div className="grid gap-1.5">
        <Label htmlFor={`${ids}s`}>{x.server}</Label>
        <Input id={`${ids}s`} value={login.server} autoFocus={!known} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={x.serverPlaceholder} onChange={(e) => setLogin({ ...login, server: e.target.value })} />
      </div>
      {!guest && (
        <div className="grid grid-cols-2 gap-4">
          <div className="grid content-start gap-1.5">
            <Label htmlFor={`${ids}u`} className="h-6">{x.user}</Label>
            <Input id={`${ids}u`} value={login.username} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" onChange={(e) => setLogin({ ...login, username: e.target.value })} />
          </div>
          <div className="grid content-start gap-1.5">
            <span className="flex h-6 items-center gap-1"><Label htmlFor={`${ids}p`}>{x.password}</Label><InfoTip label={x.password}>{x.passwordHint}</InfoTip></span>
            <Input id={`${ids}p`} type="password" value={login.password} autoFocus={!!known} autoComplete="off" onChange={(e) => setLogin({ ...login, password: e.target.value })} />
          </div>
        </div>
      )}
      <Label className="flex items-center gap-2 font-normal text-foreground"><Checkbox checked={guest} onCheckedChange={(v) => setGuest(v === true)} />{x.guest}</Label>
      {error && <p className="text-sm font-medium" role="alert">{error}</p>}
      <DialogFooter className="sm:justify-between">
        <Button type="button" variant="ghost" onClick={onBack}>{back === x.back && <ChevronLeft />}{back}</Button>
        <Button type="submit" disabled={busy || !used.server || (!guest && !used.username)}>
          {busy && <LoaderCircle className="animate-spin" />}{busy ? x.connecting : x.connect}
        </Button>
      </DialogFooter>
    </form>
  );
}
