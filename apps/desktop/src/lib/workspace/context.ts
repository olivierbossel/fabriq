import { createContext, useContext } from "react";
import type { Messages } from "../../i18n";
import { folderErrorCode } from "../folders/errors";
import type { SyncState, WorkspaceSync } from "./sync";

export type WorkspaceDialog = "open" | "new" | "place" | "rename" | "password" | "history";

export interface WorkspaceValue {
  sync: WorkspaceSync;
  state: SyncState;
  /** Shows one of the workspace's dialogs over any screen. */
  show(dialog: WorkspaceDialog): void;
  /** Opens another workspace of this computer, or none. */
  goTo(id: string | null): void;
}

export const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function useWorkspace(): WorkspaceValue {
  const c = useContext(WorkspaceContext);
  if (!c) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return c;
}

/** What went wrong with a workspace, in the interface language. */
export function workspaceErrorText(t: Messages, e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  const code = m.split(":")[0]!;
  if (code === "moved") return t.workspace.movedTo(m.slice("moved:".length));
  if (code === "unsaved") return t.workspace.errors.unsaved;
  return code in t.workspace.errors ? t.workspace.errors[code as keyof Messages["workspace"]["errors"]] : t.folders.errors[folderErrorCode(e)];
}
