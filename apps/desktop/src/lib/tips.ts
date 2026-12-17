export interface TipPlace { x: number; y: number }

const GAP = 6;
const EDGE = 8;

/**
 * Where a tooltip of `size` goes: under the element, or above it when there is no room, centred on `at` (the pointer:
 * an element can be as wide as the window) and kept inside the window.
 */
export function placeTip(el: { top: number; bottom: number }, at: number, size: { width: number; height: number }, window: { width: number; height: number }): TipPlace {
  const x = Math.max(EDGE, Math.min(at - size.width / 2, window.width - size.width - EDGE));
  const under = el.bottom + GAP;
  const above = el.top - GAP - size.height;
  const y = under + size.height + EDGE <= window.height || above < EDGE ? under : above;
  return { x, y: Math.max(EDGE, Math.min(y, window.height - size.height - EDGE)) };
}
