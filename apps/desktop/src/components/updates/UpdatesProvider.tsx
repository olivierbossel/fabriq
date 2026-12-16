import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useI18n } from "../../i18n";
import { openLink } from "../../lib/open-link";
import { flushPendingSaves } from "../../lib/pending-saves";
import { DOWNLOAD_PAGE, updatesApi } from "../../lib/updates/api";
import { UpdatesContext, type Updates } from "../../lib/updates/context";
import { createUpdater } from "../../lib/updates/updater";

/** The check at launch waits until the project is on screen. */
const LAUNCH_DELAY_MS = 4000;
/** The buttons go under the text: beside it, they leave a long sentence a few letters per line. */
const TOAST_CLASS = "pointer-events-auto flex-wrap! justify-end [&_[data-content]]:flex-[1_0_calc(100%-2.5rem)]! [&_[data-button]]:ml-0!";

/** Writes the field being edited, then everything waiting to be saved. */
async function saveEverything() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  await new Promise((r) => setTimeout(r, 50)); // the field's change reaches the screen's state
  return flushPendingSaves();
}

/**
 * App updates (DESIGN.md: Updates): one quiet check after launch, a notice with Install and restart when there is a newer
 * release, and the state shown in Settings › About.
 */
export function UpdatesProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const u = t.updates;
  const [updater] = useState(() => createUpdater(updatesApi, saveEverything));
  const state = useSyncExternalStore(updater.subscribe, updater.state);

  useEffect(() => {
    const timer = setTimeout(() => void updater.check({ quiet: true }), LAUNCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [updater]);

  // Sonner removes a dismissed toast on the next frame, which comes late in a hidden window: a notice shown after a
  // dismissal has an id of its own, or it would be removed instead.
  const notice = useRef({ n: 0, shown: false });
  useEffect(() => {
    if (state.kind === "checking") return; // the notice shown before stays until the answer
    const id = `update-${notice.current.n}`;
    const hide = () => {
      if (!notice.current.shown) return;
      toast.dismiss(id);
      notice.current = { n: notice.current.n + 1, shown: false };
    };
    // The toast stays until it is answered; every field is given, as sonner keeps those of the toast it replaces.
    const install = (label: string) => ({
      label,
      onClick: (e: React.MouseEvent) => {
        e.preventDefault();
        void updater.install();
      },
    });
    const base = { id, className: TOAST_CLASS, duration: Infinity, description: undefined, action: undefined, cancel: { label: u.later, onClick: () => {} } };
    switch (state.kind) {
      case "available":
        toast.info(u.available(state.version), { ...base, action: install(u.install) });
        break;
      case "downloading":
        toast.loading(u.downloading(state.version, state.percent), { ...base, cancel: undefined });
        break;
      case "blocked":
        toast.warning(u.notNow, { ...base, description: u.block[state.block], action: install(u.retry) });
        break;
      case "error":
        if (!state.version) return hide(); // a failed check is told in Settings, where it was asked for
        toast.error(u.installFailed(state.version), {
          ...base, description: u.error[state.code], action: { label: u.downloadPage, onClick: () => void openLink(DOWNLOAD_PAGE) },
        });
        break;
      default:
        return hide();
    }
    notice.current.shown = true;
  }, [state, u, updater]);

  const value = useMemo<Updates>(() => ({
    available: updatesApi.available, state, check: () => void updater.check(), install: () => void updater.install(),
  }), [state, updater]);

  return (
    <UpdatesContext.Provider value={value}>
      {children}
      <AlertDialog open={state.kind === "installing"}>
        <AlertDialogContent size="sm" onEscapeKeyDown={(e) => e.preventDefault()}>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              {state.kind === "installing" ? u.installing(state.version) : ""}
            </AlertDialogTitle>
            <AlertDialogDescription>{u.restarts}</AlertDialogDescription>
          </AlertDialogHeader>
        </AlertDialogContent>
      </AlertDialog>
    </UpdatesContext.Provider>
  );
}
