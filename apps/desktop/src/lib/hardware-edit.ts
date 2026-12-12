import { lookup, refOfPath, type Build, type Design, type HardwareRole } from "@timbr/engine";

/** Roles whose count can be set per piece: a front's hinges, a cabinet's feet and wall hangers. */
export const COUNTED_ROLES: ReadonlySet<HardwareRole> = new Set(["hinge", "wideHinge", "glassHinge", "foot", "wallHanger"]);
const HINGES: ReadonlySet<HardwareRole> = new Set(["hinge", "wideHinge", "glassHinge"]);

/**
 * The model of a role for the whole furniture (`defaults.hardware`), or for one cabinet (`cabinet.hardware`) when
 * `cabinetId` is given; `undefined` clears the choice (the workshop's model, or the furniture's for a cabinet).
 */
export function withRoleModel(design: Design, role: HardwareRole, id: string | undefined, cabinetId?: string): Design {
  const next = structuredClone(design);
  const holder = cabinetId === undefined ? (next.defaults ??= {}) : next.cabinets.find((c) => c.id === cabinetId);
  if (!holder) return design;
  const choices = { ...(holder.hardware ?? {}) };
  if (id === undefined) delete choices[role];
  else choices[role] = id;
  if (Object.keys(choices).length > 0) holder.hardware = choices;
  else delete holder.hardware;
  return next;
}

/**
 * The count of a role on one piece, as the design stores it: hinges per leaf on a front, feet or hangers on a cabinet.
 * `undefined` goes back to the rule. Null when the piece takes no count (shelf pins follow the shelves).
 */
export function withPieceCount(design: Design, role: HardwareRole, source: string, count: number | undefined): Design | null {
  if (!COUNTED_ROLES.has(role)) return null;
  const next = structuredClone(design);
  const ref = refOfPath(next, source);
  if (!ref) return null;
  if (HINGES.has(role)) {
    const front = lookup(next, ref).hit?.node.front;
    if (!front) return null;
    const hinges = { ...(front.hinges ?? {}) };
    if (count === undefined) delete hinges.count;
    else hinges.count = count;
    if (Object.keys(hinges).length > 0) front.hinges = hinges;
    else delete front.hinges;
    return next;
  }
  const cab = next.cabinets.find((c) => c.id === ref.cabinetId);
  if (!cab) return null;
  const key = role === "foot" ? "feet" : "hangers";
  if (count === undefined) delete cab[key];
  else cab[key] = { count };
  return next;
}

/** Leaves of the front at `source` (2 for a pair of doors), for hinge counts given per leaf. */
export function leavesAt(design: Design, source: string): number {
  const ref = refOfPath(design, source);
  const front = ref ? lookup(design, ref).hit?.node.front : undefined;
  return front?.kind === "double" ? 2 : 1;
}

/** Whether a drawing's piece (a front leaf, a drawer front) belongs to a hardware piece's source. */
export function sourceMatches(piece: string, drawn: string): boolean {
  if (drawn === piece || drawn.startsWith(`${piece}/`)) return true;
  // Drawers: the hardware names `node/drawerK`, the drawing `node/element/drawerK`.
  const m = /^(.*)\/(drawer\d+)$/.exec(piece);
  return !!m && drawn.startsWith(`${m[1]}/`) && drawn.endsWith(`/${m[2]}`);
}

/** What the build gives a piece for some roles: its quantity, the rule's, and the model used (the first one). */
export function fittingAt(build: Build, roles: readonly HardwareRole[], match: (source: string) => boolean): { quantity: number; rule: number | undefined; hardwareId: string | undefined } {
  let quantity = 0;
  let rule: number | undefined;
  let hardwareId: string | undefined;
  for (const l of build.hardware) {
    if (!l.role || !(roles as readonly string[]).includes(l.role)) continue;
    for (const p of l.pieces ?? []) {
      if (!match(p.source)) continue;
      quantity += p.quantity;
      rule = (rule ?? 0) + (p.rule ?? p.quantity);
      hardwareId ??= l.hardwareId;
    }
  }
  return { quantity, rule, hardwareId };
}
