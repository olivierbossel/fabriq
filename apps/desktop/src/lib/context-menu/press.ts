import { isMacPlatform } from "../shortcuts/store";

/** A right press that moved less than this on the screen is a click; further, it moved the 3D view. */
export const CLICK_PX = 4;

interface Press { x: number; y: number; moved: boolean; down: boolean }
interface PointerInput { button: number; buttons: number; ctrlKey: boolean; clientX: number; clientY: number }
export interface Place { x: number; y: number }

/**
 * Tells a right click from a right drag, the same way on every system: macOS sends `contextmenu` when the button goes
 * down, Windows when it comes up. `open` is called on release, at the place pressed, when the pointer has not moved.
 * On macOS ⌃ and the left button are a right click too.
 */
export function pressTracker(mac: boolean) {
  let press: Press | null = null;
  let waiting: ((at: Place) => void) | null = null;
  return {
    down(e: PointerInput) {
      waiting = null;
      press = isMenuPress(e, mac) ? { x: e.clientX, y: e.clientY, moved: false, down: true } : null;
    },
    move(e: PointerInput) {
      if (press?.down && Math.hypot(e.clientX - press.x, e.clientY - press.y) > CLICK_PX) press.moved = true;
    },
    up() {
      if (!press) return;
      press.down = false;
      const open = waiting;
      waiting = null;
      if (open && !press.moved) open(press);
    },
    cancel() {
      press = null;
      waiting = null;
    },
    /** A `contextmenu` event: opens now, on release, or never. Without a press it comes from the keyboard. */
    asked(open: (at: Place | null) => void) {
      const p = press;
      if (!p) return open(null);
      if (p.down) waiting = open;
      else if (!p.moved) open(p);
      if (!p.down) press = null;
    },
  };
}

/** Whether a press asks for a menu: the right button, or ⌃ and the left one on macOS. Drags leave it alone. */
export const isMenuPress = (e: { button: number; ctrlKey: boolean }, mac: boolean) => e.button === 2 || (mac && e.button === 0 && e.ctrlKey);

/** Whether a press starts a drag: the left button, without ⌃ on macOS (a right click there). */
export const isDragPress = (e: { button: number; ctrlKey: boolean }) => e.button === 0 && !isMenuPress(e, isMacPlatform());
