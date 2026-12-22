/**
 * The mouse's back and forward buttons. Back does what Escape does, wherever the focus is: a synthetic Escape key goes
 * to the focused element, so the shortcuts, the dialogs and the drags all take it as they take the key. Forward brings
 * back what the last back (or Escape) left, as a browser's forward does: each Escape action that can be brought back
 * says how with `leftBy`. Any other click or key starts afresh.
 */

/** The DOM's numbers for the mouse's side buttons (`MouseEvent.button`). */
export const BACK_BUTTON = 3;
export const FORWARD_BUTTON = 4;

export interface BackForward {
  /** An Escape action that can be brought back: `redo` puts back what it left. */
  leftBy: (redo: () => void) => void;
  /** Brings back what the last Escape left; false when there is nothing. */
  forward: () => boolean;
  /** Something else was done: nothing to bring back any more. */
  clear: () => void;
  /** How many steps forward can bring back. */
  size: () => number;
}

export function createBackForward(): BackForward {
  let stack: Array<() => void> = [];
  return {
    leftBy: (redo) => { stack.push(redo); },
    forward: () => {
      const redo = stack.pop();
      if (!redo) return false;
      redo();
      return true;
    },
    clear: () => { stack = []; },
    size: () => stack.length,
  };
}

/** The one of the app. */
export const backForward = createBackForward();
/** Shorthand for an Escape action that can be brought back. */
export const leftBy = (redo: () => void) => backForward.leftBy(redo);

/** Escape, sent to `target` as if the key had been pressed there (down, then up). */
export function pressEscape(target: EventTarget) {
  const init = { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true, composed: true };
  target.dispatchEvent(new KeyboardEvent("keydown", init));
  target.dispatchEvent(new KeyboardEvent("keyup", init));
}

/**
 * Listens to the mouse's side buttons on `win` (the browser's own history moves are stopped), and lets any other
 * click or key clear what forward can bring back. Returns the function that stops listening.
 */
const CAPTURE = { capture: true } as const;

export function listenBackForward(win: Window, bf: BackForward = backForward): () => void {
  const side = (e: MouseEvent) => e.button === BACK_BUTTON || e.button === FORWARD_BUTTON;
  const down = (e: PointerEvent | MouseEvent) => {
    if (side(e)) e.preventDefault();
    else bf.clear();
  };
  const up = (e: MouseEvent) => {
    if (!side(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.button === BACK_BUTTON) pressEscape(win.document.activeElement ?? win.document.body);
    else bf.forward();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape") bf.clear();
  };
  const stop = (e: MouseEvent) => side(e) && e.preventDefault();
  win.addEventListener("pointerdown", down, CAPTURE);
  win.addEventListener("mousedown", stop, CAPTURE);
  win.addEventListener("mouseup", up, CAPTURE);
  win.addEventListener("auxclick", stop, CAPTURE);
  win.addEventListener("keydown", key, CAPTURE);
  return () => {
    win.removeEventListener("pointerdown", down, CAPTURE);
    win.removeEventListener("mousedown", stop, CAPTURE);
    win.removeEventListener("mouseup", up, CAPTURE);
    win.removeEventListener("auxclick", stop, CAPTURE);
    win.removeEventListener("keydown", key, CAPTURE);
  };
}
