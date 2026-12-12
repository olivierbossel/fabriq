import type { AnyDesignInput, Design } from "./design.ts";
import { fasciaRun, type FrontEdge } from "./align.ts";
import { deriveCabinet, mergeHardware, mergeParts, type DerivedCabinet } from "./derive.ts";
import { isManufacturable, type EngineMessage } from "./messages.ts";
import { EngineInputError } from "./errors.ts";
import { v1PathOf } from "./migrate.ts";
import { designReferenceIssues, parseDesign, parseProfile, resolveCabinet, type ResolvedCabinet } from "./normalize.ts";
import type { HardwareLine, PartLine, RawPart } from "./parts.ts";
import type { CompanyProfile, CompanyProfileInput } from "./profile.ts";
import { runRules } from "./rules.ts";
import { ENGINE_VERSION } from "./version.ts";

/**
 * The worktops and fascias of a design, resolved on the cabinet that carries each one: from the left of the first cabinet it covers
 * to the right of the last (fillers included), plus the overhangs; on the highest of them; as deep as the deepest plus
 * the overhangs. Cabinets stand where the layout puts them (side by side in design order, or where placed).
 */
function resolveWorktops(d: Design, cabinets: ResolvedCabinet[], profile: CompanyProfile): void {
  const xs: number[] = [];
  let cursor = 0;
  for (const c of cabinets) {
    const z = c.placement?.z ?? 0;
    const x = c.placement ? c.placement.x : cursor + c.fillers.left;
    if (!c.placement || (c.placement.rotation === 0 && !z)) cursor = x + c.width + c.fillers.right;
    xs.push(x);
  }
  // A raised cabinet resting on no other cabinet's top hangs on the wall (it takes wall hangers).
  cabinets.forEach((c, i) => {
    const z = c.placement?.z ?? 0;
    if (z <= 0) return;
    const rests = cabinets.some((o, k) => k !== i && Math.abs((o.placement?.z ?? 0) + o.height - z) < 1 && xs[k]! < xs[i]! + c.width && xs[k]! + o.width > xs[i]!);
    if (!rests) c.hung = true;
  });
  // A fascia over `span` cabinets along its top line: one board from its left (fillers included) to the run's right.
  const edges: FrontEdge[] = cabinets.map((c, k) => ({
    left: xs[k]! - c.fillers.left, right: xs[k]! + c.width + c.fillers.right, top: (c.placement?.z ?? 0) + c.height, turned: !!c.placement?.rotation,
  }));
  d.cabinets.forEach((cab, i) => {
    const f = cab.fascia;
    const r = cabinets[i]!;
    if (!f || r.placement?.rotation) return;
    const run = fasciaRun(edges, i, f.span ?? 1);
    const right = edges[run[run.length - 1]!]!.right;
    r.fasciaRun = { x: Math.round((edges[i]!.left - xs[i]!) * 10) / 10, length: Math.round((right - edges[i]!.left) * 10) / 10 };
  });
  d.cabinets.forEach((cab, i) => {
    const w = cab.worktop;
    const r = cabinets[i]!;
    if (!w || r.placement?.rotation) return;
    const idx = cabinets.slice(i, i + (w.span ?? 1)).map((_, k) => i + k);
    const left = Math.min(...idx.map((k) => xs[k]! - cabinets[k]!.fillers.left));
    const right = Math.max(...idx.map((k) => xs[k]! + cabinets[k]!.width + cabinets[k]!.fillers.right));
    const top = Math.max(...idx.map((k) => (cabinets[k]!.placement?.z ?? 0) + cabinets[k]!.height));
    const depth = Math.max(...idx.map((k) => cabinets[k]!.depth));
    const o = { front: w.overhang?.front ?? 0, left: w.overhang?.left ?? 0, right: w.overhang?.right ?? 0, back: w.overhang?.back ?? 0 };
    const board = profile.boards.find((b) => b.id === w.material?.boardId) ?? profile.boards.find((b) => b.id === r.frontBoardId)!;
    const round1 = (v: number) => Math.round(v * 10) / 10;
    r.worktop = {
      x: round1(left - xs[i]! - o.left), y: -o.front, z: round1(top - (r.placement?.z ?? 0)),
      length: round1(right - left + o.left + o.right), depth: round1(depth + o.front + o.back), thickness: w.thickness ?? board.thickness, boardId: board.id,
    };
  });
}

export interface DeriveResult {
  engineVersion: string;
  profileId: string;
  profileVersion: number;
  /** Design with every width and height resolved. */
  cabinets: ResolvedCabinet[];
  parts: PartLine[];
  hardware: HardwareLine[];
  messages: EngineMessage[];
  /** False when any message is blocking. */
  manufacturable: boolean;
}

/**
 * Derive the parts list, hardware list and manufacturing messages of a design (version 1 or 2) for one workshop.
 * Throws `EngineInputError` when the design or profile is invalid; returns messages when the design
 * is valid but not (fully) manufacturable.
 */
export function deriveParts(design: AnyDesignInput | unknown, profileInput: CompanyProfileInput | CompanyProfile): DeriveResult {
  const profile = parseProfile(profileInput as CompanyProfileInput);
  const d = parseDesign(design);
  const refs = designReferenceIssues(d, profile);
  if (refs.length) {
    // A version 1 design hears about its own fields (drawing intake repairs them).
    const v1 = (design as { schemaVersion?: unknown } | null)?.schemaVersion === 1;
    throw new EngineInputError("invalid design", v1 ? refs.map((i) => ({ ...i, path: v1PathOf(i.path) })) : refs);
  }
  const messages: EngineMessage[] = [];
  const cabinets = d.cabinets.map((cab, i) => resolveCabinet(cab, profile, messages, i, d));
  resolveWorktops(d, cabinets, profile);
  const raw: RawPart[] = [];
  const rawHw: DerivedCabinet["hardware"] = [];
  for (const cab of cabinets) {
    const r = deriveCabinet(cab, profile, messages);
    raw.push(...r.parts);
    rawHw.push(...r.hardware);
  }
  const order = cabinets.map((c) => c.id);
  const parts = mergeParts(raw, order);
  const hardware = mergeHardware(rawHw, profile, order);
  messages.push(...runRules({ profile, cabinets, parts }));
  return {
    engineVersion: ENGINE_VERSION,
    profileId: profile.id,
    profileVersion: profile.version,
    cabinets,
    parts,
    hardware,
    messages,
    manufacturable: isManufacturable(messages),
  };
}
