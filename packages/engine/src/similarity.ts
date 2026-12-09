import type { AnyDesignInput, Compartment, DesignInput } from "./design.ts";
import type { DesignV1Input } from "./design-v1.ts";
import { migrateDesign } from "./migrate.ts";
import type { CompanyProfile } from "./profile.ts";

/**
 * Structural similarity of two designs, for finding comparable past jobs. Pure and deterministic.
 * It compares what a design says (outside sizes, structure, boards), not parts or prices.
 */

export interface DesignFeatures {
  cabinets: number;
  /** Sum of the cabinets' outside widths (mm). */
  width: number;
  /** Largest outside height and depth (mm). */
  height: number;
  depth: number;
  columns: number;
  /** Door leaves: a double door counts two. */
  doors: number;
  drawers: number;
  openSections: number;
  shelves: number;
  /** Front area: sum of width × height of the cabinets, in m². */
  frontArea: number;
  /** `carcass:<board>` and `front:<board>`; `*` when the workshop default is used and no profile was given. */
  boards: string[];
}

export interface DesignSimilarity {
  /** Weighted score in 0..1. */
  score: number;
  dimensions: number;
  structure: number;
  boards: number;
}

/** Weights of the three parts of the score; they sum to 1. */
export const SIMILARITY_WEIGHTS = { dimensions: 0.45, structure: 0.4, boards: 0.15 } as const;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/**
 * The features of a design (version 2, or version 1 which is migrated first). With a profile, cabinets without board
 * overrides use the profile's construction boards. Tolerant of drafts: missing values count as zero.
 */
export function designFeatures(input: AnyDesignInput, profile?: Pick<CompanyProfile, "construction">): DesignFeatures {
  const design = (input as { schemaVersion?: unknown }).schemaVersion === 1 ? migrateDesign(input as DesignV1Input) : (input as DesignInput);
  const f: DesignFeatures = { cabinets: 0, width: 0, height: 0, depth: 0, columns: 0, doors: 0, drawers: 0, openSections: 0, shelves: 0, frontArea: 0, boards: [] };
  const boards = new Set<string>();
  const visit = (n: Compartment | undefined, covered: boolean) => {
    if (!n) return;
    if (n.front) f.doors += n.front.kind === "double" ? 2 : 1;
    const kids = n.split?.children ?? [];
    if (kids.length) {
      for (const k of kids) visit(k, covered || !!n.front);
      return;
    }
    let drawers = 0;
    for (const e of n.elements ?? []) {
      if (e.type === "shelf") f.shelves++;
      if (e.type === "drawers") drawers += num(e.count ?? 1);
    }
    f.drawers += drawers;
    if (!n.front && !covered && drawers === 0) f.openSections++;
  };
  for (const c of design.cabinets ?? []) {
    f.cabinets++;
    f.width += num(c.width);
    f.height = Math.max(f.height, num(c.height));
    f.depth = Math.max(f.depth, num(c.depth));
    f.frontArea += (num(c.width) * num(c.height)) / 1e6;
    boards.add(`carcass:${c.materials?.carcass?.boardId ?? profile?.construction.carcassBoardId ?? "*"}`);
    boards.add(`front:${c.materials?.front?.boardId ?? profile?.construction.frontBoardId ?? "*"}`);
    for (const col of c.columns ?? []) {
      f.columns++;
      visit(col.root, false);
    }
  }
  f.boards = [...boards].sort();
  return f;
}

/** 1 when equal, falling linearly to 0 when one is `spread` times the other's distance away (relative to the larger). */
function closeness(a: number, b: number, spread = 1): number {
  if (a === b) return 1;
  const max = Math.max(Math.abs(a), Math.abs(b));
  return max === 0 ? 1 : Math.max(0, 1 - (spread * Math.abs(a - b)) / max);
}

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const round = (x: number) => Math.round(x * 1e4) / 1e4;

/** Similarity of two designs (or their features): dimensions, structure, boards and the weighted score, each 0..1. */
export function designSimilarity(a: DesignFeatures, b: DesignFeatures): DesignSimilarity {
  // 50 % apart on an axis scores 0 on that axis.
  const dimensions = mean([closeness(a.width, b.width, 2), closeness(a.height, b.height, 2), closeness(a.depth, b.depth, 2)]);
  const structure = mean([
    closeness(a.cabinets, b.cabinets), closeness(a.columns, b.columns), closeness(a.doors, b.doors),
    closeness(a.drawers, b.drawers), closeness(a.openSections, b.openSections), closeness(a.shelves, b.shelves),
  ]);
  const union = new Set([...a.boards, ...b.boards]);
  const shared = a.boards.filter((x) => b.boards.includes(x)).length;
  const boards = union.size === 0 ? 1 : shared / union.size;
  const w = SIMILARITY_WEIGHTS;
  return {
    score: round(w.dimensions * dimensions + w.structure * structure + w.boards * boards),
    dimensions: round(dimensions),
    structure: round(structure),
    boards: round(boards),
  };
}
