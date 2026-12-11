import { parseDesign, type DesignInput, type DesignV1Input } from "@timbr/engine";

/**
 * Habits of a workshop, learned from its own validated designs (past jobs, accepted conversions): how deep, high and
 * wide its units usually are, and whether it builds runs from several units. They go into the intake prompt, where
 * they override the industry defaults. Nothing here is specific to one workshop: everything comes from the designs.
 */

/** Fewer designs than this teach nothing reliable: no habits. */
export const MIN_HABIT_DESIGNS = 2;

type Band = "low" | "middle" | "tall";
const BANDS: { band: Band; label: string; test: (h: number) => boolean }[] = [
  { band: "low", label: "Low units (under 1000 mm high)", test: (h) => h < 1000 },
  { band: "middle", label: "Middle-height units (1000 to 1599 mm)", test: (h) => h >= 1000 && h < 1600 },
  { band: "tall", label: "Tall units (1600 mm and more)", test: (h) => h >= 1600 },
];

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

interface Unit { width: number; height: number; depth: number; columns: number }

function unitsOf(input: DesignInput | DesignV1Input): Unit[] | null {
  try {
    return parseDesign(input).cabinets.map((c) => ({ width: c.width, height: c.height, depth: c.depth, columns: c.columns.length }));
  } catch {
    return null;
  }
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
    `- Unit widths: ${range(units.map((u) => u.width))} mm, most often ${frequent(units.map((u) => u.width))}; ${frequent(units.map((u) => u.columns), 2)} column(s) per unit.`,
  ];
  for (const b of BANDS) {
    const us = units.filter((u) => b.test(u.height));
    if (!us.length) continue;
    lines.push(`- ${b.label}: depth most often ${frequent(us.map((u) => u.depth))} mm; height ${frequent(us.map((u) => u.height))} mm; width ${frequent(us.map((u) => u.width))} mm (${us.length} units).`);
  }
  return lines.join("\n");
}
