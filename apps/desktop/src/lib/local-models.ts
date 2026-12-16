import { CATALOGUE, modelSpec, type CatalogueModel } from "@timbr/ai";
import { useSyncExternalStore } from "react";
import { forgetModel, rememberModels } from "./workspace/places";
import { platform, type DownloadEvent, type InstalledModel, type LocalSystemInfo } from "./platform";

/** A download in progress (or its last error), per model id. */
export type DownloadState =
  | { phase: "starting" }
  | { phase: "downloading"; downloaded: number; total: number; bytesPerSecond: number }
  | { phase: "verifying"; downloaded: number; total: number }
  | { phase: "testing" }
  | { phase: "failed"; error: string };

interface State {
  installed: InstalledModel[];
  system: LocalSystemInfo | null;
  downloads: Record<string, DownloadState>;
  loaded: boolean;
}

/**
 * Downloads live outside React: they go on while the user is on another screen, and the page shows them again when
 * it comes back.
 */
let state: State = { installed: [], system: null, downloads: {}, loaded: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  for (const l of listeners) l();
};
const setDownload = (id: string, d: DownloadState | null) => {
  const downloads = { ...state.downloads };
  if (d) downloads[id] = d;
  else delete downloads[id];
  set({ downloads });
};

export async function refreshLocalModels() {
  const [installed, system] = await Promise.all([
    platform.localModels.installed(),
    platform.localModels.systemInfo(CATALOGUE.map(modelSpec)),
  ]);
  set({ installed, system, loaded: true });
}

/**
 * Downloads (or resumes) a model, then runs `afterInstall` (checks and routes) while the card says "Testing".
 * Errors stay on the card as a coded message.
 */
export async function downloadModel(m: CatalogueModel, afterInstall: (m: CatalogueModel) => Promise<void>) {
  if (state.downloads[m.id] && state.downloads[m.id]!.phase !== "failed") return;
  setDownload(m.id, { phase: "starting" });
  const onEvent = (e: DownloadEvent) => {
    if (e.event === "progress") setDownload(m.id, { phase: "downloading", downloaded: e.downloaded, total: e.total, bytesPerSecond: e.bytesPerSecond });
    else if (e.event === "verifying") {
      const d = state.downloads[m.id];
      setDownload(m.id, { phase: "verifying", downloaded: d && "downloaded" in d ? d.downloaded : 0, total: d && "total" in d ? d.total : 0 });
    }
  };
  try {
    await platform.localModels.download(modelSpec(m), onEvent);
    await refreshLocalModels();
    await rememberModels([m.id]).catch(() => {});
    setDownload(m.id, { phase: "testing" });
    await afterInstall(m);
    setDownload(m.id, null);
  } catch (e) {
    setDownload(m.id, { phase: "failed", error: e instanceof Error ? e.message : String(e) });
    void refreshLocalModels().catch(() => {});
  }
}

export const cancelDownload = (id: string) => platform.localModels.cancel(id);

export async function deleteModel(id: string) {
  await platform.localModels.remove(id);
  await forgetModel(id).catch(() => {});
  setDownload(id, null);
  await refreshLocalModels();
}

export const clearError = (id: string) => {
  if (state.downloads[id]?.phase === "failed") setDownload(id, null);
};

/** Re-check ("Testing") for an installed model. */
export async function retest(m: CatalogueModel, afterInstall: (m: CatalogueModel) => Promise<void>) {
  setDownload(m.id, { phase: "testing" });
  try {
    await afterInstall(m);
    setDownload(m.id, null);
  } catch (e) {
    setDownload(m.id, { phase: "failed", error: e instanceof Error ? e.message : String(e) });
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useLocalModels(): State {
  return useSyncExternalStore(subscribe, () => state);
}
