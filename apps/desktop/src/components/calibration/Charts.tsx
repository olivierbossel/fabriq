import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The two charts of the Calibration view, as plain SVG. DESIGN.md keeps the interface free of colour, so data marks
 * are ink (Foreground), reference lines Dimension, the grid Border Soft hairlines, and forest only marks the hovered
 * point. Series are told apart by shape and dash, with a legend. Every chart has an aria-label summary and a table
 * equivalent on the same screen (the jobs table, the run list).
 */

/** Width of a container, followed with a ResizeObserver. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/** Round tick values covering [lo, hi] (the first at or below lo, the last at or above hi), about `count` of them. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out: number[] = [];
  // From the step at or below `lo` to the step at or above `hi`, so every value lies inside.
  for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step - 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  // Kept inside the chart: flips to the left of the point near the right edge.
  const left = x > width - 200 ? x - 12 : x + 12;
  return (
    <div role="presentation" className={cn("pointer-events-none absolute z-10 w-max max-w-56 rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md", x > width - 200 && "-translate-x-full")}
      style={{ left, top: Math.max(0, y - 8) }}>
      {children}
    </div>
  );
}

export interface ScatterPoint {
  id: string;
  actual: number;
  computed: number;
  outlier: boolean;
  tip: ReactNode;
}

const M = { top: 12, right: 14, bottom: 34, left: 58 };

/** Computed (y) against actual (x) on the same scale, with the y = x line and a ±10 % band. */
export function ScatterChart({ points, label, axis, tick, xLabel, yLabel, height = 280, onPick }: {
  points: ScatterPoint[];
  label: string;
  axis: string;
  tick: (v: number) => string;
  xLabel: string;
  yLabel: string;
  height?: number;
  onPick?: (id: string) => void;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...points.flatMap((p) => [p.actual, p.computed])) * 1.06;
  const ticks = niceTicks(0, max, width < 420 ? 4 : 5);
  const top = ticks[ticks.length - 1]! >= max ? ticks[ticks.length - 1]! : max;
  const w = Math.max(0, width - M.left - M.right);
  const h = height - M.top - M.bottom;
  const sx = (v: number) => M.left + (v / top) * w;
  const sy = (v: number) => M.top + h - (v / top) * h;
  const nearest = (mx: number, my: number) => {
    let best: number | null = null;
    let d = 24 * 24;
    points.forEach((p, i) => {
      const dd = (sx(p.actual) - mx) ** 2 + (sy(p.computed) - my) ** 2;
      if (dd <= d) {
        d = dd;
        best = i;
      }
    });
    return best;
  };
  const hp = hover !== null ? points[hover] : undefined;
  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={label} className={cn("block", hp && onPick && "cursor-pointer")}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setHover(nearest(e.clientX - r.left, e.clientY - r.top));
          }}
          onPointerLeave={() => setHover(null)}
          onClick={() => hp && onPick?.(hp.id)}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={M.left + w} y1={sy(v)} y2={sy(v)} className="stroke-border-soft" strokeWidth={1} />
              <line x1={sx(v)} x2={sx(v)} y1={M.top} y2={M.top + h} className="stroke-border-soft" strokeWidth={1} />
              <text x={M.left - 6} y={sy(v)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">{tick(v)}</text>
              <text x={sx(v)} y={M.top + h + 14} textAnchor="middle" className="fill-muted-foreground text-[10px] tabular-nums">{tick(v)}</text>
            </g>
          ))}
          {/* ±10 % band and the y = x line. */}
          <polygon points={`${sx(0)},${sy(0)} ${sx(top)},${sy(top * 0.9)} ${sx(top)},${sy(top)} ${sx(top / 1.1)},${sy(top)}`} className="fill-foreground/[0.05]" />
          <line x1={sx(0)} y1={sy(0)} x2={sx(top)} y2={sy(top)} className="stroke-dimension" strokeWidth={1} />
          <line x1={M.left} x2={M.left + w} y1={M.top + h} y2={M.top + h} className="stroke-border" strokeWidth={1} />
          <text x={M.left + w / 2} y={height - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">{xLabel} ({axis})</text>
          <text transform={`translate(11 ${M.top + h / 2}) rotate(-90)`} textAnchor="middle" className="fill-muted-foreground text-[10px]">{yLabel} ({axis})</text>
          {points.map((p, i) => (
            <circle key={p.id} cx={sx(p.actual)} cy={sy(p.computed)} r={p.outlier ? 4.5 : 4}
              className={cn(
                p.outlier ? "fill-card" : i === hover ? "fill-highlight" : "fill-foreground",
                p.outlier ? (i === hover ? "stroke-highlight" : "stroke-foreground") : "stroke-card",
              )}
              strokeWidth={p.outlier ? 2 : 2} />
          ))}
        </svg>
      )}
      {hp && <Tooltip x={sx(hp.actual)} y={sy(hp.computed)} width={width}>{hp.tip}</Tooltip>}
    </div>
  );
}

export interface TrendRun {
  id: string;
  tick: string;
  /** Null when the run has no comparable job under the filter. */
  mape: number | null;
  bias: number | null;
  tip: ReactNode;
}

/** Mean absolute error (solid, dots) and bias (dashed, squares) of every run, oldest first, in percent. */
export function TrendChart({ runs, label, pct, mapeLabel, biasLabel, height = 280 }: {
  runs: TrendRun[];
  label: string;
  pct: (v: number, decimals: number) => string;
  mapeLabel: string;
  biasLabel: string;
  height?: number;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const values = runs.flatMap((r) => [r.mape, r.bias]).filter((v): v is number => v !== null);
  const lo = Math.min(0, ...values);
  const hi = Math.max(0.05, ...values);
  const pad = (hi - lo) * 0.08;
  const ticks = niceTicks(lo - (lo < 0 ? pad : 0), hi + pad, 5);
  const y0 = ticks[0]!;
  const y1 = ticks[ticks.length - 1]!;
  // Whole percents when every tick is one (0 %, 5 %), else one decimal (2.5 %).
  const decimals = ticks.every((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6) ? 0 : 1;
  const m = { ...M, top: 26, left: 46, right: 56 };
  const w = Math.max(0, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const n = runs.length;
  const sx = (i: number) => m.left + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const sy = (v: number) => m.top + h - ((v - y0) / (y1 - y0)) * h;
  const path = (key: "mape" | "bias") => {
    let d = "";
    let open = false;
    runs.forEach((r, i) => {
      const v = r[key];
      if (v === null) {
        open = false;
        return;
      }
      d += `${open ? "L" : "M"}${sx(i)},${sy(v)}`;
      open = true;
    });
    return d;
  };
  const last = [...runs].reverse().find((r) => r.mape !== null);
  const lastIndex = last ? runs.lastIndexOf(last) : -1;
  // Every tick label only while they fit; otherwise every k-th.
  const every = Math.max(1, Math.ceil((n * 44) / Math.max(1, w)));
  return (
    <div ref={ref} className="relative">
      <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <svg width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" className="stroke-foreground" strokeWidth={2} /><circle cx="11" cy="5" r="3.5" className="fill-foreground" /></svg>
          {mapeLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="22" height="10"><line x1="1" x2="21" y1="5" y2="5" className="stroke-muted-foreground" strokeWidth={2} strokeDasharray="4 3" /><rect x="7.5" y="1.5" width="7" height="7" rx="1" className="fill-muted-foreground" /></svg>
          {biasLabel}
        </span>
      </div>
      {width > 0 && (
        <svg width={width} height={height - 22} viewBox={`0 ${22} ${width} ${height - 22}`} role="img" aria-label={label} className="block"
          onPointerMove={(e) => {
            if (!n) return;
            const r = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - r.left;
            let best = 0;
            runs.forEach((_, i) => (Math.abs(sx(i) - x) < Math.abs(sx(best) - x) ? (best = i) : null));
            setHover(best);
          }}
          onPointerLeave={() => setHover(null)}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={m.left} x2={m.left + w} y1={sy(v)} y2={sy(v)} className={v === 0 ? "stroke-dimension" : "stroke-border-soft"} strokeWidth={1} />
              <text x={m.left - 6} y={sy(v)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">{pct(v, decimals)}</text>
            </g>
          ))}
          {runs.map((r, i) => (i % every === 0 || i === n - 1) && (
            <text key={r.id} x={sx(i)} y={m.top + h + 14} textAnchor="middle" className="fill-muted-foreground text-[10px] tabular-nums">{r.tick}</text>
          ))}
          {hover !== null && <line x1={sx(hover)} x2={sx(hover)} y1={m.top} y2={m.top + h} className="stroke-dimension" strokeWidth={1} />}
          <path d={path("bias")} fill="none" className="stroke-muted-foreground" strokeWidth={2} strokeDasharray="4 3" strokeLinejoin="round" strokeLinecap="round" />
          <path d={path("mape")} fill="none" className="stroke-foreground" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {runs.map((r, i) => (
            <g key={r.id}>
              {r.bias !== null && <rect x={sx(i) - 4} y={sy(r.bias) - 4} width={8} height={8} rx={1.5} className={cn("stroke-card", i === hover ? "fill-highlight" : "fill-muted-foreground")} strokeWidth={2} />}
              {r.mape !== null && <circle cx={sx(i)} cy={sy(r.mape)} r={4} className={cn("stroke-card", i === hover ? "fill-highlight" : "fill-foreground")} strokeWidth={2} />}
            </g>
          ))}
          {last && last.mape !== null && (
            <text x={sx(lastIndex) + 8} y={sy(last.mape)} dy="0.32em" className="fill-foreground text-[10px] font-semibold tabular-nums">{pct(last.mape, 1)}</text>
          )}
          {last && last.bias !== null && Math.abs(sy(last.bias) - sy(last.mape ?? 0)) > 11 && (
            <text x={sx(lastIndex) + 8} y={sy(last.bias)} dy="0.32em" className="fill-muted-foreground text-[10px] tabular-nums">{pct(last.bias, 1)}</text>
          )}
        </svg>
      )}
      {hover !== null && runs[hover] && (
        <Tooltip x={sx(hover)} y={sy(runs[hover]!.mape ?? 0) + 22} width={width}>{runs[hover]!.tip}</Tooltip>
      )}
    </div>
  );
}
