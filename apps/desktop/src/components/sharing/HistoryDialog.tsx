import { LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "../../i18n";
import { sharingErrorText, useProfiles } from "../../lib/sharing/context";
import type { SharedVersion } from "../../lib/sharing/files";
import { settingChanges } from "../../lib/sharing/settings";
import type { KeptEdits } from "../../lib/sharing/sync";
import { ChangesView } from "../profile/history";

const STEP = 20;

/** The versions of the profile in use, newest first, each with what it changed; and the edits put aside here. */
export function HistoryDialog({ onClose }: { onClose: () => void }) {
  const { t, intl } = useI18n();
  const x = t.sharing;
  const p = x.past;
  const { sync, state } = useProfiles();
  const link = state.active?.shared;
  const numbers = state.found?.find((f) => f.id === state.active?.id)?.numbers ?? [];
  const [read, setRead] = useState<ReadonlyMap<number, SharedVersion | null>>(new Map());
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState<{ kind: "version"; v: SharedVersion } | { kind: "kept"; k: KeptEdits } | null>(null);

  // One more than shown, so that the last one has something to be compared with.
  const wanted = numbers.slice(0, limit + 1).join(",");
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    setError(null);
    const todo = wanted.split(",").map(Number);
    void sync.history(todo, (n, v) => live && setRead((m) => new Map(m).set(n, v))).catch((e) => live && setError(sharingErrorText(t, e)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only for other versions
  }, [sync, wanted]);

  const date = (iso: string) => new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const restore = async () => {
    if (!asked) return;
    try {
      await sync.restore(asked.kind === "version" ? asked.v : asked.k);
      toast.success(asked.kind === "version" ? p.restored(asked.v.number) : p.keptRestored);
      onClose();
    } catch (e) {
      toast.error(sharingErrorText(t, e));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)] gap-5 sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{p.title(state.active?.name ?? "")}</DialogTitle></DialogHeader>
        <div className="grid content-start gap-5 overflow-auto">
          {error && <p className="font-medium" role="alert">{error}</p>}
          {link && link.kept.length > 0 && (
            <section className="grid gap-2" aria-label={p.kept}>
              <h3 className="text-xs font-semibold text-muted-foreground">{p.kept}</h3>
              <ul className="divide-y divide-border-soft rounded-lg border">
                {link.kept.map((k) => (
                  <li key={k.at} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="min-w-0 flex-1">{p.keptItem(k.from, date(k.at))}</span>
                    <Button variant="ghost" size="sm" onClick={() => setAsked({ kind: "kept", k })}>{p.restore}</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ul className="divide-y divide-border-soft rounded-lg border">
            {numbers.slice(0, limit).map((n, i) => {
              const v = read.get(n);
              // The version before it that can be read.
              const before = numbers.slice(i + 1).map((m) => read.get(m)).find((b) => b) ?? null;
              const first = i === numbers.length - 1;
              return (
                <li key={n} className="grid gap-3 px-4 py-3">
                  <div className="flex items-start gap-3">
                    <div className="grid min-w-0 flex-1 gap-0.5">
                      <span className="flex items-center gap-2 font-medium first-letter:uppercase"><span className="first-letter:uppercase">{x.version(n)}</span>{n === link?.number && <Badge variant="secondary">{p.inUse}</Badge>}</span>
                      <span className="text-xs text-muted-foreground">{v ? p.by(v.author, date(v.publishedAt)) : v === null ? p.unreadable : <LoaderCircle aria-label={p.reading} className="size-3.5 animate-spin motion-reduce:animate-none" />}</span>
                      {v?.note && <span className="whitespace-pre-wrap">{v.note}</span>}
                    </div>
                    {v && (first || before) && (
                      <Button variant="ghost" size="sm" aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)} disabled={first}>{first ? p.firstOne : open === n ? p.hide : p.show}</Button>
                    )}
                    {v && n !== link?.number && <Button variant="ghost" size="sm" onClick={() => setAsked({ kind: "version", v })}>{p.restore}</Button>}
                  </div>
                  {open === n && v && before && (
                    <ChangesView before={before.profile} after={v.profile} title={x.publishing.changes} empty={x.update.none}
                      also={[...(before.name !== v.name ? [x.profileName] : []), ...settingChanges(before.settings, v.settings).map((k) => x.settings[k])]} />
                  )}
                </li>
              );
            })}
          </ul>
          {numbers.length > limit && <Button variant="outline" className="justify-self-center" onClick={() => setLimit(limit + STEP)}>{p.more}</Button>}
        </div>
        <AlertDialog open={!!asked} onOpenChange={(o) => !o && setAsked(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{asked?.kind === "version" ? p.restoreTitle(asked.v.number) : p.keptTitle}</AlertDialogTitle>
              <AlertDialogDescription>{p.restoreHint}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{x.cancel}</AlertDialogCancel>
              <AlertDialogAction onClick={() => void restore()}>{p.restoreConfirm}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
