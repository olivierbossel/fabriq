import { describe, expect, it } from "vitest";
import { columnContent, columnMinWidth, minColumnWidth, parseDesign, parseProfile, sampleSwissWorkshop, type CompanyProfile } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const c = profile.construction;
const carcass = profile.boards.find((b) => b.id === c.carcassBoardId)!.thickness;
const box = profile.boards.find((b) => b.id === c.drawerBoxBoardId)!.thickness;
const cup = 2 * (profile.machining.hinges.cupEdgeDistance + profile.machining.hinges.cupDiameter / 2);
const machineMin = Math.max(...profile.machines.map((m) => m.minPartWidth ?? 0));

describe("minColumnWidth", () => {
  it("an empty column: two boards, or the smallest machined shelf with its clearances", () => {
    expect(minColumnWidth(profile)).toBe(Math.ceil(Math.max(2 * carcass, machineMin + 2 * c.adjustableShelf.widthClearance)));
    // The sample: edge bander 40 mm + 2 × 2 mm clearance beats 2 × 19 mm.
    expect(minColumnWidth(profile)).toBe(44);
  });

  it("thicker boards raise the floor", () => {
    expect(minColumnWidth(profile, {}, 30)).toBe(60);
  });

  it("doors need their hinge cups, a pair twice over", () => {
    expect(minColumnWidth(profile, { leaves: 1 })).toBe(Math.ceil(cup + 2 * c.doorGap));
    expect(minColumnWidth(profile, { leaves: 2 })).toBe(Math.ceil(2 * cup + 3 * c.doorGap));
    expect(minColumnWidth(profile, { leaves: 2 })).toBeGreaterThan(minColumnWidth(profile, { leaves: 1 }));
  });

  it("drawers need the runner deduction, two box boards and a box as wide as the smallest front is high", () => {
    expect(minColumnWidth(profile, { drawers: true })).toBe(c.drawer.boxWidthDeduction + 2 * box + c.drawer.minFrontHeight);
  });

  it("follows the profile, not a constant", () => {
    const wide: CompanyProfile = { ...profile, construction: { ...c, drawer: { ...c.drawer, boxWidthDeduction: 80 } } };
    expect(minColumnWidth(wide, { drawers: true })).toBe(minColumnWidth(profile, { drawers: true }) + 38);
    const noMachines: CompanyProfile = { ...profile, machines: [] };
    expect(minColumnWidth(noMachines)).toBe(2 * carcass);
  });
});

describe("columnMinWidth", () => {
  const design = parseDesign({
    schemaVersion: 2,
    cabinets: [{
      id: "c1", width: 1200, height: 2000, depth: 500,
      columns: [
        { id: "a", root: { id: "r", elements: [{ id: "shelf0", type: "shelf" }] } },
        { id: "b", root: { id: "r", split: { along: "height", children: [{ id: "lo", size: 600, elements: [{ id: "d", type: "drawers", count: 2 }] }, { id: "up", front: { kind: "double" } }] } } },
      ],
    }],
  });

  it("reads what each column holds", () => {
    expect(columnContent(design.cabinets[0]!.columns[0]!)).toEqual({ leaves: 0, drawers: false });
    expect(columnContent(design.cabinets[0]!.columns[1]!)).toEqual({ leaves: 2, drawers: true });
  });

  it("gives each column its own minimum", () => {
    expect(columnMinWidth(design, { cabinetId: "c1", columnId: "a" }, profile)).toBe(minColumnWidth(profile));
    expect(columnMinWidth(design, { cabinetId: "c1", columnId: "b" }, profile)).toBe(Math.max(minColumnWidth(profile, { leaves: 2 }), minColumnWidth(profile, { drawers: true })));
    expect(columnMinWidth(design, { cabinetId: "c1", columnId: "zz" }, profile)).toBe(0);
  });
});
