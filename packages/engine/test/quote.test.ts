import { describe, expect, it } from "vitest";
import { computePrice, createQuote, EngineInputError, nestingInput, nestingKey, nestParts, parseProfile, sampleSwissWorkshop, type AnyDesignInput } from "../src/index.ts";

const ch = { code: "CH", name: "Switzerland", currency: "CHF", fxFromCost: 1, vatRate: 0.081, rounding: 0.05 };
const design: AnyDesignInput = { schemaVersion: 1, cabinets: [{ id: "c1", width: 1200, height: 900, depth: 450, columns: [
  { sections: [{ kind: "door", door: "double", shelves: 1 }] }, { sections: [{ kind: "drawers", drawers: 3 }] }] }] };
const opts = { market: "CH", channel: "pro", now: "2026-12-04T10:00:00Z" };

describe("price", () => {
  it("412.37 × 1.8 in CH -> net 742.27, gross 802.40, VAT 60.13", () => {
    expect(computePrice(412.37, 1.8, ch)).toEqual({ currency: "CHF", net: 742.27, gross: 802.4, vat: 60.13, vatRate: 0.081 });
  });

  it("converts to EUR with the explicit rate and rounds to the cent", () => {
    const p = computePrice(100, 2, { ...ch, code: "FR", currency: "EUR", fxFromCost: 1.06, vatRate: 0.2, rounding: 0.01 });
    expect(p).toMatchObject({ currency: "EUR", net: 212, gross: 254.4, vat: 42.4 });
  });

  it("names an unknown market or channel", () => {
    expect(() => createQuote(design, sampleSwissWorkshop, { ...opts, market: "XX" })).toThrow(/unknown market XX/);
    expect(() => createQuote(design, sampleSwissWorkshop, { ...opts, channel: "vip" })).toThrow(EngineInputError);
    expect(() => createQuote(design, sampleSwissWorkshop, { ...opts, channel: "vip" })).toThrow(/vip/);
  });
});

describe("quote snapshot", () => {
  it("contains everything needed to reproduce it, and is frozen", () => {
    const q = createQuote(design, sampleSwissWorkshop, opts);
    expect(q).toMatchObject({ createdAt: "2026-12-04T10:00:00.000Z", profileId: "atelier-demo", profileVersion: 1, channel: "pro", coefficient: 1.8, requiresReview: false, costCurrency: "CHF" });
    expect(q.price!.gross).toBeCloseTo(q.price!.net + q.price!.vat, 6);
    expect(Math.round(q.price!.gross * 100) % 5).toBe(0);
    expect(q.price!.net).toBe(Math.round(q.totalCost * 1.8 * 100) / 100);
    expect(Object.isFrozen(q) && Object.isFrozen(q.parts[0]) && Object.isFrozen(q.design)).toBe(true);
  });

  it("reproduces identical amounts apart from the timestamp", () => {
    const a = createQuote(design, sampleSwissWorkshop, opts);
    const b = createQuote(JSON.parse(JSON.stringify(a.design)), sampleSwissWorkshop, { ...opts, now: "2027-01-01T00:00:00Z" });
    expect({ ...b, createdAt: a.createdAt }).toEqual(a);
  });

  it("gives no price and requires review for a part longer than its sheet", () => {
    const tall: AnyDesignInput = { schemaVersion: 1, cabinets: [{ id: "c1", width: 600, height: 3000, depth: 400, columns: [{ sections: [{ kind: "open" }] }] }] };
    const q = createQuote(tall, sampleSwissWorkshop, opts);
    expect(q.price).toBeNull();
    expect(q.requiresReview).toBe(true);
    expect(q.parts.length).toBeGreaterThan(0);
    expect(q.costLines.length).toBeGreaterThan(0);
    expect(q.messages.some((m) => m.code === "part_exceeds_sheet")).toBe(true);
  });
});

describe("cutting plan in the snapshot", () => {
  it("stores the plan with the key of its input, and the material comes from it", () => {
    const q = createQuote(design, sampleSwissWorkshop, opts);
    expect(q.nesting).not.toBeNull();
    expect(q.nesting!.key).toBe(nestingKey(nestingInput(q.parts, parseProfile(sampleSwissWorkshop))));
    for (const l of q.costLines.filter((x) => x.category === "material")) {
      const b = q.nesting!.boards.find((x) => x.boardId === l.key)!;
      expect(l.details?.sheets).toBe(b.sheets.length);
      expect(l.details?.nested).toBe(1);
    }
  });

  it("uses a plan supplied by the caller, and only for the input it was computed from", () => {
    const own = createQuote(design, sampleSwissWorkshop, opts);
    let asked = 0;
    const supplied = createQuote(design, sampleSwissWorkshop, { ...opts, nesting: (input) => { asked++; return nestParts(input); } });
    expect(asked).toBe(1);
    expect(supplied).toEqual(own);
    const stale = createQuote(design, sampleSwissWorkshop, { ...opts, nesting: () => ({ ...own.nesting!, key: "0" }) });
    expect(stale.nesting).toBeNull();
  });

  it("has no plan while it is pending, and prices material from the area estimate meanwhile", () => {
    const q = createQuote(design, sampleSwissWorkshop, { ...opts, nesting: () => null });
    expect(q.nesting).toBeNull();
    expect(q.costLines.filter((x) => x.category === "material").every((l) => l.details?.estimated === 1)).toBe(true);
  });
});
