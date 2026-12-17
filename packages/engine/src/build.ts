import type { AnyDesignInput } from "./design.ts";
import { deriveParts } from "./engine.ts";
import { layoutParts, type PartLayout } from "./layout.ts";
import type { EngineMessage } from "./messages.ts";
import { parseProfile, type ResolvedCabinet } from "./normalize.ts";
import { nestingInput, nestingKey, nestParts, type CuttingChoice, type NestingResolver, type NestingResult } from "./nesting.ts";
import type { HardwareLine, PartLine } from "./parts.ts";
import type { CompanyProfile, CompanyProfileInput } from "./profile.ts";
import { materialKey, materialsOf } from "./textures.ts";

/**
 * What the workshop builds from a design: the resolved cabinets, the parts and hardware lists, the manufacturing
 * messages, where every piece sits, and (when asked for) the cutting plan. No cost and no price: this is what the
 * interface shows and every fabrication export reads. Pricing (`createQuote`) is a separate, later step.
 */
export interface Build {
  engineVersion: string;
  profileId: string;
  profileVersion: number;
  cabinets: ResolvedCabinet[];
  parts: PartLine[];
  hardware: HardwareLine[];
  messages: EngineMessage[];
  /** False when any message is blocking. */
  manufacturable: boolean;
  layout: PartLayout;
  /**
   * The cutting plan of the parts. Null while it is not computed (a resolver answered null); absent when the build was
   * made without one (`nesting: false`).
   */
  nesting?: NestingResult | null;
}

export interface BuildOptions {
  /**
   * Where the cutting plan comes from. Default: computed here, synchronously. The app passes the plans it computes off
   * the main thread; a resolver returning null means "not computed yet". `false`: no cutting plan at all.
   */
  nesting?: NestingResolver | false;
  /** The project's own choices for the cutting plan, over the workshop's. */
  cutting?: CuttingChoice | undefined;
}

/** Design → parts → layout (→ cutting plan). Throws `EngineInputError` when the design or profile is invalid. */
export function createBuild(design: AnyDesignInput | unknown, profileInput: CompanyProfileInput | CompanyProfile, opts: BuildOptions = {}): Build {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const d = deriveParts(design, profile);
  const build: Build = {
    engineVersion: d.engineVersion,
    profileId: d.profileId,
    profileVersion: d.profileVersion,
    cabinets: d.cabinets,
    parts: d.parts,
    hardware: d.hardware,
    messages: d.messages,
    manufacturable: d.manufacturable,
    layout: layoutParts(d, profile),
  };
  if (opts.nesting === false) return build;
  const input = nestingInput(d.parts, profile, opts.cutting);
  const key = nestingKey(input);
  const found = opts.nesting ? opts.nesting(input, key) : nestParts(input);
  build.nesting = found && found.key === key ? found : null;
  return build;
}

/* Summaries ------------------------------------------------------------------------------------------ */

const round3 = (v: number) => Math.round(v * 1000 + 1e-9) / 1000;
const valid = (p: PartLine) => p.length > 0 && p.width > 0;
const areaM2 = (p: PartLine) => (p.length * p.width * p.quantity) / 1e6;
const SIDES = ["length1", "length2", "width1", "width2"] as const;

/** One board (in one decor) in use: how much of it the parts take and how many sheets they need. */
export interface BoardUse {
  boardId: string;
  /** Its texture, when the design gives the pieces another one than the board's. */
  decor?: string;
  /** Pieces cut from it. */
  pieces: number;
  /** Net part area, m². */
  netM2: number;
  sheets: number;
  /** Part area ÷ sheet area (0–1). */
  usage: number;
  /** True when the figures come from the area estimate because the cutting plan is not there. */
  estimated: boolean;
}

/**
 * The boards the parts use, in profile order: sheets and usage from the cutting plan when there is one, else from the
 * area estimate (net area plus the board's waste factor over the usable sheet). Same figures as the cost lines, without
 * money.
 */
export function boardUse(build: Pick<Build, "parts" | "nesting">, profile: Pick<CompanyProfile, "boards">): BoardUse[] {
  const parts = build.parts.filter(valid);
  const out: BoardUse[] = [];
  for (const { board: b, decor, parts: used } of materialsOf(parts, profile.boards)) {
    const id = { boardId: b.id, ...(decor ? { decor } : {}) };
    const net = used.reduce((s, p) => s + areaM2(p), 0);
    const pieces = used.reduce((s, p) => s + p.quantity, 0);
    const nested = build.nesting?.boards.find((x) => materialKey(x) === materialKey(id));
    if (nested) {
      const sheets = nested.sheets.length + nested.unplaced.length;
      const sheetM2 = (b.sheetLength * b.sheetWidth) / 1e6;
      out.push({ ...id, pieces, netM2: round3(net), sheets, usage: sheets > 0 ? round3(nested.partArea / (sheets * sheetM2)) : 0, estimated: false });
      continue;
    }
    const withWaste = net * (1 + b.wasteFactor);
    const usable = ((b.sheetLength - 2 * b.sheetTrim) * (b.sheetWidth - 2 * b.sheetTrim)) / 1e6;
    const sheets = Math.ceil(withWaste / usable - 1e-9);
    out.push({ ...id, pieces, netM2: round3(net), sheets, usage: round3(Math.min(1, withWaste / (sheets * usable))), estimated: true });
  }
  return out;
}

/** One edge band in use. */
export interface EdgeUse {
  bandId: string;
  /** Banded edges, counting every piece. */
  edges: number;
  metres: number;
}

/** The edge bands the parts use, in profile order, with their edge count and length. */
export function edgeUse(parts: readonly PartLine[], profile: Pick<CompanyProfile, "edgeBands">): EdgeUse[] {
  const out: EdgeUse[] = [];
  for (const e of profile.edgeBands) {
    let mm = 0;
    let edges = 0;
    for (const p of parts) {
      if (!valid(p)) continue;
      for (const side of SIDES) {
        if (p.edges[side] !== e.id) continue;
        mm += (side.startsWith("length") ? p.length : p.width) * p.quantity;
        edges += p.quantity;
      }
    }
    if (edges > 0) out.push({ bandId: e.id, edges, metres: round3(mm / 1000) });
  }
  return out;
}
