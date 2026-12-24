import { bandLength } from "./depth-corners.ts";
import { materialKey, materialsOf } from "./textures.ts";
import { hardwareOf } from "./hardware-catalog.ts";
import type { DeriveResult } from "./engine.ts";
import { fromMinor, toMinor } from "./money.ts";
import type { NestingResult } from "./nesting.ts";
import type { PartLine } from "./parts.ts";
import type { CompanyProfile } from "./profile.ts";

export type CostCategory = "material" | "edging" | "machine" | "hardware" | "fixed";
export type CostUnit = "m2" | "sheet" | "m" | "min" | "pcs" | "order" | "cabinet";

/** One traceable cost line. Amounts are decimals in the profile's cost currency. */
export interface CostLine {
  category: CostCategory;
  /** Board, edge band, machine or hardware id; "order" or "cabinet" for fixed costs. */
  key: string;
  label: string;
  quantity: number;
  unit: CostUnit;
  unitCost: number;
  total: number;
  /** Ids of the part lines (P01...) or hardware items the line comes from. */
  refs: string[];
  /** Extra figures a joiner checks the line with. */
  details?: Record<string, number>;
}

export interface CostResult {
  currency: string;
  lines: CostLine[];
  /** Sum of the line totals. */
  total: number;
  weightKg: number;
}

const round3 = (v: number) => Math.round(v * 1000 + 1e-9) / 1000;
const valid = (p: PartLine) => p.length > 0 && p.width > 0;
const areaM2 = (p: PartLine) => (p.length * p.width * p.quantity) / 1e6;
const SIDES = ["length1", "length2", "width1", "width2"] as const;

function line(l: Omit<CostLine, "total"> & { totalMinor: number }): CostLine & { totalMinor: number } {
  return { ...l, total: fromMinor(l.totalMinor) };
}

/**
 * Production cost of a derivation for one workshop, line by line. With the profile's material mode "optimised", board
 * material comes from `nesting` (the cutting plan of these parts); without it (not computed yet) it falls back to the
 * area estimate and the line says so (`details.estimated`).
 */
export function computeCost(d: Pick<DeriveResult, "parts" | "hardware" | "cabinets">, profile: CompanyProfile, nesting?: NestingResult | null): CostResult {
  const parts = d.parts.filter(valid);
  const out: Array<CostLine & { totalMinor: number }> = [];
  const optimised = profile.nesting.mode === "optimised";

  // Board material.
  for (const { board: b, decor, parts: used } of materialsOf(parts, profile.boards)) {
    const key = materialKey({ boardId: b.id, decor });
    const net = used.reduce((s, p) => s + areaM2(p), 0);
    const refs = used.map((p) => p.id);
    const sheetM2 = (b.sheetLength * b.sheetWidth) / 1e6;
    const perM2 = b.sheetPrice / sheetM2;
    const nested = optimised ? nesting?.boards.find((x) => materialKey(x) === key) : undefined;
    if (nested) {
      // The cutting plan: whole sheets, less the reusable offcuts credited back on boards charged by area.
      const sheets = nested.sheets.length + nested.unplaced.length;
      const usage = sheets > 0 ? round3(nested.partArea / (sheets * sheetM2)) : 0;
      const offcutM2 = round3(nested.offcutArea);
      if (b.chargeFullSheets) {
        out.push(line({ category: "material", key, label: b.name, quantity: sheets, unit: "sheet", unitCost: b.sheetPrice,
          totalMinor: toMinor(sheets * b.sheetPrice), refs, details: { netM2: round3(net), sheets, usage, offcutM2, nested: 1 } }));
      } else {
        const credit = profile.nesting.offcutCredit;
        const charged = sheets * sheetM2 - nested.offcutArea * credit;
        out.push(line({ category: "material", key, label: b.name, quantity: round3(charged), unit: "m2", unitCost: Math.round(perM2 * 100) / 100,
          totalMinor: toMinor(charged * perM2), refs, details: { netM2: round3(net), sheets, usage, offcutM2, offcutCredit: credit, nested: 1 } }));
      }
      continue;
    }
    const withWaste = net * (1 + b.wasteFactor);
    const usable = ((b.sheetLength - 2 * b.sheetTrim) * (b.sheetWidth - 2 * b.sheetTrim)) / 1e6;
    const sheets = Math.ceil(withWaste / usable - 1e-9);
    const usage = round3(Math.min(1, withWaste / (sheets * usable)));
    const estimated: Record<string, number> = optimised ? { estimated: 1 } : {};
    if (b.chargeFullSheets) {
      out.push(line({ category: "material", key, label: b.name, quantity: sheets, unit: "sheet", unitCost: b.sheetPrice,
        totalMinor: toMinor(sheets * b.sheetPrice), refs, details: { netM2: round3(net), withWasteM2: round3(withWaste), sheets, usage, ...estimated } }));
    } else {
      out.push(line({ category: "material", key, label: b.name, quantity: round3(withWaste), unit: "m2", unitCost: Math.round(perM2 * 100) / 100,
        totalMinor: toMinor(withWaste * perM2), refs, details: { netM2: round3(net), wasteFactor: b.wasteFactor, sheets, usage, ...estimated } }));
    }
  }

  // Edge banding.
  let bandedEdges = 0;
  let bandedMetres = 0;
  const bandedParts = new Set<string>();
  for (const e of profile.edgeBands) {
    let mm = 0;
    let edges = 0;
    const refs = new Set<string>();
    for (const p of parts) {
      for (const side of SIDES) {
        if (p.edges[side] !== e.id) continue;
        mm += bandLength(p, side) * p.quantity;
        edges += p.quantity;
        refs.add(p.id);
        bandedParts.add(p.id);
      }
    }
    if (edges === 0) continue;
    const metres = mm / 1000;
    bandedEdges += edges;
    bandedMetres += metres;
    out.push(line({ category: "edging", key: e.id, label: e.name, quantity: round3(metres), unit: "m", unitCost: e.pricePerMeter,
      totalMinor: toMinor(metres * e.pricePerMeter), refs: [...refs], details: { edges } }));
  }

  // Machine time.
  const pieces = parts.reduce((s, p) => s + p.quantity, 0);
  const cutMetres = parts.reduce((s, p) => s + ((p.length + p.width) * p.quantity) / 1000, 0);
  const opsOf = (p: PartLine) => p.operations.holes + p.operations.hingeCups + p.operations.grooves;
  const machined = parts.filter((p) => opsOf(p) > 0);
  const machinedPieces = machined.reduce((s, p) => s + p.quantity, 0);
  const operations = machined.reduce((s, p) => s + opsOf(p) * p.quantity, 0);
  const bandedPieces = parts.filter((p) => bandedParts.has(p.id)).reduce((s, p) => s + p.quantity, 0);
  const mounting = d.hardware.reduce((s, h) => s + (hardwareOf(profile, h.hardwareId)?.mountMin ?? 0) * h.quantity, 0);

  for (const m of profile.machines) {
    let minutes = 0;
    let refs: string[] = [];
    switch (m.kind) {
      case "panel_saw":
        minutes = m.perPartMin * pieces + m.perMeterMin * cutMetres;
        refs = parts.map((p) => p.id);
        break;
      case "edge_bander":
        minutes = m.perPartMin * bandedPieces + m.perOperationMin * bandedEdges + m.perMeterMin * bandedMetres;
        refs = [...bandedParts];
        break;
      case "cnc":
      case "drill":
        minutes = m.perPartMin * machinedPieces + m.perOperationMin * operations;
        refs = machined.map((p) => p.id);
        break;
      case "assembly":
        minutes = m.perPartMin * pieces + mounting;
        refs = [...parts.map((p) => p.id), ...new Set(d.hardware.map((h) => h.hardwareId))];
        break;
      case "other":
        minutes = m.perPartMin * pieces;
        refs = parts.map((p) => p.id);
        break;
    }
    if (minutes <= 0) continue;
    const mins = Math.round(minutes * 100) / 100;
    out.push(line({ category: "machine", key: m.id, label: m.name, quantity: mins, unit: "min", unitCost: Math.round((m.hourlyRate / 60) * 10000) / 10000,
      totalMinor: toMinor((minutes / 60) * m.hourlyRate), refs, details: { hourlyRate: m.hourlyRate } }));
  }

  // Hardware, across cabinets.
  const hwQty = new Map<string, number>();
  for (const h of d.hardware) hwQty.set(h.hardwareId, (hwQty.get(h.hardwareId) ?? 0) + h.quantity);
  // The workshop's items in their order, then standard-catalog items it has not priced (at 0).
  const items = [...profile.hardware, ...[...hwQty.keys()].filter((id) => !profile.hardware.some((h) => h.id === id)).map((id) => hardwareOf(profile, id)).filter((h) => h !== undefined)];
  for (const h of items) {
    const q = hwQty.get(h.id);
    if (!q) continue;
    out.push(line({ category: "hardware", key: h.id, label: h.name, quantity: q, unit: "pcs", unitCost: h.unitPrice, totalMinor: toMinor(q * h.unitPrice), refs: [h.id] }));
  }

  // Fixed costs.
  const pr = profile.pricing;
  if (pr.perOrderFixed > 0) {
    out.push(line({ category: "fixed", key: "order", label: "Per order", quantity: 1, unit: "order", unitCost: pr.perOrderFixed, totalMinor: toMinor(pr.perOrderFixed), refs: [] }));
  }
  if (pr.perCabinetFixed > 0 && d.cabinets.length > 0) {
    out.push(line({ category: "fixed", key: "cabinet", label: "Per cabinet", quantity: d.cabinets.length, unit: "cabinet", unitCost: pr.perCabinetFixed,
      totalMinor: toMinor(d.cabinets.length * pr.perCabinetFixed), refs: d.cabinets.map((c) => c.id) }));
  }

  const totalMinor = out.reduce((s, l) => s + l.totalMinor, 0);
  const density = new Map(profile.boards.map((b) => [b.id, b.densityKgM3]));
  const kg = parts.reduce((s, p) => s + areaM2(p) * (p.thickness / 1000) * (density.get(p.boardId) ?? 0), 0);

  return {
    currency: pr.costCurrency,
    lines: out.map(({ totalMinor: _, ...l }) => l),
    total: fromMinor(totalMinor),
    weightKg: Math.round(kg * 10 + 1e-9) / 10,
  };
}
