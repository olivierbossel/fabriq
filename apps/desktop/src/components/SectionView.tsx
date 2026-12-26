import type { Board, Snap } from "@timbr/engine";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { isLitCabinet } from "../lib/editor/selection";
import { depthsDiffer, extent, type SectionCabinet, type SectionDim, type SectionGeometry, type SectionShape } from "../lib/section-geometry";
import { heldKeys, KEYMAP, useShortcuts } from "../lib/shortcuts";
import type { FlatFillOf } from "../lib/textures/flat";
import { cn } from "../lib/utils";
import { useGrainFills } from "./GrainFill";
import { GripLayer, type WholeResize } from "./GripLayer";
import { pointerDrag } from "./pointer-drag";
import { moveKey, type CaseMove } from "./three/CaseMover";
import type { DepthMove } from "./three/DepthGrip";

/** The drawing's place: px per mm, and where (u0, v1) is in px. */
interface Frame { s: number; ox: number; oy: number; u0: number; v1: number }

const M = { left: 52, right: 40, top: 26, bottom: 30 };
/** Between two rows of dimensions, px. */
const ROW = 24;
const SNAP_PX = 8;

/**
 * The furniture from the side (a section) or from above, in the line technique of `FurnitureElevation`: what the section
 * cuts is filled, what is behind it in thin lines, what is under or over the rest dashed. With `resize`, `depthMove` and
 * `caseMove` the selected cabinet or piece is changed in depth by dragging.
 */
export function SectionView({ geometry: g, boards, nameOf, highlight, litCabinet, onHoverSource, onHoverCabinet, onPick, clashing, fillOf = null, resize = null, depthMove = null, caseMove = null }: {
  geometry: SectionGeometry;
  boards: readonly Board[];
  /** A cabinet's name, written on the view from above. */
  nameOf: (cabinetId: string) => string;
  highlight?: ((source: string) => boolean) | undefined;
  litCabinet?: string | ReadonlySet<string> | null | undefined;
  onHoverSource?: ((source: string | null) => void) | undefined;
  onHoverCabinet?: ((cabinetId: string | null) => void) | undefined;
  /** A click on a piece or a cabinet (its source is its id). */
  onPick?: ((source: string) => void) | undefined;
  clashing?: ReadonlySet<string> | undefined;
  fillOf?: FlatFillOf | null;
  /** Grips on the front and back edges of the selected cabinet (lib/editor/depth-edges.ts). */
  resize?: WholeResize | null;
  /** The selected cabinet or piece of the unit, slid in depth by its handle. */
  depthMove?: DepthMove | null;
  /** Any cabinet dragged with ⌘ (Ctrl) held. */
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
  // A drag keeps the frame it started in: the drawing would otherwise rescale under the pointer.
  const [frozen, setFrozen] = useState<Frame | null>(null);
  const [dragging, setDragging] = useState(false);
  const [snaps, setSnaps] = useState<Snap[]>([]);
  const moving = useRef<(() => void) | null>(null);
  useEffect(() => () => moving.current?.(), []);
  useShortcuts("tool", dragging ? [{ id: "cancelDrag", keys: KEYMAP.tool.cancelDrag, label: t.keys.a.cancelDrag, group: "edit", run: () => moving.current?.() }, ...heldKeys(t)] : null);
  const latest = useRef({ caseMove, depthMove });
  latest.current = { caseMove, depthMove };

  const side = g.view === "side";
  const rows = (s: SectionDim["side"]) => Math.max(0, ...g.dims.filter((d) => d.side === s).map((d) => d.row + 1));
  const [mt, mb] = [M.top + rows("top") * ROW, M.bottom + rows("bottom") * ROW];
  const [w, h] = [g.bounds.u1 - g.bounds.u0, g.bounds.v1 - g.bounds.v0];
  const fit = Math.max(0, Math.min((size.w - M.left - M.right) / w, (size.h - mt - mb) / h));
  const live: Frame = {
    s: fit, u0: g.bounds.u0, v1: g.bounds.v1,
    ox: M.left + Math.max(0, (size.w - M.left - M.right - w * fit) / 2),
    oy: mt + Math.max(0, (size.h - mt - mb - h * fit) / 2),
  };
  const { s, ox, oy, u0, v1 } = frozen ?? live;
  const X = (u: number) => ox + (u - u0) * s;
  const Y = (v: number) => oy + (v1 - v) * s;
  const textures = useGrainFills({ scale: s, x: ox, y: oy });
  const lit = (source: string) => highlight?.(source) ?? false;
  const colorOf = (id: string | null) => boards.find((b) => b.id === id);

  const startDrag = (e: React.PointerEvent, move: (dx: number, dy: number, ev: PointerEvent) => void, end: (keep: boolean) => void) => {
    e.stopPropagation();
    const frame = live;
    moving.current = pointerDrag(e, {
      start: () => { setFrozen(frame); setDragging(true); },
      move,
      end: (keep, moved) => {
        moving.current = null;
        setFrozen(null);
        setDragging(false);
        setSnaps([]);
        if (moved) end(keep);
      },
    });
  };
  /** The cabinet moved with the move key, along the axes the view shows. */
  const pressCase = (id: string) => (e: React.PointerEvent) => {
    const m = latest.current.caseMove;
    if (e.button !== 0 || !m || !moveKey(e) || moving.current || !m.can(id)) return;
    const axes = m.axes(id).filter((a) => (side ? a !== "x" : a !== "z"));
    if (!axes.length) return;
    const tenth = (v: number) => Math.round(v * 10) / 10;
    startDrag(e, (dx, dy, ev) => {
      const by = side ? { y: tenth(dx / s), z: tenth(-dy / s) } : { x: tenth(dx / s), y: tenth(-dy / s) };
      const found = latest.current.caseMove?.to(id, Object.fromEntries(axes.map((a) => [a, by[a as keyof typeof by]])), SNAP_PX / s, ev.altKey) ?? [];
      setSnaps(found.filter((n) => (axes as readonly string[]).includes(n.axis)));
    }, (keep) => latest.current.caseMove?.end(keep));
  };

  const hoverOf = (source: string, cabinetId: string | null) => ({
    onPointerEnter: () => { setOver(source); onHoverSource?.(source); onHoverCabinet?.(cabinetId); },
    onPointerLeave: () => { setOver(null); onHoverSource?.(null); onHoverCabinet?.(null); },
  });
  const pickOf = (source: string) => (onPick ? { onClick: (e: React.MouseEvent) => { e.stopPropagation(); onPick(source); } } : {});
  const path = (rings: ReadonlyArray<ReadonlyArray<[number, number]>>) => rings.map((r) => `M${r.map(([u, v]) => `${X(u)} ${Y(v)}`).join("L")}Z`).join("");

  /** What a click on a shape is about: the piece, or its cabinet when it is only the cabinet's inside seen behind the cut, or its top seen from above. */
  const targetOf = (p: SectionShape) => {
    if (p.source.startsWith("@unit/")) return p.source;
    // Where nothing is selected, pointing at a piece is about that piece.
    if (!onPick && p.kind !== "hidden" && p.role !== "foot") return p.source;
    if (p.kind === "hidden" || p.role === "foot" || (side && p.kind === "beyond") || (!side && p.role !== "worktop")) return p.cabinetId;
    return p.source;
  };
  const shape = (p: SectionShape, i: number): ReactNode => {
    if (p.kind === "hidden") return <path key={`h${p.source}`} d={path([p.points])} className="fill-none stroke-dimension" strokeWidth={1.2} strokeDasharray="6 4" pointerEvents="none" data-hidden={p.source} />;
    const target = targetOf(p);
    const on = lit(p.source) || (over === p.source && target === p.source && !!onHoverSource);
    const board = colorOf(p.boardId);
    const e = extent(p.points);
    const flat = !on && fillOf && p.kind === "beyond" && board?.kind !== "glass" ? fillOf(p.source, e.u1 - e.u0, e.v1 - e.v0) : null;
    const cut = p.kind === "cut";
    const fill = flat ? textures.fill(flat) : on ? {} : cut || !side ? { fill: board?.color ?? "#d6d2c9", fillOpacity: board?.kind === "glass" ? 0.45 : 1 } : {};
    const cls = cn(on ? "fill-primary-soft stroke-highlight" : cn(side && !cut && !flat && "fill-card", side && !cut ? "stroke-dimension" : "stroke-drawing"), onPick && "cursor-pointer");
    const props = {
      className: cls, ...fill, strokeWidth: on ? 2 : cut || !side ? 1.2 : 0.8, "data-kind": p.kind, "data-role": p.role,
      ...(target === p.source ? { "data-source": p.source } : { "data-plan": p.cabinetId }), ...hoverOf(target, p.cabinetId), ...pickOf(target),
    };
    return (
      <g key={i} onPointerDown={pressCase(p.cabinetId)}>
        {p.round ? <circle cx={X(p.round.u)} cy={Y(p.round.v)} r={Math.max(3, p.round.r * s)} {...props} />
          : <path d={path([p.points, ...(p.holes ?? [])])} fillRule="evenodd" {...props} />}
        {flat && textures.arrow(flat, { x: X(e.u0), y: Y(e.v1), w: (e.u1 - e.u0) * s, h: (e.v1 - e.v0) * s })}
      </g>
    );
  };
  const outline = (c: SectionCabinet, grow: number, props: React.SVGProps<SVGRectElement>) =>
    <rect x={X(c.u) - grow} y={Y(c.v + c.h) - grow} width={c.w * s + 2 * grow} height={c.h * s + 2 * grow} pointerEvents="none" {...props} />;

  /* From above, each cabinet has its name, and its depth when they differ: also the way to pick one under a worktop. */
  const deep = depthsDiffer(g);
  const label = (c: SectionCabinet) => {
    const name = nameOf(c.id);
    const room = c.w * s - 12;
    // The wall unit's name at the back, its base unit's in front.
    const shares = g.cabinets.some((o) => o.over && o.id !== c.id && o.u < c.u + c.w && c.u < o.u + o.w);
    const y = Y(c.v + c.h * (c.over ? 0.68 : shares ? 0.24 : 0.5));
    const chars = Math.floor(room / 6.2);
    const text = name.length <= chars ? name : chars > 6 ? `${name.slice(0, chars - 1)}…` : name.split(" · ")[0]!;
    const width = Math.min(Math.max(24, room), text.length * 6.6 + 12);
    return (
      <g key={c.id} role={onPick ? "button" : undefined} aria-label={onPick ? name : undefined} className={cn("text-2xs", onPick && "cursor-pointer")} data-plan={c.id} {...hoverOf(c.id, c.id)} {...pickOf(c.id)} onPointerDown={pressCase(c.id)}>
        <rect x={X(c.u + c.w / 2) - width / 2} y={y - (deep ? 15 : 9)} width={width} height={deep ? 30 : 18} rx={3} className="fill-card" fillOpacity={0.88} />
        <text x={X(c.u + c.w / 2)} y={y + (deep ? -2 : 4)} textAnchor="middle" className="fill-foreground">{text}</text>
        {deep && <text x={X(c.u + c.w / 2)} y={y + 11} textAnchor="middle" className="fill-muted-foreground tabular-nums">{`↕ ${fig(c.h)}`}</text>}
      </g>
    );
  };

  const dim = (d: SectionDim, i: number) => {
    const text = fig(Math.round((d.to - d.from) * 10) / 10);
    if (d.side === "left") {
      const x = X(g.bounds.u0) - 18 - d.row * ROW;
      const [a, b] = [Y(d.from), Y(d.to)];
      return (
        <g key={i} data-dim={d.what}>
          <path d={`M${x} ${a}V${b}M${x - 5} ${a}h10M${x - 5} ${b}h10`} className="fill-none stroke-dimension" />
          <text x={x - 8} y={(a + b) / 2} textAnchor="middle" transform={`rotate(-90 ${x - 8} ${(a + b) / 2})`} className="fill-muted-foreground">{text}</text>
        </g>
      );
    }
    const y = d.side === "bottom" ? Y(g.bounds.v0) + 20 + d.row * ROW : Y(g.bounds.v1) - 12 - d.row * ROW;
    const [a, b] = [X(d.from), X(d.to)];
    // A small one has its figure beside it.
    const small = b - a < text.length * 6.5 + 4;
    const left = small && (d.what === "overhang" ? d.from < g.bounds.u0 + 1 : false);
    return (
      <g key={i} data-dim={d.what}>
        <path d={`M${a} ${y}H${b}M${a} ${y - 4}v8M${b} ${y - 4}v8`} className="fill-none stroke-dimension" />
        <text x={small ? (left ? a - 5 : b + 5) : (a + b) / 2} y={small ? y + 4 : y - 5} textAnchor={small ? (left ? "end" : "start") : "middle"} className="fill-muted-foreground">{text}</text>
      </g>
    );
  };

  const clash = g.cabinets.filter((c) => clashing?.has(c.id) && !isLitCabinet(litCabinet, c.id));
  return (
    <div ref={box} className="absolute inset-0">
      {s > 0 && (
        <svg width={size.w} height={size.h} role="img" strokeLinejoin="round" className="text-2xs" data-view={g.view}
          aria-label={side ? t.views2d.sideAria(nameOf(g.cabinetId ?? ""), fig(h), fig(w)) : t.views2d.topAria(fig(w), fig(h))}>
          {side && <line x1={X(g.bounds.u0) - 12} x2={X(g.bounds.u1) + 12} y1={Y(0)} y2={Y(0)} className="stroke-dimension" />}
          {!side && <line x1={X(g.bounds.u0) - 12} x2={X(g.bounds.u1) + 12} y1={Y(g.bounds.v1) - 1} y2={Y(g.bounds.v1) - 1} className="stroke-dimension" strokeWidth={2.5} />}
          {/* An empty spot of a cabinet picks it. */}
          {g.cabinets.map((c) => outline(c, 0, { key: `g${c.id}`, className: cn("fill-transparent", onPick && "cursor-pointer"), pointerEvents: "all", ...{ "data-plan": c.id }, ...hoverOf(c.id, c.id), ...pickOf(c.id), onPointerDown: pressCase(c.id) }))}
          {g.shapes.map(shape)}
          {textures.defs()}
          {g.cabinets.filter((c) => isLitCabinet(litCabinet, c.id) || (over === c.id && !!onHoverCabinet && !lit(c.id)))
            .map((c) => outline(c, 3, { key: `o${c.id}`, className: "fill-primary-soft stroke-highlight", fillOpacity: isLitCabinet(litCabinet, c.id) ? 0.75 : 0.35, strokeWidth: isLitCabinet(litCabinet, c.id) ? 3 : 1.5, ...{ "data-pointed": c.id } }))}
          {clash.map((c) => outline(c, -1, { key: `c${c.id}`, className: "fill-none stroke-warn-foreground", strokeWidth: 2.5, strokeDasharray: "8 4", ...{ "data-clash": c.id } }))}
          {g.cabinets.filter((c) => lit(c.id)).map((c) => outline(c, 3, { key: `s${c.id}`, className: "fill-none stroke-highlight", strokeWidth: 2, strokeDasharray: "6 4", ...{ "data-selected": c.id } }))}
          {!side && g.cabinets.map(label)}
          {g.dims.map(dim)}
          {snaps.map((n, i) => {
            const down = side ? n.axis === "y" : n.axis === "x";
            return down
              ? <line key={i} data-guide={n.kind} x1={X(n.at)} x2={X(n.at)} y1={Y(g.bounds.v1) - 10} y2={Y(g.bounds.v0) + 10} className="stroke-highlight" strokeDasharray={n.kind === "touch" ? undefined : "4 3"} />
              : <line key={i} data-guide={n.kind} x1={X(g.bounds.u0) - 10} x2={X(g.bounds.u1) + 10} y1={Y(n.at)} y2={Y(n.at)} className="stroke-highlight" strokeDasharray={n.kind === "touch" ? undefined : "4 3"} />;
          })}
          {resize && !dragging && <GripLayer resize={resize} X={X} Y={Y} s={s} width={size.w} onHold={(on) => setFrozen(on ? live : null)} drawn={(id) => g.cabinets.some((c) => c.id === id)} />}
          {depthMove && <DepthHandle move={depthMove} geometry={g} X={X} Y={Y}
            onPress={(e) => {
              if (e.button !== 0 || moving.current) return;
              e.preventDefault();
              (e.currentTarget as SVGGElement).focus({ preventScroll: true });
              const from = depthMove.at;
              startDrag(e, (dx, dy, ev) => latest.current.depthMove?.to(from + (side ? dx : -dy) / s, SNAP_PX / s, ev.altKey), (keep) => depthMove.end(keep));
            }} />}
        </svg>
      )}
    </div>
  );
}

/** The handle that slides the selected cabinet, or piece of the unit, front to back: the 3D view's, on the drawing. */
function DepthHandle({ move, geometry: g, X, Y, onPress }: { move: DepthMove; geometry: SectionGeometry; X: (u: number) => number; Y: (v: number) => number; onPress: (e: React.PointerEvent) => void }) {
  const side = g.view === "side";
  const cab = g.cabinets.find((c) => c.id === move.id);
  const own = cab ? [] : g.shapes.filter((p) => p.source === move.id).map((p) => extent(p.points));
  if (!cab && !own.length) return null;
  const e = cab ? { u0: cab.u, u1: cab.u + cab.w, v0: cab.v, v1: cab.v + cab.h }
    : { u0: Math.min(...own.map((p) => p.u0)), u1: Math.max(...own.map((p) => p.u1)), v0: Math.min(...own.map((p) => p.v0)), v1: Math.max(...own.map((p) => p.v1)) };
  // Off the middle, where the cabinet's name is.
  const x = side ? X((e.u0 + e.u1) / 2) : X(e.u0 + (e.u1 - e.u0) * (cab ? 0.8 : 0.5));
  const y = side ? Y(cab ? e.v0 + (e.v1 - e.v0) * 0.88 : (e.v0 + e.v1) / 2) : Y((e.v0 + e.v1) / 2);
  const onKeyDown = (ev: React.KeyboardEvent) => {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
    if (!dir) return;
    ev.preventDefault();
    ev.stopPropagation();
    move.step(dir * (ev.shiftKey ? 10 : 1));
  };
  return (
    <g role="slider" tabIndex={0} aria-label={move.name} aria-orientation={side ? "horizontal" : "vertical"} aria-valuenow={Math.round(move.at * 10) / 10} aria-valuemin={move.min} aria-valuemax={move.max} aria-valuetext={move.text}
      data-depth-handle={move.id} className={cn("group outline-none", side ? "cursor-ew-resize" : "cursor-ns-resize")} onPointerDown={onPress} onKeyDown={onKeyDown} onClick={(ev) => ev.stopPropagation()}>
      <circle cx={x} cy={y} r={11} className="fill-card stroke-highlight group-hover:fill-primary-soft group-focus-visible:fill-primary-soft" strokeWidth={1.5} />
      <path d="M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3" transform={`translate(${x} ${y})${side ? "" : " rotate(90)"}`} className="fill-none stroke-highlight" strokeWidth={1.5} strokeLinecap="round" />
    </g>
  );
}
