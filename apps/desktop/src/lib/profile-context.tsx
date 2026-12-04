import { parseProfile, sampleSwissWorkshop, type CompanyProfile } from "@timbr/engine";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { platform } from "./platform";
import type { ProfileVersion } from "./profiles";

/** The bundled sample is stored as version 1 on the first start, once. */
let seeding: Promise<unknown> | null = null;
function ensureSeeded(note: string) {
  seeding ??= platform.profiles.seed(sampleSwissWorkshop, note).catch((e) => {
    seeding = null;
    throw e;
  });
  return seeding;
}

/** True while the profile in use is the bundled sample (or a version of it that kept its code). */
export const isSampleProfile = (profileId: string | undefined) => profileId === sampleSwissWorkshop.id;

interface ProfileState {
  /** The latest published version; undefined until loaded. */
  published: ProfileVersion | undefined;
  /** The same, parsed by the engine (defaults filled in): what projects, quotes and intake use. */
  profile: CompanyProfile | undefined;
  error: string | null;
  /** Reads the published version again (after publishing). */
  reload: () => Promise<void>;
}

const ProfileContext = createContext<ProfileState | null>(null);

/** The published company profile, for every screen. */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [published, setPublished] = useState<ProfileVersion | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const seedNote = t.profileEditor.seedNote;
  const reload = useCallback(async () => {
    try {
      await ensureSeeded(seedNote);
      const current = await platform.profiles.current();
      if (!current) throw new Error("no published profile");
      setPublished(current);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    // The note is only used for the very first seed; a language change must not reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const profile = useMemo(() => {
    if (!published) return undefined;
    try {
      return parseProfile(published.profile);
    } catch {
      return undefined;
    }
  }, [published]);
  const parseError = published && !profile ? "the published profile is not valid for this engine" : null;
  const value = useMemo(() => ({ published, profile, error: error ?? parseError, reload }), [published, profile, error, parseError, reload]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileState {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside <ProfileProvider>");
  return ctx;
}
