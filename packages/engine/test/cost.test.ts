import { describe, expect, it } from "vitest";
import { computeCost, deriveParts, nestingInput, nestParts, parseProfile, type HardwareLine, type PartLine } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const edges = { length1: null, length2: null, width1: null, width2: null };
const ops = { holes: 0, hingeCups: 0, grooves: 0 };
const part = (id: string, o: Partial<PartLine>): PartLine => ({
  id, cabinetId: "c1", role: "side", boardId: "B", length: 1000, width: 500, thickness: 19, grain: "none",
  edges, operations: ops, quantity: 1, sources: [], ...o,
});

/** Profile with only what a scenario needs: board B, band E, and the given machines. */
const scenarioProfile = (mutate?: (p: ReturnType<typeof profileWith>) => void) => parseProfile(profileWith((p) => {
  p.boards.push({ id: "B", name: "Board B", kind: "chipboard", thickness: 19, sheetLength: 2800, sheetWidth: 2070, sheetPrice: 75, wasteFactor: 0.15, densityKgM3: 650 });
  p.edgeBands.push({ id: "E", name: "Band E", thickness: 1, pricePerMeter: 0.9 });
  p.machines = [];
  p.pricing.perOrderFixed = 0;
  p.pricing.perCabinetFixed = 0;
  p.nesting = { mode: "area" };
  mutate?.(p);
}));
const cabinets = [{ id: "c1" }] as never;

describe("board material", () => {
  it("2.0 m² at 15% waste on a 75.00 sheet of 2.8 × 2.07 m costs 29.76", () => {
    const r = computeCost({ parts: [part("P01", { length: 2000, width: 500, quantity: 2 })], hardware: [], cabinets }, scenarioProfile());
    const l = r.lines.find((x) => x.category === "material")!;
    expect(l).toMatchObject({ key: "B", total: 29.76, unit: "m2", quantity: 2.3, refs: ["P01"] });
    expect(l.details).toMatchObject({ netM2: 2, sheets: 1 });
  });

  it("charges one whole sheet for 0.6 m² including waste", () => {
    const p = scenarioProfile((x) => { x.boards.at(-1)!.chargeFullSheets = true; x.boards.at(-1)!.wasteFactor = 0.2; });
    const r = computeCost({ parts: [part("P01", { length: 1000, width: 500 })], hardware: [], cabinets }, p);
    expect(r.lines.find((x) => x.category === "material")).toMatchObject({ quantity: 1, unit: "sheet", total: 75 });
  });

  it("lists the ids of all parts made from the board", () => {
    const r = computeCost({ parts: [part("P01", {}), part("P02", { width: 300 }), part("P03", { boardId: "HDF-3", thickness: 3 })], hardware: [], cabinets }, scenarioProfile());
    expect(r.lines.find((x) => x.key === "B")!.refs).toEqual(["P01", "P02"]);
  });
});

describe("edge banding and machine time", () => {
  it("12.4 m of band at 0.90 costs 11.16", () => {
    // 4 parts × (2000 + 1100) mm banded on length1 and width1
    const r = computeCost({ parts: [part("P01", { length: 2000, width: 1100, quantity: 4, edges: { ...edges, length1: "E", width1: "E" } })], hardware: [], cabinets }, scenarioProfile());
    expect(r.lines.find((x) => x.category === "edging")).toMatchObject({ key: "E", quantity: 12.4, total: 11.16, details: { edges: 8 } });
  });

  it("saw: 10 parts, 15 m of length + width -> 8 minutes, 12.00", () => {
    const p = scenarioProfile((x) => { x.machines = [{ id: "saw", name: "Saw", kind: "panel_saw", hourlyRate: 90, perPartMin: 0.5, perMeterMin: 0.2 }]; });
    const r = computeCost({ parts: [part("P01", { length: 1000, width: 500, quantity: 10 })], hardware: [], cabinets }, p);
    expect(r.lines.find((x) => x.category === "machine")).toMatchObject({ key: "saw", quantity: 8, unit: "min", total: 12 });
  });

  it("CNC counts operations; assembly includes hardware mounting time", () => {
    const p = scenarioProfile((x) => { x.machines = [
      { id: "cnc", name: "CNC", kind: "cnc", hourlyRate: 60, perPartMin: 1, perOperationMin: 0.5 },
      { id: "asm", name: "Assembly", kind: "assembly", hourlyRate: 60, perPartMin: 1 },
    ]; });
    const hardware: HardwareLine[] = [{ cabinetId: "c1", hardwareId: "hinge-110", kind: "hinge", quantity: 2, sources: [] }];
    const r = computeCost({ parts: [part("P01", { quantity: 2, operations: { holes: 3, hingeCups: 1, grooves: 0 } }), part("P02", {})], hardware, cabinets }, p);
    // CNC: 2 machined pieces × 1 + 8 ops × 0.5 = 6 min; assembly: 3 pieces × 1 + 2 hinges × 1.5 = 6 min
    expect(r.lines.find((x) => x.key === "cnc")).toMatchObject({ quantity: 6, total: 6, refs: ["P01"] });
    expect(r.lines.find((x) => x.key === "asm")).toMatchObject({ quantity: 6, total: 6 });
  });
});

describe("hardware, fixed costs, totals and weight", () => {
  it("two cabinets with 40 per order and 15 per cabinet -> 70 fixed", () => {
    const p = scenarioProfile((x) => { x.pricing.perOrderFixed = 40; x.pricing.perCabinetFixed = 15; });
    const r = computeCost({ parts: [], hardware: [], cabinets: [{ id: "a" }, { id: "b" }] as never }, p);
    expect(r.lines.filter((l) => l.category === "fixed").reduce((s, l) => s + l.total, 0)).toBe(70);
  });

  it("a 1000×500×19 panel at 650 kg/m³ weighs 6.2 kg", () => {
    expect(computeCost({ parts: [part("P01", {})], hardware: [], cabinets }, scenarioProfile()).weightKg).toBe(6.2);
  });

  it("total equals the sum of the line totals on a real cabinet", () => {
    const profile = parseProfile(profileWith());
    const d = deriveParts({ schemaVersion: 1, cabinets: [{ id: "c1", width: 1200, height: 900, depth: 450, columns: [
      { sections: [{ kind: "door", door: "double", shelves: 2 }] }, { sections: [{ kind: "drawers", drawers: 3 }] }] }] }, profile);
    const r = computeCost(d, profile);
    const sumMinor = r.lines.reduce((s, l) => s + Math.round(l.total * 100), 0);
    expect(Math.round(r.total * 100)).toBe(sumMinor);
    expect(new Set(r.lines.map((l) => l.category))).toEqual(new Set(["material", "edging", "machine", "hardware", "fixed"]));
  });
});

describe("board material from the cutting plan (optimised mode)", () => {
  const optimised = (mutate?: (p: ReturnType<typeof profileWith>) => void) => scenarioProfile((x) => {
    x.nesting = { mode: "optimised", minOffcutLength: 600, minOffcutWidth: 300, offcutCredit: 0.5 };
    x.machines = [{ id: "saw", name: "Saw", kind: "panel_saw", hourlyRate: 0, kerf: 4 }];
    mutate?.(x);
  });
  // Four 1388 × 1023 pieces fill one 2800 × 2070 sheet exactly (trim 10, kerf 4); a fifth needs a second sheet.
  const quarter = (quantity: number) => part("P01", { length: 1388, width: 1023, quantity });
  const nestedCost = (p: ReturnType<typeof scenarioProfile>, parts: PartLine[]) =>
    computeCost({ parts, hardware: [], cabinets }, p, nestParts(nestingInput(parts, p)));

  it("charges the plan's sheets on a board charged by whole sheets", () => {
    const p = optimised((x) => { x.boards.at(-1)!.chargeFullSheets = true; });
    const l = nestedCost(p, [quarter(5)]).lines.find((x) => x.category === "material")!;
    expect(l).toMatchObject({ unit: "sheet", quantity: 2, total: 150 });
    expect(l.details).toMatchObject({ sheets: 2, nested: 1 });
  });

  it("charges whole sheets less half the value of the reusable offcuts on a board charged by area", () => {
    const p = optimised();
    const parts = [quarter(5)];
    const nesting = nestParts(nestingInput(parts, p));
    const offcut = nesting.boards[0]!.offcutArea;
    expect(offcut).toBeGreaterThan(0);
    const l = computeCost({ parts, hardware: [], cabinets }, p, nesting).lines.find((x) => x.category === "material")!;
    const sheetM2 = 2.8 * 2.07;
    expect(l.unit).toBe("m2");
    expect(l.quantity).toBeCloseTo(2 * sheetM2 - 0.5 * offcut, 3);
    expect(l.total).toBe(Math.round(((2 * sheetM2 - 0.5 * offcut) * 75) / sheetM2 * 100) / 100);
    expect(l.details).toMatchObject({ sheets: 2, offcutCredit: 0.5, nested: 1 });
  });

  it("falls back to the area estimate, marked as estimated, while the plan is not computed", () => {
    const l = computeCost({ parts: [quarter(5)], hardware: [], cabinets }, optimised(), null).lines.find((x) => x.category === "material")!;
    expect(l.details).toMatchObject({ estimated: 1, wasteFactor: 0.15 });
    expect(l.details?.nested).toBeUndefined();
  });

  it("ignores a plan in area mode", () => {
    const p = scenarioProfile();
    const parts = [quarter(5)];
    const withPlan = computeCost({ parts, hardware: [], cabinets }, p, nestParts(nestingInput(parts, p)));
    expect(withPlan).toEqual(computeCost({ parts, hardware: [], cabinets }, p));
  });

  it("takes the kerf from the panel saw", () => {
    // With a 5 mm kerf the four quarters no longer fit one sheet.
    const p = optimised((x) => { x.machines[0]!.kerf = 5; x.boards.at(-1)!.chargeFullSheets = true; });
    expect(nestedCost(p, [quarter(4)]).lines.find((x) => x.category === "material")!.quantity).toBe(2);
    const q = optimised((x) => { x.boards.at(-1)!.chargeFullSheets = true; });
    expect(nestedCost(q, [quarter(4)]).lines.find((x) => x.category === "material")!.quantity).toBe(1);
  });
});
