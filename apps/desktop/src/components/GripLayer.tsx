import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { guidesAt, snapEdge, type Guide, type GuideRect, type SnappedEdge } from "../lib/editor/guides";
import type { Grip } from "../lib/editor/whole-grips";
import { heldKeys, KEYMAP, useShortcuts } from "../lib/shortcuts";
import { cn } from "../lib/utils";

/** Resizing by the grips of the selected cabinet or piece (lib/editor/whole-grips.ts), with guides (lib/editor/guides.ts). */
export interface WholeResize {
  grips: Grip[];
  /** The whole unit's rectangles at the start of a drag, which the guides compare with. */
  rects: GuideRect[];
  /** What moves along with the grip's edge (measured once, when it is taken): never snapped to. */
  carried: (g: Grip) => { carried: ReadonlySet<string>; resized: ReadonlySet<string> };
  /** The grip's accessible name. */
  name: (g: Grip) => string;
  /** A rectangle's name ("2 · Base 2", "Filler"), for a guide to a piece the view does not draw. */
  label: (rectId: string) => string;
  /** A word after the live size (how the columns follow a new width). */
  note?: (g: Grip) => string | null;
  /** The drag's draft, with the edge at `at` (mm, snapped). */
  to: (g: Grip, at: number) => void;
  /** The drag ends: kept or put back. */
  end: (keep: boolean) => void;
  /** A step by key: applied at once. */
  set: (g: Grip, at: number) => void;
}

/** A grip being dragged (or just stepped by key): where its edge is, and the drawing it is compared with. */
interface Held { grip: Grip; snapped: SnappedEdge; rects: readonly GuideRect[] }

/**
 * The grips of the selected cabinet or piece over a drawing, and the guides of the one dragged. `X` and `Y` place the
 * whole unit's mm (lib/editor/whole-grips.ts) on the drawing. While a grip is held, `onHold(true)`: the drawing should
 * keep its frame (it would otherwise rescale under the pointer). `drawn` names the rectangles the drawing shows; the
 * guides to the others are named in the live label instead of drawn.
 */
export function GripLayer({ resize, X, Y, s, onHold, drawn, width = Infinity }: {
  resize: WholeResize;
  X: (x: number) => number;
  Y: (z: number) => number;
  /** Px per mm. */
  s: number;
  onHold?: (holding: boolean) => void;
  drawn?: (rectId: string) => boolean;
  /** The drawing's width, px: the live size stays inside it. */
  width?: number;
}) {
  const { t, intl } = useI18n();
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const latest = useRef(resize);
  latest.current = resize;
  const holdRef = useRef(onHold);
  holdRef.current = onHold;
  const moving = useRef<(() => void) | null>(null);
  useEffect(() => () => moving.current?.(), []);
  const [held, setHeld] = useState<Held | null>(null);
  const [dragging, setDragging] = useState(false);
  useShortcuts("tool", dragging ? [{ id: "cancelDrag", keys: KEYMAP.tool.cancelDrag, label: t.keys.a.cancelDrag, group: "edit", run: () => moving.current?.() }, ...heldKeys(t)] : null);
  // After a step by key, the guides of the new place for a moment.
  const [flash, setFlash] = useState<Held | null>(null);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(id);
  }, [flash]);

  // A grip dragged: its edge follows the pointer, snapped to the guides (Alt: not), at the scale of the drag's start.
  const startGrip = (start: Grip) => (e: React.PointerEvent) => {
    if (e.button !== 0 || moving.current) return;
    e.stopPropagation();
    e.preventDefault();
    // Focused, its arrow keys go on from there; Escape cancels the drag wherever the focus was.
    (e.currentTarget as SVGGElement).focus({ preventScroll: true });
    const [fx, fy] = [e.clientX, e.clientY];
    const scale = s;
    const rects = latest.current.rects;
    const grip = { ...start, edge: { ...start.edge, ...latest.current.carried(start) } };
    let moved = false;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - fx, ev.clientY - fy) < 4) return;
      if (!moved) {
        setDragging(true);
        holdRef.current?.(true);
      }
      moved = true;
      const raw = grip.edge.at + (grip.edge.axis === "x" ? ev.clientX - fx : fy - ev.clientY) / scale;
      const snapped = snapEdge(rects, grip.edge, raw, 8 / scale, ev.altKey);
      setHeld({ grip, snapped, rects });
      latest.current.to(grip, snapped.at);
    };
    const escape = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      cancel();
    };
    const stop = (keep: boolean) => {
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape, true);
      moving.current = null;
      if (!moved) return;
      setDragging(false);
      setHeld(null);
      holdRef.current?.(false);
      latest.current.end(keep);
      const swallow = (ev: MouseEvent) => ev.stopPropagation();
      window.addEventListener("click", swallow, { capture: true, once: true });
      if (keep) setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      else window.addEventListener("pointerup", () => setTimeout(() => window.removeEventListener("click", swallow, true), 0), { once: true });
    };
    // Only the left button lets go: the mouse's back button (Escape) puts things back instead.
    const up = (ev: PointerEvent) => ev.button === 0 && stop(true);
    const cancel = () => stop(false);
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
    moving.current = cancel;
  };
  // A grip moved by key: a mm (Shift: 10) towards the arrow, or to the next stop of a run's end.
  const keyGrip = (grip: Grip) => (e: React.KeyboardEvent) => {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const r = latest.current;
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    const m = grip.edge;
    let at: number;
    if (m.stops?.length) {
      const next = [...m.stops].sort((a, b) => a - b).filter((v) => (dir > 0 ? v > m.at + 0.5 : v < m.at - 0.5));
      if (!next.length) return;
      at = dir > 0 ? next[0]! : next[next.length - 1]!;
    } else {
      const size = Math.min(m.max, Math.max(m.min, Math.round(m.size + m.sign * dir * (e.shiftKey ? 10 : 1))));
      at = m.at + m.sign * (size - m.size);
    }
    if (at === m.at) return;
    const edge = { ...m, ...r.carried(grip) };
    setFlash({ grip: { ...grip, edge }, snapped: { at, size: Math.round((m.size + m.sign * (at - m.at)) * 10) / 10, guides: guidesAt(r.rects, edge, at) }, rects: r.rects });
    r.set(grip, at);
  };

  const shown = held ?? flash;
  return (
    <>
      {shown && <Guides held={shown} X={X} Y={Y} fig={fig} note={resize.note?.(shown.grip) ?? null} drawn={drawn} label={resize.label} width={width} />}
      {resize.grips.map((g) => {
        // While one is dragged it stands where the pointer took it.
        const m = g.edge;
        const at = held?.grip.id === g.id ? held.snapped.at : m.at;
        const size = held?.grip.id === g.id ? held.snapped.size : m.size;
        const x = m.axis === "x";
        const [a, b] = g.span;
        const len = Math.min(28, Math.max(10, (b - a) * s * 0.4));
        // Off the middle of the edge, where the "+" buttons that add a cabinet stand: high on a side, left on a top.
        const mid = x ? Y(a + (b - a) * 0.72) : X(a + (b - a) * 0.28);
        const [gx, gy, gw, gh] = x ? [X(at) - 3, mid - len / 2, 6, len] : [mid - len / 2, Y(at) - 3, len, 6];
        const stops = m.stops && [...m.stops].sort((p, q) => p - q);
        return (
          <g key={g.id} role="slider" tabIndex={0} aria-label={resize.name(g)}
            aria-orientation={x ? "horizontal" : "vertical"} aria-valuenow={Math.round(size * 10) / 10}
            aria-valuemin={stops ? undefined : m.min} aria-valuemax={stops || !Number.isFinite(m.max) ? undefined : m.max}
            aria-valuetext={`${fig(size)} mm`} data-grip={g.id}
            className={cn("group outline-none", x ? "cursor-ew-resize" : "cursor-ns-resize")}
            onPointerDown={startGrip(g)} onKeyDown={keyGrip(g)} onClick={(e) => e.stopPropagation()}>
            {/* A wider target than the bar it shows. */}
            <rect x={gx - 5} y={gy - 5} width={gw + 10} height={gh + 10} className="fill-transparent" pointerEvents="all" />
            <rect x={gx} y={gy} width={gw} height={gh} rx={2} className="fill-card stroke-highlight group-hover:fill-primary-soft group-focus-visible:fill-highlight" strokeWidth={1.5} />
          </g>
        );
      })}
    </>
  );
}

/**
 * What a drag lines up with: aligned edges (a dashed line across the pieces), equal sizes ("=" on each), equal gaps
 * between wall units ("=" in each gap), and the size being dragged next to its grip. A piece the drawing does not show
 * is named in the live label ("= 2 · Base 2").
 */
function Guides({ held, X, Y, fig, note, drawn, label, width }: {
  held: Held;
  X: (x: number) => number;
  Y: (z: number) => number;
  fig: (v: number) => string;
  note: string | null;
  drawn: ((rectId: string) => boolean) | undefined;
  label: (rectId: string) => string;
  width: number;
}) {
  const { grip, snapped, rects } = held;
  const m = grip.edge;
  const shows = (id: string) => !drawn || drawn(id);
  const self = rects.find((r) => r.id === m.id);
  // The dragged rectangle as it is now.
  const now = self && (m.axis === "x"
    ? (m.at === self.x ? { ...self, x: snapped.at, w: self.x + self.w - snapped.at } : { ...self, w: snapped.at - self.x })
    : (m.at === self.z ? { ...self, z: snapped.at, h: self.z + self.h - snapped.at } : { ...self, h: snapped.at - self.z }));
  const unseen = new Set<string>();
  const sizeMark = (r: GuideRect, axis: "x" | "z", key: string) => axis === "x"
    ? <g key={key}><line x1={X(r.x)} x2={X(r.x + r.w)} y1={Y(r.z + r.h) - 7} y2={Y(r.z + r.h) - 7} /><text x={(X(r.x) + X(r.x + r.w)) / 2} y={Y(r.z + r.h) - 10} textAnchor="middle" stroke="none" className="fill-highlight">=</text></g>
    : <g key={key}><line x1={X(r.x) - 7} x2={X(r.x) - 7} y1={Y(r.z)} y2={Y(r.z + r.h)} /><text x={X(r.x) - 10} y={(Y(r.z) + Y(r.z + r.h)) / 2 + 3} textAnchor="end" stroke="none" className="fill-highlight">=</text></g>;
  const guide = (g: Guide, k: number) => {
    if (g.kind === "align") {
      g.ids.filter((id) => !shows(id)).forEach((id) => unseen.add(id));
      // Across the pieces drawn only.
      const along = [...(now ? [now] : []), ...g.ids.map((id) => rects.find((r) => r.id === id)).filter((r): r is GuideRect => !!r && shows(r.id))];
      const [lo, hi] = g.axis === "x"
        ? [Math.min(...along.map((r) => r.z)), Math.max(...along.map((r) => r.z + r.h))]
        : [Math.min(...along.map((r) => r.x)), Math.max(...along.map((r) => r.x + r.w))];
      return g.axis === "x"
        ? <line key={k} data-guide="align" x1={X(g.at)} x2={X(g.at)} y1={Y(hi) - 10} y2={Y(lo) + 10} strokeDasharray="4 3" />
        : <line key={k} data-guide="align" x1={X(lo) - 10} x2={X(hi) + 10} y1={Y(g.at)} y2={Y(g.at)} strokeDasharray="4 3" />;
    }
    if (g.kind === "same") {
      g.ids.filter((id) => !shows(id)).forEach((id) => unseen.add(id));
      const others = g.ids.map((id) => rects.find((r) => r.id === id)).filter((r): r is GuideRect => !!r && shows(r.id));
      return <g key={k} data-guide="same">{[...(now ? [now] : []), ...others].map((r, i) => sizeMark(r, g.axis, `${i}`))}</g>;
    }
    // Equal gaps between wall units: only where they are all drawn.
    if (drawn) return null;
    return (
      <g key={k} data-guide="spacing">
        {g.spans.map((sp, i) => (
          <g key={i}>
            <line x1={X(sp.a)} x2={X(sp.b)} y1={Y(sp.z)} y2={Y(sp.z)} />
            <text x={(X(sp.a) + X(sp.b)) / 2} y={Y(sp.z) - 4} textAnchor="middle" stroke="none" className="fill-highlight">=</text>
          </g>
        ))}
      </g>
    );
  };
  const lines = snapped.guides.map(guide);
  // The live size, beside the grip, outside the piece; inside it when the drawing has no room left on that side.
  const out = m.axis === "x" && (m.sign > 0 ? X(snapped.at) + 140 > width : X(snapped.at) < 140) ? -1 : 1;
  const [lx, ly] = m.axis === "x"
    ? [X(snapped.at) + (m.sign > 0 ? 10 : -10) * out, (Y(grip.span[0]) + Y(grip.span[1])) / 2]
    : [(X(grip.span[0]) + X(grip.span[1])) / 2, Y(snapped.at) < 24 ? Y(snapped.at) + 20 : Y(snapped.at) - 10];
  const anchor = m.axis === "x" ? ((m.sign > 0) === (out > 0) ? "start" : "end") : "middle";
  const names = [...unseen].map(label).join(", ");
  return (
    <g pointerEvents="none" className="stroke-highlight" strokeWidth={1}>
      {lines}
      <text data-live x={lx} y={ly} textAnchor={anchor} stroke="var(--card)" strokeWidth={4} paintOrder="stroke" className="fill-highlight text-xs font-medium tabular-nums">
        {`${fig(snapped.size)} mm`}{note ? ` · ${note}` : ""}{names ? ` · = ${names}` : ""}
      </text>
    </g>
  );
}
