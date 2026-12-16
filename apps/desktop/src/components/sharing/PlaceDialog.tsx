import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "../../i18n";
import { sharingErrorText, useProfiles } from "../../lib/sharing/context";
import { folderPlace } from "../../lib/textures/folder-list";
import { FolderDialog } from "../folders/FolderDialog";
import { focusDialog, InfoTip } from "../InfoTip";

/** The profiles folder: chosen first, then what it holds, with the profile in use to publish into it. */
export function PlaceDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const x = t.sharing;
  const p = x.place;
  const { sync, state, use, publish } = useProfiles();
  const [choosing, setChoosing] = useState(!state.folder);
  const { folder, found, active } = state;

  if (choosing) {
    return (
      <FolderDialog title={p.connectTitle} hint={p.hint} onClose={() => (folder ? setChoosing(false) : onClose())}
        onConnected={(f) => {
          setChoosing(false);
          void sync.connect(f).catch((e) => toast.error(sharingErrorText(t, e)));
        }} />
    );
  }
  if (!folder) return null;
  const published = !!found?.some((f) => f.id === active?.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={focusDialog} className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1">{p.title}<InfoTip label={p.title}>{p.hint}</InfoTip></DialogTitle>
          <DialogDescription className="truncate" title={folderPlace(folder)}>{folderPlace(folder)}</DialogDescription>
        </DialogHeader>
        <div className="grid content-start gap-3 overflow-auto" aria-busy={state.checking}>
          {state.offline && !state.checking ? <p className="font-medium" role="alert">{sharingErrorText(t, `${state.offline}:`)}</p>
            : !found ? <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />{x.past.reading}</p>
            : found.length === 0 ? <p className="text-muted-foreground">{p.empty}</p>
            : (
              <ul className="divide-y divide-border-soft rounded-lg border" aria-label={p.found}>
                {found.map((f) => {
                  const slot = state.slots.find((s) => s.id === f.id);
                  return (
                    <li key={f.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="grid min-w-0 flex-1">
                        <span className="truncate font-medium">{slot?.name ?? f.name}</span>
                        <span className="text-xs text-muted-foreground">{[x.version(f.numbers[0]!), ...(slot ? [slot.active ? x.past.inUse : p.here] : [])].join(" · ")}</span>
                      </span>
                      {!slot?.active && <Button variant="outline" size="sm" onClick={() => { onClose(); void use(f.id); }}>{x.use}</Button>}
                    </li>
                  );
                })}
              </ul>
            )}
          {!published && active && found && <Button variant={found.length ? "outline" : "default"} className="min-w-0 justify-self-start" onClick={() => { onClose(); publish(); }}><span className="max-w-96 truncate">{p.share(active.name)}</span></Button>}
        </div>
        <DialogFooter className="sm:justify-between">
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setChoosing(true)}>{p.other}</Button>
            <Button variant="ghost" onClick={() => { onClose(); void sync.disconnect().then(() => toast.success(p.left)); }}>{p.leave}</Button>
          </div>
          <Button variant="outline" onClick={onClose}>{x.close}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
