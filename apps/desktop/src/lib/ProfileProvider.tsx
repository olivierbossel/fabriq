import { parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { withGenericPanels, type PanelNames } from "./generic-panels";
import { publishMelamineBacks, withMelamineBacks } from "./melamine-backs";
import { platform } from "./platform";
import { ProfileContext } from "./profile-context";
import { applyProfile, type ProfileVersion } from "./profiles";
import { profileProblems } from "./profile-edit";
import { adoptPacks, withDefaultPacks } from "./rule-packs";
import { itemsPulled, profileGeneration } from "./workspace/events";

/** The bundled sample, with the generic panels, 8 mm backs and the usual packs of rules, is stored as version 1 on the first start, once. */
let seeding: Promise<unknown> | null = null;
function ensureSeeded(note: string, names: PanelNames) {
  seeding ??= platform.profiles.seed(withDefaultPacks(withMelamineBacks(withGenericPanels(sampleSwissWorkshop, names), names)), note).catch((e) => {
    seeding = null;
    throw e;
  });
  return seeding;
}

/**
 * Edits left from the last session (the app closed before they were put in use) are put in use at the start when
 * they have no problem; with problems, they wait in the Profile screen to be fixed.
 */
let leftover: Promise<unknown> | null = null;
function applyLeftoverEdits() {
  leftover ??= platform.profiles.getDraft().then((d) => (d && profileProblems(d.profile).length === 0 ? applyProfile(platform.profiles, d.profile) : null))
    .catch(() => null);
  return leftover;
}

/** The company profile in use, for every screen. */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [published, setPublished] = useState<ProfileVersion | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [generation, setGeneration] = useState(profileGeneration);
  const seedNote = t.profileEditor.seedNote;
  const panelNames = t.panels.types;
  const reload = useCallback(async () => {
    try {
      await ensureSeeded(seedNote, panelNames);
      await applyLeftoverEdits();
      // A profile still on the sample's 3 mm hardboard backs moves to 8 mm melamine, once.
      await publishMelamineBacks(platform.profiles, panelNames).catch(() => null);
      const current = await platform.profiles.current();
      if (!current) throw new Error("no published profile");
      // Copies of a pack's rules, from before packs were applied, are read as the pack; stored so with the next change.
      setPublished({ ...current, profile: adoptPacks(current.profile) });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    // The note and the names are only used for the very first seed; a language change must not reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => itemsPulled.on((keys) => {
    if (!keys.has("profile.main")) return;
    void reload().then(() => setGeneration(profileGeneration()));
  }), [reload]);
  const profile = useMemo(() => {
    if (!published) return undefined;
    try {
      return parseProfile(published.profile);
    } catch {
      return undefined;
    }
  }, [published]);
  const parseError = published && !profile ? "the profile is not valid for this engine" : null;
  const value = useMemo(() => ({ published, profile, error: error ?? parseError, reload, generation }), [published, profile, error, parseError, reload, generation]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
