import { describe, expect, it } from "vitest";
import { deriveParts, isManufacturable, type AnyDesignInput, type EngineMessage } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const flat = profileWith((x) => { x.construction.base = { type: "none", height: 0 }; });
const one = (cab: Record<string, unknown>): AnyDesignInput => ({ schemaVersion: 1, cabinets: [{ id: "c1", ...cab } as never] });
const codes = (m: EngineMessage[]) => m.map((x) => x.code);

describe("message model", () => {
  it("is manufacturable only without blocking messages", () => {
    const m = (level: EngineMessage["level"]): EngineMessage => ({ code: "no_back_stability", level, params: {}, cabinetId: "c1" });
    expect(isManufacturable([m("info"), m("warning")])).toBe(true);
    expect(isManufacturable([m("info"), m("blocking")])).toBe(false);
  });
});

describe("limits", () => {
  it("a 2900 mm side exceeds a 2800 mm sheet with 10 mm trim", () => {
    const r = deriveParts(one({ width: 600, height: 2900, depth: 400, columns: [{ sections: [{ kind: "open" }] }] }), flat);
    const side = r.parts.find((p) => p.role === "side")!;
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "part_exceeds_sheet", level: "blocking", partId: side.id, cabinetId: "c1" }));
    expect(r.manufacturable).toBe(false);
  });

  it("rotates parts on boards without grain only", () => {
    // 2100 wide top on a 2800x2070 sheet: fits rotated (2100 <= 2780) only when the board has no grain
    const design = one({ width: 2138, height: 700, depth: 400, columns: [{ sections: [{ kind: "open" }] }, { sections: [{ kind: "open" }] }, { sections: [{ kind: "open" }] }] });
    const plain = deriveParts(design, flat);
    expect(plain.messages.filter((m) => m.code === "part_exceeds_sheet")).toEqual([]);
    const oak = profileWith((x) => { x.construction.base = { type: "none", height: 0 }; x.construction.carcassBoardId = "H1145-19"; x.boards[1]!.sheetLength = 2070; x.boards[1]!.sheetWidth = 2800; });
    const grained = deriveParts(design, oak);
    expect(codes(grained.messages)).toContain("part_exceeds_sheet");
  });

  it("a negative computed width is blocking and the part stays listed", () => {
    const r = deriveParts(one({ width: 30, height: 700, depth: 400, columns: [{ sections: [{ kind: "open" }] }] }), flat);
    const top = r.parts.find((p) => p.role === "top")!;
    expect(top.length).toBe(-8);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "invalid_dimension", level: "blocking", partId: top.id }));
    expect(codes(r.messages)).toContain("dimensions_overflow");
  });

  it("flags parts beyond a machine's capacity and parts too small for it", () => {
    const p = profileWith((x) => { x.construction.base = { type: "none", height: 0 }; x.machines[0]!.maxPartLength = 2000; });
    const r = deriveParts(one({ width: 600, height: 2100, depth: 400, columns: [{ sections: [{ kind: "open" }] }] }), p);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "part_exceeds_machine", params: expect.objectContaining({ machineId: "saw", length: 2100 }) }));
    const small = deriveParts(one({ width: 600, height: 700, depth: 35, columns: [{ sections: [{ kind: "open" }] }] }), flat);
    expect(small.messages).toContainEqual(expect.objectContaining({ code: "part_too_small", params: expect.objectContaining({ machineId: "bander" }) }));
  });
});

describe("construction checks", () => {
  it("shelf_span_exceeded warns with {span, max}", () => {
    const r = deriveParts(one({ width: 1000, height: 700, depth: 400, columns: [{ sections: [{ kind: "open", shelves: 1 }] }] }), flat);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "shelf_span_exceeded", level: "warning", params: { span: 960, max: 800 } }));
    expect(r.manufacturable).toBe(true);
  });

  it("door_too_wide warns for a 700 mm leaf with {width: 700, max: 600}", () => {
    // one door over the whole cabinet, less the gap: 703 - 3 = 700
    const r = deriveParts(one({ width: 703, height: 700, depth: 400, columns: [{ sections: [{ kind: "door", door: "left" }] }] }), flat);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "door_too_wide", level: "warning", params: { width: 700, max: 600 } }));
  });

  it("door_too_tall blocks a leaf above the hinge table", () => {
    const p = profileWith((x) => { x.construction.base = { type: "none", height: 0 }; x.construction.hingeTable = [{ maxDoorHeight: 900, count: 2 }, { maxDoorHeight: 1600, count: 3 }]; });
    const r = deriveParts(one({ width: 500, height: 1800, depth: 400, columns: [{ sections: [{ kind: "door", door: "right" }] }] }), p);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "door_too_tall", level: "blocking", params: { height: 1797, max: 1600 } }));
  });

  it("drawer_front_too_small blocks fronts below the minimum", () => {
    const r = deriveParts(one({ width: 600, height: 400, depth: 500, columns: [{ sections: [{ kind: "drawers", drawers: 5 }] }] }), flat);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "drawer_front_too_small", level: "blocking", params: { height: 77, min: 90 } }));
  });

  it("no_slide_fits blocks when the depth is too shallow for the shortest slide", () => {
    const p = profileWith((x) => {
      x.construction.base = { type: "none", height: 0 };
      x.construction.back.type = "none";
      x.hardware = x.hardware.filter((h) => h.kind !== "slide");
      x.hardware.push({ id: "slide-270", name: "Slide 270", kind: "slide", unitPrice: 30, slideLength: 270 });
    });
    // depth 260, clearance 10 -> 250 available
    const r = deriveParts(one({ width: 600, height: 400, depth: 260, columns: [{ sections: [{ kind: "drawers", drawers: 2 }] }] }), p);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "no_slide_fits", level: "blocking", params: { available: 250, shortest: 270 } }));
    expect(r.manufacturable).toBe(false);
  });

  it("no_back_stability informs when the profile builds without back", () => {
    const p = profileWith((x) => { x.construction.back.type = "none"; });
    const r = deriveParts(one({ width: 600, height: 700, depth: 400, columns: [{ sections: [{ kind: "open" }] }] }), p);
    expect(r.messages).toContainEqual({ code: "no_back_stability", level: "info", params: {}, cabinetId: "c1" });
  });
});
