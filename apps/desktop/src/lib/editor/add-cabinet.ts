import { addCabinetBeside, placeBeside, templatesAt, type BelowTemplateId, type Build, type CabinetSide, type CompanyProfile, type Design, type TemplateId, type WallTemplateId } from "@timbr/engine";
import type { Messages } from "../../i18n";

export const SIDES: readonly CabinetSide[] = ["left", "right", "above", "below"];

export interface AddKind {
  kind: TemplateId | WallTemplateId | BelowTemplateId;
  label: string;
}

/** What can be added on a side of a cabinet: the kinds, or why nothing can go there. One list for the "+" buttons and the right-click menu. */
export function addChoice(t: Messages, design: Design, build: Build, profile: CompanyProfile, id: string, side: CabinetSide): { kinds: AddKind[]; reason?: string } {
  const place = placeBeside(design, build.cabinets, profile, id, side);
  if ("refused" in place) return { kinds: [], reason: t.cm.refused[place.refused] };
  return { kinds: templatesAt(place, side).map((kind) => ({ kind, label: kind in t.cm.wall ? t.cm.wall[kind as keyof Messages["cm"]["wall"]] : t.editor.templates[kind as TemplateId] })) };
}

/** Adds a cabinet of that kind on that side; null when nothing changed. A box that is not on the floor row is named a wall unit. */
export function addCabinet(t: Messages, design: Design, build: Build, profile: CompanyProfile, id: string, side: CabinetSide, kind: AddKind["kind"], glass: boolean): { design: Design; cabinetId: string } | null {
  const r = addCabinetBeside(design, build.cabinets, profile, id, side, kind, kind in t.cm.wall ? (side === "below" ? t.cm.cabinetUnder : t.cm.wallUnit) : undefined, { glass });
  return r.ref && r.design !== design ? { design: r.design, cabinetId: r.ref.cabinetId } : null;
}
