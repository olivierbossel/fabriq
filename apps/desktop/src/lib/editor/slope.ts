import type { CabinetPanel } from "../../components/editor/context";
import { setTopSlope, slopeHeightRange, type CompanyProfile, type Design } from "@timbr/engine";

/** Why a cabinet's top cannot slope (the engine refuses it), or null. */
export function slopeBlocked(design: Design, cabinetId: string): "columns" | "overhang" | null {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return null;
  if (cab.columns.some((c) => c.height !== undefined || c.depth !== undefined)) return "columns";
  if (cab.top?.kind === "board" && Object.values(cab.top.overhang ?? {}).some((v) => (v ?? 0) > 0)) return "overhang";
  return null;
}

/**
 * Slopes a cabinet's top down to one side, or makes it level when it already slopes that way (the ⇧L / ⇧R keys and the
 * Slope options). A new slope keeps the low side's height of the other side, or starts 20 % of the width lower
 * (at most 45°, never under what the carcass needs).
 */
export function slopeTop(design: Design, cabinetId: string, low: "left" | "right" | null, profile: CompanyProfile, toggle = false): Design {
  const cab = design.cabinets.find((c) => c.id === cabinetId);
  if (!cab) return design;
  const now = cab.top?.slope;
  if (low === null || (toggle && now?.low === low)) return setTopSlope(design, cabinetId, null, profile);
  if (slopeBlocked(design, cabinetId)) return design;
  const range = slopeHeightRange(design, cabinetId, profile);
  const height = now?.height ?? Math.max(range.min, Math.round((cab.height - cab.width * 0.2) / 10) * 10);
  return setTopSlope(design, cabinetId, { low, height }, profile);
}

/** Opens one of the cabinet menu's panels in the side panel (a key that goes to a field there). */
export const OPEN_PANEL_EVENT = "timbr:editor-panel";
export function openCabinetPanel(panel: CabinetPanel): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(OPEN_PANEL_EVENT, { detail: panel }));
}
