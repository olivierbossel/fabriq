import { createContext, useContext } from "react";
import type { Messages } from "../../i18n";
import { folderErrorCode } from "../folders/errors";
import type { SharedVersion } from "./files";
import type { Sync, SyncState } from "./sync";

export interface Profiles {
  sync: Sync;
  state: SyncState;
  /** Uses a profile of this computer or of the folder, and says so. True when it is in use. */
  use(id: string): Promise<boolean>;
  /** Shows a newer version: what changed, and the choice when there are unpublished changes. */
  show(v: SharedVersion): void;
  publish(): void;
  unlock(): void;
}

export const ProfilesContext = createContext<Profiles | null>(null);

export function useProfiles(): Profiles {
  const c = useContext(ProfilesContext);
  if (!c) throw new Error("useProfiles must be used inside <ProfilesProvider>");
  return c;
}

/** What went wrong with the profiles, in the interface language. */
export function sharingErrorText(t: Messages, e: unknown): string {
  const code = (e instanceof Error ? e.message : String(e)).split(":")[0]!;
  return code in t.sharing.errors ? t.sharing.errors[code as keyof Messages["sharing"]["errors"]] : t.folders.errors[folderErrorCode(e)];
}
