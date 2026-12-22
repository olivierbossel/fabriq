import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { createBuild, FOOT_INSET, FOOT_SPACING, footRow, missingBoards, parseDesign, plinthFeet, removeBoard, parseProfile, sampleSwissWorkshop } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, depth: number, extra: object = {}) =>
  ({ id, width, height: 870, depth, base: { kind: "plinth", height: 100 }, columns: [{ id: "col0", root: { id: "sec0" } }], ...extra });
const design = (...cabinets: object[]): Design => parseDesign({ schemaVersion: 2, cabinets });
const build = (d: Design) => createBuild(d, sampleSwissWorkshop, { nesting: false });
const feetOf = (d: Design, id: string) => build(d).cabinets.find((c) => c.id === id)!.plinthFeet!;
const count = (d: Design) => build(d).hardware.filter((h) => h.kind === "foot").reduce((n, h) => n + h.quantity, 0);

describe("feet in a row", () => {
  it("are at both ends, never more than 500 mm apart, at equal steps", () => {
    expect(footRow(0, 500)).toEqual([0, 500]);
    expect(footRow(0, 501)).toEqual([0, 250.5, 501]);
    expect(footRow(50, 1150)).toEqual([50, 416.7, 783.3, 1150]);
    for (const span of [10, 499, 500, 501, 999, 1000, 1001, 2400, 3700]) {
      const r = footRow(0, span);
      expect(r[0]).toBe(0);
      expect(r.at(-1)).toBe(span);
      for (let i = 1; i < r.length; i++) expect(r[i]! - r[i - 1]!).toBeLessThanOrEqual(FOOT_SPACING + 0.1);
    }
  });
});

describe("the feet behind the plinth front", () => {
  it("are in the four corners of a small cabinet, the front ones behind the plinth front board", () => {
    const f = feetOf(design(cab("a", 600, 560)), "a");
    const thickness = profile.boards.find((b) => b.id === profile.construction.carcassBoardId)!.thickness;
    expect(f.at).toEqual([
      { x: FOOT_INSET, y: thickness + FOOT_INSET }, { x: 600 - FOOT_INSET, y: thickness + FOOT_INSET },
      { x: FOOT_INSET, y: 560 - FOOT_INSET }, { x: 600 - FOOT_INSET, y: 560 - FOOT_INSET },
    ]);
    expect(f.rule).toBe(4);
  });

  it("get another row wherever two would be more than 500 mm apart, across the width and the depth", () => {
    // 1200 wide: 1100 between the corner feet, 4 across. 800 deep: 2 rows apart by more than 500, 3 rows.
    const f = feetOf(design(cab("a", 1200, 800)), "a");
    expect(new Set(f.at.map((p) => p.x)).size).toBe(4);
    expect(new Set(f.at.map((p) => p.y)).size).toBe(3);
    expect(f.at).toHaveLength(12);
    expect(count(design(cab("a", 1200, 800)))).toBe(12);
  });

  it("stand behind a plinth front set back", () => {
    const f = feetOf(design(cab("a", 600, 560, { base: { kind: "plinth", height: 100, setback: 40 } })), "a");
    expect(Math.min(...f.at.map((p) => p.y))).toBe(40 + 19 + FOOT_INSET);
  });

  it("follow a count of the cabinet's own, in a front and a back row", () => {
    const d = design(cab("a", 1200, 560, { feet: { count: 6 } }));
    const f = feetOf(d, "a");
    expect(f.at).toHaveLength(6);
    expect(f.rule).toBe(8);
    expect(count(d)).toBe(6);
    const line = build(d).hardware.find((h) => h.kind === "foot")!;
    expect(line.pieces?.[0]).toMatchObject({ quantity: 6, rule: 8 });
  });

  it("are not under a cabinet on feet, to the floor or hung", () => {
    const d = design(cab("a", 600, 560, { base: { kind: "none" } }), cab("b", 600, 560, { base: { kind: "feet", height: 100 } }));
    const b = build(d);
    expect(b.cabinets.every((c) => !c.plinthFeet)).toBe(true);
    // The cabinet on feet keeps its own rule.
    expect(count(d)).toBe(4);
  });

  it("leave no rear plinth board to take out or put back", () => {
    const d = design(cab("a", 600, 560));
    expect(removeBoard(d, "a/plinthRear", profile)).toBe(d);
    const c = build(design(cab("a", 600, 560, { removed: ["plinthRear"] }))).cabinets[0]!;
    expect(missingBoards(c)).toEqual([]);
  });

  it("give way to a rear plinth board when the workshop has one", () => {
    const perCabinet = { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "cabinet" as const } } };
    const b = createBuild(design(cab("a", 600, 560)), perCabinet, { nesting: false });
    expect(b.cabinets[0]!.plinthFeet).toBeUndefined();
    expect(b.hardware.filter((h) => h.kind === "foot")).toEqual([]);
  });

  it("a count of its own spreads that many feet", () => {
    expect(plinthFeet(1000, 560, 19, 3).at).toHaveLength(3);
    expect(plinthFeet(1000, 560, 19, 1).at).toEqual([{ x: 500, y: (69 + 510) / 2 }]);
  });
});
