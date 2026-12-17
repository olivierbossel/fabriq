import { createContext } from "react";
import {
  SCOPE_ORDER, controlTakes, isTyping, keyList, matchKey, parseKey, type FocusTarget, type KeyInput, type Keys, type Match, type ParsedKey,
  type Scope,
} from "./registry";

/** Groups of the shortcuts dialog and the command palette. */
export type ShortcutGroup = "goTo" | "steps" | "file" | "view" | "selection" | "add" | "edit" | "tools" | "render" | "general";

export interface ShortcutDef {
  id: string;
  /** One key or aliases (the first is shown); empty: a command of the palette without a key. */
  keys: Keys;
  /** Translated label (a verb or a noun, no sentence). */
  label: string;
  group: ShortcutGroup;
  /** Returns false when it did nothing: the next matching shortcut then tries, and the key goes on. */
  run: () => void | boolean;
  /** Enabled now (listed and dispatched only when true). */
  when?: () => boolean;
  /**
   * A ⌘ shortcut that text fields keep for themselves: always (false), or while what is typed in them is not applied yet
   * (undo, redo: a field says it has nothing of its own with `data-applied`).
   */
  inFields?: false | "applied";
  /** Runs while a dialog, sheet or popover is open. */
  inDialog?: boolean;
  /** Arrow, Enter or Space keys that run even when a control has the focus. */
  onControls?: boolean;
  /** Gives way to any more specific shortcut on the same key (not a conflict). */
  fallback?: boolean;
  /** Not offered in the command palette (the palette's own key). */
  noPalette?: boolean;
}

/** A registered set: its scope, a getter for its current definitions and the name of its screen or step. */
export interface Registered {
  token: number;
  scope: Scope;
  context: string | undefined;
  defs: () => readonly ShortcutDef[];
}

/** An active shortcut as listed by the dialog and the palette. */
export interface ActiveShortcut extends ShortcutDef {
  scope: Scope;
  context: string | undefined;
}

export interface ShortcutEnv {
  mac: boolean;
  /** A dialog, alert dialog, sheet or popover is open. */
  dialogOpen: () => boolean;
  /** The focused element. */
  focused: () => FocusTarget | null;
  /** The overlay is open (the project's screen and step keys are then neither run nor listed). */
  overlayOpen?: () => boolean;
  /** The overlay is the topmost open dialog (its keys run; a sheet, menu or dialog over it suspends them). */
  overlayOnTop?: () => boolean;
}

/** Open dialogs, alert dialogs, sheets and popovers, in the order they were opened (portals append to the body). */
const OPEN_DIALOGS = "[role=dialog][data-state=open],[role=alertdialog][data-state=open]";

export interface ShortcutStore {
  add: (scope: Scope, defs: () => readonly ShortcutDef[], context?: string) => () => void;
  /** Every enabled shortcut, most specific scope first. */
  active: () => ActiveShortcut[];
  /** The screen or step names of the active sets, by scope. */
  contexts: () => Partial<Record<Scope, string>>;
  dispatch: (e: KeyInput & { target?: unknown; preventDefault: () => void; stopPropagation?: () => void; repeat?: boolean; isComposing?: boolean }) => boolean;
  /** Runs a shortcut by id (the command palette). */
  run: (id: string) => boolean;
  subscribe: (listener: () => void) => () => void;
  version: () => number;
  mac: boolean;
}

export const isMacPlatform = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

const browserEnv = (): ShortcutEnv => ({
  mac: isMacPlatform(),
  dialogOpen: () => typeof document !== "undefined" && !!document.querySelector(OPEN_DIALOGS),
  focused: () => (typeof document !== "undefined" ? (document.activeElement as FocusTarget | null) : null),
  overlayOpen: () => typeof document !== "undefined" && !!document.querySelector("[data-overlay][data-state=open]"),
  overlayOnTop: () => {
    if (typeof document === "undefined") return false;
    const open = document.querySelectorAll(OPEN_DIALOGS);
    return !!open[open.length - 1]?.hasAttribute("data-overlay");
  },
});

const parsedCache = new Map<string, ParsedKey>();
const parsed = (k: string) => {
  let p = parsedCache.get(k);
  if (!p) parsedCache.set(k, (p = parseKey(k)));
  return p;
};

export function createShortcutStore(env: ShortcutEnv = browserEnv()): ShortcutStore {
  const sets: Registered[] = [];
  const listeners = new Set<() => void>();
  let token = 0;
  let ver = 0;
  const changed = () => {
    ver++;
    listeners.forEach((l) => l());
  };
  /** Sets in dispatch order: most specific scope first, newest first within a scope. The project's screen and step sets
   * sleep while the overlay covers them. */
  const ordered = () => {
    const covered = env.overlayOpen?.() ?? false;
    return SCOPE_ORDER.filter((s) => !covered || (s !== "screen" && s !== "step")).flatMap((s) => sets.filter((r) => r.scope === s).reverse());
  };
  const enabled = (d: ShortcutDef) => {
    try {
      return !d.when || d.when();
    } catch {
      return false;
    }
  };

  const store: ShortcutStore = {
    mac: env.mac,
    add(scope, defs, context) {
      const r: Registered = { token: ++token, scope, context, defs };
      sets.push(r);
      changed();
      return () => {
        const i = sets.indexOf(r);
        if (i >= 0) sets.splice(i, 1);
        changed();
      };
    },
    active() {
      const seen = new Set<string>();
      const out: ActiveShortcut[] = [];
      for (const r of ordered()) {
        for (const d of r.defs()) {
          if (seen.has(d.id) || !enabled(d)) continue;
          seen.add(d.id);
          out.push({ ...d, scope: r.scope, context: r.context });
        }
      }
      return out;
    },
    contexts() {
      const out: Partial<Record<Scope, string>> = {};
      for (const r of ordered()) if (r.context && !out[r.scope]) out[r.scope] = r.context;
      return out;
    },
    dispatch(e) {
      if (e.isComposing) return false;
      const target = env.focused();
      const typing = isTyping(target);
      const dialog = env.dialogOpen();
      const overlayOnTop = dialog && (env.overlayOnTop?.() ?? false);
      const candidates: Array<{ d: ShortcutDef; m: Exclude<Match, null> }> = [];
      for (const r of ordered()) {
        for (const d of r.defs()) {
          let best: Match = null;
          for (const k of keyList(d.keys)) {
            const p = parsed(k);
            const m = matchKey(p, e, env.mac);
            if (!m) continue;
            // Letters and named keys never fire in a field; ⌘ shortcuts do unless the field keeps them.
            if (typing && (!(p.mod || p.ctrl) || d.inFields === false || (d.inFields === "applied" && target?.getAttribute("data-applied") == null))) continue;
            if (!d.onControls && controlTakes(target, p)) continue;
            if (m === "exact" || !best) best = m;
          }
          if (!best) continue;
          // While a dialog is open: tools, keys meant for dialogs, and the overlay's keys while nothing covers it.
          if (dialog && r.scope !== "tool" && !d.inDialog && !(r.scope === "overlay" && overlayOnTop)) continue;
          candidates.push({ d, m: best });
        }
      }
      // Exact matches first, then loose ones; within each, the dispatch order; fallbacks last.
      const rank = (c: { d: ShortcutDef; m: Match }) => (c.d.fallback ? 2 : 0) + (c.m === "exact" ? 0 : 1);
      candidates.sort((a, b) => rank(a) - rank(b));
      for (const { d } of candidates) {
        if (!enabled(d)) continue;
        if (d.run() === false) continue;
        e.preventDefault();
        e.stopPropagation?.();
        return true;
      }
      return false;
    },
    run(id) {
      for (const r of ordered()) {
        const d = r.defs().find((x) => x.id === id);
        if (d && enabled(d)) return d.run() !== false;
      }
      return false;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => ver,
  };
  return store;
}

export const ShortcutsContext = createContext<ShortcutStore | null>(null);
