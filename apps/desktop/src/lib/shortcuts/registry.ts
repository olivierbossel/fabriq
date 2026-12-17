/**
 * Keyboard shortcuts, the pure part: parsing key strings ("mod+shift+s"), matching keyboard events, formatting for
 * display, and the checks the key map is tested with (conflicts, keys the system or text editing reserve).
 *
 * `mod` is ⌘ on macOS and Ctrl elsewhere. Letters and digits match `event.key` (layout aware) or else `event.code`
 * (⌥1 types "¡" on a Mac). Symbols match `event.key` whatever ⇧ and ⌥ it took to type them on the user's layout, or
 * `event.code` with the exact modifiers; an exact match wins over a loose one.
 */

/**
 * Where a shortcut lives; the most specific active scope wins a key. `overlay`: the overlay over the project and the
 * screen of its active tab (DESIGN.md: Overlay).
 */
export type Scope = "global" | "screen" | "step" | "overlay" | "tool";
export const SCOPE_ORDER: readonly Scope[] = ["tool", "overlay", "step", "screen", "global"];

export interface ParsedKey {
  mod: boolean;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  /** Lower-case letter, digit, symbol or a named key (enter, escape, arrowleft, delete, backspace, tab, space). */
  key: string;
}

const NAMED = new Set(["enter", "escape", "arrowleft", "arrowright", "arrowup", "arrowdown", "delete", "backspace", "tab", "space", "home", "end", "pageup", "pagedown"]);
const isWord = (k: string) => /^[a-z0-9]$/.test(k) || NAMED.has(k);

/** "mod+shift+s" → its parts. Throws on an unknown modifier or an empty key (a typo in the key map fails its test). */
export function parseKey(spec: string): ParsedKey {
  const parts = spec.toLowerCase().split("+");
  // "mod++" would be a plus key; the map writes "plus" instead, so a trailing empty part is an error.
  const key = parts.pop() ?? "";
  if (!key) throw new Error(`Empty key in "${spec}"`);
  const out: ParsedKey = { mod: false, ctrl: false, shift: false, alt: false, key: key === "plus" ? "+" : key };
  for (const p of parts) {
    if (p === "mod") out.mod = true;
    else if (p === "ctrl") out.ctrl = true;
    else if (p === "shift") out.shift = true;
    else if (p === "alt") out.alt = true;
    else throw new Error(`Unknown modifier "${p}" in "${spec}"`);
  }
  return out;
}

/** One key or several aliases (the first is displayed). */
export type Keys = string | readonly string[];
export const keyList = (keys: Keys): readonly string[] => (typeof keys === "string" ? [keys] : keys);

/** The minimal event shape matched (a KeyboardEvent, or a plain object in tests). */
export interface KeyInput {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const CODE_KEYS: Record<string, string> = {
  Backslash: "\\", Slash: "/", BracketLeft: "[", BracketRight: "]", Comma: ",", Period: ".", Equal: "=", Minus: "-",
  Semicolon: ";", Quote: "'", Backquote: "`", Space: "space", Enter: "enter", NumpadEnter: "enter", Escape: "escape",
  Tab: "tab", Backspace: "backspace", Delete: "delete", ArrowLeft: "arrowleft", ArrowRight: "arrowright", ArrowUp: "arrowup",
  ArrowDown: "arrowdown",
};

/** The key a physical key gives on a US layout ("KeyS" → "s", "Digit1" → "1", "Backslash" → "\\"). */
export function keyOfCode(code: string): string | null {
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1]!.toLowerCase();
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
  if (digit) return digit[1]!;
  return CODE_KEYS[code] ?? null;
}

/** The key an event types, normalised like the map ("S" → "s", " " → "space", "Esc" → "escape"). */
export function keyOfEvent(key: string): string {
  if (key === " ") return "space";
  if (key === "Esc") return "escape";
  if (key === "Del") return "delete";
  return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
}

/** How an event matches a key: exactly (all modifiers equal), loosely (a symbol typed with ⇧ or ⌥), or not. */
export type Match = "exact" | "loose" | null;

export function matchKey(spec: ParsedKey, e: KeyInput, mac: boolean): Match {
  const mod = mac ? e.metaKey : e.ctrlKey;
  const ctrl = mac ? e.ctrlKey : false;
  // On other systems ⌘ (Windows key) is never part of a shortcut.
  if (!mac && e.metaKey) return null;
  if (mod !== spec.mod || ctrl !== spec.ctrl) return null;
  const typed = keyOfEvent(e.key);
  const physical = keyOfCode(e.code);
  const sameMods = e.shiftKey === spec.shift && e.altKey === spec.alt;
  if (isWord(spec.key)) {
    if (!sameMods) return null;
    // The layout's letter when the key types one; the physical key when ⌥ turned it into another character.
    const word = /^[a-z0-9]$/.test(typed) || NAMED.has(typed) ? typed : physical;
    return word === spec.key ? "exact" : null;
  }
  // A symbol: the character typed, with whatever ⇧/⌥ the layout needs, or the US key with the exact modifiers.
  if (physical === spec.key && sameMods) return "exact";
  if (typed === spec.key) return sameMods ? "exact" : "loose";
  return null;
}

/** Display: ⌃⌥⇧⌘ then the key on macOS; "Ctrl+Alt+Shift+K" elsewhere. */
export function formatKey(spec: string, mac: boolean): string {
  const p = parseKey(spec);
  const name = keyName(p.key, mac);
  if (mac) return `${p.ctrl ? "⌃" : ""}${p.alt ? "⌥" : ""}${p.shift ? "⇧" : ""}${p.mod ? "⌘" : ""}${name}`;
  return [p.ctrl || p.mod ? "Ctrl" : "", p.alt ? "Alt" : "", p.shift ? "Shift" : "", name].filter(Boolean).join("+");
}

/** The parts of a key for key caps: ["⇧", "⌘", "S"] or ["Ctrl", "Shift", "S"]. */
export function keyCaps(spec: string, mac: boolean): string[] {
  const p = parseKey(spec);
  const caps = mac
    ? [p.ctrl && "⌃", p.alt && "⌥", p.shift && "⇧", p.mod && "⌘"]
    : [(p.ctrl || p.mod) && "Ctrl", p.alt && "Alt", p.shift && "Shift"];
  return [...caps.filter((c): c is string => !!c), keyName(p.key, mac)];
}

function keyName(key: string, mac: boolean): string {
  switch (key) {
    case "enter": return "↵";
    case "escape": return "Esc";
    case "arrowleft": return "←";
    case "arrowright": return "→";
    case "arrowup": return "↑";
    case "arrowdown": return "↓";
    case "backspace": return mac ? "⌫" : "Backspace";
    case "delete": return mac ? "⌦" : "Delete";
    case "tab": return mac ? "⇥" : "Tab";
    case "space": return mac ? "Space" : "Space";
    default: return key.length === 1 || /^f\d+$/.test(key) ? key.toUpperCase() : key;
  }
}

/** A canonical form of a key, to compare two keys of the map. */
export function canonical(spec: string): string {
  const p = parseKey(spec);
  return `${p.mod ? "mod+" : ""}${p.ctrl ? "ctrl+" : ""}${p.alt ? "alt+" : ""}${p.shift ? "shift+" : ""}${p.key}`;
}

/**
 * Keys macOS keeps for itself (hide, quit, close, minimise, window cycling, Spotlight, full screen, lock) and keys WebKit
 * uses for text editing (select all, copy, paste, cut; ⌘ or ⌥ with arrows move the caret).
 */
const RESERVED = new Set([
  "mod+h", "mod+alt+h", "mod+q", "mod+w", "mod+m", "mod+alt+m", "mod+tab", "mod+space", "mod+`", "mod+ctrl+f", "mod+ctrl+q", "mod+alt+escape", "mod+alt+d",
  "mod+a", "mod+c", "mod+v", "mod+x",
  "mod+arrowleft", "mod+arrowright", "mod+arrowup", "mod+arrowdown", "alt+arrowleft", "alt+arrowright", "alt+arrowup", "alt+arrowdown",
]);

export function isReserved(spec: string): boolean {
  return RESERVED.has(canonical(spec));
}

/** Keys bound twice among definitions that can be active together: [key, ids]. */
export function conflicts(defs: ReadonlyArray<{ id: string; keys: Keys; fallback?: boolean | undefined }>): Array<[string, string[]]> {
  const byKey = new Map<string, string[]>();
  for (const d of defs) {
    if (d.fallback) continue;
    for (const k of keyList(d.keys)) {
      const c = canonical(k);
      byKey.set(c, [...(byKey.get(c) ?? []), d.id]);
    }
  }
  return [...byKey].filter(([, ids]) => ids.length > 1);
}

/* Where the focus is ----------------------------------------------------------------------------------------------- */

/** Minimal element shape (DOM elements in the app, plain objects in tests). */
export interface FocusTarget {
  tagName: string;
  isContentEditable?: boolean;
  getAttribute(name: string): string | null;
  closest(selector: string): unknown;
}

/** Text fields and widgets that take letters themselves (menus and lists type ahead). */
export function isTyping(el: FocusTarget | null): boolean {
  if (!el) return false;
  const tag = el.tagName.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el.getAttribute("type") ?? "text").toLowerCase();
    return !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(type);
  }
  if (el.isContentEditable) return true;
  return !!el.closest("[role=menu],[role=menubar],[role=listbox],[role=combobox],[role=grid],[contenteditable=true]");
}

const PRESS_CONTROL = "button,a[href],summary,input,[role=button],[role=tab],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option],[role=switch],[role=checkbox],[role=radio],[role=treeitem]";
const ARROW_CONTROL = "input,[role=tab],[role=tablist],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option],[role=slider],[role=separator],[role=radio],[role=radiogroup],[role=treeitem],[role=toolbar],[role=group][data-slot=toggle-group]";

/**
 * Whether the focused element answers this unmodified key itself: Enter and Space press buttons, tabs and options;
 * arrows, Home and End move inside tabs, menus, sliders, radio groups, toolbars and panel separators. Escape is left to
 * the shortcuts (dialogs, menus and popovers suspend them while they are open).
 */
export function controlTakes(el: FocusTarget | null, spec: ParsedKey): boolean {
  if (!el || spec.mod || spec.ctrl) return false;
  if (spec.key === "enter" || spec.key === "space") return !!el.closest(PRESS_CONTROL);
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", "home", "end"].includes(spec.key)) return !!el.closest(ARROW_CONTROL);
  return false;
}
