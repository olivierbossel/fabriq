import type { EdgeSide } from "@timbr/engine";
import { cn } from "@/lib/utils";

/**
 * A piece seen flat, its length (the grain) across: the long edges below (`length1`, the front edge) and above
 * (`length2`), the ends left (`width1`) and right (`width2`). A banded edge is drawn thick.
 */
const LINES: Record<EdgeSide, [number, number, number, number]> = {
  length1: [4, 20, 36, 20],
  length2: [4, 4, 36, 4],
  width1: [4, 4, 4, 20],
  width2: [36, 4, 36, 20],
};

export function EdgePicture({ banded, label, className }: { banded: Record<EdgeSide, boolean>; label: string; className?: string }) {
  return (
    <svg viewBox="0 0 40 24" role="img" aria-label={label} className={cn("h-6 w-10 shrink-0", className)}>
      <rect x={4} y={4} width={32} height={16} className="fill-muted" />
      {(Object.keys(LINES) as EdgeSide[]).map((s) => {
        const [x1, y1, x2, y2] = LINES[s];
        return <line key={s} x1={x1} y1={y1} x2={x2} y2={y2} strokeLinecap="square"
          className={banded[s] ? "stroke-primary [stroke-width:3]" : "stroke-border [stroke-width:1]"} />;
      })}
    </svg>
  );
}
