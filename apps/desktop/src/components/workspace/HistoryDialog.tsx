import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { CompanyProfileInput } from "@timbr/engine";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "../../i18n";
import { useWorkspace, workspaceErrorText } from "../../lib/workspace/context";
import { isCode, type SharedItem } from "../../lib/workspace/files";
import { parseSettingsData, settingChanges, stable } from "../../lib/workspace/settings";
import { ChangesView } from "../profile/history";

const STEP = 20;
type Of = "profile" | "settings";

/** The earlier versions of the company profile and of the settings: who, when, what changed, and back to one. */
export function HistoryDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const p = t.workspace.past;
  const [of, setOf] = useState<Of>("profile");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)] gap-5 sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{p.title}</DialogTitle></DialogHeader>
        <Tabs value={of} onValueChange={(v) => setOf(v as Of)} className="min-h-0 gap-4">
          <TabsList>
            <TabsTrigger value="profile">{p.profile}</TabsTrigger>
            <TabsTrigger value="settings">{p.settings}</TabsTrigger>
          </TabsList>
          {(["profile", "settings"] as const).map((k) => (
            <TabsContent key={k} value={k} className="min-h-0 overflow-auto"><Versions of={k} onRestored={onClose} /></TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Versions({ of, onRestored }: { of: Of; onRestored: () => void }) {
  const { t, intl } = useI18n();
  const p = t.workspace.past;
  const { sync } = useWorkspace();
  const [numbers, setNumbers] = useState<number[] | null>(null);
  /** Those that cannot be read are left out. */
  const [read, setRead] = useState<ReadonlyMap<number, SharedItem>>(new Map());
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState<SharedItem | null>(null);

  useEffect(() => {
    let live = true;
    sync.versions(of).then((n) => live && setNumbers(n), (e) => live && setError(workspaceErrorText(t, e)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per list
  }, [sync, of]);
  useEffect(() => {
    if (!numbers) return;
    let live = true;
    void (async () => {
      // One more than shown, so that the last one has something to be compared with.
      for (const n of numbers.slice(0, limit + 1)) {
        try {
          const v = await sync.version(of, n);
          if (!live) return;
          setRead((m) => new Map(m).set(n, v));
        } catch (e) {
          if (!live) return;
          if (!isCode(e, "damaged") && !isCode(e, "newer") && !isCode(e, "not_found")) return setError(workspaceErrorText(t, e));
          setNumbers((all) => all && all.filter((x) => x !== n));
        }
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only for other versions
  }, [sync, of, numbers?.length, limit]);

  const date = (iso: string) => new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const restore = async () => {
    if (!asked) return;
    try {
      await sync.restore(asked);
      toast.success(p.restored);
      onRestored();
    } catch (e) {
      toast.error(workspaceErrorText(t, e));
    }
  };
  const changes = useCallback((before: SharedItem, after: SharedItem) => {
    if (of === "profile") {
      const profile = (i: SharedItem) => JSON.parse((i.data as { profile: string }).profile) as CompanyProfileInput;
      return <ChangesView before={profile(before)} after={profile(after)} title={p.what} empty={p.none} />;
    }
    const [a, b] = [parseSettingsData(before.data), parseSettingsData(after.data)];
    const names = [...(a.name !== b.name ? [p.name] : []), ...settingChanges(a.settings, b.settings).map((k) => t.workspace.settings[k]), ...(stable(a.shares) !== stable(b.shares) ? [p.shares] : [])];
    return <p className="text-muted-foreground">{names.join(", ") || p.none}</p>;
  }, [of, p, t]);

  if (error) return <p className="font-medium" role="alert">{error}</p>;
  if (!numbers) return <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{p.reading}</p>;
  if (!numbers.length) return <p className="text-muted-foreground">{p.empty}</p>;
  return (
    <div className="grid content-start gap-4">
      <ul className="divide-y divide-border-soft rounded-lg border">
        {numbers.slice(0, limit).map((n, i) => {
          const v = read.get(n);
          const before = read.get(numbers[i + 1] ?? -1);
          const first = i === numbers.length - 1;
          return (
            <li key={n} className="grid gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex min-w-0 flex-1 items-center gap-2 font-medium">
                  {v ? p.by(v.author, date(v.at)) : <LoaderCircle aria-label={p.reading} className="size-3.5 animate-spin motion-reduce:animate-none" />}
                  {i === 0 && <Badge variant="secondary">{p.current}</Badge>}
                </span>
                {v && (first || before) && (
                  <Button variant="ghost" size="sm" aria-expanded={open === n} disabled={first} onClick={() => setOpen(open === n ? null : n)}>{first ? p.firstOne : open === n ? p.hide : p.show}</Button>
                )}
                {v && i > 0 && <Button variant="ghost" size="sm" onClick={() => setAsked(v)}>{p.restore}</Button>}
              </div>
              {open === n && v && before && changes(before, v)}
            </li>
          );
        })}
      </ul>
      {numbers.length > limit && <Button variant="outline" className="justify-self-center" onClick={() => setLimit(limit + STEP)}>{p.more}</Button>}
      <AlertDialog open={!!asked} onOpenChange={(o) => !o && setAsked(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{p.restoreTitle}</AlertDialogTitle>
            <AlertDialogDescription>{p.restoreHint}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.workspace.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void restore()}>{p.restoreConfirm}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
