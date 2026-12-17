import { isCabinetBoard, lookup, trimIdOfSource, type Build, type Design, type PieceRef } from "@timbr/engine";
import { FRONT_ROLES } from "../preview3d";
import { editorTargets, openingAt, type OpeningTarget } from "../editor/hits";
import { selectionKey, selectionOfPath, type Selection } from "../editor/selection";
import type { DesignHit } from "./design";

/** What a right click in Design landed on, from what each view knows about it. */

type Shown = Pick<Build, "cabinets" | "parts" | "layout">;
export interface NicheAt { opening: OpeningTarget; at: number; u: number }

const openingsOf = (build: Shown, cabinetId: string) => {
  const c = build.cabinets.find((x) => x.id === cabinetId);
  return c ? editorTargets(c) : null;
};

/** The niche at a point of a cabinet's front view (mm from its left side and from its own floor). */
export function nicheAt(build: Shown, cabinetId: string, x: number, z: number): NicheAt | undefined {
  const t = openingsOf(build, cabinetId);
  const o = t && openingAt(t.openings, x, z);
  return o ? { opening: o, at: Math.max(0, Math.min(o.h, z - o.z)), u: x - o.x } : undefined;
}

/** A part source, a compartment's path or a cabinet's id. */
export function hitOfSource(design: Design, build: Shown, source: string, piece?: PieceRef): DesignHit {
  const role = build.parts.find((p) => p.sources.includes(source))?.role;
  const own = piece ?? (role && { source, role });
  const trim = trimIdOfSource(source);
  if (trim) return { kind: "trim", id: trim, piece: own };
  const s = selectionOfPath(design, source);
  if (!s) return { kind: "empty" };
  if (s.kind === "cabinet" && !isCabinetBoard(source)) return { kind: "cabinet", cabinetId: s.ref.cabinetId };
  if (s.kind === "compartment") return hitOfSelection(design, build, s);
  // Only a board of the cabinet itself is picked alone; another piece is the one its selection names.
  return { kind: "piece", selection: s, piece: piece || isCabinetBoard(source) ? own : undefined };
}

/** For the keyboard: what is selected. */
export function hitOfSelection(design: Design, build: Shown, s: Selection, piece?: PieceRef): DesignHit {
  if (s.kind === "compartment" && !lookup(design, s.ref).hit?.node.split) {
    const path = selectionKey(s);
    const opening = openingsOf(build, s.ref.cabinetId)?.openings.find((o) => o.path === path);
    if (opening) return { kind: "niche", opening, at: opening.h / 2, u: opening.w / 2 };
  }
  if (s.kind === "cabinet" && !piece) return { kind: "cabinet", cabinetId: s.ref.cabinetId };
  return { kind: "piece", selection: s, piece };
}

/** A point of a cabinet's front view: a shelf or a rail within `near` mm, else the niche, else the cabinet. */
export function hitInCabinet(build: Shown, cabinetId: string, x: number, z: number, near: number): DesignHit {
  const line = openingsOf(build, cabinetId)?.positioned.find((p) => x >= p.x1 && x <= p.x2 && Math.abs(z - p.z) <= near);
  if (line) return { kind: "piece", selection: { kind: "element", ref: line.ref } };
  const niche = nicheAt(build, cabinetId, x, z);
  return niche ? { kind: "niche", ...niche } : { kind: "cabinet", cabinetId };
}

/**
 * A piece of the 3D view. `at`: a point just in front of the face pointed at, in the layout: the back of a cabinet is
 * what one sees of a niche, so the niche comes first there; on another board it is one more thing to act on.
 */
export function hitOfPiece(design: Design, build: Shown, piece: PieceRef, at: { x: number; y: number; z: number } | null): DesignHit {
  const hit = hitOfSource(design, build, piece.source, piece);
  if (hit.kind !== "piece" || !at || FRONT_ROLES.has(piece.role)) return hit;
  const id = hit.selection.ref.cabinetId;
  const c = build.layout.cabinets.find((x) => x.cabinetId === id);
  if (!c) return hit;
  const turn = (-c.rotation * Math.PI) / 180;
  const [dx, dy] = [at.x - c.x, at.y - c.y];
  const niche = nicheAt(build, id, dx * Math.cos(turn) - dy * Math.sin(turn), at.z - c.z);
  if (!niche) return hit;
  return piece.role === "back" ? { kind: "niche", ...niche, board: piece } : { ...hit, niche };
}
