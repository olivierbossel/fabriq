import { sampleSwissWorkshop, type CompanyProfile } from "@timbr/engine";
import { createContext, useContext } from "react";
import type { ProfileVersion } from "./profiles";

/** True while the profile in use is the bundled sample (or a version of it that kept its code). */
export const isSampleProfile = (profileId: string | undefined) => profileId === sampleSwissWorkshop.id;

export interface ProfileState {
  /** The profile in use (the store's latest snapshot); undefined until loaded. */
  published: ProfileVersion | undefined;
  /** The same, parsed by the engine (defaults filled in): what projects, quotes and intake use. */
  profile: CompanyProfile | undefined;
  error: string | null;
  /** Reads the profile in use again (after it changed). */
  reload: () => Promise<void>;
  /** Grows when the profile was replaced by the workspace's: screens that edit it start again. */
  generation: number;
}

export const ProfileContext = createContext<ProfileState | null>(null);

export function useProfile(): ProfileState {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside <ProfileProvider>");
  return ctx;
}
