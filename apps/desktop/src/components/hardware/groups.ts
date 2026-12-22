import { FOOT_SPACING, HARDWARE_ROLES, hardwareOf, lookup, refOfPath, type Build, type CompanyProfile, type Design, type HardwareLine, type HardwareRole } from "@timbr/engine";
import type { Messages } from "../../i18n";
import { modelName } from "./HardwarePicker";

/* The furniture's fittings grouped by role, shared by the Hardware step, Design's cabinet panel and Build's inspector. */

export type GroupKey = HardwareRole | "handle" | "other";
export const ORDER: readonly GroupKey[] = [...HARDWARE_ROLES, "handle", "other"];
/** Highest count a piece takes (the design's limits). */
export const MAX: Partial<Record<HardwareRole, number>> = { hinge: 8, wideHinge: 8, glassHinge: 8, foot: 24, wallHanger: 8 };

export interface Piece { cabinetId: string; source: string; quantity: number; rule?: number; hardwareId: string; label: string }
export interface Group { key: GroupKey; quantity: number; ids: string[]; pieces: Piece[] }

export const pickable = (k: GroupKey): k is HardwareRole => k !== "handle" && k !== "other";

/** The groups of the list: one per role, in the order of roles, with their pieces labelled by cabinet. */
export function groupsOf(t: Messages, lines: HardwareLine[], design: Design, cabinets: Build["cabinets"]): Group[] {
  const byKey = new Map<GroupKey, Group>();
  const cabName = (id: string) => {
    const i = cabinets.findIndex((c) => c.id === id);
    return cabinets[i]?.name ?? `${t.editor.cabinet} ${i + 1}`;
  };
  for (const l of lines) {
    const key: GroupKey = l.role && (HARDWARE_ROLES as readonly string[]).includes(l.role) ? (l.role as HardwareRole) : l.kind === "handle" ? "handle" : "other";
    const g = byKey.get(key) ?? { key, quantity: 0, ids: [], pieces: [] };
    byKey.set(key, g);
    g.quantity += l.quantity;
    if (!g.ids.includes(l.hardwareId)) g.ids.push(l.hardwareId);
    const pieces: Array<{ source: string; quantity: number; rule?: number }> = l.pieces ?? l.sources.map((source) => ({ source, quantity: l.quantity / l.sources.length }));
    for (const p of pieces) {
      const known = g.pieces.find((x) => x.source === p.source);
      if (known) known.quantity += p.quantity;
      else g.pieces.push({ cabinetId: l.cabinetId, source: p.source, quantity: p.quantity, ...(p.rule !== undefined ? { rule: p.rule } : {}), hardwareId: l.hardwareId, label: "" });
    }
  }
  // Labels: the cabinet, then the kind of piece and its number in that cabinet.
  for (const g of byKey.values()) {
    const seen = new Map<string, number>();
    for (const p of g.pieces) {
      const cab = cabName(p.cabinetId);
      const ref = refOfPath(design, p.source);
      let kind: keyof Messages["hw"]["piece"] = "other";
      if (!ref || (ref.columnId === undefined)) kind = "cabinet";
      else if (/\/drawer\d+$/.test(p.source) || g.key === "slide") kind = "drawer";
      else if (g.key === "shelfPin") kind = "shelves";
      else if (ref.nodeId !== undefined) {
        const f = lookup(design, ref).hit?.node.front;
        kind = f?.kind === "lift_up" || f?.kind === "drop_down" ? "flap" : f ? "door" : "other";
      }
      const n = (seen.get(`${p.cabinetId}|${kind}`) ?? 0) + 1;
      seen.set(`${p.cabinetId}|${kind}`, n);
      p.label = kind === "cabinet" ? t.hw.piece.cabinet(cab) : t.hw.piece[kind](cab, n);
    }
  }
  return ORDER.filter((k) => byKey.has(k)).map((k) => byKey.get(k)!);
}

/** How the count of a role is worked out, for its tooltip. */
export function ruleText(t: Messages, profile: CompanyProfile, key: GroupKey): string {
  const r = t.hw.rules;
  const fig = (v: number) => String(v);
  switch (key) {
    case "hinge": case "wideHinge": case "glassHinge": {
      const c = profile.construction;
      const rows = c.hingeTable.map((row) => r.row(row.count, fig(row.maxDoorHeight))).join(", ");
      const extra = c.hingeWidthExtra && c.hingeWidthExtra.add > 0 ? r.extra(c.hingeWidthExtra.add, fig(c.hingeWidthExtra.over)) : "";
      return r.hinge(rows, extra);
    }
    case "slide": return r.slide;
    case "shelfPin": return r.shelfPin;
    case "connector": return r.connector;
    case "foot": {
      const base = profile.construction.base;
      return base.type === "plinth" && (base.rearPlinth ?? "feet") === "feet" ? r.footGrid(FOOT_SPACING) : r.foot(4);
    }
    case "wallHanger": return r.wallHanger(2);
    default: return r.one;
  }
}

/** The model a group uses, or "several" when its pieces differ (runners: one name per series, whatever the lengths). */
export function groupModel(t: Messages, profile: CompanyProfile, g: Group): string | undefined {
  const h = t.hw;
  if (g.ids.length > 1 && g.key !== "slide") return h.picker.several;
  if (g.key === "slide") {
    const names = [...new Set(g.ids.map((id) => modelName(t, profile, "slide", id) ?? hardwareOf(profile, id)?.name ?? id))];
    return names.length > 1 ? h.picker.several : names[0];
  }
  const id = g.ids[0];
  return (pickable(g.key) ? modelName(t, profile, g.key, id) : undefined) ?? hardwareOf(profile, id)?.name ?? id;
}
