import { useId, type ReactNode } from "react";
import { arrowIn, arrowStrokes, inkOn, type FlatFill } from "../lib/textures/flat";
import { peekFlatTile, tileKey, useFlatTilesVersion } from "../lib/textures/flat-tile";

/** Distance between two grain lines of a board without a texture, px. */
const LINES = 6;
/** Length of the repeated piece of those lines, px: long, because WebKit leaves a faint seam where two meet. */
const LINE_LENGTH = 4000;

export interface GrainFills {
  /** The `fill` of a piece: its texture, its colour with lines along the grain, or its colour. */
  fill: (f: FlatFill) => { fill: string; "data-fill": "texture" | "lines" | "plain"; "data-grain"?: string };
  /** The two-way arrow along the grain in a piece's rectangle (in the drawing's units, y down); null when it has no room. */
  arrow: (f: FlatFill, r: { x: number; y: number; w: number; h: number }, shift?: number) => ReactNode;
  /** The patterns used: rendered in the same SVG, after the pieces. */
  defs: () => ReactNode;
}

/**
 * The fills of a flat drawing (DESIGN.md: Textures on drawings): SVG patterns at real size, one per texture and
 * direction, continuous over the whole drawing. `scale` is the drawing's units per mm, `px` its units per screen pixel,
 * and `x`, `y` where the textures start.
 */
export function useGrainFills({ scale, px = 1, x = 0, y = 0 }: { scale: number; px?: number; x?: number; y?: number }): GrainFills {
  useFlatTilesVersion();
  // Each drawing names its own patterns: two drawings of one page have different scales.
  const own = useId().replace(/[^\w-]/g, "");
  const patterns = new Map<string, ReactNode>();
  const name = (key: string) => {
    let hash = 0;
    for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
    return `g${own}-${(hash >>> 0).toString(36)}`;
  };

  return {
    fill: (f) => {
      const grain = f.grain ? { "data-grain": f.grain } : {};
      const t = f.texture;
      const tile = t && peekFlatTile(t);
      if (t && tile) {
        const id = name(`${tileKey(t)}|${t.width}|${t.height}|${t.turned}`);
        const [w, h] = [t.width * scale, t.height * scale];
        patterns.set(id, (
          <pattern key={id} id={id} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={`translate(${x} ${y})${t.turned ? " rotate(90)" : ""}`}>
            <image href={tile.url} width={w} height={h} preserveAspectRatio="none" />
          </pattern>
        ));
        return { fill: `url(#${id})`, "data-fill": "texture", ...grain };
      }
      // While an image loads the piece has its plain colour; without one, its grain is drawn as lines.
      if (!f.grain || (t && tile === undefined)) return { fill: f.color, "data-fill": "plain", ...grain };
      const id = name(`${f.color}|${f.grain}`);
      const [step, long] = [LINES * px, LINE_LENGTH * px];
      patterns.set(id, (
        <pattern key={id} id={id} width={long} height={step} patternUnits="userSpaceOnUse" patternTransform={`translate(${x} ${y})${f.grain === "vertical" ? " rotate(90)" : ""}`}>
          <rect width={long} height={step} fill={f.color} />
          <line x1={0} x2={long} y1={step / 2} y2={step / 2} stroke={inkOn(f.color)} strokeOpacity={0.24} strokeWidth={0.8 * px} />
        </pattern>
      ));
      return { fill: `url(#${id})`, "data-fill": "lines", ...grain };
    },
    arrow: (f, r, shift) => {
      const at = f.arrow && f.grain ? arrowIn({ x: r.x / px, y: r.y / px, w: r.w / px, h: r.h / px }, f.grain, shift) : null;
      if (!at) return null;
      const d = arrowStrokes(at).map(([x1, y1, x2, y2]) => `M${x1 * px} ${y1 * px}L${x2 * px} ${y2 * px}`).join("");
      // A pale outline keeps it readable on any decor.
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" data-arrow={f.grain}>
          <path d={d} stroke="#ffffff" strokeOpacity={0.85} strokeWidth={3.6 * px} />
          <path d={d} stroke="#1f2322" strokeWidth={1.3 * px} />
        </g>
      );
    },
    defs: () => <defs>{[...patterns.values()]}</defs>,
  };
}
