import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { placeTip, type TipPlace } from "../lib/tips";

const DELAY = 400;
/** Anything with a tooltip: its own text, its own text when cut off, or a `Tooltip` trigger, which shows its own. */
const ASKS = "[data-tip],[data-tip-cut],[data-slot=tooltip-trigger]";

/** Cut on one line (`truncate`) or after some lines (`line-clamp-*`), on the element or inside it. */
const isCut = (el: Element) => [el, ...el.querySelectorAll(".truncate")]
  .some((x) => x.scrollWidth > x.clientWidth + 1 || (x.matches("[class*=line-clamp]") && x.scrollHeight > x.clientHeight + 1));

function textOf(el: Element): string | null {
  if (el.matches("[data-slot=tooltip-trigger]")) return null;
  const tip = el.getAttribute("data-tip");
  if (tip) return tip;
  return isCut(el) ? el.getAttribute("data-tip-cut") : null;
}

/**
 * The app's tooltip for elements that only carry a text, instead of the browser's `title` (DESIGN.md: Tooltip):
 * `data-tip="…"` always, `data-tip-cut="…"` only while the element's text is cut off. One layer for the whole window,
 * mounted once; on hover, and on keyboard focus. Controls with a key or rich content use `Tooltip`.
 */
export function TipLayer() {
  const id = useId();
  const [tip, setTip] = useState<{ text: string; el: Element; x: number } | null>(null);
  const [place, setPlace] = useState<TipPlace | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let over: Element | null = null;
    const hide = () => { window.clearTimeout(timer); setTip(null); };
    const show = (el: Element, x: () => number, delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const text = el.isConnected ? textOf(el) : null;
        if (text) setTip({ text, el, x: x() });
      }, delay);
    };
    let pointer = 0;
    const onMove = (e: PointerEvent) => { pointer = e.clientX; };
    const onOver = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest(ASKS) : null;
      if (el === over) return;
      over = el;
      hide();
      if (el && e.pointerType !== "touch") show(el, () => pointer, DELAY);
    };
    const onLeave = () => { over = null; hide(); };
    const onFocus = (e: FocusEvent) => {
      const el = e.target instanceof Element && e.target.matches(":focus-visible") ? e.target.closest(ASKS) : null;
      // A field keeps its text to itself while it is typed in.
      if (!el || el !== e.target || el.matches("input,textarea")) return;
      const r = el.getBoundingClientRect();
      show(el, () => r.left + r.width / 2, 0);
    };
    const on = { capture: true, passive: true } as const;
    document.addEventListener("pointermove", onMove, on);
    document.addEventListener("pointerover", onOver, on);
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("focusin", onFocus, on);
    for (const k of ["pointerdown", "keydown", "wheel", "scroll", "focusout"] as const) document.addEventListener(k, hide, on);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointermove", onMove, on);
      document.removeEventListener("pointerover", onOver, on);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("focusin", onFocus, on);
      for (const k of ["pointerdown", "keydown", "wheel", "scroll", "focusout"] as const) document.removeEventListener(k, hide, on);
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip || !box.current) { setPlace(null); return; }
    const size = box.current.getBoundingClientRect();
    setPlace(placeTip(tip.el.getBoundingClientRect(), tip.x, size, { width: window.innerWidth, height: window.innerHeight }));
    const before = tip.el.getAttribute("aria-describedby");
    tip.el.setAttribute("aria-describedby", before ? `${before} ${id}` : id);
    return () => { if (before) tip.el.setAttribute("aria-describedby", before); else tip.el.removeAttribute("aria-describedby"); };
  }, [tip, id]);

  if (!tip) return null;
  return createPortal(
    <div ref={box} id={id} role="tooltip"
      className="pointer-events-none fixed z-[80] w-fit max-w-72 rounded-md bg-foreground px-3 py-2 text-xs break-words whitespace-pre-line text-background"
      style={place ? { left: place.x, top: place.y } : { left: 0, top: 0, visibility: "hidden" }}>
      {tip.text}
    </div>, document.body);
}
