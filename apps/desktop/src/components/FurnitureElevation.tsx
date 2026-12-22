import { isLitCabinet } from "../lib/editor/selection";
import { cn } from "../lib/utils";
import type { Board, ResolvedCabinet } from "@timbr/engine";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { elevationGeometry, unitRuns, type ElevationRect } from "../lib/elevation-geometry";
import { heldKeys, KEYMAP, useShortcuts } from "../lib/shortcuts";
import type { FlatFillOf } from "../lib/textures/flat";
import { positions } from "../lib/thumbnail";
import { useGrainFills } from "./GrainFill";
import { guidesAt, snapEdge, type Guide, type GuideRect, type SnappedEdge } from "../lib/editor/guides";
import type { Grip } from "../lib/editor/whole-grips";

/** Resizing by the grips of the selected cabinet or piece (lib/editor/whole-grips.ts), with guides (lib/editor/guides.ts). */
export interface WholeResize {
  grips: Grip[];
  /** The drawing's rectangles at the start of a drag, which the guides compare with. */
  rects: GuideRect[];
  /** What moves along with the grip's edge (measured once, when it is taken): never snapped to. */
  carried: (g: Grip) => ReadonlySet<string>;
  /** The grip's accessible name. */
  name: (g: Grip) => string;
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

/** Where the drawing stands: its scale (px per mm), its origin (px) and the mm at its left and top edges. */
interface Frame { s: number; ox: number; oy: number; left: number; top: number }

const MARGINS = { left: 52, right: 18, top: 24, bottom: 64 };
/** With room around for the "+" buttons that add a cabinet, outside the dimensions. */
const ROOMY = { left: 92, right: 44, top: 48, bottom: 104 };

/**
 * Front elevation of the whole furniture: every cabinet where the layout puts it (side by side and touching, wall units
 * and units standing on others at their height), with fillers, fascias and worktops, in the line technique of
 * `Elevation`. Dimensions: the floor units' widths, the overall width and the overall height. Read only; with
 * `highlight`, the pieces it names light up, and `onHoverSource` gives the front or cabinet under the pointer.
 */
export function FurnitureElevation({ cabinets, doorGap, boards, highlight, onHoverSource, onHoverCabinet, litCabinet, onPick, fronts = true, clashing, move, fillOf = null, roomy = false, resize = null }: {
  cabinets: ResolvedCabinet[];
  doorGap: number;
  boards: Board[];
  highlight?: (source: string) => boolean;
  onHoverSource?: (source: string | null) => void;
  /** A click on a front, a piece or a cabinet, with its source path (a cabinet's is its id). */
  onPick?: (source: string) => void;
  /** The cabinet under the pointer (it is outlined), or null. */
  onHoverCabinet?: (cabinetId: string | null) => void;
  /** A cabinet pointed at elsewhere (the cabinet list), drawn as if it were under the pointer. */
  litCabinet?: string | ReadonlySet<string> | null;
  /** False draws the carcasses and interiors without their fronts (Design's Interior tab). */
  fronts?: boolean;
  /** Cabinets in the same place as another one: outlined as a mistake. */
  clashing?: ReadonlySet<string>;
  /** Dragging a cabinet along the wall: which ones can be, its left side wanted (mm) with the snap distance, and the end (false: put back). */
  move?: { can: (cabinetId: string) => boolean; to: (cabinetId: string, x: number, snap: number) => void; end: (keep: boolean) => void };
  /** The textures and grain of the pieces, when they are shown. */
  fillOf?: FlatFillOf | null;
  /** Room around the drawing for the "+" buttons (`data-plus-left`, `data-plus-below`: where they go past the dimensions, px). */
  roomy?: boolean;
  /** Grips on the edges of the selected cabinet or piece. */
  resize?: WholeResize | null;
}) {
  const { t, intl } = useI18n();
  const fig = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [over, setOver] = useState<string | null>(null);
  const moving = useRef<(() => void) | null>(null);
  useEffect(() => () => moving.current?.(), []);
  // Escape puts the cabinet back, above the editor's own Escape.
  const [dragging, setDragging] = useState(false);
  useShortcuts("tool", dragging ? [{ id: "cancelDrag", keys: KEYMAP.tool.cancelDrag, label: t.keys.a.cancelDrag, group: "edit", run: () => moving.current?.() }, ...heldKeys(t)] : null);
  const latestMove = useRef(move);
  latestMove.current = move;
  const latestResize = useRef(resize);
  latestResize.current = resize;
  // A grip being dragged: the drawing keeps the frame of the drag's start (it would otherwise rescale under the pointer).
  const [held, setHeld] = useState<Held & { frame: Frame } | null>(null);
  // After a step by key, the guides of the new place for a moment.
  const [flash, setFlash] = useState<Held | null>(null);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(id);
  }, [flash]);

  const drawn = cabinets.filter((c) => c.width > 0 && c.height > 0);
  const at = positions(drawn, false);
  // Extents, in mm: fillers and worktops reach past the cabinets, fascias and worktops above them.
  const liveLeft = Math.min(...drawn.map((c, i) => at[i]!.x + Math.min(-c.fillers.left, c.worktop?.x ?? 0)));
  const right = Math.max(...drawn.map((c, i) => at[i]!.x + Math.max(c.width + c.fillers.right, c.worktop ? c.worktop.x + c.worktop.length : 0)));
  const liveTop = Math.max(...drawn.map((c, i) => at[i]!.z + Math.max(c.height + (c.fascia ?? 0), c.worktop ? c.worktop.z + c.worktop.thickness : 0)));
  const liveTotal = right - liveLeft;
  const M = roomy ? ROOMY : MARGINS;
  const liveS = Math.max(0, Math.min((size.w - M.left - M.right) / liveTotal, (size.h - M.top - M.bottom) / liveTop));
  const live: Frame = {
    s: liveS, left: liveLeft, top: liveTop,
    ox: M.left + Math.max(0, (size.w - M.left - M.right - liveTotal * liveS) / 2),
    oy: M.top + Math.max(0, (size.h - M.top - M.bottom - liveTop * liveS) / 2),
  };
  const { s, ox, oy, left, top } = held?.frame ?? live;
  const textures = useGrainFills({ scale: s, x: ox, y: oy });
  if (drawn.length === 0) return <div ref={box} className="absolute inset-0" />;
  const colorOf = (id: string | null) => boards.find((b) => b.id === id)?.color ?? "#d6d2c9";
  const lit = (source: string) => highlight?.(source) ?? false;
  // Pointer events throughout: the browser sends them before the mouse events, so a cabinet's `mouseleave` would come
  // after the `pointerenter` of the piece reached from it, and put that piece out.
  const hover = (source: string) => onHoverSource
    ? { onPointerEnter: () => onHoverSource(source), onPointerLeave: () => onHoverSource(null) }
    : {};

  // The scale of the drag's start stays for the whole drag; the click that ends it picks nothing.
  const startMove = (id: string, x0: number) => (e: React.PointerEvent) => {
    if (e.button !== 0 || moving.current || !latestMove.current?.can(id)) return;
    const from = e.clientX;
    const scale = s;
    const [lo, hi] = [left, right - (drawn.find((c) => c.id === id)?.width ?? 0)];
    let moved = false;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - from) < 4) return;
      if (!moved) setDragging(true);
      moved = true;
      latestMove.current?.to(id, Math.min(hi, Math.max(lo, x0 + (ev.clientX - from) / scale)), 8 / scale);
    };
    const stop = (keep: boolean) => {
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      moving.current = null;
      if (!moved) return;
      setDragging(false);
      latestMove.current?.end(keep);
      const swallow = (ev: MouseEvent) => ev.stopPropagation();
      window.addEventListener("click", swallow, { capture: true, once: true });
      // After Escape the button is still down: its click comes whenever it is let go.
      if (keep) setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      else window.addEventListener("pointerup", () => setTimeout(() => window.removeEventListener("click", swallow, true), 0), { once: true });
    };
    // Only the left button lets go: the mouse's back button (Escape) puts things back instead.
    const up = (ev: PointerEvent) => ev.button === 0 && stop(true);
    const cancel = () => stop(false);
    window.addEventListener("pointermove", go);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    moving.current = cancel;
  };
  // A grip dragged: its edge follows the pointer, snapped to the guides (Alt: not), in the frame of the drag's start.
  const startGrip = (grip: Grip) => (e: React.PointerEvent) => {
    if (e.button !== 0 || moving.current || !latestResize.current) return;
    e.stopPropagation();
    e.preventDefault();
    // Focused, its arrow keys go on from there; Escape cancels the drag wherever the focus was.
    (e.currentTarget as SVGGElement).focus({ preventScroll: true });
    const [fx, fy] = [e.clientX, e.clientY];
    const frame: Frame = { s, ox, oy, left, top };
    const rects = latestResize.current.rects;
    grip = { ...grip, edge: { ...grip.edge, carried: latestResize.current.carried(grip) } };
    let moved = false;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - fx, ev.clientY - fy) < 4) return;
      if (!moved) setDragging(true);
      moved = true;
      const raw = grip.edge.at + (grip.edge.axis === "x" ? ev.clientX - fx : fy - ev.clientY) / frame.s;
      const snapped = snapEdge(rects, grip.edge, raw, 8 / frame.s, ev.altKey);
      setHeld({ grip, snapped, frame, rects });
      latestResize.current?.to(grip, snapped.at);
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
      latestResize.current?.end(keep);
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
    const r = latestResize.current;
    if (!dir || !r) return;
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
    const edge = { ...m, carried: r.carried(grip) };
    setFlash({ grip: { ...grip, edge }, snapped: { at, size: Math.round((m.size + m.sign * (at - m.at)) * 10) / 10, guides: guidesAt(r.rects, edge, at) }, rects: r.rects });
    r.set(grip, at);
  };

  // The unit's pieces (plinth boards, fillers, fascias) belong to no cabinet: drawn once each, above the cabinets, they
  // light up and are picked on their own.
  const pieces: ReactNode[] = [];
  const units = drawn.map((c, i) => {
    const X = (x: number) => ox + (at[i]!.x + x - left) * s;
    const Y = (z: number) => oy + (top - at[i]!.z - z) * s;
    const pts = (points: Array<[number, number]>) => points.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ");
    const box = (key: string, x: number, z: number, w: number, h: number, props: React.SVGProps<SVGRectElement>) =>
      <rect key={key} x={X(x)} y={Y(z + h)} width={Math.max(0, w * s)} height={Math.max(0, h * s)} {...props} />;
    /** A lit piece keeps its highlight instead of its texture. */
    const flat = (r: ElevationRect) => (fillOf && !lit(r.source) ? fillOf(r.source, r.w, r.h) : null);
    const arrow = (f: ReturnType<FlatFillOf>, r: ElevationRect) => f && textures.arrow(f, { x: X(r.x), y: Y(r.z + r.h), w: r.w * s, h: r.h * s });
    const pieceClass = (r: ElevationRect) => (lit(r.source) ? "fill-primary-soft stroke-highlight" : flat(r) ? "stroke-drawing" : "fill-transparent stroke-drawing");
    const textured = (r: ElevationRect) => {
      const f = flat(r);
      return f ? textures.fill(f) : {};
    };
    const pick = (source: string) => onPick
      ? { onClick: (e: React.MouseEvent) => { e.stopPropagation(); onPick(source); }, className: "cursor-pointer" }
      : {};
    const piece = (r: ElevationRect) => (r.points
      ? <polygon key={r.source} data-source={r.source} points={pts(r.points)} {...textured(r)} className={cn(pieceClass(r), onPick && "cursor-pointer")} strokeWidth={1.2} onClick={pick(r.source).onClick} />
      : box(r.source + r.x + r.z, r.x, r.z, r.w, r.h, { ...{ "data-source": r.source }, ...textured(r), className: cn(pieceClass(r), onPick && "cursor-pointer"), strokeWidth: 1.2, onClick: pick(r.source).onClick }));
    const g = elevationGeometry(c, doorGap);
    const out: ReactNode[] = [...g.carcass.map(piece), ...g.inner.map(piece)];
    for (const r of unitRuns(c)) {
      const on = lit(r.source) || over === r.source;
      const enter = () => { setOver(r.source); onHoverSource?.(r.source); };
      const leave = () => { setOver(null); onHoverSource?.(null); };
      const f = on ? null : flat(r);
      pieces.push(box(r.source, r.x, r.z, r.w, r.h, {
        ...(f ? textures.fill(f) : {}),
        className: cn(on ? "fill-primary-soft stroke-highlight" : f ? "stroke-drawing" : "fill-card stroke-drawing", onPick && "cursor-pointer"), strokeWidth: on ? 2 : 1.2,
        ...{ "data-source": r.source }, onPointerEnter: enter, onPointerLeave: leave, ...(onPick ? { onClick: (e: React.MouseEvent) => { e.stopPropagation(); onPick(r.source); } } : {}),
      }));
      if (f) pieces.push(<g key={`${r.source}|grain`} pointerEvents="none">{arrow(f, r)}</g>);
    }
    for (const sh of g.shelves) {
      out.push(<line key={sh.source} x1={X(sh.x1)} x2={X(sh.x2)} y1={Y(sh.z)} y2={Y(sh.z)} className="stroke-dimension"
        strokeWidth={sh.kind === "rail" ? 2.4 : 1.2} strokeDasharray={sh.kind === "rail" ? undefined : sh.kind === "glass" ? "2 3" : "5 3"} strokeLinecap="round" />);
    }
    for (const k of g.cutouts) {
      out.push(k.shape === "round"
        ? <circle key={k.source} cx={X(k.x + k.w / 2)} cy={Y(k.z + k.h / 2)} r={Math.max(1, (k.w / 2) * s)} className="fill-transparent stroke-dimension" strokeWidth={1.2} />
        : box(k.source, k.x, k.z, k.w, k.h, { className: "fill-transparent stroke-dimension", strokeWidth: 1.2 }));
    }
    for (const f of fronts ? g.fronts : []) {
      const on = lit(f.source);
      const stroke = on ? "stroke-highlight" : "stroke-drawing";
      // Glass stays see-through. A lit front keeps its texture under the highlight's wash.
      const flatFront = f.glass ? null : fillOf?.(f.source, f.w, f.h) ?? null;
      const fill = flatFront ? textures.fill(flatFront) : { fill: colorOf(f.boardId), fillOpacity: f.glass ? 0.45 : 1 };
      out.push(
        <g key={f.source} data-source={f.source} {...hover(f.source)} {...pick(f.source)}>
          {f.points
            ? <polygon points={pts(f.points)} {...fill} className={stroke} strokeWidth={on ? 2.4 : 1.2} />
            : box("r", f.x, f.z, f.w, f.h, { ...fill, className: stroke, strokeWidth: on ? 2.4 : 1.2 })}
          {arrow(flatFront, f)}
          {on && (f.points
            ? <polygon points={pts(f.points)} className="fill-primary-soft" fillOpacity={0.7} pointerEvents="none" />
            : box("h", f.x, f.z, f.w, f.h, { className: "fill-primary-soft", fillOpacity: 0.7, pointerEvents: "none" }))}
          {f.handle && <line x1={X(f.handle.x1)} x2={X(f.handle.x2)} y1={Y(f.handle.z1)} y2={Y(f.handle.z2)} className="stroke-drawing" strokeWidth={2.4} strokeLinecap="round" />}
        </g>,
      );
    }
    // The whole cabinet, under its pieces: clicking an empty spot of it picks the cabinet. The one pointed at is outlined.
    const whole = lit(c.id);
    const listed = isLitCabinet(litCabinet, c.id);
    const pointed = listed || (!!onHoverCabinet && over === c.id && !whole);
    const enter = () => { setOver(c.id); onHoverCabinet?.(c.id); onHoverSource?.(c.id); };
    const leave = () => { setOver(null); onHoverCabinet?.(null); onHoverSource?.(null); };
    return (
      <g key={c.id} {...pick(c.id)} onPointerDown={move?.can(c.id) ? startMove(c.id, at[i]!.x) : undefined} onPointerEnter={enter} onPointerLeave={leave}>
        {onPick && box("hit", 0, 0, c.width, c.height, { className: "fill-transparent", pointerEvents: "all", ...{ "data-cabinet": c.id } })}
        {out}
        {pointed && box("over", -3, -3, c.width + 6, c.height + 6, { className: "fill-primary-soft stroke-highlight", fillOpacity: listed ? 0.75 : 0.35, strokeWidth: listed ? 3 : 1.5, pointerEvents: "none", ...{ "data-pointed": c.id } })}
        {/* Pointed at from the notice, the highlight takes the place of the dashes. */}
        {clashing?.has(c.id) && !listed && box("clash", 1, 1, c.width - 2, c.height - 2, { className: "fill-none stroke-warn-foreground", strokeWidth: 2.5, strokeDasharray: "8 4", pointerEvents: "none", ...{ "data-clash": c.id } })}
        {whole && box("sel", -3, -3, c.width + 6, c.height + 6, { className: "fill-none stroke-highlight", strokeWidth: 2, strokeDasharray: "6 4", pointerEvents: "none" })}
      </g>
    );
  });

  // Floor units' widths in a chain, the overall width under it, the overall height on the left.
  const X0 = (x: number) => ox + (x - left) * s;
  const Y0 = (z: number) => oy + (top - z) * s;
  const floor = drawn.map((c, i) => ({ c, x: at[i]!.x })).filter(({ c }) => !(c.placement?.z ?? 0));
  const chainY = oy + top * s + 20;
  const totalY = chainY + 26;
  const dimX = ox - 26;
  const tick = (x: number, y: number, k: string) => <line key={k} x1={x} x2={x} y1={y - 4} y2={y + 4} />;

  return (
    <div ref={box} className="absolute inset-0">
      {s > 0 && (
        <svg width={size.w} height={size.h} data-plus-left={dimX - 34} data-plus-below={totalY + 36} role="img" aria-label={t.elevation.furniture(fig(liveTotal), fig(liveTop), drawn.length)} className="text-2xs" strokeLinejoin="round">
          {units}
          <g>{pieces}</g>
          {textures.defs()}
          {(held ?? flash) && <Guides held={(held ?? flash)!} X0={X0} Y0={Y0} fig={fig} note={resize?.note?.((held ?? flash)!.grip) ?? null} />}
          {resize && resize.grips.map((g) => {
            // While one is dragged it stands where the pointer took it.
            const m = g.edge;
            const at = held?.grip.id === g.id ? held.snapped.at : m.at;
            const size = held?.grip.id === g.id ? held.snapped.size : m.size;
            const x = m.axis === "x";
            const [a, b] = g.span;
            const len = Math.min(28, Math.max(10, (b - a) * s * 0.4));
            // Off the middle of the edge, where the "+" buttons that add a cabinet stand: high on a side, left on a top.
            const mid = x ? Y0(a + (b - a) * 0.72) : X0(a + (b - a) * 0.28);
            const [gx, gy, gw, gh] = x ? [X0(at) - 3, mid - len / 2, 6, len] : [mid - len / 2, Y0(at) - 3, len, 6];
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
          <g className="stroke-dimension" strokeWidth={1} pointerEvents="none">
            {floor.length > 1 && floor.map(({ c, x }) => (
              <g key={c.id}>
                <line x1={X0(x)} x2={X0(x + c.width)} y1={chainY} y2={chainY} />
                {tick(X0(x), chainY, "a")}{tick(X0(x + c.width), chainY, "b")}
              </g>
            ))}
            <line x1={X0(liveLeft)} x2={X0(right)} y1={totalY} y2={totalY} />
            {tick(X0(liveLeft), totalY, "l")}{tick(X0(right), totalY, "r")}
            <line x1={dimX} x2={dimX} y1={Y0(liveTop)} y2={oy + top * s} />
            <line x1={dimX - 5} x2={dimX + 5} y1={Y0(liveTop)} y2={Y0(liveTop)} />
            <line x1={dimX - 5} x2={dimX + 5} y1={oy + top * s} y2={oy + top * s} />
          </g>
          <g className="fill-muted-foreground" pointerEvents="none">
            {floor.length > 1 && floor.map(({ c, x }) => <text key={c.id} x={(X0(x) + X0(x + c.width)) / 2} y={chainY - 5} textAnchor="middle">{fig(c.width)}</text>)}
            <text x={(X0(liveLeft) + X0(right)) / 2} y={totalY + 15} textAnchor="middle">{fig(liveTotal)}</text>
            <text x={dimX - 8} y={(Y0(liveTop) + oy + top * s) / 2} textAnchor="middle" transform={`rotate(-90 ${dimX - 8} ${(Y0(liveTop) + oy + top * s) / 2})`}>{fig(liveTop)}</text>
          </g>
        </svg>
      )}
    </div>
  );
}

/**
 * What a drag lines up with: aligned edges (a dashed line across the pieces), equal sizes ("=" on each), equal gaps
 * between wall units ("=" in each gap), and the size being dragged next to its grip.
 */
function Guides({ held, X0, Y0, fig, note }: {
  held: Held;
  X0: (x: number) => number;
  Y0: (z: number) => number;
  fig: (v: number) => string;
  note: string | null;
}) {
  const { grip, snapped, rects } = held;
  const m = grip.edge;
  const self = rects.find((r) => r.id === m.id);
  // The dragged rectangle as it is now.
  const now = self && (m.axis === "x"
    ? (m.at === self.x ? { ...self, x: snapped.at, w: self.x + self.w - snapped.at } : { ...self, w: snapped.at - self.x })
    : (m.at === self.z ? { ...self, z: snapped.at, h: self.z + self.h - snapped.at } : { ...self, h: snapped.at - self.z }));
  const sizeMark = (r: GuideRect, axis: "x" | "z", key: string) => axis === "x"
    ? <g key={key}><line x1={X0(r.x)} x2={X0(r.x + r.w)} y1={Y0(r.z + r.h) - 7} y2={Y0(r.z + r.h) - 7} /><text x={(X0(r.x) + X0(r.x + r.w)) / 2} y={Y0(r.z + r.h) - 10} textAnchor="middle" stroke="none" className="fill-highlight">=</text></g>
    : <g key={key}><line x1={X0(r.x) - 7} x2={X0(r.x) - 7} y1={Y0(r.z)} y2={Y0(r.z + r.h)} /><text x={X0(r.x) - 10} y={(Y0(r.z) + Y0(r.z + r.h)) / 2 + 3} textAnchor="end" stroke="none" className="fill-highlight">=</text></g>;
  const guide = (g: Guide, k: number) => {
    if (g.kind === "align") {
      return g.axis === "x"
        ? <line key={k} data-guide="align" x1={X0(g.at)} x2={X0(g.at)} y1={Y0(g.to) - 10} y2={Y0(g.from) + 10} strokeDasharray="4 3" />
        : <line key={k} data-guide="align" x1={X0(g.from) - 10} x2={X0(g.to) + 10} y1={Y0(g.at)} y2={Y0(g.at)} strokeDasharray="4 3" />;
    }
    if (g.kind === "same") {
      const others = g.ids.map((id) => rects.find((r) => r.id === id)).filter((r): r is GuideRect => !!r);
      return <g key={k} data-guide="same">{[...(now ? [now] : []), ...others].map((r, i) => sizeMark(r, g.axis, `${i}`))}</g>;
    }
    return (
      <g key={k} data-guide="spacing">
        {g.spans.map((sp, i) => (
          <g key={i}>
            <line x1={X0(sp.a)} x2={X0(sp.b)} y1={Y0(sp.z)} y2={Y0(sp.z)} />
            <text x={(X0(sp.a) + X0(sp.b)) / 2} y={Y0(sp.z) - 4} textAnchor="middle" stroke="none" className="fill-highlight">=</text>
          </g>
        ))}
      </g>
    );
  };
  // The live size, beside the grip, outside the piece.
  const [lx, ly] = m.axis === "x"
    ? [X0(snapped.at) + (m.sign > 0 ? 10 : -10), (Y0(grip.span[0]) + Y0(grip.span[1])) / 2]
    : [(X0(grip.span[0]) + X0(grip.span[1])) / 2, Y0(snapped.at) - 10];
  const anchor = m.axis === "x" ? (m.sign > 0 ? "start" : "end") : "middle";
  return (
    <g pointerEvents="none" className="stroke-highlight" strokeWidth={1}>
      {snapped.guides.map(guide)}
      <text data-live x={lx} y={ly} textAnchor={anchor} stroke="var(--card)" strokeWidth={4} paintOrder="stroke" className="fill-highlight text-xs font-medium tabular-nums">
        {`${fig(snapped.size)} mm`}{note ? ` · ${note}` : ""}
      </text>
    </g>
  );
}
