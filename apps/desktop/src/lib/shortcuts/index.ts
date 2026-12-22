import { formatKey, keyCaps, keyList, type Keys } from "./registry";
import { KEYMAP } from "./keymap";
import { isMacPlatform, type ShortcutDef } from "./store";

export { KEYMAP } from "./keymap";
export { leftBy } from "./back-forward";
export { ScreenScopeContext, ShortcutsProvider, useShortcutStore, useShortcuts } from "./ShortcutsProvider";
export type { ActiveShortcut, ShortcutDef, ShortcutGroup } from "./store";
export type { Keys, Scope } from "./registry";

const MAC = isMacPlatform();

/** The key as text for tooltips and menus ("⇧⌘S", "Ctrl+Shift+S"); "" for a command without a key. */
export function keyText(keys: Keys): string {
  const first = keyList(keys)[0];
  return first ? formatKey(first, MAC) : "";
}

/** The key caps of a key (["⇧", "⌘", "S"]). */
export function keyParts(keys: Keys): string[] {
  const first = keyList(keys)[0];
  return first ? keyCaps(first, MAC) : [];
}

/** The ARIA `aria-keyshortcuts` value of a key ("Meta+Shift+S"). */
export function ariaKeys(keys: Keys): string {
  const first = keyList(keys)[0];
  if (!first) return "";
  const p = first.toLowerCase().split("+");
  const key = p.pop()!;
  const mods = p.map((m) => (m === "mod" ? (MAC ? "Meta" : "Control") : m === "ctrl" ? "Control" : m === "alt" ? "Alt" : "Shift"));
  const named: Record<string, string> = { enter: "Enter", escape: "Escape", arrowleft: "ArrowLeft", arrowright: "ArrowRight", arrowup: "ArrowUp", arrowdown: "ArrowDown", backspace: "Backspace", delete: "Delete", space: "Space" };
  return [...mods, named[key] ?? (key.length === 1 ? key.toUpperCase() : key)].join("+");
}

/** While something is dragged, undo and redo do nothing: the change is not made yet. */
export const heldKeys = (t: { history: { undo: string; redo: string } }): ShortcutDef[] => [
  { id: "held.undo", keys: KEYMAP.history.undo, label: t.history.undo, group: "edit", noPalette: true, run: () => {} },
  { id: "held.redo", keys: KEYMAP.history.redo, label: t.history.redo, group: "edit", noPalette: true, run: () => {} },
];
