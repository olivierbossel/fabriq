/**
 * Dimension systems: the size grids a workshop builds to, for every kind of furniture (kitchens, wardrobes, sideboards,
 * shelving…). Figures from küche schweiz / Cuisine Suisse, "Manuel technique pour les cuisines" 05/2023, sheets 2-01 …
 * 3-02 (see docs/reference/kitchen-standards.md). They are defaults and suggestions, never limits: a drawing's own
 * sizes and the workshop's learned habits override them. All lengths in mm.
 */

export const DIMENSION_SYSTEMS = ["sms", "sms_plus", "euro"] as const;
/** SMS: Swiss grid (550 wide, heights in sixths of 127); SMS+: SMS with 35 more in the top drawer band; EURO: EN 1116 (600 wide). */
export type DimensionSystem = (typeof DIMENSION_SYSTEMS)[number];

export interface DimensionStandard {
  /** Unit widths, between unit axes: main (preferred) and secondary (also allowed). */
  widths: { main: readonly number[]; secondary: readonly number[] };
  /** Height module: unit and front heights are multiples of it above the plinth. Null when the system has none. */
  heightStep: number | null;
  /** Base under floor units. */
  base: { kind: "plinth" | "feet"; height: number; setback: number };
  /** Base (floor) unit carcass, plinth excluded. */
  baseUnit: { height: number; depth: number };
  worktop: { thickness: number; depth: number; overhang: number };
  /** Wall units: usual heights, smallest depth, clear gap above the worktop. */
  wallUnit: { heights: readonly number[]; depth: number; gap: number };
  /** Tall units, plinth excluded. */
  tallUnit: { heights: readonly number[]; depth: number };
  /** Joints between fronts: doors side by side, drawer fronts one above the other. */
  joints: { door: number; drawer: number };
}

const SIXTH = 127;

export const DIMENSION_STANDARDS: Record<DimensionSystem, DimensionStandard> = {
  // 2-01.1, 2-01.2, 2-03, 3-01, 3-02
  sms: {
    widths: { main: [550, 275], secondary: [400, 450, 500, 600, 800, 825, 900, 1000, 1100, 1200] },
    heightStep: SIXTH,
    base: { kind: "plinth", height: 110, setback: 50 },
    baseUnit: { height: 6 * SIXTH, depth: 575 },
    worktop: { thickness: 30, depth: 600, overhang: 20 },
    wallUnit: { heights: [6 * SIXTH, 8 * SIXTH], depth: 330, gap: 4 * SIXTH - 30 },
    tallUnit: { heights: [16 * SIXTH, 18 * SIXTH], depth: 575 },
    joints: { door: 4, drawer: 4 },
  },
  // 2-01.1, 2-01.3: the base unit is 6/6 + 35 (the top drawer band takes the 35).
  sms_plus: {
    widths: { main: [550, 275], secondary: [400, 450, 500, 600, 800, 825, 900, 1000, 1100, 1200] },
    heightStep: SIXTH,
    base: { kind: "plinth", height: 110, setback: 50 },
    baseUnit: { height: 6 * SIXTH + 35, depth: 575 },
    worktop: { thickness: 30, depth: 650, overhang: 20 },
    wallUnit: { heights: [6 * SIXTH, 7 * SIXTH], depth: 350, gap: 5 * SIXTH - 35 - 30 },
    tallUnit: { heights: [17 * SIXTH, 18 * SIXTH], depth: 575 },
    joints: { door: 4, drawer: 4 },
  },
  // 2-02.1, 2-02.2, 6-02. The manual leaves EURO heights to each maker: base unit and wall unit heights are the common
  // 720 carcass (worktop at 850 on the 100 base of sheet 6-02, the low end of its 850–1000); tall units 2040.
  euro: {
    widths: { main: [600], secondary: [300, 400, 450, 500, 900, 1200] },
    heightStep: null,
    base: { kind: "feet", height: 100, setback: 50 },
    baseUnit: { height: 720, depth: 570 },
    worktop: { thickness: 30, depth: 600, overhang: 20 },
    wallUnit: { heights: [720], depth: 330, gap: 450 },
    tallUnit: { heights: [2040], depth: 570 },
    joints: { door: 4, drawer: 4 },
  },
};

export function dimensionStandard(system: DimensionSystem): DimensionStandard {
  return DIMENSION_STANDARDS[system];
}

/** Every grid width of the system, smallest first. */
export function gridWidths(system: DimensionSystem): number[] {
  const w = DIMENSION_STANDARDS[system].widths;
  return [...new Set([...w.main, ...w.secondary])].sort((a, b) => a - b);
}

/**
 * Grid heights of the system above the plinth, smallest first: multiples of the height step up to 18 (2286), plus the
 * system's own unit heights (SMS+ 797). Without a height step, only the unit heights.
 */
export function gridHeights(system: DimensionSystem): number[] {
  const s = DIMENSION_STANDARDS[system];
  const own = [s.baseUnit.height, ...s.wallUnit.heights, ...s.tallUnit.heights];
  const steps = s.heightStep ? Array.from({ length: 18 }, (_, i) => (i + 1) * s.heightStep!) : [];
  return [...new Set([...steps, ...own])].sort((a, b) => a - b);
}

/** The size of `sizes` nearest to `value` when it is within `tolerance` (default 1 %, at least 5 mm), else null. */
export function nearestGridSize(value: number, sizes: readonly number[], tolerance?: number): number | null {
  const tol = tolerance ?? Math.max(5, value * 0.01);
  let best: number | null = null;
  for (const s of sizes) if (Math.abs(s - value) <= tol && (best === null || Math.abs(s - value) < Math.abs(best - value))) best = s;
  return best;
}
