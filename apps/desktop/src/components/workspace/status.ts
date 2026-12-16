import type { Messages } from "../../i18n";
import type { SyncState } from "../../lib/workspace/sync";

/** Whether everything is in the workspace's folder, in words, and what to know or do when it is not. */
export function workspaceStatus(t: Messages, state: SyncState): { text: string; hint: string | null; attention: boolean } {
  const x = t.workspace.state;
  const { phase, error, waiting } = state;
  switch (phase) {
    case "offline": return { text: x.offline(waiting), hint: error && error !== "offline" && error !== "failed" ? t.folders.errors[error] : x.offlineHint, attention: true };
    case "newer": return { text: x.newer, hint: x.newerHint, attention: true };
    case "moved": return { text: x.moved, hint: t.workspace.movedTo(state.moved ?? ""), attention: true };
    case "saving": return { text: state.progress?.total ? t.workspace.copying(state.progress.done, state.progress.total) : x.saving, hint: null, attention: false };
    default: return { text: x[phase], hint: null, attention: false };
  }
}
