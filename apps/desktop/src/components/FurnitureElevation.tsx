import { isLitCabinet } from "../lib/editor/selection";
import { cn } from "../lib/utils";
import { cabinetOutline, hasCorners, type Board, type ResolvedCabinet, type Snap } from "@timbr/engine";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { elevationGeometry, unitRuns, type ElevationRect } from "../lib/elevation-geometry";
import { heldKeys, KEYMAP, useShortcuts } from "../lib/shortcuts";
import type { FlatFillOf } from "../lib/textures/flat";
import { positions } from "../lib/thumbnail";
import { useGrainFills } from "./GrainFill";
import { CornerGrips } from "./CornerGrips";
import { GripLayer, type WholeResize } from "./GripLayer";
import { moveKey, type CaseMove } from "./three/CaseMover";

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
export function FurnitureElevation({ cabinets, doorGap, boards, highlight, onHoverSource, onHoverCabinet, litCabinet, onPick, fronts = true, clashing, move, fillOf = null, roomy = false, resize = null, caseMove = null, corners = null }: {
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
  /** The cabinet whose corner handles are shown (in the editor, with the cabinet selected). */
  corners?: string | null;
  /** Any cabinet dragged with ⌘ (Ctrl) held: along the row, and up or down off the floor; snapped, stopped by the others. */
  caseMove?: CaseMove | null;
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
  const latestCase = useRef(caseMove);
  latestCase.current = caseMove;
  const [caseSnaps, setCaseSnaps] = useState<Snap[] | null>(null);
  // A grip being held: the drawing keeps the frame of the drag's start (it would otherwise rescale under the pointer).
  const [frozen, setFrozen] = useState<Frame | null>(null);
  const liveFrame = useRef<Frame | null>(null);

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
  liveFrame.current = live;
  const { s, ox, oy, left, top } = frozen ?? live;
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
  // A cabinet moved with the move key, in the frame of the drag's start: what it lines up with is drawn.
  const startCase = (id: string) => (e: React.PointerEvent) => {
    const m = latestCase.current;
    if (!m || moving.current || !m.can(id)) return;
    e.stopPropagation();
    const from = [e.clientX, e.clientY] as const;
    const scale = s;
    const axes = m.axes(id).filter((a) => a !== "y");
    setFrozen(liveFrame.current);
    let moved = false;
    const go = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) < 4) return;
      if (!moved) setDragging(true);
      moved = true;
      const by = { x: (ev.clientX - from[0]) / scale, z: -(ev.clientY - from[1]) / scale };
      const snaps = latestCase.current?.to(id, Object.fromEntries(axes.map((a) => [a, Math.round(by[a as "x" | "z"] * 10) / 10])), 8 / scale, ev.altKey) ?? [];
      setCaseSnaps(snaps.filter((g) => g.axis !== "y"));
    };
    const stop = (keep: boolean) => {
      window.removeEventListener("pointermove", go);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key, true);
      moving.current = null;
      setFrozen(null);
      setCaseSnaps(null);
      if (!moved) return;
      setDragging(false);
      latestCase.current?.end(keep);
      const swallow = (ev: MouseEvent) => ev.stopPropagation();
      window.addEventListener("click", swallow, { capture: true, once: true });
      if (keep) setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      else window.addEventListener("pointerup", () => setTimeout(() => window.removeEventListener("click", swallow, true), 0), { once: true });
    };
    const up = (ev: PointerEvent) => ev.button === 0 && stop(true);
    const cancel = () => stop(false);
    // The move key is still held: Escape comes with it, and still puts the case back.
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
    moving.current = cancel;
  };
  const press = (id: string, x0: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (latestCase.current && moveKey(e)) return startCase(id)(e);
    if (move?.can(id)) startMove(id, x0)(e);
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
    // The feet behind the plinth front, seen through it.
    for (const f of g.feet) {
      pieces.push(box(`${c.id}/foot@${f.x}`, f.x, 0, f.w, f.h, { className: "fill-transparent stroke-dimension", strokeDasharray: "4 3", strokeWidth: 1, pointerEvents: "none", ...{ "data-foot": "" } }));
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
    // The cabinet's outline, grown by `grow` mm: a rectangle, or with its rounded corners round (engine: cabinetOutline).
    const outline = (key: string, grow: number, props: React.SVGProps<SVGRectElement> & React.SVGProps<SVGPolygonElement>) => (hasCorners(c)
      ? <polygon key={key} points={pts(cabinetOutline(c, grow))} {...props} />
      : box(key, -grow, -grow, c.width + 2 * grow, c.height + 2 * grow, props));
    // The whole cabinet, under its pieces: clicking an empty spot of it picks the cabinet. The one pointed at is outlined.
    const whole = lit(c.id);
    const listed = isLitCabinet(litCabinet, c.id);
    const pointed = listed || (!!onHoverCabinet && over === c.id && !whole);
    const enter = () => { setOver(c.id); onHoverCabinet?.(c.id); onHoverSource?.(c.id); };
    const leave = () => { setOver(null); onHoverCabinet?.(null); onHoverSource?.(null); };
    return (
      <g key={c.id} {...pick(c.id)} onPointerDown={move?.can(c.id) || caseMove ? press(c.id, at[i]!.x) : undefined} onPointerEnter={enter} onPointerLeave={leave}>
        {onPick && outline("hit", 0, { className: "fill-transparent", pointerEvents: "all", ...{ "data-cabinet": c.id } })}
        {out}
        {pointed && outline("over", 3, { className: "fill-primary-soft stroke-highlight", fillOpacity: listed ? 0.75 : 0.35, strokeWidth: listed ? 3 : 1.5, pointerEvents: "none", ...{ "data-pointed": c.id } })}
        {/* Pointed at from the notice, the highlight takes the place of the dashes. */}
        {clashing?.has(c.id) && !listed && outline("clash", -1, { className: "fill-none stroke-warn-foreground", strokeWidth: 2.5, strokeDasharray: "8 4", pointerEvents: "none", ...{ "data-clash": c.id } })}
        {whole && outline("sel", 3, { className: "fill-none stroke-highlight", strokeWidth: 2, strokeDasharray: "6 4", pointerEvents: "none" })}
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
          {caseSnaps && caseSnaps.length > 0 && (
            <g pointerEvents="none" className="stroke-highlight" strokeWidth={1}>
              {caseSnaps.map((g, k) => (g.axis === "x"
                ? <line key={k} data-guide={g.kind} x1={X0(g.at)} x2={X0(g.at)} y1={Y0(top) - 10} y2={Y0(0) + 10} strokeDasharray={g.kind === "touch" ? undefined : "4 3"} />
                : <line key={k} data-guide={g.kind} x1={X0(left) - 10} x2={X0(right) + 10} y1={Y0(g.at)} y2={Y0(g.at)} strokeDasharray="4 3" />))}
            </g>
          )}
          {/* While a case is moved, its grips (drawn where it was) wait for it to be let go. */}
          {corners && !dragging && (() => {
            const i = drawn.findIndex((c) => c.id === corners);
            const c = drawn[i];
            if (!c || c.placement?.rotation) return null;
            return <CornerGrips cabinet={c} X={(x) => X0(at[i]!.x + x)} Y={(z) => Y0(at[i]!.z + z)} s={s} />;
          })()}
          {resize && !dragging && <GripLayer resize={resize} X={X0} Y={Y0} s={s} width={size.w} onHold={(on) => setFrozen(on ? liveFrame.current : null)} />}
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

