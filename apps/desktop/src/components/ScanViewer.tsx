import { Minus, Plus, Scan } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { percent } from "../lib/format";
import { fitView, zoomAt, type View } from "../lib/viewport";

import { IconButton } from "./shell/TopBar";

/**
 * A scanned drawing with zoom (wheel, buttons) and pan (drag). Starts fitted to the box. `overlay` draws over the image
 * in its own pixels (it moves and scales with it), given the scale to keep its strokes the same width on screen.
 */
export function ScanViewer({ src, width, height, alt, overlay }: { src: string; width: number; height: number; alt: string; overlay?: (scale: number) => ReactNode }) {
  const { t, intl } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View | null>(null);
  const drag = useRef<{ x: number; y: number; view: View } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = size.w > 0 ? fitView(size.w, size.h, width, height) : null;
  const current = view ?? fit;
  const minScale = fit ? Math.min(fit.scale, 1) / 2 : 0.05;

  // A new image starts fitted.
  useEffect(() => setView(null), [src]);

  const zoom = useCallback((factor: number, px?: number, py?: number) => {
    if (!current) return;
    setView(zoomAt(current, factor, px ?? size.w / 2, py ?? size.h / 2, minScale));
  }, [current, size, minScale]);

  // Wheel zoom needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoom]);

  return (
    <div className="relative h-full min-h-0">
      <div ref={box} className="absolute inset-0 cursor-grab touch-none overflow-hidden active:cursor-grabbing"
        onPointerDown={(e) => {
          if (!current || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, view: current };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) setView({ ...d.view, x: d.view.x + e.clientX - d.x, y: d.view.y + e.clientY - d.y });
        }}
        onPointerUp={() => { drag.current = null; }}
        onDoubleClick={() => setView(null)}>
        {current && (
          <img src={src} alt={alt} draggable={false} className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left select-none"
            style={{ width, height, transform: `translate(${current.x}px, ${current.y}px) scale(${current.scale})` }} />
        )}
        {current && overlay && (
          <div className="pointer-events-none absolute top-0 left-0 origin-top-left"
            style={{ width, height, transform: `translate(${current.x}px, ${current.y}px) scale(${current.scale})` }}>
            {overlay(current.scale)}
          </div>
        )}
      </div>
      {/* Zoom pill, top right (DESIGN.md: Floating control). */}
      <div className="floating absolute top-3 right-3 flex items-center p-0.5">
        <IconButton label={t.intake.zoomOut} size="icon-sm" onClick={() => zoom(1 / 1.4)}><Minus /></IconButton>
        <span className="min-w-11 text-center text-xs font-medium tabular-nums" aria-live="polite">
          {current ? percent(Math.round(current.scale * 100) / 100, intl) : ""}
        </span>
        <IconButton label={t.intake.zoomIn} size="icon-sm" onClick={() => zoom(1.4)}><Plus /></IconButton>
        <IconButton label={t.intake.fit} size="icon-sm" onClick={() => setView(null)}><Scan /></IconButton>
      </div>
    </div>
  );
}
