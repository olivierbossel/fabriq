import { cornerBlocked, VIEW_CORNERS, type AnyCorner, type CornerView, type ResolvedCabinet } from "@timbr/engine";
import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { cornerGrips, cornerPlace, cornerSnaps, dragRadius, gripPoint, stepRadius, viewBox, withCornerRadius, type CornerGrip } from "../lib/editor/corner-grips";
import { heldKeys, KEYMAP, useShortcuts } from "../lib/shortcuts";
import { cn } from "../lib/utils";
import { useEditor } from "./editor/context";

/** How close to its corner a dot may stand, px: it stays clear of the corner's own lines. */
const LEAST_PX = 12;

/**
 * The corner handles of the selected cabinet (lib/editor/corner-grips.ts), as in Figma: a dot inside each corner that
 * can be round, dragged along the diagonal to set its radius (Alt: the corner across too), with the radius shown live;
 * arrows step it by 5 mm (Shift: 50), Escape cancels a drag. One undo step per drag or key.
 */
export function CornerGrips({ cabinet: c, view = "front", linked = false, X, Y, s }: {
  cabinet: ResolvedCabinet;
  /** The view drawn: its four corners get a dot. */
  view?: CornerView;
  /** Every corner of the view takes the radius of the one dragged ("Same radius for all corners"). */
  linked?: boolean;
  /** Mm in the drawing of the view (see corner-grips.ts) on the screen. */
  X: (x: number) => number;
  Y: (z: number) => number;
  /** Px per mm. */
  s: number;
}) {
  const api = useEditor();
  const { t, intl } = useI18n();
  const C = t.corners;
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);
  const grips = useMemo(() => cornerGrips(api.design, c, api.profile, view), [api.design, c, api.profile, view]);
  // In a drawing very low or narrow, the dots of two corners stay apart.
  const box = viewBox(c, view);
  const least = Math.min(LEAST_PX / s, Math.min(box.x1 - box.x0, box.z1 - box.z0) / 3);
  const [held, setHeld] = useState<{ corner: CornerGrip["corner"]; radius: number } | null>(null);
  const moving = useRef<(() => void) | null>(null);
  useEffect(() => () => moving.current?.(), []);
  useShortcuts("tool", held ? [{ id: "cancelDrag", keys: KEYMAP.tool.cancelDrag, label: t.keys.a.cancelDrag, group: "edit", run: () => moving.current?.() }, ...heldKeys(t)] : null);
  const latest = useRef(api);
  latest.current = api;

  const rounded = (base: typeof api.design, corner: AnyCorner, radius: number, both = false) =>
    linked ? grips.reduce((d, g) => withCornerRadius(d, c.id, g.corner, radius, api.profile), base) : withCornerRadius(base, c.id, corner, radius, api.profile, both);

  const start = (g: CornerGrip) => (e: React.PointerEvent) => {
    if (e.button !== 0 || moving.current) return;
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as SVGGElement).focus({ preventScroll: true });
    const [fx, fy] = [e.clientX, e.clientY];
    const scale = s;
    const base = latest.current.design;
    const snaps = cornerSnaps(grips, g);
    let moved = false;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - fx, ev.clientY - fy) < 3) return;
      if (!moved) latest.current.dragging.current = true;
      moved = true;
      const radius = dragRadius(g, g.radius, (ev.clientX - fx) / scale, (fy - ev.clientY) / scale, snaps, 8 / scale);
      setHeld({ corner: g.corner, radius });
      latest.current.preview(rounded(base, g.corner, radius, ev.altKey));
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
      setHeld(null);
      if (!moved) return;
      latest.current.dragging.current = false;
      if (keep) latest.current.commit();
      else latest.current.preview(null);
      // The click that ends a drag selects nothing.
      const swallow = (ev: MouseEvent) => ev.stopPropagation();
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 0);
    };
    const up = (ev: PointerEvent) => ev.button === 0 && stop(true);
    const cancel = () => stop(false);
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
    moving.current = cancel;
  };

  const key = (g: CornerGrip) => (e: React.KeyboardEvent) => {
    const dir = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as const)[e.key as "ArrowUp"];
    if (!dir || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    const radius = stepRadius(g, dir, e.shiftKey);
    if (radius === g.radius) return;
    api.apply(rounded(api.design, g.corner, radius));
  };

  // The corners that cannot be round: a faded dot, its reason in a tooltip (from the front, an overhanging or missing top shows none).
  const method = api.profile.construction.corners.method;
  const blocked = VIEW_CORNERS[view].filter((k) => !grips.some((g) => g.corner === k)).flatMap((k) => {
    const why = cornerBlocked(c, k, method);
    return why && (view !== "front" || (why !== "overhang" && why !== "no_top")) ? [{ corner: k, why }] : [];
  });

  return (
    <g data-corner-grips="">
      {blocked.map(({ corner, why }) => {
        const p = gripPoint(cornerPlace(c, corner), 0, least);
        const [cx, cy] = [X(p.x), Y(p.z)];
        const reason = C.blocked[why] ?? why;
        return (
          <g key={corner} role="img" aria-label={`${C.handle(C.names[corner])}: ${reason}`} data-tip={reason} data-corner-blocked={corner}>
            {/* Only the dot answers the pointer: a wider target would take the clicks meant for the boards around it. */}
            <circle cx={cx} cy={cy} r={3.5} className="fill-transparent stroke-dimension" pointerEvents="all" strokeWidth={1.2} strokeDasharray="2 2" />
          </g>
        );
      })}
      {grips.map((g) => {
        const radius = held?.corner === g.corner ? held.radius : g.radius;
        const p = gripPoint(g, radius, least);
        const [cx, cy] = [X(p.x), Y(p.z)];
        const name = C.handle(C.names[g.corner]);
        return (
          <g key={g.corner} role="slider" tabIndex={0} aria-label={name} data-corner={g.corner}
            aria-valuenow={radius} aria-valuemin={0} aria-valuemax={g.max} aria-valuetext={radius > 0 ? `R ${fig(radius)} mm` : C.summary(0)}
            className={cn("group outline-none", g.inward.x === g.inward.z ? "cursor-nesw-resize" : "cursor-nwse-resize")}
            onPointerDown={start(g)} onKeyDown={key(g)} onClick={(e) => e.stopPropagation()}>
            <circle cx={cx} cy={cy} r={10} className="fill-transparent" pointerEvents="all" />
            <circle cx={cx} cy={cy} r={4.5} className="fill-card stroke-highlight group-hover:fill-primary-soft group-focus-visible:fill-highlight" strokeWidth={1.5} />
            {held?.corner === g.corner && (
              <text x={cx + 12 * g.inward.x} y={cy - 12 * g.inward.z} textAnchor={g.inward.x > 0 ? "start" : "end"} dominantBaseline="middle"
                className="fill-foreground text-xs font-medium tabular-nums" pointerEvents="none">
                {radius > 0 ? `R ${fig(radius)}` : "R 0"}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
