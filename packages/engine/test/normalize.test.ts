import { describe, expect, it } from "vitest";
import { migrateDesign, parseProfile, resolveCabinet as resolveV2, type CabinetV1, type CompanyProfile, type EngineMessage } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

/** Resolves a version 1 cabinet through the migration, as the engine does. */
const resolveCabinet = (c: CabinetV1 | Record<string, unknown>, p: CompanyProfile, msgs: EngineMessage[]) =>
  resolveV2(migrateDesign({ schemaVersion: 1, cabinets: [c as CabinetV1] }).cabinets[0]!, p, msgs);

const profile = parseProfile(profileWith((p) => { p.construction.base = { type: "none", height: 0 }; }));
const cab = (cols: Array<number | undefined>, width = 1000) => ({
  id: "c1", width, height: 1000, depth: 400,
  columns: cols.map((w) => ({ ...(w === undefined ? {} : { width: w }), sections: [{ kind: "open" as const, shelves: 0 }] })),
});

describe("sharing omitted dimensions", () => {
  it("splits 1000 mm into 3 equal columns with 19 mm boards", () => {
    const msgs: EngineMessage[] = [];
    const r = resolveCabinet(cab([undefined, undefined, undefined]), profile, msgs);
    expect(r.columns.map((c) => c.width)).toEqual([308, 308, 308]);
    expect(r.columns.map((c) => c.x)).toEqual([19, 346, 673]);
    expect(msgs).toEqual([]);
  });

  it("puts the rounding remainder on the last omitted column", () => {
    const r = resolveCabinet(cab([undefined, undefined, undefined], 1001), profile, []);
    const w = r.columns.map((c) => c.width);
    expect(w).toEqual([308.3, 308.3, 308.4]);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1001 - 4 * 19, 6);
  });

  it("reports a blocking overflow when given widths exceed the inner width", () => {
    const msgs: EngineMessage[] = [];
    resolveCabinet(cab([600, 600]), profile, msgs);
    expect(msgs).toContainEqual(expect.objectContaining({ code: "dimensions_overflow", level: "blocking", cabinetId: "c1" }));
  });

  it("adjusts the last element and reports it when given widths leave space", () => {
    const msgs: EngineMessage[] = [];
    // inner width 1000 - 3*19 = 943; given 400 + 533 = 933, 10 mm short
    const r = resolveCabinet(cab([400, 533]), profile, msgs);
    expect(r.columns[1]!.width).toBe(543);
    expect(msgs).toContainEqual(expect.objectContaining({ code: "dimensions_adjusted", level: "info", params: { axis: "width", from: 533, to: 543 } }));
  });

  it("stacks sections from the bottom with z positions", () => {
    const r = resolveCabinet({ id: "c1", width: 600, height: 1000, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 0, height: 300 }, { kind: "open", shelves: 0 }] }] }, profile, []);
    const [a, b] = r.columns[0]!.root.split!.children;
    expect(a!.z).toBe(19);
    expect(b!.z).toBe(19 + 300 + 19);
    expect(b!.height).toBe(1000 - 3 * 19 - 300);
  });
});
