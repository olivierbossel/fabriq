import { resolvedY } from "./depth-position.ts";
import { partDecor } from "./textures.ts";
import { PLAN_CORNERS, type AnyDesignInput, type Design, type PlanCorners } from "./design.ts";
import { fasciasOf, unitSource, worktopsOf, type FrontEdge } from "./trims.ts";
import { bottomInset, planRadiusMax } from "./corners.ts";
import { plinthRows } from "./plinths.ts";
import { resolvePieceDepths } from "./piece-depth.ts";
import { footInsets, plinthFeet } from "./feet.ts";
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
 * The worktops, fascias and plinth boards of a design, resolved on the cabinet that carries each one: from the left of the first cabinet it covers
 * to the right of the last (fillers included), plus the overhangs; on the highest of them; as deep as the deepest plus
 * the overhangs. Cabinets stand where the layout puts them (side by side in design order, or where placed).
 */
function resolveWorktops(d: Design, cabinets: ResolvedCabinet[], profile: CompanyProfile, messages: EngineMessage[] = []): void {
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
  // A fascia: one board from the left of its first cabinet (fillers included) to the right of its last.
  const edges: FrontEdge[] = cabinets.map((c, k) => ({
    left: xs[k]! - c.fillers.left, right: xs[k]! + c.width + c.fillers.right, top: (c.placement?.z ?? 0) + c.height, turned: !!c.placement?.rotation,
  }));
  const index = new Map(cabinets.map((c, k) => [c.id, k]));
  for (const f of fasciasOf(d)) {
    const i = index.get(f.from)!;
    const j = index.get(f.to ?? f.from)!;
    const r = cabinets[i]!;
    if (r.placement?.rotation) continue;
    const right = Math.max(edges[i]!.right, edges[j]!.right);
    r.fasciaRun = { x: Math.round((edges[i]!.left - xs[i]!) * 10) / 10, length: Math.round((right - edges[i]!.left) * 10) / 10 };
    // Every cabinet under it on its top line knows it (the views draw its share over each).
    edges.forEach((e, k) => {
      if (!e.turned && Math.abs(e.top - edges[i]!.top) < 1 && e.left >= edges[i]!.left - 1 && e.right <= right + 1) cabinets[k]!.fasciaOver = { id: f.id, height: f.height };
    });
  }
  // The plinth front: one board under the floor cabinets side by side on the same plinth (height, setback, front line),
  // but where the design cuts it (`base.split`) or has none (`base.front`).
  for (const ids of plinthRows(d, cabinets)) {
    const row = ids.map((id) => index.get(id)!);
    for (let i = 0; i < row.length;) {
      const first = row[i]!;
      const c = cabinets[first]!;
      let last = first;
      i++;
      if (!c.plinthFront) continue;
      for (; i < row.length && cabinets[row[i]!]!.plinthFront && !d.cabinets[row[i]!]!.base?.split; i++) {
        last = row[i]!;
        delete cabinets[last]!.plinthFront;
        cabinets[last]!.plinthId = c.plinthFront.id;
      }
      // Its ends keep clear of a rounded bottom corner (where no filler stands beside it).
      const il = cabinets[first]!.fillers.left ? 0 : bottomInset(cabinets[first]!, "left");
      const ir = cabinets[last]!.fillers.right ? 0 : bottomInset(cabinets[last]!, "right");
      c.plinthFront = { ...c.plinthFront, x: Math.round((edges[first]!.left - xs[first]! + il) * 10) / 10, length: Math.round((edges[last]!.right - edges[first]!.left - il - ir) * 10) / 10 };
    }
  }
  resolvePieceDepths(d, cabinets, profile);
  // The rear plinth board: one per cabinet, so that each cabinet can stand on its own; or, when the workshop chooses
  // it, one behind the cabinets of a row whose backs are on one line, of the same board, cut where the front board is cut.
  if (profile.construction.base.rearPlinth === "row") {
    const rear = (k: number) => resolvedY(cabinets[k]!) + Math.min(...cabinets[k]!.columns.map((col) => col.depth)) - (cabinets[k]!.sideCorners?.bottomBack?.radius ?? 0);
    const own = (k: number) => !d.cabinets[k]!.removed?.includes("plinthRear");
    for (const ids of plinthRows(d, cabinets)) {
      const row = ids.map((id) => index.get(id)!);
      for (let i = 0; i < row.length;) {
        const first = row[i]!;
        let last = first;
        i++;
        if (!own(first)) continue;
        for (; i < row.length; i++) {
          const k = row[i]!;
          if (!own(k) || d.cabinets[k]!.base?.split || Math.abs(rear(k) - rear(first)) > 0.5 || cabinets[k]!.carcassBoardId !== cabinets[first]!.carcassBoardId) break;
          last = k;
          cabinets[k]!.plinthRearIn = cabinets[first]!.id;
        }
        if (last !== first) cabinets[first]!.plinthRearRun = { length: Math.round((xs[last]! + cabinets[last]!.width - xs[first]!) * 10) / 10 };
      }
    }
  }
  // A rear board keeps clear of a rounded bottom corner at its ends, as the front one does.
  for (const c of cabinets) {
    if (c.base.kind !== "plinth" || c.baseHeight <= 0 || c.plinthRearIn) continue;
    const run = cabinets.filter((k) => k.plinthRearIn === c.id);
    const tail = run[run.length - 1] ?? c;
    const il = bottomInset(c, "left", "back"), ir = bottomInset(tail, "right", "back");
    if (il || ir) c.plinthRearRun = { x: il, length: Math.round(((c.plinthRearRun?.length ?? c.width) - il - ir) * 10) / 10 };
  }
  // Or no rear board: adjustable feet in the corners of each cabinet, the front row behind the plinth front board.
  if (profile.construction.base.rearPlinth === "feet") {
    const fronts = new Map(cabinets.flatMap((c) => (c.plinthFront ? [[c.plinthFront.id, c.plinthFront] as const] : [])));
    for (const c of cabinets) {
      if (c.base.kind !== "plinth" || c.baseHeight <= 0) continue;
      const pf = c.plinthId ? fronts.get(c.plinthId) : undefined;
      const board = pf ? profile.boards.find((b) => b.id === (pf.boardId ?? c.carcassBoardId)) : undefined;
      c.plinthFeet = plinthFeet(c.width, Math.min(...c.columns.map((col) => col.depth)), (c.pieceDepths?.[c.plinthId ?? ""]?.y ?? c.base.setback) + (board?.thickness ?? 0), c.feet, footInsets(c));
    }
  }
  for (const w of worktopsOf(d)) {
    const i = index.get(w.cabinets[0]!)!;
    const r = cabinets[i]!;
    if (r.placement?.rotation) continue;
    const idx = w.cabinets.map((id) => index.get(id)!);
    const left = Math.min(...idx.map((k) => xs[k]! - cabinets[k]!.fillers.left));
    const right = Math.max(...idx.map((k) => xs[k]! + cabinets[k]!.width + cabinets[k]!.fillers.right));
    const top = Math.max(...idx.map((k) => (cabinets[k]!.placement?.z ?? 0) + cabinets[k]!.height));
    // From the frontmost front to the deepest back of the cabinets it covers, in the carrier's frame.
    const front = Math.min(...idx.map((k) => resolvedY(cabinets[k]!)));
    const depth = Math.max(...idx.map((k) => resolvedY(cabinets[k]!) + cabinets[k]!.depth)) - front;
    const o = { front: w.overhang?.front ?? 0, left: w.overhang?.left ?? 0, right: w.overhang?.right ?? 0, back: w.overhang?.back ?? 0 };
    const board = profile.boards.find((b) => b.id === w.material?.boardId) ?? profile.boards.find((b) => b.id === r.frontBoardId)!;
    const round1 = (v: number) => Math.round(v * 10) / 10;
    r.worktop = {
      id: w.id,
      x: round1(left - xs[i]! - o.left), y: round1(front - resolvedY(r) - o.front), z: round1(top - (r.placement?.z ?? 0)),
      length: round1(right - left + o.left + o.right), depth: round1(depth + o.front + o.back), thickness: w.thickness ?? board.thickness, boardId: board.id,
    };
    // Rounded corners seen from above, each no larger than half the worktop's shorter side (corners.ts).
    if (w.plan) {
      const max = planRadiusMax(r.worktop.length, r.worktop.depth);
      const plan: PlanCorners = {};
      for (const k of PLAN_CORNERS) {
        const v = w.plan[k];
        if (!v) continue;
        if (v > max) messages.push({ code: "corner_radius", level: "blocking", cabinetId: r.id, path: unitSource(w.id), params: { corner: k, radius: v, min: 0, max } });
        else plan[k] = v;
      }
      if (Object.keys(plan).length) r.worktop.plan = plan;
    }
    for (const k of idx) cabinets[k]!.worktopOver = { id: w.id, z: round1(top - (cabinets[k]!.placement?.z ?? 0)), thickness: r.worktop.thickness };
  }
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
  resolveWorktops(d, cabinets, profile, messages);
  const raw: RawPart[] = [];
  const rawHw: DerivedCabinet["hardware"] = [];
  for (const cab of cabinets) {
    const r = deriveCabinet(cab, profile, messages);
    for (const p of r.parts) {
      const { decor, grain } = partDecor(d, profile, p);
      raw.push({ ...p, ...(decor ? { decor } : {}), ...(grain ? { grain: "length" as const } : {}) });
    }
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
