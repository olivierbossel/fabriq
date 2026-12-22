import { deriveParts, nestingInput, parseProfile, sampleSwissWorkshop, type AnyDesignInput, type NestingInput } from "../src/index.ts";

/**
 * Benchmark jobs for sheet optimisation, all deterministic: real furniture from the sample profile, and generated
 * cut lists. Used by the nesting tests (sheets against the area lower bound) and, at dev time, to compare with
 * PackingSolver (see the add-nesting design).
 */

// The jobs the reference results were measured on: with a rear plinth board under each cabinet, as before the feet.
const profile = parseProfile({ ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "cabinet" } } });

/** Park–Miller style generator: the same seed, the same jobs. */
export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

const furniture = (design: AnyDesignInput) => nestingInput(deriveParts(design, profile).parts, profile);

const kitchen: AnyDesignInput = {
  schemaVersion: 1,
  cabinets: [
    ...[600, 600, 800, 400, 600, 900].map((width, i) => ({
      id: `base${i + 1}`, width, height: 720, depth: 560,
      columns: [{ sections: i % 2 ? [{ kind: "drawers" as const, drawers: 3 }] : [{ kind: "door" as const, door: (width > 600 ? "double" : "left") as "double" | "left", shelves: 1 }] }],
    })),
    ...[600, 800, 600, 900].map((width, i) => ({
      id: `wall${i + 1}`, width, height: 700, depth: 350,
      columns: [{ sections: [{ kind: "door" as const, door: (width > 600 ? "double" : "right") as "double" | "right", shelves: 2 }] }],
    })),
  ],
};

const wardrobes: AnyDesignInput = {
  schemaVersion: 1,
  cabinets: [1, 2].map((n) => ({
    id: `wardrobe${n}`, width: 2000, height: 2300, depth: 600,
    columns: [
      { sections: [{ kind: "door" as const, door: "double" as const, shelves: 3 }] },
      { sections: [{ kind: "drawers" as const, drawers: 2, height: 400 }, { kind: "door" as const, door: "double" as const, shelves: 2 }] },
    ],
  })),
};

/** A generated cut list on one 2800 × 2070 board: `lines` lines of `quantity` pieces. */
function generated(seed: number, lines: number, quantity: number, grainShare: number, kerf = 4.4): NestingInput {
  const r = rng(seed);
  const parts = Array.from({ length: lines }, (_, i) => ({
    id: `P${String(i + 1).padStart(2, "0")}`,
    length: Math.round(150 + r() * 2200),
    width: Math.round(60 + r() * 650),
    quantity,
    rotatable: r() >= grainShare,
  }));
  return { kerf, minOffcutLength: 600, minOffcutWidth: 300, maxRecuts: 1, priority: "waste", boards: [{ boardId: "B", sheetLength: 2800, sheetWidth: 2070, trim: 10, parts }] };
}

export const NESTING_JOBS: Array<{ name: string; input: NestingInput }> = [
  { name: "kitchen (10 cabinets)", input: furniture(kitchen) },
  { name: "two wardrobes", input: furniture(wardrobes) },
  { name: "generated 60 pieces", input: generated(11, 20, 3, 0) },
  { name: "generated 120 pieces, half grain", input: generated(12, 40, 3, 0.5) },
  { name: "generated 300 pieces", input: generated(13, 100, 3, 0.3) },
  { name: "generated 300 pieces, all grain", input: generated(14, 60, 5, 1) },
];
