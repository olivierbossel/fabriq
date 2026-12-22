import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import { ShortcutsContext, createShortcutStore, type ShortcutDef, type ShortcutStore } from "./store";
import type { Scope } from "./registry";
import { listenBackForward } from "./back-forward";

/** Holds the registered shortcuts and listens to the keyboard for the whole app (one capture-phase listener). */
export function ShortcutsProvider({ children, store: given }: { children: ReactNode; store?: ShortcutStore }) {
  const store = useMemo(() => given ?? createShortcutStore(), [given]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => store.dispatch(e);
    // Registered first, the side buttons' listener clears what forward brings back before a key is handled.
    const stopSide = listenBackForward(window);
    window.addEventListener("keydown", onKey, true);
    return () => {
      stopSide();
      window.removeEventListener("keydown", onKey, true);
    };
  }, [store]);
  return <ShortcutsContext.Provider value={store}>{children}</ShortcutsContext.Provider>;
}

/**
 * Where a screen is shown: a screen in an overlay tab registers its screen shortcuts in the overlay scope, only while
 * its tab is the active one, named after the tab.
 */
export const ScreenScopeContext = createContext<{ scope: Scope; active: boolean; context: string } | null>(null);

/**
 * Registers shortcuts while the calling component is mounted. The set is registered again when an id, a key or a label
 * changes; `run` and `when` are read live, so they may close over the latest state. `null` registers nothing.
 */
export function useShortcuts(asked: Scope, given: readonly ShortcutDef[] | null, named?: string) {
  const store = useContext(ShortcutsContext);
  const host = useContext(ScreenScopeContext);
  const hosted = host !== null && asked === "screen";
  const scope = hosted ? host.scope : asked;
  const defs = hosted && !host.active ? null : given;
  const context = hosted ? host.context : named;
  const ref = useRef(defs);
  ref.current = defs;
  const signature = defs ? defs.map((d) => `${d.id}|${typeof d.keys === "string" ? d.keys : d.keys.join(",")}|${d.label}|${d.group}`).join(";") : null;
  useLayoutEffect(() => {
    if (!store || signature === null) return;
    return store.add(scope, () => ref.current ?? [], context);
  }, [store, scope, signature, context]);
}

/** The shortcut store, for the shortcuts dialog and the command palette (re-renders when the registered sets change). */
export function useShortcutStore(): ShortcutStore {
  const store = useContext(ShortcutsContext);
  if (!store) throw new Error("useShortcutStore outside <ShortcutsProvider>");
  useSyncExternalStore(store.subscribe, store.version);
  return store;
}
