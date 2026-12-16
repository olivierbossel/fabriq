import { FolderOpen, FolderSync, Layers2, Plus, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { folderPlace } from "../../lib/textures/folder-list";
import { useWorkspace, workspaceErrorText } from "../../lib/workspace/context";
import { registry, type Workspace } from "../../lib/workspace/registry";
import { BrandMark } from "../BrandMark";
import { PasswordForm } from "./WorkspaceDialogs";

/** The window before any workspace is open: the grid, the wordmark and one panel in the middle. */
function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  const inset = useTitleBarInset();
  return (
    <main className="canvas-grid flex h-svh min-h-0 flex-col overflow-auto">
      <div data-tauri-drag-region className={cn("flex h-14 shrink-0 items-center gap-2.5 short:h-12", inset ? "pl-[84px]" : "pl-5")}>
        <BrandMark />
        <span className="text-base font-bold tracking-tight">Fabriq</span>
      </div>
      <section aria-label={label} className="panel m-auto grid w-[min(36rem,calc(100vw-2rem))] gap-6 p-8">{children}</section>
    </main>
  );
}

function Choice({ icon: Icon, name, note, act, autoFocus = false }: { icon: LucideIcon; name: string; note: string; act: () => void; autoFocus?: boolean }) {
  return (
    <button type="button" onClick={act} autoFocus={autoFocus}
      className="flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      <span className="grid gap-0.5"><span className="font-medium">{name}</span><span className="text-xs text-muted-foreground">{note}</span></span>
    </button>
  );
}

/** The open workspace has no folder (data from before workspaces, or its share was removed): it needs one to go on. */
export function PlaceScreen() {
  const { t } = useI18n();
  const x = t.workspace.needed;
  const { state, show, goTo } = useWorkspace();
  const name = state.workspace?.name ?? "";
  return (
    <Frame label={x.label}>
      <div className="grid gap-2">
        <h1 className="text-xl font-semibold">{x.title(name)}</h1>
        <p className="text-muted-foreground">{x.hint}</p>
      </div>
      <div className="grid gap-2">
        <Choice icon={FolderSync} name={t.workspace.page.choose} note={x.chooseHint} act={() => show("place")} autoFocus />
        <Choice icon={Layers2} name={x.other} note={x.otherHint} act={() => goTo(null)} />
      </div>
    </Frame>
  );
}

/** No workspace is open: open one, make one, or one that was open here before. */
export function StartScreen() {
  const { t, intl } = useI18n();
  const x = t.workspace.start;
  const { show, goTo } = useWorkspace();
  const [known, setKnown] = useState<Workspace[]>([]);
  const [places, setPlaces] = useState<ReadonlyMap<string, string>>(new Map());
  const [removing, setRemoving] = useState<Workspace | null>(null);
  const load = useCallback(async () => {
    setKnown([...(await registry.state()).list].sort((a, b) => b.openedAt - a.openedAt));
    setPlaces(new Map((await foldersApi.locations().catch(() => [])).map((f) => [f.id, folderPlace(f)])));
  }, []);
  useEffect(() => void load(), [load]);
  const remove = async (w: Workspace) => {
    try {
      await registry.remove(w.id);
      if (w.folder) await foldersApi.remove(w.folder).catch(() => {});
      await load();
    } catch (e) {
      toast.error(workspaceErrorText(t, e));
    }
  };
  return (
    <Frame label={x.title}>
      <div className="grid gap-2">
        <h1 className="text-xl font-semibold">{x.title}</h1>
        <p className="text-muted-foreground">{x.hint}</p>
      </div>
      <div className="grid gap-2">
        <Choice icon={FolderOpen} name={x.open} note={x.openHint} act={() => show("open")} autoFocus />
        <Choice icon={Plus} name={x.create} note={x.createHint} act={() => show("new")} />
      </div>
      {known.length > 0 && (
        <div className="grid gap-2">
          <h2 className="text-xs font-semibold text-muted-foreground">{x.recent}</h2>
          <ul className="max-h-64 divide-y divide-border-soft overflow-auto rounded-lg border" aria-label={x.recent}>
            {known.map((w) => (
              <li key={w.id} className="flex items-center gap-1 pr-2">
                <button type="button" onClick={() => goTo(w.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-4 py-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <Layers2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate font-medium">{w.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{(w.folder && places.get(w.folder)) || t.workspace.state.local}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{new Intl.DateTimeFormat(intl, { dateStyle: "medium" }).format(w.openedAt)}</span>
                </button>
                {w.folder && !w.first && <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={x.removeOf(w.name)} onClick={() => setRemoving(w)}><X /></Button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{removing && x.removeTitle(removing.name)}</AlertDialogTitle>
            <AlertDialogDescription>{x.removeHint}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.workspace.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => removing && void remove(removing)}>{x.remove}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Frame>
  );
}

/** A workspace opened here for the first time: everything is read from its folder, then the password of its keys is asked. */
export function OpeningScreen({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const x = t.workspace.opening;
  const { sync, state, goTo } = useWorkspace();
  const [error, setError] = useState<unknown>(null);
  const [asking, setAsking] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  const read = useCallback(async () => {
    setError(null);
    try {
      await sync.open();
      if (sync.state().locked) setAsking(true);
      else done.current();
    } catch (e) {
      setError(e);
    }
  }, [sync]);
  useEffect(() => void read(), [read]);
  const name = state.workspace?.name ?? "";
  if (asking) {
    return (
      <Frame label={t.workspace.keys.title}>
        <div className="grid gap-2">
          <h1 className="text-xl font-semibold">{t.workspace.keys.title}</h1>
          <p className="text-muted-foreground">{t.workspace.keys.unlockHint(name)}</p>
        </div>
        <PasswordForm onClose={onDone} />
      </Frame>
    );
  }
  const p = state.progress;
  return (
    <Frame label={x.title(name)}>
      <h1 className="truncate text-xl font-semibold">{x.title(name)}</h1>
      {error === null ? (
        <div className="grid gap-2" role="status">
          <Progress value={p && p.total ? (100 * p.done) / p.total : 0} aria-label={x.title(name)} />
          <p className="text-xs text-muted-foreground tabular-nums">{p ? x.progress(p.done, p.total) : "…"}</p>
        </div>
      ) : (
        <>
          <p className="font-medium" role="alert">{workspaceErrorText(t, error)}</p>
          <div className="flex gap-2">
            <Button onClick={() => void read()}>{x.retry}</Button>
            <Button variant="outline" onClick={() => goTo(null)}>{x.back}</Button>
          </div>
        </>
      )}
    </Frame>
  );
}
