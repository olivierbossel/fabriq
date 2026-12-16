import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { useI18n } from "../../i18n";
import { WorkspaceContext, workspaceErrorText, type WorkspaceDialog, type WorkspaceValue } from "../../lib/workspace/context";
import { platform } from "../../lib/platform";
import { copyKept } from "../../lib/workspace/events";
import { follow, goTo, workspace } from "../../lib/workspace/service";
import type { WorkspaceSync } from "../../lib/workspace/sync";
import { WorkspaceDialogs } from "./WorkspaceDialogs";
import { foldersApi } from "../../lib/folders/api";
import { OpeningScreen, PlaceScreen, StartScreen } from "./StartScreen";

/**
 * The app inside its workspace: nothing of it is shown before one is open and, the first time on this computer, read
 * from its folder. Without one, the start screen; one that has no folder must get one first.
 */
export function WorkspaceRoot({ children }: { children: ReactNode }) {
  const [sync, setSync] = useState<WorkspaceSync | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    workspace().then(setSync, (e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  if (error) return <p className="panel m-3 px-5 py-4 font-medium" role="alert">{error}</p>;
  return sync && <Inside sync={sync}>{children}</Inside>;
}

const nothing = () => () => {};

function Inside({ sync, children }: { sync: WorkspaceSync; children: ReactNode }) {
  const { t } = useI18n();
  const state = useSyncExternalStore(sync.subscribe, sync.state);
  const [dialog, setDialog] = useState<WorkspaceDialog | null>(null);
  // Opened for the first time here: its password is asked before the first screen.
  const [entering, setEntering] = useState(() => !!state.workspace && !state.workspace.ready);
  // One whose share was removed counts from the next launch, so that nothing open is closed.
  const [lost] = useState(() => !!state.workspace?.folder && !state.folder);
  const homeless = foldersApi.available && !!state.workspace && !state.folder && (!state.workspace.folder || lost);
  const ready = !!state.workspace?.ready && !entering && !homeless;
  const tRef = useRef(t);
  tRef.current = t;
  useEffect(() => (ready ? follow(sync) : nothing()()), [sync, ready]);
  // File › Open a workspace… (macOS), also on the start screen.
  useEffect(() => platform.textureBrowser.onOverlayCommand((c) => {
    if (c.action === "workspace") setDialog("open");
  }), []);
  useEffect(() => copyKept.on((name) => toast(tRef.current.workspace.project.copied(name), { duration: 15_000 })), []);

  const go = useCallback((id: string | null) => {
    void goTo(id).catch((e) => toast.error(workspaceErrorText(tRef.current, e)));
  }, []);
  const value = useMemo<WorkspaceValue>(() => ({ sync, state, show: setDialog, goTo: go }), [sync, state, go]);
  return (
    <WorkspaceContext.Provider value={value}>
      {!state.workspace ? <StartScreen /> : homeless ? <PlaceScreen /> : !ready ? <OpeningScreen onDone={() => setEntering(false)} /> : children}
      <WorkspaceDialogs dialog={dialog} onClose={() => setDialog(null)} />
      {!ready && <Toaster position="bottom-center" />}
    </WorkspaceContext.Provider>
  );
}
