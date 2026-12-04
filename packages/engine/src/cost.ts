import type { DeriveResult } from "./engine.ts";
import { fromMinor, toMinor } from "./money.ts";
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

/** Production cost of a derivation for one workshop, line by line. */
export function computeCost(d: Pick<DeriveResult, "parts" | "hardware" | "cabinets">, profile: CompanyProfile): CostResult {
  const parts = d.parts.filter(valid);
  const out: Array<CostLine & { totalMinor: number }> = [];

  // Board material.
  for (const b of profile.boards) {
    const used = parts.filter((p) => p.boardId === b.id);
    if (used.length === 0) continue;
    const net = used.reduce((s, p) => s + areaM2(p), 0);
    const withWaste = net * (1 + b.wasteFactor);
    const usable = ((b.sheetLength - 2 * b.sheetTrim) * (b.sheetWidth - 2 * b.sheetTrim)) / 1e6;
    const sheets = Math.ceil(withWaste / usable - 1e-9);
    const refs = used.map((p) => p.id);
    if (b.chargeFullSheets) {
      out.push(line({ category: "material", key: b.id, label: b.name, quantity: sheets, unit: "sheet", unitCost: b.sheetPrice,
        totalMinor: toMinor(sheets * b.sheetPrice), refs, details: { netM2: round3(net), withWasteM2: round3(withWaste), sheets } }));
    } else {
      const perM2 = b.sheetPrice / ((b.sheetLength * b.sheetWidth) / 1e6);
      out.push(line({ category: "material", key: b.id, label: b.name, quantity: round3(withWaste), unit: "m2", unitCost: Math.round(perM2 * 100) / 100,
        totalMinor: toMinor(withWaste * perM2), refs, details: { netM2: round3(net), wasteFactor: b.wasteFactor, sheets } }));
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
        mm += (side.startsWith("length") ? p.length : p.width) * p.quantity;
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
  const hwById = new Map(profile.hardware.map((h) => [h.id, h]));
  const mounting = d.hardware.reduce((s, h) => s + (hwById.get(h.hardwareId)?.mountMin ?? 0) * h.quantity, 0);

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
  for (const h of profile.hardware) {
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
