import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { flushPendingSaves } from "../../lib/pending-saves";
import { platform } from "../../lib/platform";
import { useProfile } from "../../lib/profile-context";
import { ProfilesContext, sharingErrorText, type Profiles } from "../../lib/sharing/context";
import { keysTouched, settingsTouched, sharesTouched } from "../../lib/sharing/events";
import type { SharedVersion } from "../../lib/sharing/files";
import { applySettings, captureSettings } from "../../lib/sharing/places";
import { changeCount, createSync } from "../../lib/sharing/sync";
import { refreshTextures } from "../../lib/textures/service";
import { textureThumbnail } from "../../lib/textures/thumbnail";
import { APP_VERSION } from "../../lib/version";
import { PasswordDialog } from "./PasswordDialog";
import { PublishDialog } from "./PublishDialog";
import { VersionDialog } from "./VersionDialog";

/** The first look at the folder waits until the project is on screen. */
const LAUNCH_DELAY_MS = 5000;
const EVERY_MS = 5 * 60 * 1000;
/** Coming back to the window looks again, but not at each click between two windows. */
const FOCUS_MS = 30 * 1000;
const TOAST_CLASS = "pointer-events-auto flex-wrap! justify-end [&_[data-content]]:flex-[1_0_calc(100%-2.5rem)]! [&_[data-button]]:ml-0!";

/**
 * The profiles of this computer and the shared folder: looks for new versions and profiles at launch, when the window
 * gets the focus and every five minutes, says what it found, and holds the dialogs that can open over any screen.
 */
export function ProfilesProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const x = t.sharing;
  const { published, reload } = useProfile();
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const [sync] = useState(() => createSync({
    profiles: platform.profiles, folders: foldersApi, textures: platform.textures,
    readSettings: platform.readSettings, writeSettings: platform.writeSettings, deleteSecret: platform.deleteSecret,
    capture: captureSettings, apply: applySettings, app: APP_VERSION,
    settle: async () => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      await new Promise((r) => setTimeout(r, 50)); // the field's change reaches the screen's state
      await flushPendingSaves();
    },
    reload: async () => {
      await refreshTextures().catch(() => {});
      await reloadRef.current();
    },
    thumbnail: textureThumbnail,
  }));
  const state = useSyncExternalStore(sync.subscribe, sync.state);
  const [publishing, setPublishing] = useState<{ over: number } | null>(null);
  const [shown, setShown] = useState<SharedVersion | null>(null);
  const [password, setPassword] = useState(false);

  /* What changed, and when to look ---------------------------------------------------------------- */

  const ready = !!published;
  useEffect(() => {
    if (ready) void sync.start().catch(() => {});
  }, [sync, ready]);
  useEffect(() => {
    if (published) void sync.changed().catch(() => {});
  }, [sync, published]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = settingsTouched.on(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void sync.changed().catch(() => {}), 300);
    });
    const stopKeys = keysTouched.on(() => void sync.keysChanged().catch(() => {}));
    const stopShares = sharesTouched.on(() => void sync.folderMoved().catch(() => {}));
    return () => {
      clearTimeout(timer);
      stop();
      stopKeys();
      stopShares();
    };
  }, [sync]);
  const folderId = state.folder?.id;
  useEffect(() => {
    if (!folderId) return;
    let last = 0;
    const look = () => {
      last = Date.now();
      void sync.check();
    };
    const first = setTimeout(look, LAUNCH_DELAY_MS);
    const every = setInterval(look, EVERY_MS);
    const focus = () => {
      if (last && Date.now() - last > FOCUS_MS) look();
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      window.removeEventListener("focus", focus);
    };
  }, [sync, folderId]);

  /* Actions --------------------------------------------------------------------------------------- */

  const run = useCallback(async (work: () => Promise<unknown>, done?: () => string): Promise<boolean> => {
    const id = toast.loading(x.working);
    try {
      await work();
      if (done) toast.success(done(), { id });
      else toast.dismiss(id);
      if (sync.state().active?.shared?.locked) setPassword(true);
      return true;
    } catch (e) {
      toast.error(sharingErrorText(t, e), { id });
      return false;
    }
  }, [sync, t, x]);
  const inUse = useCallback(() => x.used(sync.state().active?.name ?? ""), [sync, x]);
  const use = useCallback((id: string) => run(() => sync.use(id), inUse), [run, sync, inUse]);
  const useVersion = useCallback((v: SharedVersion) => run(() => sync.useVersion(v), inUse), [run, sync, inUse]);

  /* Notices --------------------------------------------------------------------------------------- */

  // Sonner removes a dismissed toast on the next frame: one shown again needs an id of its own.
  const notices = useRef(0);
  const busy = publishing !== null || shown !== null;
  const { update, quiet, fresh, changes } = state;
  const own = changeCount(changes);
  // Read by the notices' buttons: a notice is not shown again because one of these changed.
  const now = useRef({ own, use, useVersion });
  now.current = { own, use, useVersion };
  const updateId = update && !quiet && !busy ? `profile-${update.id}-${update.number}` : null;
  useEffect(() => {
    const update = sync.state().update;
    if (!updateId || !update) return;
    const id = `${updateId}-${++notices.current}`;
    toast.info(x.update.notice(update.name, update.number), {
      id, className: TOAST_CLASS, duration: Infinity,
      description: (
        <span className="grid justify-items-start gap-1">
          {(update.author || update.note) && <span className="line-clamp-3">{[update.author, update.note].filter(Boolean).join(" · ")}</span>}
          <button type="button" className="rounded-sm font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setShown(update)}>{x.update.what}</button>
        </span>
      ),
      action: {
        label: x.use,
        onClick: (e: MouseEvent) => {
          e.preventDefault();
          // Unpublished changes: shown first, with the choice.
          if (now.current.own) setShown(update);
          else void now.current.useVersion(update);
        },
      },
      cancel: { label: x.update.later, onClick: () => void sync.later() },
    });
    return () => void toast.dismiss(id);
  }, [updateId, x, sync]);

  const freshId = fresh && !busy ? `profile-new-${fresh.id}` : null;
  useEffect(() => {
    const fresh = sync.state().fresh;
    if (!freshId || !fresh) return;
    const id = `${freshId}-${++notices.current}`;
    toast.info(x.fresh.notice(fresh.name), {
      id, className: TOAST_CLASS, duration: Infinity, description: x.fresh.hint,
      action: { label: x.use, onClick: () => void now.current.use(fresh.id) },
      cancel: { label: x.fresh.ignore, onClick: () => void sync.ignore(fresh.id) },
    });
    return () => void toast.dismiss(id);
  }, [freshId, x, sync]);

  const value = useMemo<Profiles>(() => ({
    sync, state, use, show: setShown, publish: () => setPublishing({ over: 0 }), unlock: () => setPassword(true),
  }), [sync, state, use]);

  return (
    <ProfilesContext.Provider value={value}>
      {children}
      {publishing && state.active && (
        <PublishDialog slot={state.active} over={publishing.over} onClose={() => setPublishing(null)} onSee={(v) => { setPublishing(null); setShown(v); }} />
      )}
      {shown && state.active && (
        <VersionDialog version={shown} own={own} onClose={() => setShown(null)}
          onUse={() => { setShown(null); void useVersion(shown); }}
          onPublish={() => { setShown(null); setPublishing({ over: shown.number }); }} />
      )}
      {password && state.active?.shared?.locked && <PasswordDialog name={state.active.name} onClose={() => setPassword(false)} />}
    </ProfilesContext.Provider>
  );
}
