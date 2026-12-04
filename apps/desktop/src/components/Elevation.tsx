import type { Board, ResolvedCabinet } from "@craft/engine";
import { useLayoutEffect, useRef, useState } from "react";

interface Props {
  cabinet: ResolvedCabinet;
  doorGap: number;
  boards: Board[];
  /** Design paths of the hovered part line. */
  highlight: ReadonlySet<string>;
  onHoverSource: (source: string | null) => void;
}

const M = { left: 52, right: 18, top: 40, bottom: 46 };

/** Front elevation drawn from the resolved cabinet, in the line technique of a joinery drawing. */
export function Elevation({ cabinet: c, doorGap, boards, highlight, onHoverSource }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const s = Math.max(0, Math.min((size.w - M.left - M.right) / c.width, (size.h - M.top - M.bottom) / c.height));
  // Centre the drawing in the free axis.
  const ox = M.left + Math.max(0, (size.w - M.left - M.right - c.width * s) / 2);
  const oy = M.top + Math.max(0, (size.h - M.top - M.bottom - c.height * s) / 2);
  const X = (x: number) => ox + x * s;
  const Y = (z: number) => oy + (c.height - z) * s;
  const t = c.thickness;
  const front = boards.find((b) => b.id === c.frontBoardId)?.color ?? "#d6d2c9";

  const on = (src: string) => highlight.has(src);
  const hov = (src: string) => ({
    onMouseEnter: () => onHoverSource(src),
    onMouseLeave: () => onHoverSource(null),
    "data-source": src,
  });
  const rect = (src: string, x: number, z: number, w: number, h: number, extra: React.SVGProps<SVGRectElement> = {}) => (
    <rect key={src + x + z} x={X(x)} y={Y(z + h)} width={Math.max(0, w * s)} height={Math.max(0, h * s)}
      className={on(src) ? "fill-accent-soft stroke-accent" : "fill-transparent stroke-drawing"}
      strokeWidth={on(src) ? 2.2 : 1.2} {...hov(src)} {...extra} />
  );

  const carcass = [
    rect(`${c.id}/sideL`, 0, c.baseHeight, t, c.carcassHeight),
    rect(`${c.id}/sideR`, c.width - t, c.baseHeight, t, c.carcassHeight),
    rect(`${c.id}/top`, t, c.height - t, c.width - 2 * t, t),
    rect(`${c.id}/bottom`, t, c.baseHeight, c.width - 2 * t, t),
    ...c.columns.slice(1).map((col, i) => rect(`${c.id}/upright${i + 1}`, col.x - t, c.baseHeight + t, t, c.carcassHeight - 2 * t)),
    ...(c.baseHeight > 0 ? [rect(`${c.id}/plinthFront`, 0, 0, c.width, c.baseHeight)] : []),
  ];

  const inner: React.ReactNode[] = [];
  const fronts: React.ReactNode[] = [];
  for (const col of c.columns) {
    col.sections.forEach((sec, si) => {
      if (si < col.sections.length - 1) inner.push(rect(`${sec.path}/top`, col.x, sec.z + sec.height, col.width, t));
      if (sec.kind !== "drawers") {
        for (let k = 0; k < sec.shelves; k++) {
          const src = `${sec.path}/shelf${k}`;
          const z = sec.z + ((k + 1) * sec.height) / (sec.shelves + 1);
          inner.push(<line key={src} x1={X(col.x + 4)} x2={X(col.x + col.width - 4)} y1={Y(z)} y2={Y(z)}
            className={on(src) ? "stroke-accent" : "stroke-dimension"} strokeWidth={on(src) ? 3 : 1.2} strokeDasharray={on(src) ? undefined : "5 3"} {...hov(src)} />);
        }
      }
      const fx = col.x - t / 2 + doorGap / 2;
      const fw = col.width + t - doorGap;
      const fz = sec.z - t / 2 + doorGap / 2;
      if (sec.kind === "door") {
        const fh = sec.height + t - doorGap;
        const leaves = sec.door === "double" ? [{ x: fx, w: (fw - doorGap) / 2, hinge: "left", suffix: "L" }, { x: fx + (fw + doorGap) / 2, w: (fw - doorGap) / 2, hinge: "right", suffix: "R" }]
          : [{ x: fx, w: fw, hinge: sec.door ?? "left", suffix: "" }];
        for (const leaf of leaves) {
          const src = `${sec.path}/door${leaf.suffix}`;
          const hingeX = leaf.hinge === "left" ? leaf.x : leaf.x + leaf.w;
          const freeX = leaf.hinge === "left" ? leaf.x + leaf.w : leaf.x;
          const handleX = freeX + (leaf.hinge === "left" ? -40 : 40);
          fronts.push(
            <g key={src} {...hov(src)}>
              <rect x={X(leaf.x)} y={Y(fz + fh)} width={leaf.w * s} height={fh * s} fill={front} fillOpacity={on(src) ? 0.15 : 0.3}
                className={on(src) ? "stroke-accent" : "stroke-drawing"} strokeWidth={on(src) ? 2.2 : 1.2} />
              <polyline points={`${X(freeX)},${Y(fz + fh)} ${X(hingeX)},${Y(fz + fh / 2)} ${X(freeX)},${Y(fz)}`} fill="none"
                className="stroke-dimension" strokeWidth={0.9} strokeDasharray="6 4" />
              <line x1={X(handleX)} x2={X(handleX)} y1={Y(fz + fh / 2 + 80)} y2={Y(fz + fh / 2 - 80)} className="stroke-drawing" strokeWidth={2.4} strokeLinecap="round" />
            </g>,
          );
        }
      }
      if (sec.kind === "drawers") {
        const n = sec.drawers ?? 1;
        const fh = (sec.height + t) / n - doorGap;
        for (let k = 0; k < n; k++) {
          const src = `${sec.path}/drawer${k}`;
          const z = fz + k * (fh + doorGap);
          fronts.push(
            <g key={src} {...hov(src)}>
              <rect x={X(fx)} y={Y(z + fh)} width={fw * s} height={fh * s} fill={front} fillOpacity={on(src) ? 0.15 : 0.3}
                className={on(src) ? "stroke-accent" : "stroke-drawing"} strokeWidth={on(src) ? 2.2 : 1.2} />
              <line x1={X(fx + fw / 2 - 80)} x2={X(fx + fw / 2 + 80)} y1={Y(z + fh - 45)} y2={Y(z + fh - 45)} className="stroke-drawing" strokeWidth={2.4} strokeLinecap="round" />
            </g>,
          );
        }
      }
    });
  }

  const dimY = Y(0) + 26;
  const dimX = ox - 26;
  const colDimY = oy - 16;

  return (
    <div ref={box} className="absolute inset-0">
      {s > 0 && (
        <svg width={size.w} height={size.h} role="img" aria-label={`Front elevation, ${c.width} by ${c.height} millimetres, ${c.columns.length} columns`}
          className="text-2xs" strokeLinejoin="round">
          {carcass}
          {inner}
          {fronts}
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
          <g className="fill-ink-muted" pointerEvents="none">
            <text x={(X(0) + X(c.width)) / 2} y={dimY + 16} textAnchor="middle">{c.width}</text>
            <text x={dimX - 8} y={(Y(0) + Y(c.height)) / 2} textAnchor="middle" transform={`rotate(-90 ${dimX - 8} ${(Y(0) + Y(c.height)) / 2})`}>{c.height}</text>
            {c.columns.map((col) => (
              <text key={col.index} x={(X(col.x) + X(col.x + col.width)) / 2} y={colDimY - 7} textAnchor="middle">{col.width}</text>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}
