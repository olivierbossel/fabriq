import { STANDARD_BOARDS, type CompanyProfileInput, type GenericPanel } from "@timbr/engine";
import type { ProfileStore, ProfileVersion } from "./profiles";

/**
 * The generic panels (the engine's list) in the company profile: named in the interface's language when they are added,
 * ordinary boards from then on. One whose code is already in the list is never added twice.
 */

export type PanelNames = Record<GenericPanel, string>;

/** The profile with the generic panels of `ids` (all of them without) that it does not have yet. */
export function withGenericPanels<P extends Pick<CompanyProfileInput, "boards">>(p: P, names: PanelNames, ids?: ReadonlySet<string>): P {
  const own = new Set(p.boards.map((b) => b.id));
  const add = STANDARD_BOARDS.filter((b) => !own.has(b.id) && (!ids || ids.has(b.id))).map((b) => ({ ...b, name: names[b.generic] }));
  return add.length ? { ...p, boards: [...p.boards, ...add] } : p;
}

/**
 * Puts them in use from outside the profile's own screen. Edits still waiting there get them too, so putting those in use
 * later does not take the panels away.
 */
export async function publishGenericPanels(store: ProfileStore, names: PanelNames, ids: ReadonlySet<string>): Promise<ProfileVersion | null> {
  const current = await store.current();
  if (!current) return null;
  const next = withGenericPanels(current.profile, names, ids);
  if (next === current.profile) return null;
  const draft = await store.getDraft();
  const v = await store.publish(next, "");
  if (draft) await store.saveDraft(withGenericPanels(draft.profile, names, ids), v.version);
  return v;
}
