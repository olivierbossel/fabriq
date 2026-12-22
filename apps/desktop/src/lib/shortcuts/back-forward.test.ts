import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BACK_BUTTON, createBackForward, FORWARD_BUTTON, listenBackForward } from "./back-forward";

// The unit tests run without a DOM: a window is an EventTarget, and events carry what the listener reads.
class FakeKeyboardEvent extends Event {
  key: string;
  constructor(type: string, init: { key: string } & EventInit) {
    super(type, init);
    this.key = init.key;
  }
}
const mouse = (type: string, button: number) => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { button });
const key = (k: string) => Object.assign(new Event("keydown", { bubbles: true, cancelable: true }), { key: k });

describe("the mouse's back and forward buttons", () => {
  let win: EventTarget & { document: { activeElement: EventTarget | null; body: EventTarget } };
  let focused: EventTarget;
  let escapes: number;
  beforeEach(() => {
    vi.stubGlobal("KeyboardEvent", FakeKeyboardEvent);
    focused = new EventTarget();
    escapes = 0;
    focused.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Escape") escapes++; });
    win = Object.assign(new EventTarget(), { document: { activeElement: focused, body: new EventTarget() } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends Escape to the focused element on back, and stops the browser's own history move", () => {
    const bf = createBackForward();
    const stop = listenBackForward(win as unknown as Window, bf);
    const up = mouse("mouseup", BACK_BUTTON);
    win.dispatchEvent(up);
    expect(escapes).toBe(1);
    expect(up.defaultPrevented).toBe(true);
    const aux = mouse("auxclick", BACK_BUTTON);
    win.dispatchEvent(aux);
    expect(aux.defaultPrevented).toBe(true);
    stop();
    win.dispatchEvent(mouse("mouseup", BACK_BUTTON));
    expect(escapes).toBe(1);
  });

  it("brings back what the last Escapes left, the latest first, on forward", () => {
    const bf = createBackForward();
    listenBackForward(win as unknown as Window, bf);
    const done: string[] = [];
    bf.leftBy(() => done.push("panel"));
    bf.leftBy(() => done.push("selection"));
    win.dispatchEvent(mouse("mouseup", FORWARD_BUTTON));
    win.dispatchEvent(mouse("mouseup", FORWARD_BUTTON));
    win.dispatchEvent(mouse("mouseup", FORWARD_BUTTON));
    expect(done).toEqual(["selection", "panel"]);
    expect(escapes).toBe(0);
  });

  it("forgets it after any other click or key, but not after Escape or a side button", () => {
    const bf = createBackForward();
    listenBackForward(win as unknown as Window, bf);
    bf.leftBy(() => {});
    win.dispatchEvent(key("Escape"));
    win.dispatchEvent(mouse("pointerdown", BACK_BUTTON));
    expect(bf.size()).toBe(1);
    win.dispatchEvent(key("a"));
    expect(bf.size()).toBe(0);
    bf.leftBy(() => {});
    win.dispatchEvent(mouse("pointerdown", 0));
    expect(bf.forward()).toBe(false);
  });
});
