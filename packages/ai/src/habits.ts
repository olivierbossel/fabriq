import { parseDesign, type DesignInput, type DesignV1Input } from "@timbr/engine";

/**
 * Habits of a workshop, learned from its own validated designs (past jobs, accepted conversions): the families of
 * units it builds (height × depth, with their widths), whether it builds runs from several units, and how it splits
 * wide units with two door leaves. They go into the intake prompt, where they override the industry defaults.
 * Nothing here is specific to one workshop: everything comes from the designs.
 */

/** Fewer designs than this teach nothing reliable: no habits. */
export const MIN_HABIT_DESIGNS = 2;
/** Units within this share of a family's height and depth belong to it. */
const FAMILY_TOLERANCE = 0.05;
/** At most this many families in the prompt, the most frequent first. */
const MAX_FAMILIES = 6;
/** Units at least this wide are "wide" for the middle upright habit. */
const WIDE = 900;

/** The most frequent values, most frequent first, as "600 (4×), 900 (2×)"; at most `max`. */
function frequent(values: readonly number[], max = 3): string {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(Math.round(v), (counts.get(Math.round(v)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, max).map(([v, n]) => (n > 1 ? `${v} (${n}×)` : `${v}`)).join(", ");
}

const range = (values: readonly number[]) => {
  const lo = Math.round(Math.min(...values));
  const hi = Math.round(Math.max(...values));
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
};

interface Unit {
  width: number;
  height: number;
  depth: number;
  columns: number;
  /** Door leaves on each column's front, left to right (a double door counts 2). */
  leaves: number[];
}

function unitsOf(input: DesignInput | DesignV1Input): Unit[] | null {
  try {
    return parseDesign(input).cabinets.map((c) => ({
      width: c.width, height: c.height, depth: c.depth, columns: c.columns.length,
      leaves: c.columns.map((col) => {
        let n = 0;
        const visit = (node: typeof col.root) => {
          if (node.front) n += node.front.kind === "double" ? 2 : 1;
          for (const k of node.split?.children ?? []) visit(k);
        };
        visit(col.root);
        return n;
      }),
    }));
  } catch {
    return null;
  }
}

/** Groups units of similar height and depth (within `FAMILY_TOLERANCE`), the most frequent family first. */
export function unitFamilies(units: readonly Pick<Unit, "width" | "height" | "depth">[]): { height: number; depth: number; widths: number[] }[] {
  const families: { height: number; depth: number; widths: number[] }[] = [];
  const near = (a: number, b: number) => Math.abs(a - b) <= FAMILY_TOLERANCE * Math.max(a, b);
  for (const u of [...units].sort((a, b) => b.height - a.height || b.depth - a.depth)) {
    const f = families.find((f) => near(f.height, u.height) && near(f.depth, u.depth));
    if (f) f.widths.push(u.width);
    else families.push({ height: u.height, depth: u.depth, widths: [u.width] });
  }
  return families.sort((a, b) => b.widths.length - a.widths.length || b.height - a.height);
}

/** The habits block of the intake prompt, or "" with fewer than `MIN_HABIT_DESIGNS` readable designs. */
export function habitsText(designs: readonly (DesignInput | DesignV1Input)[]): string {
  const jobs = designs.map(unitsOf).filter((u): u is Unit[] => u !== null && u.length > 0);
  if (jobs.length < MIN_HABIT_DESIGNS) return "";
  const units = jobs.flat();
  const multi = jobs.filter((j) => j.length > 1).length;
  const lines = [
    `Habits of this workshop, learned from ${jobs.length} of its validated jobs (${units.length} units). They override the industry defaults; the drawing's own values override both.`,
    `- Runs: ${multi} of ${jobs.length} jobs are built from several units placed side by side or stacked (${range(jobs.map((j) => j.length))} units per job).`,
    `- Unit widths: ${range(units.map((u) => u.width))} mm, most often ${frequent(units.map((u) => u.width))}.`,
    "- Families of units it builds (height × depth, doors excluded; a height under 1000 with a small depth is usually a wall unit or shelving). Use a family's height or depth only for a size the drawing neither writes nor lets you deduce (most often the depth); a size written on the drawing, or deduced from it, always wins:",
    ...unitFamilies(units).slice(0, MAX_FAMILIES).map((f) => `  - ${Math.round(f.height)} high × ${Math.round(f.depth)} deep: widths ${frequent(f.widths)} (${f.widths.length} unit${f.widths.length === 1 ? "" : "s"})`),
  ];
  // Wide units with two door leaves: two columns of one door each (a middle upright), or one column with a double door.
  const twoLeaves = units.filter((u) => u.width >= WIDE && u.leaves.reduce((s, n) => s + n, 0) === 2);
  const upright = twoLeaves.filter((u) => u.columns === 2 && u.leaves.every((n) => n === 1)).length;
  if (twoLeaves.length) {
    lines.push(`- Units ${WIDE} mm and wider with two door leaves: ${upright} of ${twoLeaves.length} are built as two columns with one door each (a middle upright), the others as one column with a double door.`);
  }
  return lines.join("\n");
}
