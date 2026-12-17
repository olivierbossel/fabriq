import { describe, expect, it, vi } from "vitest";
import { ACTIVE_TOGETHER, FALLBACKS, KEYMAP, OUTSIDE_FIELDS } from "./keymap";
import { canonical, conflicts, controlTakes, formatKey, isReserved, isTyping, keyCaps, keyList, matchKey, parseKey, type FocusTarget, type KeyInput, type Keys } from "./registry";
import { createShortcutStore, type ShortcutDef } from "./store";

const ev = (key: string, o: Partial<KeyInput> = {}): KeyInput => ({
  key, code: o.code ?? "", metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...o,
});

/** A fake element: its tag, type, role, and what `closest` finds. */
const el = (tagName: string, { type, inside = [], editable = false }: { type?: string; inside?: string[]; editable?: boolean } = {}): FocusTarget => ({
  tagName,
  isContentEditable: editable,
  getAttribute: (n) => (n === "type" ? type ?? null : null),
  closest: (sel: string) => {
    const self = [tagName.toLowerCase(), ...inside];
    return sel.split(",").some((s) => self.some((x) => s.trim() === x)) ? {} : null;
  },
});

describe("parsing keys", () => {
  it("reads modifiers and the key", () => {
    expect(parseKey("mod+shift+S")).toEqual({ mod: true, ctrl: false, shift: true, alt: false, key: "s" });
    expect(parseKey("alt+1")).toMatchObject({ alt: true, key: "1" });
    expect(parseKey("escape").key).toBe("escape");
    expect(parseKey("mod+\\").key).toBe("\\");
  });
  it("rejects typos", () => {
    expect(() => parseKey("cmd+s")).toThrow();
    expect(() => parseKey("mod+")).toThrow();
  });
  it("compares keys in one canonical form", () => {
    expect(canonical("shift+mod+S")).toBe(canonical("mod+shift+s"));
  });
});

describe("matching events", () => {
  const m = (spec: string, e: KeyInput, mac = true) => matchKey(parseKey(spec), e, mac);
  it("uses ⌘ on macOS and Ctrl elsewhere", () => {
    expect(m("mod+s", ev("s", { metaKey: true }))).toBe("exact");
    expect(m("mod+s", ev("s", { ctrlKey: true }))).toBeNull();
    expect(m("mod+s", ev("s", { ctrlKey: true }), false)).toBe("exact");
    expect(m("mod+s", ev("s", { metaKey: true }), false)).toBeNull();
  });
  it("needs the exact modifiers for letters", () => {
    expect(m("mod+s", ev("S", { metaKey: true, shiftKey: true }))).toBeNull();
    expect(m("mod+shift+s", ev("S", { metaKey: true, shiftKey: true }))).toBe("exact");
    expect(m("s", ev("s", { metaKey: true }))).toBeNull();
    expect(m("shift+d", ev("D", { shiftKey: true }))).toBe("exact");
  });
  it("follows the layout for letters (Y on a Swiss keyboard is on the US Z key)", () => {
    expect(m("y", ev("y", { code: "KeyZ" }))).toBe("exact");
    expect(m("z", ev("y", { code: "KeyZ" }))).toBeNull();
  });
  it("matches ⌥ + digit by its physical key on macOS", () => {
    expect(m("alt+1", ev("¡", { altKey: true, code: "Digit1" }))).toBe("exact");
    expect(m("1", ev("¡", { altKey: true, code: "Digit1" }))).toBeNull();
  });
  it("matches symbols typed with ⇧ or ⌥ loosely", () => {
    // ⌘? on a US layout (⇧/) and on a Swiss one (⇧').
    expect(m("mod+?", ev("?", { metaKey: true, shiftKey: true, code: "Slash" }))).toBe("loose");
    expect(m("mod+shift+/", ev("?", { metaKey: true, shiftKey: true, code: "Slash" }))).toBe("exact");
    expect(m("mod+?", ev("?", { metaKey: true, shiftKey: true, code: "Minus" }))).toBe("loose");
    // "[" on a Swiss Mac is ⌥5.
    expect(m("[", ev("[", { altKey: true, code: "Digit5" }))).toBe("loose");
    expect(m("/", ev("/", { shiftKey: true, code: "Digit7" }))).toBe("loose");
  });
  it("keeps ⌘\\ and ⌥⌘\\ apart on a US layout", () => {
    expect(m("mod+\\", ev("\\", { metaKey: true, code: "Backslash" }))).toBe("exact");
    expect(m("mod+alt+\\", ev("«", { metaKey: true, altKey: true, code: "Backslash" }))).toBe("exact");
    expect(m("mod+\\", ev("«", { metaKey: true, altKey: true, code: "Backslash" }))).toBeNull();
  });
  it("normalises named keys", () => {
    expect(m("escape", ev("Escape"))).toBe("exact");
    expect(m("mod+enter", ev("Enter", { metaKey: true }))).toBe("exact");
    expect(m("arrowleft", ev("ArrowLeft"))).toBe("exact");
  });
});

describe("formatting", () => {
  it("uses symbols on macOS", () => {
    expect(formatKey("mod+shift+s", true)).toBe("⇧⌘S");
    expect(formatKey("mod+alt+\\", true)).toBe("⌥⌘\\");
    expect(formatKey("mod+enter", true)).toBe("⌘↵");
    expect(keyCaps("mod+shift+s", true)).toEqual(["⇧", "⌘", "S"]);
  });
  it("spells modifiers elsewhere", () => {
    expect(formatKey("mod+shift+s", false)).toBe("Ctrl+Shift+S");
    expect(formatKey("alt+1", false)).toBe("Alt+1");
    expect(keyCaps("mod+k", false)).toEqual(["Ctrl", "K"]);
  });
});

describe("focus rules", () => {
  it("knows text fields and type-ahead widgets", () => {
    expect(isTyping(el("INPUT"))).toBe(true);
    expect(isTyping(el("INPUT", { type: "checkbox" }))).toBe(false);
    expect(isTyping(el("TEXTAREA"))).toBe(true);
    expect(isTyping(el("DIV", { editable: true }))).toBe(true);
    expect(isTyping(el("DIV", { inside: ["[role=menu]"] }))).toBe(true);
    expect(isTyping(el("BUTTON"))).toBe(false);
    expect(isTyping(null)).toBe(false);
  });
  it("leaves Enter to buttons and arrows to tabs, not letters or Escape", () => {
    expect(controlTakes(el("BUTTON"), parseKey("enter"))).toBe(true);
    expect(controlTakes(el("BUTTON"), parseKey("arrowleft"))).toBe(false);
    expect(controlTakes(el("BUTTON", { inside: ["[role=tab]"] }), parseKey("arrowleft"))).toBe(true);
    expect(controlTakes(el("BUTTON"), parseKey("escape"))).toBe(false);
    expect(controlTakes(el("BUTTON"), parseKey("s"))).toBe(false);
    expect(controlTakes(el("BODY"), parseKey("enter"))).toBe(false);
  });
});

describe("the shortcut store", () => {
  const env = (o: { dialog?: boolean; focused?: FocusTarget | null } = {}) => ({ mac: true, dialogOpen: () => !!o.dialog, focused: () => o.focused ?? el("BODY") });
  const press = (store: ReturnType<typeof createShortcutStore>, e: KeyInput) => store.dispatch({ ...e, preventDefault: vi.fn() });
  const def = (id: string, keys: string, run: () => void | boolean = vi.fn(), extra: Partial<ShortcutDef> = {}): ShortcutDef => ({ id, keys, label: id, group: "tools", run, ...extra });

  it("gives a key to the most specific scope", () => {
    const store = createShortcutStore(env());
    const g = vi.fn(), s = vi.fn();
    store.add("global", () => [def("g", "escape", g)]);
    store.add("step", () => [def("s", "escape", s)]);
    press(store, ev("Escape"));
    expect(s).toHaveBeenCalledOnce();
    expect(g).not.toHaveBeenCalled();
  });
  it("passes the key on when a shortcut does nothing, and fallbacks come last", () => {
    const store = createShortcutStore(env());
    const leave = vi.fn();
    store.add("screen", () => [def("leave", "escape", leave, { fallback: true })]);
    store.add("step", () => [def("parent", "escape", () => false)]);
    press(store, ev("Escape"));
    expect(leave).toHaveBeenCalledOnce();
  });
  it("ignores letters in fields but runs ⌘ shortcuts, except those fields keep", () => {
    const shelf = vi.fn(), save = vi.fn(), undo = vi.fn();
    const store = createShortcutStore(env({ focused: el("INPUT") }));
    store.add("step", () => [def("shelf", "s", shelf), def("undo", "mod+z", undo, { inFields: false })]);
    store.add("screen", () => [def("save", "mod+s", save)]);
    press(store, ev("s"));
    press(store, ev("s", { metaKey: true }));
    press(store, ev("z", { metaKey: true }));
    expect(shelf).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledOnce();
    expect(undo).not.toHaveBeenCalled();
  });
  it("leaves undo to a field only while what is typed in it is not applied yet", () => {
    const undo = vi.fn();
    const field = (applied: boolean) => Object.assign(Object.create(el("INPUT")) as ReturnType<typeof el>, { getAttribute: (n: string) => (n === "data-applied" && applied ? "" : null) });
    for (const applied of [false, true]) {
      const store = createShortcutStore(env({ focused: field(applied) }));
      store.add("screen", () => [def("undo", "mod+z", undo, { inFields: "applied" })]);
      press(store, ev("z", { metaKey: true }));
      expect(undo).toHaveBeenCalledTimes(applied ? 1 : 0);
    }
  });
  it("suspends all but tools and dialog keys while a dialog is open", () => {
    const door = vi.fn(), help = vi.fn(), next = vi.fn();
    const store = createShortcutStore(env({ dialog: true }));
    store.add("step", () => [def("door", "d", door)]);
    store.add("global", () => [def("help", "mod+?", help, { inDialog: true })]);
    store.add("tool", () => [def("next", "arrowright", next)]);
    press(store, ev("d"));
    press(store, ev("?", { metaKey: true, shiftKey: true }));
    press(store, ev("ArrowRight"));
    expect(door).not.toHaveBeenCalled();
    expect(help).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledOnce();
  });
  it("runs the overlay's keys only while it is the topmost dialog, and puts the project's keys to sleep", () => {
    const state = { onTop: true };
    const store = createShortcutStore({ ...env({ dialog: true }), overlayOpen: () => true, overlayOnTop: () => state.onTop });
    const next = vi.fn(), shelf = vi.fn(), tab = vi.fn(), del = vi.fn();
    store.add("step", () => [def("shelf", "s", shelf)], "Design");
    store.add("overlay", () => [def("next", "arrowdown", next)], "Projects");
    store.add("global", () => [def("tab", "mod+shift+l", tab, { inDialog: true })]);
    store.add("tool", () => [def("del", "mod+backspace", del)]);
    press(store, ev("ArrowDown"));
    press(store, ev("s"));
    expect(next).toHaveBeenCalledOnce();
    expect(shelf).not.toHaveBeenCalled();
    // A sheet over the overlay (a texture's): the overlay's keys wait, tools and dialog keys still run.
    state.onTop = false;
    press(store, ev("ArrowDown"));
    press(store, ev("l", { metaKey: true, shiftKey: true }));
    press(store, ev("Backspace", { metaKey: true }));
    expect(next).toHaveBeenCalledOnce();
    expect(tab).toHaveBeenCalledOnce();
    expect(del).toHaveBeenCalledOnce();
    expect(store.active().map((d) => d.id)).toEqual(["del", "next", "tab"]);
    expect(store.contexts()).toEqual({ overlay: "Projects" });
  });
  it("gives a key to the overlay before the project's step", () => {
    const store = createShortcutStore({ ...env({ dialog: true }), overlayOpen: () => true, overlayOnTop: () => true });
    const parent = vi.fn(), close = vi.fn(() => false as const);
    store.add("step", () => [def("parent", "escape", parent)]);
    store.add("overlay", () => [def("close", "escape", close)]);
    expect(press(store, ev("Escape"))).toBe(false);
    expect(close).toHaveBeenCalledOnce();
    expect(parent).not.toHaveBeenCalled();
  });
  it("lists only enabled shortcuts, most specific first, and unregisters", () => {
    const store = createShortcutStore(env());
    store.add("global", () => [def("a", "mod+k")], "Global");
    const off = store.add("step", () => [def("b", "s"), def("c", "g", vi.fn(), { when: () => false })], "Design");
    expect(store.active().map((d) => d.id)).toEqual(["b", "a"]);
    expect(store.contexts()).toEqual({ global: "Global", step: "Design" });
    off();
    expect(store.active().map((d) => d.id)).toEqual(["a"]);
  });
  it("runs a shortcut by id for the palette", () => {
    const store = createShortcutStore(env());
    const run = vi.fn();
    store.add("screen", () => [def("x", "", run)]);
    expect(store.run("x")).toBe(true);
    expect(run).toHaveBeenCalledOnce();
  });
});

describe("the key map", () => {
  const defsOf = (scope: keyof typeof KEYMAP) =>
    Object.entries(KEYMAP[scope]).map(([id, keys]) => ({ id: `${scope}.${id}`, keys, fallback: FALLBACKS.has(`${scope}.${id}`) }));

  it("parses every key", () => {
    for (const scope of Object.keys(KEYMAP) as Array<keyof typeof KEYMAP>) {
      for (const d of defsOf(scope)) for (const k of keyList(d.keys)) expect(() => parseKey(k), `${d.id}: ${k}`).not.toThrow();
    }
  });

  it.each(ACTIVE_TOGETHER.map((c) => [c.join(" + "), c] as const))("has no conflict in %s", (_, combo) => {
    expect(conflicts(combo.flatMap(defsOf))).toEqual([]);
  });

  it("detects a conflict", () => {
    expect(conflicts([{ id: "build.sheets", keys: "s" }, { id: "build.tool", keys: "S" }])).toEqual([["s", ["build.sheets", "build.tool"]]]);
  });

  it("uses no key macOS or text editing reserves", () => {
    const bad = (Object.keys(KEYMAP) as Array<keyof typeof KEYMAP>).flatMap(defsOf).filter((d) => !OUTSIDE_FIELDS.has(d.id)).flatMap((d) => keyList(d.keys).filter(isReserved).map((k) => `${d.id}: ${k}`));
    expect(bad).toEqual([]);
    expect(isReserved("mod+q")).toBe(true);
    expect(isReserved("mod+shift+s")).toBe(false);
    // Only named keys (never run in a field) may be text-editing keys bound outside fields.
    for (const id of OUTSIDE_FIELDS) {
      const [scope, name] = id.split(".") as [keyof typeof KEYMAP, string];
      expect(keyList((KEYMAP[scope] as Record<string, Keys>)[name]!).every((k) => !/mod|ctrl/.test(k))).toBe(true);
    }
  });

  it("binds no sidebar key, and ⇧⌘U (Company profile) is free", () => {
    expect("sidebar" in KEYMAP.global).toBe(false);
    const others = (Object.keys(KEYMAP) as Array<keyof typeof KEYMAP>).flatMap(defsOf).filter((d) => d.id !== "global.profile");
    expect(others.flatMap((d) => keyList(d.keys)).map(canonical)).not.toContain(canonical("mod+shift+u"));
    expect(isReserved("mod+shift+u")).toBe(false);
  });
});
