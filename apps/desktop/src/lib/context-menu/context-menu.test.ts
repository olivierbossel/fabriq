import { describe, expect, it, vi } from "vitest";
import { isMenuPress, pressTracker } from "./press";
import { tidy, type MenuEntry } from "./types";

const ev = (x: number, y: number, button = 2, ctrlKey = false) => ({ button, buttons: 2, ctrlKey, clientX: x, clientY: y });

describe("a right click or a right drag", () => {
  it("opens on release on macOS, which asks when the button goes down", () => {
    const p = pressTracker(true);
    const open = vi.fn();
    p.down(ev(10, 20));
    p.asked(open);
    expect(open).not.toHaveBeenCalled();
    p.move(ev(12, 21));
    p.up();
    expect(open).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ x: 10, y: 20 }));
  });
  it("opens at once on Windows, which asks when the button comes up", () => {
    const p = pressTracker(false);
    const open = vi.fn();
    p.down(ev(10, 20));
    p.up();
    p.asked(open);
    expect(open).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ x: 10, y: 20 }));
  });
  it("opens nothing after a drag, on either system", () => {
    for (const asksFirst of [true, false]) {
      const p = pressTracker(asksFirst);
      const open = vi.fn();
      p.down(ev(10, 20));
      if (asksFirst) p.asked(open);
      p.move(ev(40, 20));
      p.move(ev(10, 20)); // back where it started: still a drag
      p.up();
      if (!asksFirst) p.asked(open);
      expect(open).not.toHaveBeenCalled();
    }
  });
  it("tells the keyboard from a press", () => {
    const p = pressTracker(false);
    const open = vi.fn();
    p.asked(open);
    expect(open).toHaveBeenCalledWith(null);
    p.down(ev(0, 0, 0)); // a left click before it
    p.up();
    p.asked(open);
    expect(open).toHaveBeenLastCalledWith(null);
  });
  it("takes ⌃ and the left button on macOS only", () => {
    expect(isMenuPress({ button: 0, ctrlKey: true }, true)).toBe(true);
    expect(isMenuPress({ button: 0, ctrlKey: true }, false)).toBe(false);
    expect(isMenuPress({ button: 2, ctrlKey: false }, false)).toBe(true);
    expect(isMenuPress({ button: 0, ctrlKey: false }, true)).toBe(false);
  });
});

describe("the lines of a menu", () => {
  const line = (id: string, children?: MenuEntry[]) => ({ id, label: id, ...(children ? { children } : {}) });
  const ids = (e: readonly MenuEntry[]) => tidy(e).map((x) => (x === "-" ? x : x.id));
  it("drops what is left out, and separators with nothing between them", () => {
    expect(ids(["-", null, line("a"), "-", false, "-", line("b"), undefined, "-"])).toEqual(["a", "-", "b"]);
  });
  it("drops an empty submenu, but keeps one that says why it is impossible", () => {
    expect(ids([line("a", [null, "-"]), line("b", [line("c")]), { id: "d", label: "d", children: [], reason: "no" }])).toEqual(["b", "d"]);
  });
});
