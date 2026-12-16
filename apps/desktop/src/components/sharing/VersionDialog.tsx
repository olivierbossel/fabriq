import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "../../i18n";
import { useProfiles } from "../../lib/sharing/context";
import type { SharedVersion } from "../../lib/sharing/files";
import { settingChanges } from "../../lib/sharing/settings";
import { ChangesView } from "../profile/history";

/** A newer version: who published it, what it changes, and the choice when there are unpublished changes here. */
export function VersionDialog({ version, own, onClose, onUse, onPublish }: {
  version: SharedVersion;
  /** Unpublished changes on this computer. */
  own: number;
  onClose: () => void;
  onUse: () => void;
  onPublish: () => void;
}) {
  const { t, intl } = useI18n();
  const x = t.sharing;
  const { state } = useProfiles();
  const base = state.active?.shared?.base;
  const date = new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(new Date(version.publishedAt));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="grid max-h-[calc(100vh-4rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{x.update.title(version.name, version.number)}</DialogTitle>
          <DialogDescription>{x.past.by(version.author, date)}</DialogDescription>
        </DialogHeader>
        <div className="grid content-start gap-4 overflow-auto">
          {version.note && <p className="whitespace-pre-wrap">{version.note}</p>}
          <ChangesView before={base?.profile ?? null} after={version.profile} title={x.update.what} empty={x.update.none}
            also={base ? [...(base.name !== version.name ? [x.profileName] : []), ...settingChanges(base.settings, version.settings).map((k) => x.settings[k])] : []} />
          {own > 0 && <p className="rounded-lg bg-muted px-4 py-3 font-medium">{x.update.own(own)}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{x.cancel}</Button>
          {own > 0 && <Button variant="outline" onClick={onPublish}>{x.update.onTop}</Button>}
          <Button onClick={onUse}>{x.use}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
