import type { CompanyProfileInput } from "@timbr/engine";
import { withGenericPanels, type PanelNames } from "./generic-panels";
import type { ProfileStore, ProfileVersion } from "./profiles";

/**
 * Backs of 8 mm white melamine instead of the 3 mm hardboard the bundled sample had: for a new profile, and once for a
 * profile still on that hardboard. Drawer bottoms stay on it.
 */

/** The sample's former back board, and the generic panel that replaces it. */
export const HARDBOARD_BACK = "HDF-3";
export const MELAMINE_BACK = "MEL-8";
/** Set once the profile in use has been looked at, so a later choice of the hardboard is kept. */
export const MELAMINE_BACKS_KEY = "timbr.melamineBacks";

/** The profile with 8 mm melamine backs when its back is still the sample's hardboard; the profile itself otherwise. */
export function withMelamineBacks<P extends Pick<CompanyProfileInput, "boards" | "construction">>(p: P, names: PanelNames): P {
  const back = p.boards.find((b) => b.id === p.construction.backBoardId);
  if (p.construction.backBoardId !== HARDBOARD_BACK || back?.kind !== "hdf" || back.thickness !== 3) return p;
  const q = withGenericPanels(p, names, new Set([MELAMINE_BACK]));
  return { ...q, construction: { ...q.construction, backBoardId: MELAMINE_BACK } };
}

/** Moves the profile in use to melamine backs, once per device; edits waiting in the Profile screen too. */
export async function publishMelamineBacks(store: ProfileStore, names: PanelNames, storage: Pick<Storage, "getItem" | "setItem"> | undefined = globalThis.localStorage): Promise<ProfileVersion | null> {
  if (!storage || storage.getItem(MELAMINE_BACKS_KEY)) return null;
  const current = await store.current();
  if (!current) return null;
  storage.setItem(MELAMINE_BACKS_KEY, "1");
  const next = withMelamineBacks(current.profile, names);
  if (next === current.profile) return null;
  const draft = await store.getDraft();
  const v = await store.publish(next, "");
  if (draft) await store.saveDraft(withMelamineBacks(draft.profile, names), v.version);
  return v;
}
