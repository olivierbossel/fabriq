import { useSyncExternalStore } from "react";
import { forgetProjectHistory } from "./history-store";
import type { ProjectStore } from "./projects";

/**
 * Which projects have changes since they were last saved, as the store answers each change: every screen that edits a
 * project writes through `watched`, so the Save button, the projects list and the question before leaving all know.
 */
const known = new Map<string, boolean>();
/** Changed since the window was loaded: another one with unsaved changes was left so by a crash or a forced quit. */
const touched = new Set<string>();
const listeners = new Set<() => void>();

export function noteUnsaved(id: string, unsaved: boolean): void {
  if (unsaved) touched.add(id);
  if (known.get(id) === unsaved) return;
  known.set(id, unsaved);
  for (const l of listeners) l();
}

/** What is known of a project since the window was loaded, else what it was read with. */
export const isUnsaved = (p: { id: string; unsaved: boolean }): boolean => known.get(p.id) ?? p.unsaved;

/** Unsaved changes that this window did not make. */
export const isRecovered = (p: { id: string; unsaved: boolean }): boolean => p.unsaved && !touched.has(p.id);

/** Read from the store again (a colleague's version took its place), or gone. */
export function forgetUnsaved(id: string): void {
  if (known.delete(id)) for (const l of listeners) l();
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export function useUnsaved(p: { id: string; unsaved: boolean }): boolean {
  return useSyncExternalStore(subscribe, () => isUnsaved(p));
}

/** The store, noting after each change whether the project still has something to save. */
export function watched(store: ProjectStore): ProjectStore {
  const noted = <T extends { id: string; unsaved: boolean }>(p: T): T => {
    noteUnsaved(p.id, p.unsaved);
    return p;
  };
  const look = async (id: string) => {
    const p = await store.get(id);
    if (p) noted(p);
  };
  return {
    ...store,
    update: async (id, patch) => noted(await store.update(id, patch)),
    save: async (id) => noted(await store.save(id)),
    discard: async (id) => {
      const p = noted(await store.discard(id));
      forgetProjectHistory(id);
      return p;
    },
    remove: async (id) => {
      const r = await store.remove(id);
      forgetUnsaved(id);
      forgetProjectHistory(id);
      return r;
    },
    addAsset: async (id, a) => {
      const r = await store.addAsset(id, a);
      await look(id);
      return r;
    },
    setAssetMeuble: async (id, sha, meuble) => {
      const r = await store.setAssetMeuble(id, sha, meuble);
      await look(id);
      return r;
    },
    removeAsset: async (id, sha) => {
      const r = await store.removeAsset(id, sha);
      await look(id);
      return r;
    },
  };
}
