/**
 * A drag that starts with a press on a drawing and follows the pointer over the whole window. It starts after 4 px; the
 * click that ends it picks nothing. Only the left button lets go (the mouse's back button is Escape), and Escape puts
 * things back even with a modifier held. Returns what cancels it.
 */
export function pointerDrag(e: { clientX: number; clientY: number }, on: {
  start?: () => void;
  /** Px from the press, right and down. */
  move: (dx: number, dy: number, ev: PointerEvent) => void;
  /** `moved` false: it was only a press. */
  end: (keep: boolean, moved: boolean) => void;
}): () => void {
  const [fx, fy] = [e.clientX, e.clientY];
  let moved = false;
  const go = (ev: PointerEvent) => {
    if (!moved && Math.hypot(ev.clientX - fx, ev.clientY - fy) < 4) return;
    if (!moved) on.start?.();
    moved = true;
    on.move(ev.clientX - fx, ev.clientY - fy, ev);
  };
  const stop = (keep: boolean) => {
    window.removeEventListener("pointermove", go);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key, true);
    on.end(keep, moved);
    if (!moved) return;
    const swallow = (ev: MouseEvent) => ev.stopPropagation();
    window.addEventListener("click", swallow, { capture: true, once: true });
    // After Escape the button is still down: its click comes whenever it is let go.
    if (keep) setTimeout(() => window.removeEventListener("click", swallow, true), 0);
    else window.addEventListener("pointerup", () => setTimeout(() => window.removeEventListener("click", swallow, true), 0), { once: true });
  };
  const up = (ev: PointerEvent) => ev.button === 0 && stop(true);
  const cancel = () => stop(false);
  const key = (ev: KeyboardEvent) => {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    ev.stopPropagation();
    stop(false);
  };
  window.addEventListener("pointermove", go);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key, true);
  return cancel;
}
