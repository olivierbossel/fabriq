import type { Board, ResolvedCabinet } from "@timbr/engine";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { elevationGeometry, resolvedRows, type ElevationRect } from "../lib/elevation-geometry";
import type { FlatFillOf } from "../lib/textures/flat";
import { useGrainFills } from "./GrainFill";

interface Props {
  cabinet: ResolvedCabinet;
  doorGap: number;
  boards: Board[];
  /** Design paths of the hovered part line. */
  highlight: ReadonlySet<string>;
  onHoverSource: (source: string | null) => void;
  /** Editing: clicking a piece or an opening reports its design path; the selected opening is outlined. */
  onSelectSource?: (source: string) => void;
  selected?: { column: number; section: number | null } | null;
  /** The textures and grain of the pieces, when they are shown. */
  fillOf?: FlatFillOf | null;
}

const M = { left: 52, right: 18, top: 40, bottom: 46 };

/** Front elevation drawn from the resolved cabinet, in the line technique of a joinery drawing. */
export function Elevation({ cabinet: c, doorGap, boards, highlight, onHoverSource, onSelectSource, selected, fillOf = null }: Props) {
  const { t: tr, intl } = useI18n();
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

  // The drawing reaches the top of the fascia board when there is one.
  const drawnHeight = Math.max(c.height + (c.fascia ?? 0), c.worktopOver && Math.abs(c.worktopOver.z - c.height) < 1 ? c.height + c.worktopOver.thickness : 0);
  const s = Math.max(0, Math.min((size.w - M.left - M.right) / c.width, (size.h - M.top - M.bottom) / drawnHeight));
  // Centre the drawing in the free axis.
  const ox = M.left + Math.max(0, (size.w - M.left - M.right - c.width * s) / 2);
  const oy = M.top + Math.max(0, (size.h - M.top - M.bottom - drawnHeight * s) / 2);
  const X = (x: number) => ox + x * s;
  const Y = (z: number) => oy + (drawnHeight - z) * s;
  const textures = useGrainFills({ scale: s, x: ox, y: oy });
  const colorOf = (id: string | null) => boards.find((b) => b.id === id)?.color ?? "#d6d2c9";

  const on = (src: string) => highlight.has(src);
  const hov = (src: string) => ({
    onMouseEnter: () => onHoverSource(src),
    onMouseLeave: () => onHoverSource(null),
    onClick: onSelectSource ? () => onSelectSource(src) : undefined,
    "data-source": src,
  });
  const rect = (src: string, x: number, z: number, w: number, h: number, extra: React.SVGProps<SVGRectElement> = {}) => (
    <rect key={src + x + z} x={X(x)} y={Y(z + h)} width={Math.max(0, w * s)} height={Math.max(0, h * s)}
      className={on(src) ? "fill-primary-soft stroke-highlight" : "fill-transparent stroke-drawing"}
      strokeWidth={on(src) ? 2.2 : 1.2} {...hov(src)} {...extra} />
  );

  const arrow = (f: ReturnType<FlatFillOf>, r: ElevationRect) => f && textures.arrow(f, { x: X(r.x), y: Y(r.z + r.h), w: r.w * s, h: r.h * s });
  /** A piece: its rectangle, or its outline when it is cut along a sloped top. A lit one keeps its highlight instead of its texture. */
  const piece = (r: ElevationRect) => {
    const f = on(r.source) ? null : fillOf?.(r.source, r.w, r.h) ?? null;
    const fill = f ? { ...textures.fill(f), className: "stroke-drawing" } : {};
    return (
      <Fragment key={r.source + r.x + r.z}>
        {r.points
          ? <polygon points={pts(r.points)} className={on(r.source) ? "fill-primary-soft stroke-highlight" : "fill-transparent stroke-drawing"}
            strokeWidth={on(r.source) ? 2.2 : 1.2} {...hov(r.source)} {...fill} />
          : rect(r.source, r.x, r.z, r.w, r.h, fill)}
        {arrow(f, r)}
      </Fragment>
    );
  };
  const pts = (points: Array<[number, number]>) => points.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ");

  const g = elevationGeometry(c, doorGap);
  // Alone, the cabinet shows its share of the unit's pieces (the plinth under it, its fillers, the fascia and the worktop over it).
  const carcass = [...g.carcass, ...g.unit].map(piece);
  const inner: React.ReactNode[] = g.inner.map(piece);

  // Editing: every opening is clickable (an open section without shelves has no piece of its own), drawn under the pieces.
  const openings: React.ReactNode[] = [];
  let outline: React.ReactNode = null;
  if (onSelectSource) {
    for (const o of g.openings) {
      openings.push(<rect key={o.path} x={X(o.x)} y={Y(o.z + o.h)} width={Math.max(0, o.w * s)} height={Math.max(0, o.h * s)}
        className="fill-transparent" data-source={o.path} onClick={() => onSelectSource(o.path)} />);
    }
    const col = selected ? c.columns[selected.column] : undefined;
    const sec = col && selected?.section !== null && selected?.section !== undefined ? resolvedRows(col.root)[selected.section] : undefined;
    if (col) {
      const z0 = sec ? sec.z : col.root.z;
      const h = sec ? sec.height : col.root.height;
      outline = <rect x={X(col.x) + 3} y={Y(z0 + h) + 3} width={Math.max(0, col.width * s - 6)} height={Math.max(0, h * s - 6)}
        className="fill-none stroke-highlight" strokeWidth={2} strokeDasharray="6 4" pointerEvents="none" data-selected="" />;
    }
  }

  // The feet behind the plinth front, seen through it.
  for (const f of g.feet) {
    carcass.push(rect(`${c.id}/foot@${f.x}`, f.x, 0, f.w, f.h, { className: "fill-transparent stroke-dimension", strokeDasharray: "4 3", pointerEvents: "none", "data-foot": "" } as never));
  }
  for (const sh of g.shelves) {
    inner.push(<line key={sh.source} x1={X(sh.x1)} x2={X(sh.x2)} y1={Y(sh.z)} y2={Y(sh.z)}
      className={on(sh.source) ? "stroke-highlight" : "stroke-dimension"} strokeWidth={on(sh.source) ? 3 : sh.kind === "rail" ? 2.4 : 1.2}
      strokeDasharray={on(sh.source) || sh.kind === "rail" ? undefined : sh.kind === "glass" ? "2 3" : "5 3"} strokeLinecap="round" {...hov(sh.source)} />);
  }
  for (const k of g.cutouts) {
    inner.push(k.shape === "round"
      ? <circle key={k.source} cx={X(k.x + k.w / 2)} cy={Y(k.z + k.h / 2)} r={Math.max(1, (k.w / 2) * s)} className={on(k.source) ? "fill-primary-soft stroke-highlight" : "fill-transparent stroke-dimension"} strokeWidth={1.2} {...hov(k.source)} />
      : rect(k.source, k.x, k.z, k.w, k.h, { className: on(k.source) ? "fill-primary-soft stroke-highlight" : "fill-transparent stroke-dimension" }));
  }
  const fronts = g.fronts.map((f) => {
    // Glass stays see-through.
    const flat = f.glass ? null : fillOf?.(f.source, f.w, f.h) ?? null;
    const fill = flat ? textures.fill(flat) : { fill: colorOf(f.boardId), fillOpacity: f.glass ? 0.45 : 1 };
    return (
    <g key={f.source} {...hov(f.source)}>
      {f.points
        ? <polygon points={pts(f.points)} {...fill}
          className={on(f.source) ? "stroke-highlight" : "stroke-drawing"} strokeWidth={on(f.source) ? 3.5 : 1.2} />
        : <rect x={X(f.x)} y={Y(f.z + f.h)} width={Math.max(0, f.w * s)} height={Math.max(0, f.h * s)} {...fill}
          className={on(f.source) ? "stroke-highlight" : "stroke-drawing"} strokeWidth={on(f.source) ? 3.5 : 1.2} />}
      {arrow(flat, f)}
      {f.swing && (
        <polyline points={f.swing.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ")} fill="none" className="stroke-drawing/60" strokeWidth={0.9} strokeDasharray="6 4" />
      )}
      {f.handle && <line x1={X(f.handle.x1)} x2={X(f.handle.x2)} y1={Y(f.handle.z1)} y2={Y(f.handle.z2)} className="stroke-drawing" strokeWidth={2.4} strokeLinecap="round" />}
    </g>
    );
  });

  const dimY = Y(0) + 26;
  const dimX = ox - 26;
  const colDimY = oy - 16;

  return (
    <div ref={box} className="absolute inset-0">
      {s > 0 && (
        <svg width={size.w} height={size.h} role="img" aria-label={tr.elevation.aria(c.width, c.height, c.columns.length)}
          className={`text-2xs ${onSelectSource ? "cursor-pointer" : ""}`} strokeLinejoin="round">
          {openings}
          {carcass}
          {inner}
          {fronts}
          {outline}
          {textures.defs()}
          <g className="stroke-dimension" strokeWidth={1} pointerEvents="none">
            <line x1={X(0)} x2={X(c.width)} y1={dimY} y2={dimY} />
            <line x1={X(0)} x2={X(0)} y1={dimY - 5} y2={dimY + 5} />
            <line x1={X(c.width)} x2={X(c.width)} y1={dimY - 5} y2={dimY + 5} />
            <line x1={dimX} x2={dimX} y1={Y(0)} y2={Y(c.height)} />
            <line x1={dimX - 5} x2={dimX + 5} y1={Y(0)} y2={Y(0)} />
            <line x1={dimX - 5} x2={dimX + 5} y1={Y(c.height)} y2={Y(c.height)} />
            {c.columns.map((col) => (
              <g key={col.index}>
                <line x1={X(col.x)} x2={X(col.x + col.width)} y1={colDimY} y2={colDimY} />
                <line x1={X(col.x)} x2={X(col.x)} y1={colDimY - 4} y2={colDimY + 4} />
                <line x1={X(col.x + col.width)} x2={X(col.x + col.width)} y1={colDimY - 4} y2={colDimY + 4} />
              </g>
            ))}
          </g>
          <g className="fill-muted-foreground" pointerEvents="none">
            <text x={(X(0) + X(c.width)) / 2} y={dimY + 16} textAnchor="middle">{fig(c.width)}</text>
            <text x={dimX - 8} y={(Y(0) + Y(c.height)) / 2} textAnchor="middle" transform={`rotate(-90 ${dimX - 8} ${(Y(0) + Y(c.height)) / 2})`}>{fig(c.height)}</text>
            {c.columns.map((col) => (
              <text key={col.index} x={(X(col.x) + X(col.x + col.width)) / 2} y={colDimY - 7} textAnchor="middle">{fig(col.width)}</text>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
