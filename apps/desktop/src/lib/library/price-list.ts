import type { PriceItem, PriceUnit } from "@timbr/ai";
import type { CompanyProfileInput } from "@timbr/engine";

/**
 * Supplier price lists against the company profile: which lines of a list are worth sending to the model, how an
 * extracted line matches a board, edge band or hardware item, the price change it proposes (with unit conversion),
 * and the profile with the accepted changes. Deterministic; the model only reads the list.
 */

export type PricedKind = "board" | "edgeBand" | "hardware";
export type PriceField = "sheetPrice" | "pricePerMeter" | "unitPrice";

export interface PriceChange {
  /** Stable key for the list (kind + code). */
  key: string;
  kind: PricedKind;
  id: string;
  name: string;
  field: PriceField;
  before: number;
  after: number;
  matchedBy: "ref" | "id" | "name";
  source: PriceItem;
}

export interface SkippedLine {
  item: PriceItem;
  reason: { kind: "currency"; currency: string } | { kind: "unit"; unit: PriceUnit } | { kind: "same" };
  /** The profile item it matched, when it did. */
  target?: { kind: PricedKind; id: string };
}

export interface PriceListDiff {
  changes: PriceChange[];
  skipped: SkippedLine[];
  unmatched: PriceItem[];
}

/** Lower case, letters and digits only: "W1000 ST9" and "w1000-st9" are the same reference. */
export const normalise = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

const round2 = (x: number) => Math.round(x * 100) / 100;

type Profileish = Pick<CompanyProfileInput, "boards" | "edgeBands" | "hardware" | "pricing">;

interface Candidate {
  kind: PricedKind;
  id: string;
  name: string;
  ref: string | undefined;
  thickness: number | undefined;
}

function candidates(p: Profileish): Candidate[] {
  return [
    ...p.boards.map((b) => ({ kind: "board" as const, id: b.id, name: b.name, ref: b.supplierRef, thickness: b.thickness })),
    ...p.edgeBands.map((e) => ({ kind: "edgeBand" as const, id: e.id, name: e.name, ref: undefined, thickness: e.thickness })),
    ...p.hardware.map((h) => ({ kind: "hardware" as const, id: h.id, name: h.name, ref: h.supplierRef, thickness: undefined })),
  ];
}

const CATEGORY: Record<PriceItem["category"], PricedKind | null> = { board: "board", edge_band: "edgeBand", hardware: "hardware", other: null };

/** The profile item a line is for: by supplier reference or code (and thickness when both have one), then by exact name. */
export function matchItem(item: PriceItem, profile: Profileish): { target: Candidate; by: PriceChange["matchedBy"] } | null {
  const all = candidates(profile);
  const kind = CATEGORY[item.category];
  const pool = kind ? all.filter((c) => c.kind === kind) : all;
  const thicknessOk = (c: Candidate) => item.thickness === null || c.thickness === undefined || Math.abs(item.thickness - c.thickness) < 0.01;
  const ref = item.ref ? normalise(item.ref) : "";
  if (ref) {
    const byRef = pool.filter((c) => c.ref && normalise(c.ref) === ref && thicknessOk(c));
    if (byRef.length === 1) return { target: byRef[0]!, by: "ref" };
    const byId = pool.filter((c) => normalise(c.id) === ref && thicknessOk(c));
    if (byId.length === 1) return { target: byId[0]!, by: "id" };
  }
  const name = normalise(item.name);
  const byIdInName = pool.filter((c) => normalise(c.id) === name);
  if (byIdInName.length === 1) return { target: byIdInName[0]!, by: "id" };
  const byName = pool.filter((c) => normalise(c.name) === name && thicknessOk(c));
  if (byName.length === 1) return { target: byName[0]!, by: "name" };
  return null;
}

const isPair = (name: string) => /\b(pair|paire|paar|paio|coppia)\b/i.test(name);

/** The price in the profile's unit for that item, or null when the unit does not fit. */
export function convertPrice(item: PriceItem, target: Candidate, profile: Profileish): number | null {
  switch (target.kind) {
    case "board": {
      const b = profile.boards.find((x) => x.id === target.id)!;
      if (item.unit === "sheet" || item.unit === "piece") return round2(item.price);
      if (item.unit === "m2") return round2(item.price * (b.sheetLength / 1000) * (b.sheetWidth / 1000));
      return null;
    }
    case "edgeBand":
      return item.unit === "m" ? round2(item.price) : null;
    case "hardware":
      if (item.unit === "piece" || item.unit === "other") return round2(item.price);
      if (item.unit === "pair") return round2(isPair(target.name) ? item.price : item.price / 2);
      if (item.unit === "pack") return item.packSize ? round2(item.price / item.packSize) : null;
      return null;
  }
}

const FIELD: Record<PricedKind, PriceField> = { board: "sheetPrice", edgeBand: "pricePerMeter", hardware: "unitPrice" };

function currentPrice(kind: PricedKind, id: string, p: Profileish): number {
  if (kind === "board") return p.boards.find((x) => x.id === id)!.sheetPrice;
  if (kind === "edgeBand") return p.edgeBands.find((x) => x.id === id)!.pricePerMeter;
  return p.hardware.find((x) => x.id === id)!.unitPrice;
}

/** The changes a price list proposes for a profile. Lines in another currency are skipped, never converted. */
export function priceListChanges(items: readonly PriceItem[], currency: string | null, profile: Profileish): PriceListDiff {
  const out: PriceListDiff = { changes: [], skipped: [], unmatched: [] };
  const seen = new Set<string>();
  for (const item of items) {
    const m = matchItem(item, profile);
    if (!m) {
      out.unmatched.push(item);
      continue;
    }
    const target = { kind: m.target.kind, id: m.target.id };
    if (currency && currency !== profile.pricing.costCurrency) {
      out.skipped.push({ item, reason: { kind: "currency", currency }, target });
      continue;
    }
    const after = convertPrice(item, m.target, profile);
    if (after === null) {
      out.skipped.push({ item, reason: { kind: "unit", unit: item.unit }, target });
      continue;
    }
    const before = currentPrice(m.target.kind, m.target.id, profile);
    const key = `${m.target.kind}:${m.target.id}`;
    if (after === before) {
      out.skipped.push({ item, reason: { kind: "same" }, target });
      continue;
    }
    // The first line for an item wins; a second one for the same item is a duplicate in the list.
    if (seen.has(key)) continue;
    seen.add(key);
    out.changes.push({ key, kind: m.target.kind, id: m.target.id, name: m.target.name, field: FIELD[m.target.kind], before, after, matchedBy: m.by, source: item });
  }
  return out;
}

/** The profile with the given changes applied (a copy; the input is not changed). */
export function applyPriceChanges<P extends Profileish>(profile: P, changes: readonly PriceChange[]): P {
  const next = structuredClone(profile);
  for (const c of changes) {
    if (c.kind === "board") next.boards.find((x) => x.id === c.id)!.sheetPrice = c.after;
    else if (c.kind === "edgeBand") next.edgeBands.find((x) => x.id === c.id)!.pricePerMeter = c.after;
    else next.hardware.find((x) => x.id === c.id)!.unitPrice = c.after;
  }
  return next;
}

/**
 * The lines worth sending to the model: the header (first lines) and every line that mentions a code, supplier
 * reference or a distinctive name word of the profile's items. Short lists are sent whole.
 */
export function relevantLines(text: string, profile: Profileish, maxWhole = 120): { text: string; kept: number; total: number } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length <= maxWhole) return { text: lines.join("\n"), kept: lines.length, total: lines.length };
  const keys = new Set<string>();
  for (const c of candidates(profile)) {
    keys.add(normalise(c.id));
    if (c.ref) keys.add(normalise(c.ref));
    for (const w of c.name.split(/\s+/)) if (w.length >= 5 && /\p{L}/u.test(w)) keys.add(normalise(w));
  }
  const header = lines.slice(0, 3);
  const kept = lines.slice(3).filter((l) => {
    const n = normalise(l);
    return [...keys].some((k) => k.length >= 3 && n.includes(k));
  });
  return { text: [...header, ...kept].join("\n"), kept: header.length + kept.length, total: lines.length };
}
