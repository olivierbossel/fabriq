import { cn } from "../lib/utils";
import type { Board, ResolvedCabinet } from "@timbr/engine";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { elevationGeometry, unitRuns, type ElevationRect } from "../lib/elevation-geometry";
import { positions } from "../lib/thumbnail";

const M = { left: 52, right: 18, top: 24, bottom: 64 };

/**
 * Front elevation of the whole furniture: every cabinet where the layout puts it (side by side and touching, wall units
 * and units standing on others at their height), with fillers, fascias and worktops, in the line technique of
 * `Elevation`. Dimensions: the floor units' widths, the overall width and the overall height. Read only; with
 * `highlight`, the pieces it names light up, and `onHoverSource` gives the front or cabinet under the pointer.
 */
export function FurnitureElevation({ cabinets, doorGap, boards, highlight, onHoverSource, onHoverCabinet, litCabinet, onPick, fronts = true }: {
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
  litCabinet?: string | null;
  /** False draws the carcasses and interiors without their fronts (Design's Interior tab). */
  fronts?: boolean;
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

  const drawn = cabinets.filter((c) => c.width > 0 && c.height > 0);
  if (drawn.length === 0) return <div ref={box} className="absolute inset-0" />;
  const at = positions(drawn, false);
  // Extents, in mm: fillers and worktops reach past the cabinets, fascias and worktops above them.
  const left = Math.min(...drawn.map((c, i) => at[i]!.x + Math.min(-c.fillers.left, c.worktop?.x ?? 0)));
  const right = Math.max(...drawn.map((c, i) => at[i]!.x + Math.max(c.width + c.fillers.right, c.worktop ? c.worktop.x + c.worktop.length : 0)));
  const top = Math.max(...drawn.map((c, i) => at[i]!.z + Math.max(c.height + (c.fascia ?? 0), c.worktop ? c.worktop.z + c.worktop.thickness : 0)));
  const total = right - left;
  const s = Math.max(0, Math.min((size.w - M.left - M.right) / total, (size.h - M.top - M.bottom) / top));
  const ox = M.left + Math.max(0, (size.w - M.left - M.right - total * s) / 2);
  const oy = M.top + Math.max(0, (size.h - M.top - M.bottom - top * s) / 2);
  const colorOf = (id: string | null) => boards.find((b) => b.id === id)?.color ?? "#d6d2c9";
  const lit = (source: string) => highlight?.(source) ?? false;
  // Pointer events throughout: the browser sends them before the mouse events, so a cabinet's `mouseleave` would come
  // after the `pointerenter` of the piece reached from it, and put that piece out.
  const hover = (source: string) => onHoverSource
    ? { onPointerEnter: () => onHoverSource(source), onPointerLeave: () => onHoverSource(null) }
    : {};

  const [over, setOver] = useState<string | null>(null);
  // The unit's pieces (plinth boards, fillers, fascias) belong to no cabinet: drawn once each, above the cabinets, they
  // light up and are picked on their own.
  const pieces: ReactNode[] = [];
  const units = drawn.map((c, i) => {
    const X = (x: number) => ox + (at[i]!.x + x - left) * s;
    const Y = (z: number) => oy + (top - at[i]!.z - z) * s;
    const pts = (points: Array<[number, number]>) => points.map(([x, z]) => `${X(x)},${Y(z)}`).join(" ");
    const box = (key: string, x: number, z: number, w: number, h: number, props: React.SVGProps<SVGRectElement>) =>
      <rect key={key} x={X(x)} y={Y(z + h)} width={Math.max(0, w * s)} height={Math.max(0, h * s)} {...props} />;
    const pieceClass = (src: string) => (lit(src) ? "fill-primary-soft stroke-highlight" : "fill-transparent stroke-drawing");
    const pick = (source: string) => onPick
      ? { onClick: (e: React.MouseEvent) => { e.stopPropagation(); onPick(source); }, className: "cursor-pointer" }
      : {};
    const piece = (r: ElevationRect) => (r.points
      ? <polygon key={r.source} data-source={r.source} points={pts(r.points)} className={cn(pieceClass(r.source), onPick && "cursor-pointer")} strokeWidth={1.2} onClick={pick(r.source).onClick} />
      : box(r.source + r.x + r.z, r.x, r.z, r.w, r.h, { ...{ "data-source": r.source }, className: cn(pieceClass(r.source), onPick && "cursor-pointer"), strokeWidth: 1.2, onClick: pick(r.source).onClick }));
    const g = elevationGeometry(c, doorGap);
    const out: ReactNode[] = [...g.carcass.map(piece), ...g.inner.map(piece)];
    for (const r of unitRuns(c)) {
      const on = lit(r.source) || over === r.source;
      const enter = () => { setOver(r.source); onHoverSource?.(r.source); };
      const leave = () => { setOver(null); onHoverSource?.(null); };
      pieces.push(box(r.source, r.x, r.z, r.w, r.h, {
        className: cn(on ? "fill-primary-soft stroke-highlight" : "fill-card stroke-drawing", onPick && "cursor-pointer"), strokeWidth: on ? 2 : 1.2,
        ...{ "data-source": r.source }, onPointerEnter: enter, onPointerLeave: leave, ...(onPick ? { onClick: (e: React.MouseEvent) => { e.stopPropagation(); onPick(r.source); } } : {}),
      }));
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
      out.push(
        <g key={f.source} data-source={f.source} {...hover(f.source)} {...pick(f.source)}>
          {f.points
            ? <polygon points={pts(f.points)} fill={colorOf(f.boardId)} fillOpacity={f.glass ? 0.45 : 1} className={stroke} strokeWidth={on ? 2.4 : 1.2} />
            : box("r", f.x, f.z, f.w, f.h, { fill: colorOf(f.boardId), fillOpacity: f.glass ? 0.45 : 1, className: stroke, strokeWidth: on ? 2.4 : 1.2 })}
          {on && (f.points
            ? <polygon points={pts(f.points)} className="fill-primary-soft" fillOpacity={0.7} pointerEvents="none" />
            : box("h", f.x, f.z, f.w, f.h, { className: "fill-primary-soft", fillOpacity: 0.7, pointerEvents: "none" }))}
          {f.handle && <line x1={X(f.handle.x1)} x2={X(f.handle.x2)} y1={Y(f.handle.z1)} y2={Y(f.handle.z2)} className="stroke-drawing" strokeWidth={2.4} strokeLinecap="round" />}
        </g>,
      );
    }
    // The whole cabinet, under its pieces: clicking an empty spot of it picks the cabinet. The one pointed at is outlined.
    const whole = lit(c.id);
    const listed = litCabinet === c.id;
    const pointed = listed || (!!onHoverCabinet && over === c.id && !whole);
    const enter = () => { setOver(c.id); onHoverCabinet?.(c.id); onHoverSource?.(c.id); };
    const leave = () => { setOver(null); onHoverCabinet?.(null); onHoverSource?.(null); };
    return (
      <g key={c.id} {...pick(c.id)} onPointerEnter={enter} onPointerLeave={leave}>
        {onPick && box("hit", 0, 0, c.width, c.height, { className: "fill-transparent", pointerEvents: "all", ...{ "data-cabinet": c.id } })}
        {out}
        {pointed && box("over", -3, -3, c.width + 6, c.height + 6, { className: "fill-primary-soft stroke-highlight", fillOpacity: 0.35, strokeWidth: 1.5, pointerEvents: "none", ...{ "data-pointed": c.id } })}
        {whole && box("sel", -3, -3, c.width + 6, c.height + 6, { className: "fill-none stroke-highlight", strokeWidth: 2, strokeDasharray: "6 4", pointerEvents: "none" })}
      </g>
    );
  });

  // Floor units' widths in a chain, the overall width under it, the overall height on the left.
  const X0 = (x: number) => ox + (x - left) * s;
  const floor = drawn.map((c, i) => ({ c, x: at[i]!.x })).filter(({ c }) => !(c.placement?.z ?? 0));
  const chainY = oy + top * s + 20;
  const totalY = chainY + 26;
  const dimX = ox - 26;
  const tick = (x: number, y: number, k: string) => <line key={k} x1={x} x2={x} y1={y - 4} y2={y + 4} />;

  return (
    <div ref={box} className="absolute inset-0">
      {s > 0 && (
        <svg width={size.w} height={size.h} role="img" aria-label={t.elevation.furniture(fig(total), fig(top), drawn.length)} className="text-2xs" strokeLinejoin="round">
          {units}
          <g>{pieces}</g>
          <g className="stroke-dimension" strokeWidth={1} pointerEvents="none">
            {floor.length > 1 && floor.map(({ c, x }) => (
              <g key={c.id}>
                <line x1={X0(x)} x2={X0(x + c.width)} y1={chainY} y2={chainY} />
                {tick(X0(x), chainY, "a")}{tick(X0(x + c.width), chainY, "b")}
              </g>
            ))}
            <line x1={X0(left)} x2={X0(right)} y1={totalY} y2={totalY} />
            {tick(X0(left), totalY, "l")}{tick(X0(right), totalY, "r")}
            <line x1={dimX} x2={dimX} y1={oy} y2={oy + top * s} />
            <line x1={dimX - 5} x2={dimX + 5} y1={oy} y2={oy} />
            <line x1={dimX - 5} x2={dimX + 5} y1={oy + top * s} y2={oy + top * s} />
          </g>
          <g className="fill-muted-foreground" pointerEvents="none">
            {floor.length > 1 && floor.map(({ c, x }) => <text key={c.id} x={(X0(x) + X0(x + c.width)) / 2} y={chainY - 5} textAnchor="middle">{fig(c.width)}</text>)}
            <text x={(X0(left) + X0(right)) / 2} y={totalY + 15} textAnchor="middle">{fig(total)}</text>
            <text x={dimX - 8} y={oy + (top * s) / 2} textAnchor="middle" transform={`rotate(-90 ${dimX - 8} ${oy + (top * s) / 2})`}>{fig(top)}</text>
          </g>
        </svg>
      )}
    </div>
  );
}
