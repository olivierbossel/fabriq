import type { RoomPlan } from "@timbr/project-file";
import { isDragPress } from "../../lib/context-menu/press";
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import type { MenuSpec } from "../../lib/context-menu/types";
import { useI18n } from "../../i18n";
import { useMenuArea } from "../context-menu/context";
import { doorSwing, dragCorner, dragPiece, type Piece } from "../../lib/scene/plan-pieces";
import { axes, boxCorners, innerWalls, outlineWalls, wallLine, type Pt, type WallLine } from "../../lib/scene/room-plan";

/**
 * The plan of the room, drawn to scale (DESIGN.md: Render, Room plan). Every piece is a button: pressed to choose it,
 * dragged to move it. What Fabriq added is dashed. Sizes on the page (strokes, text, handles) stay the same at any scale.
 */

const pts = (list: readonly Pt[]) => list.map((p) => `${p[0]},${p[1]}`).join(" ");

export function PlanCanvas({ plan, pieces, names, selected, problems, unitName, onSelect, onDrag, onDrop, menu }: {
  plan: RoomPlan;
  pieces: readonly Piece[];
  /** Each piece's full name, for its button. */
  names: ReadonlyMap<string, string>;
  selected: string | null;
  /** Pieces that keep the plan from being a room. */
  problems: ReadonlySet<string>;
  unitName: (id: string) => string | null;
  onSelect: (id: string | null) => void;
  /** The plan while a piece is dragged, then once it is let go (`onDrop(null)`: the drag was given up). */
  onDrag: (plan: RoomPlan) => void;
  onDrop: (plan: RoomPlan | null) => void;
  /** The right-click menu of a piece or of the empty plan, at a point of it (none from the keyboard). */
  menu: (piece: string | null, at: Pt | null) => MenuSpec | null;
}) {
  const { t, intl } = useI18n();
  const r = t.roomPlan;
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [space, setSpace] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSpace({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  const drag = useRef<{ pointer: number; from: RoomPlan; start: Pt; piece: Piece | null; corner: string | null; last: RoomPlan | null } | null>(null);
  // The view holds still while a piece is dragged.
  const fitted = useRef<{ x: number; y: number; scale: number } | null>(null);
  const view = useMemo(() => {
    if (drag.current && fitted.current) return fitted.current;
    const all: Pt[] = [...plan.walls.map((w): Pt => [w.x, w.y]), ...plan.inner.flatMap((w): Pt[] => [[w.x1, w.y1], [w.x2, w.y2]]), ...plan.spots.flatMap(boxCorners)];
    const t = Math.max(...plan.walls.map((w) => w.thickness));
    const x0 = Math.min(...all.map((p) => p[0])) - t;
    const x1 = Math.max(...all.map((p) => p[0])) + t;
    const y0 = Math.min(...all.map((p) => p[1])) - t;
    const y1 = Math.max(...all.map((p) => p[1])) + t;
    // Room around the drawing for the dimensions.
    const margin = 56;
    const scale = Math.max(0.005, Math.min((space.w - 2 * margin) / (x1 - x0), (space.h - 2 * margin) / (y1 - y0)));
    fitted.current = { scale, x: (x0 + x1) / 2 - space.w / 2 / scale, y: (y0 + y1) / 2 - space.h / 2 / scale };
    return fitted.current;
  }, [plan, space]);
  const px = (v: number) => v / view.scale;

  const at = (e: { clientX: number; clientY: number }): Pt => {
    const b = svg.current!.getBoundingClientRect();
    return [view.x + (e.clientX - b.left) / view.scale, view.y + (e.clientY - b.top) / view.scale];
  };
  const grab = (e: PointerEvent, piece: Piece | null, corner: string | null = null) => {
    if (!isDragPress(e)) return;
    e.stopPropagation();
    if (piece) onSelect(piece.id);
    drag.current = { pointer: e.pointerId, from: plan, start: at(e), piece, corner, last: null };
    svg.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const p = at(e);
    const by: Pt = [p[0] - d.start[0], p[1] - d.start[1]];
    // A press is not a drag until it has moved a little on the screen.
    if (!d.last && Math.hypot(...by) * view.scale < 4) return;
    const next = d.corner ? dragCorner(d.from, d.corner, p, px(8)) : d.piece ? dragPiece(d.from, d.piece, by, p) : null;
    if (!next) return;
    d.last = next;
    onDrag(next);
  };
  const end = (keep: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (d?.last) onDrop(keep ? d.last : null);
  };

  const area = useMenuArea((a) => menu(a.target.closest("[data-piece]")?.getAttribute("data-piece") ?? (a.keyboard ? selected : null), a.keyboard ? null : at({ clientX: a.x, clientY: a.y })));
  const button = (p: Piece) => ({
    "data-piece": p.id,
    role: "button", tabIndex: 0, "aria-label": names.get(p.id), "aria-pressed": selected === p.id,
    onPointerDown: (e: PointerEvent) => grab(e, p),
    onFocus: () => onSelect(p.id),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      onSelect(p.id);
    },
    className: "cursor-pointer outline-hidden [&:focus-visible>.focus]:stroke-ring",
  });
  const tone = (p: Piece) => (problems.has(p.id) ? "stroke-destructive" : selected === p.id ? "stroke-highlight" : "stroke-drawing");
  const dash = (p: Piece) => (p.origin === "added" ? `${px(6)} ${px(4)}` : undefined);
  const of = (id: string) => pieces.find((p) => p.id === id)!;
  const fmt = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);

  const outline = outlineWalls(plan);
  const band = (w: WallLine): Pt[] => {
    const q = (p: Pt, d: number): Pt => [p[0] + w.normal[0] * d, p[1] + w.normal[1] * d];
    if (w.inner) return [q(w.a, w.thickness / 2), q(w.b, w.thickness / 2), q(w.b, -w.thickness / 2), q(w.a, -w.thickness / 2)];
    // The outer faces meet at the corners.
    const i = outline.indexOf(w);
    return [w.a, w.b, outerCorner(w, outline[(i + 1) % outline.length]!), outerCorner(outline[(i + outline.length - 1) % outline.length]!, w)];
  };
  const shown = selected ? outline.findIndex((w) => w.id === selected) : -1;
  const handles = shown < 0 ? [] : [outline[shown]!.id, outline[(shown + 1) % outline.length]!.id];

  return (
    <div ref={box} {...area} className="canvas-grid relative min-h-0 flex-1 touch-none overflow-hidden select-none">
      <svg ref={svg} role="group" aria-label={r.onPage} width={space.w} height={space.h} viewBox={`${view.x} ${view.y} ${px(space.w)} ${px(space.h)}`} className="absolute inset-0"
        onPointerDown={() => onSelect(null)} onPointerMove={move} onPointerUp={() => end(true)} onPointerCancel={() => end(false)}>
        <polygon points={pts(plan.walls.map((w) => [w.x, w.y]))} className="fill-card" />

        {/* Sloped ceilings, under everything: where they come down, hatched. */}
        {plan.obstacles.map((o) => {
          if (o.kind !== "slope") return null;
          const w = wallLine(plan, o.wall);
          if (!w) return null;
          const p = of(o.id);
          const into = (q: Pt, d: number): Pt => [q[0] + w.normal[0] * d, q[1] + w.normal[1] * d];
          const area = [w.a, w.b, into(w.b, o.depth), into(w.a, o.depth)];
          return (
            <g key={o.id} {...button(p)}>
              <polygon points={pts(area)} className={cn(selected === o.id ? "fill-primary-soft" : "fill-muted", "opacity-80")} />
              {[0.25, 0.5, 0.75].map((k) => <line key={k} {...ends(into(w.a, o.depth * k), into(w.b, o.depth * k))} className="stroke-scale" strokeWidth={px(1)} />)}
              <polygon points={pts(area)} className={cn("focus fill-none", tone(p))} strokeWidth={px(selected === o.id ? 2 : 1)} strokeDasharray={dash(p)} />
            </g>
          );
        })}

        {[...outline, ...innerWalls(plan)].map((w) => {
          const p = of(w.id);
          const on = selected === w.id;
          const b = band(w);
          return (
            <g key={w.id} {...button(p)}>
              {/* A thin wall is still easy to press. */}
              <line {...ends(w.a, w.b)} stroke="transparent" strokeWidth={Math.max(w.thickness * 2, px(18))} />
              <polygon points={pts(b)} className={cn("focus", p.origin === "added" ? "fill-card" : on ? "fill-primary-soft" : "fill-scale", tone(p))} strokeWidth={px(on ? 2 : 1)} strokeDasharray={dash(p)} strokeLinejoin="round" />
            </g>
          );
        })}

        {plan.openings.map((o) => {
          const w = wallLine(plan, o.wall);
          if (!w) return null;
          const p = of(o.id);
          const on = selected === o.id;
          const [i, out] = w.inner ? [w.thickness / 2, -w.thickness / 2] : [0, -w.thickness];
          const q = (along: number, d: number): Pt => [w.a[0] + w.dir[0] * along + w.normal[0] * d, w.a[1] + w.dir[1] * along + w.normal[1] * d];
          const hole = [q(o.at, i), q(o.at + o.width, i), q(o.at + o.width, out), q(o.at, out)];
          const swing = doorSwing(plan, o.id);
          const mid = (i + out) / 2;
          return (
            <g key={o.id} {...button(p)}>
              <line {...ends(q(o.at, mid), q(o.at + o.width, mid))} stroke="transparent" strokeWidth={Math.max(w.thickness * 1.5, px(20))} />
              <polygon points={pts(hole)} className={cn("focus", on ? "fill-primary-soft" : "fill-card", tone(p))} strokeWidth={px(on ? 2 : 1)} strokeDasharray={dash(p)} />
              {o.kind === "window" && [0.35, 0.65].map((k) => <line key={k} {...ends(q(o.at, i + (out - i) * k), q(o.at + o.width, i + (out - i) * k))} className={tone(p)} strokeWidth={px(1)} strokeDasharray={dash(p)} />)}
              {swing && (
                <>
                  <line {...ends(swing.hinge, swing.open)} className={tone(p)} strokeWidth={px(1.5)} strokeDasharray={dash(p)} />
                  <path className={cn("fill-none", tone(p))} strokeWidth={px(1)} strokeDasharray={`${px(3)} ${px(3)}`}
                    d={`M ${swing.open[0]} ${swing.open[1]} A ${swing.width} ${swing.width} 0 0 ${turnsRight(swing.hinge, swing.open, swing.shut) ? 1 : 0} ${swing.shut[0]} ${swing.shut[1]}`} />
                </>
              )}
            </g>
          );
        })}

        {plan.obstacles.map((o) => {
          if (o.kind === "slope") return null;
          const p = of(o.id);
          const on = selected === o.id;
          const c = boxCorners(o);
          return (
            <g key={o.id} {...button(p)}>
              <polygon points={pts(c)} stroke="transparent" strokeWidth={px(12)} fill="transparent" />
              <polygon points={pts(c)} className={cn("focus", o.kind === "beam" ? "fill-transparent" : on ? "fill-primary-soft" : "fill-scale", tone(p))} strokeWidth={px(on ? 2 : 1)} strokeDasharray={o.kind === "beam" ? `${px(8)} ${px(3)} ${px(2)} ${px(3)}` : dash(p)} />
              {o.kind === "radiator" && [0.2, 0.4, 0.6, 0.8].map((k) => <line key={k} {...ends(mix(c[0]!, c[1]!, k), mix(c[3]!, c[2]!, k))} className={tone(p)} strokeWidth={px(1)} />)}
            </g>
          );
        })}

        {plan.spots.map((s) => {
          const p = of(s.id);
          const on = selected === s.id;
          const c = boxCorners(s);
          const { facing } = axes(s.rotation);
          const name = s.meuble ? unitName(s.meuble) : null;
          const front: Pt = [s.x + (facing[0] * s.depth) / 2, s.y + (facing[1] * s.depth) / 2];
          return (
            <g key={s.id} {...button(p)}>
              <polygon points={pts(c)} className={cn("focus", on ? "fill-primary-soft" : "fill-card", tone(p))} strokeWidth={px(on ? 2 : 1.5)} strokeDasharray={dash(p)} />
              <line {...ends(c[0]!, c[2]!)} className={tone(p)} strokeWidth={px(1)} />
              <line {...ends(c[1]!, c[3]!)} className={tone(p)} strokeWidth={px(1)} />
              {/* Its front, towards the room. */}
              <polygon points={pts([[front[0] + facing[0] * px(9), front[1] + facing[1] * px(9)], [front[0] - facing[1] * px(6), front[1] + facing[0] * px(6)], [front[0] + facing[1] * px(6), front[1] - facing[0] * px(6)]])} className={cn(on ? "fill-highlight" : "fill-drawing")} />
              {name && <Label at={[s.x, s.y]} size={px(12)} text={name} strong />}
            </g>
          );
        })}

        {/* Each wall's length, outside it. */}
        {outline.map((w) => (
          <Label key={`d${w.id}`} at={[(w.a[0] + w.b[0]) / 2 - w.normal[0] * (w.thickness + px(16)), (w.a[1] + w.b[1]) / 2 - w.normal[1] * (w.thickness + px(16))]} size={px(12)} text={fmt(w.length)}
            turn={(() => {
              const a = (Math.atan2(w.dir[1], w.dir[0]) * 180) / Math.PI;
              return a > 90.5 ? a - 180 : a < -90.5 ? a + 180 : a;
            })()} />
        ))}

        {handles.map((id) => {
          const w = plan.walls.find((x) => x.id === id)!;
          return (
            <circle key={id} cx={w.x} cy={w.y} r={px(7)} className="cursor-move fill-card stroke-highlight" strokeWidth={px(2)} data-corner={id}
              onPointerDown={(e) => grab(e, null, id)} />
          );
        })}
      </svg>
    </div>
  );
}

const ends = (a: Pt, b: Pt) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
const mix = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** Where the outer faces of a wall and the next one meet. */
function outerCorner(w: WallLine, next: WallLine): Pt {
  const p: Pt = [w.b[0] - w.normal[0] * w.thickness, w.b[1] - w.normal[1] * w.thickness];
  const q: Pt = [next.a[0] - next.normal[0] * next.thickness, next.a[1] - next.normal[1] * next.thickness];
  const k = w.dir[0] * next.dir[1] - w.dir[1] * next.dir[0];
  if (Math.abs(k) < 0.05) return p;
  const t = ((q[0] - p[0]) * next.dir[1] - (q[1] - p[1]) * next.dir[0]) / k;
  return [p[0] + w.dir[0] * t, p[1] + w.dir[1] * t];
}
/** Whether going from `a` to `b` about `o` turns clockwise on the page (an SVG arc's sweep). */
const turnsRight = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) > 0;

/** Text on the plan, readable over lines. */
function Label({ at, size, text, turn = 0, strong = false }: { at: Pt; size: number; text: string; turn?: number; strong?: boolean }) {
  return (
    <text x={at[0]} y={at[1]} fontSize={size} textAnchor="middle" dominantBaseline="central" transform={turn ? `rotate(${turn} ${at[0]} ${at[1]})` : undefined}
      className={cn("pointer-events-none stroke-card tabular-nums [paint-order:stroke]", strong ? "fill-foreground font-medium" : "fill-dimension")} strokeWidth={size / 3} strokeLinejoin="round">{text}</text>
  );
}
