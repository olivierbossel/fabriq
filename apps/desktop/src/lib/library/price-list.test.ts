import type { PriceItem } from "@timbr/ai";
import { diffProfiles, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { applyPriceChanges, matchItem, priceListChanges, relevantLines } from "./price-list";

const profile = sampleSwissWorkshop;
const item = (o: Partial<PriceItem>): PriceItem => ({ ref: null, name: "", category: "other", thickness: null, price: 1, unit: "piece", packSize: null, ...o });

const list: PriceItem[] = [
  item({ ref: "W1000 ST9", name: "Premium White 19", category: "board", thickness: 19, price: 14.1, unit: "m2" }),
  item({ ref: "w1000-st9", name: "Premium White 16", category: "board", thickness: 16, price: 68.5, unit: "sheet" }),
  item({ name: "ABS 1 mm W1000", category: "edge_band", thickness: 1, price: 0.6, unit: "m" }),
  item({ name: "Full-extension slide 400 (pair)", category: "hardware", price: 41, unit: "pair" }),
  item({ ref: "pin-5", name: "Shelf pins", category: "hardware", price: 15, unit: "pack", packSize: 100 }),
  item({ ref: "XYZ-1", name: "Something else", category: "hardware", price: 3 }),
  item({ name: "Raw hardboard", category: "board", price: 22, unit: "m" }),
];

describe("price list matching", () => {
  it("matches by reference with thickness, by name, by code; converts m², pairs and packs", () => {
    const d = priceListChanges(list, "CHF", profile);
    expect(d.changes.map((c) => [c.kind, c.id, c.field, c.before, c.after, c.matchedBy])).toEqual([
      // 14.10 CHF/m² × 2.8 m × 2.07 m
      ["board", "W1000-19", "sheetPrice", 78, 81.72, "ref"],
      ["board", "W1000-16", "sheetPrice", 66, 68.5, "ref"],
      ["edgeBand", "ABS-W1000-1", "pricePerMeter", 0.55, 0.6, "name"],
      ["hardware", "pin-5", "unitPrice", 0.12, 0.15, "id"],
    ]);
    // The slide pair already costs 41: no change. Raw hardboard by the metre does not fit a board.
    expect(d.skipped.map((s) => [s.target?.id, s.reason.kind])).toEqual([["slide-400", "same"], ["HDF-3", "unit"]]);
    expect(d.unmatched.map((u) => u.ref)).toEqual(["XYZ-1"]);
  });

  it("a reference shared by two thicknesses needs the thickness", () => {
    expect(matchItem(item({ ref: "W1000 ST9", name: "x", category: "board" }), profile)).toBeNull();
    expect(matchItem(item({ ref: "W1000 ST9", name: "x", category: "board", thickness: 16 }), profile)?.target.id).toBe("W1000-16");
  });

  it("another currency is listed as skipped, never converted", () => {
    const d = priceListChanges(list.slice(0, 1), "EUR", profile);
    expect(d.changes).toEqual([]);
    expect(d.skipped[0]!.reason).toEqual({ kind: "currency", currency: "EUR" });
  });

  it("applying accepted changes gives exactly those differences, without touching the input", () => {
    const d = priceListChanges(list, "CHF", profile);
    const accepted = [d.changes[0]!, d.changes[3]!];
    const draft = applyPriceChanges(profile, accepted);
    expect(diffProfiles(profile, draft)).toEqual([
      { path: ["boards", "W1000-19", "sheetPrice"], kind: "changed", before: 78, after: 81.72 },
      { path: ["hardware", "pin-5", "unitPrice"], kind: "changed", before: 0.12, after: 0.15 },
    ]);
    expect(profile.boards[0]!.sheetPrice).toBe(78);
  });

  it("keeps the header and the lines that mention the profile's items in a long list", () => {
    const filler = Array.from({ length: 200 }, (_, i) => `ART-${i};Bolt ${i};0.10`);
    const text = ["Holz AG price list 2026", "Prices in CHF excl. VAT", "Ref;Name;Price", ...filler.slice(0, 100), "W1000 ST9;Premium white 19 mm;14.10", ...filler.slice(100), "HDF raw;Hardboard 3 mm;22.00"].join("\n");
    const r = relevantLines(text, profile);
    expect(r.total).toBe(205);
    expect(r.text.split("\n")).toEqual(["Holz AG price list 2026", "Prices in CHF excl. VAT", "Ref;Name;Price", "W1000 ST9;Premium white 19 mm;14.10", "HDF raw;Hardboard 3 mm;22.00"]);
    expect(relevantLines("a\nb", profile)).toEqual({ text: "a\nb", kept: 2, total: 2 });
  });
});
