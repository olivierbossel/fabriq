import { describe, expect, it } from "vitest";
import {
  addColumnAt, boardAt, setCabinetThickness, deriveParts, downgradeDesign, layoutParts, missingPanel, parseDesign, parseProfile, sampleSwissWorkshop,
  STANDARD_BOARDS, thicknessesOf, type CompanyProfile, type Design, type PartLine,
} from "../src/index.ts";

const sample = parseProfile(sampleSwissWorkshop);
/** The sample with the generic melamine panels a profile gets in the app. */
const profile: CompanyProfile = { ...sample, boards: [...sample.boards, ...STANDARD_BOARDS.filter((b) => b.generic === "melamine")] };
const withThicknesses = (thicknesses: CompanyProfile["construction"]["thicknesses"], p = profile): CompanyProfile => ({ ...p, construction: { ...p.construction, thicknesses } });
const board = (id: string) => profile.boards.find((b) => b.id === id)!;

/** One cabinet of two columns: a fixed shelf across the left one, an adjustable shelf in the right one. */
const design = (more: object = {}): Design => parseDesign({
  schemaVersion: 2,
  cabinets: [{
    id: "c", width: 800, height: 870, depth: 560, base: { kind: "none" },
    columns: [
      { id: "col0", root: { id: "sec0", split: { along: "height", children: [{ id: "sec1" }, { id: "sec2" }] } } },
      { id: "col1", root: { id: "sec3", elements: [{ id: "s0", type: "shelf" }] } },
    ],
    ...more,
  }],
});
const parts = (d: Design, p = profile) => deriveParts(d, p).parts;
const of = (list: PartLine[], source: string, role?: string) => list.find((x) => x.sources.includes(source) && (!role || x.role === role))!;
const resolved = (d: Design, p = profile) => deriveParts(d, p).cabinets[0]!;

describe("the board at a thickness", () => {
  it("is the board itself, then the same supplier reference, then the generic panel of its type", () => {
    expect(boardAt(profile, board("W1000-19"), 19)!.id).toBe("W1000-19");
    expect(boardAt(profile, board("W1000-19"), 16)!.id).toBe("W1000-16");
    expect(boardAt(profile, board("W1000-19"), 22)!.id).toBe("MEL-22");
    // Hardboard comes in 3 mm only.
    expect(boardAt(profile, board("HDF-3"), 8)).toBeNull();
    expect(boardAt(sample, board("W1000-19"), 22)).toBeNull();
  });

  it("offers the profile's thicknesses of the panel and those of its generic type", () => {
    expect(thicknessesOf(sample, board("W1000-19"))).toEqual([8, 10, 16, 18, 19, 22, 25]);
    expect(thicknessesOf(sample, board("HDF-3"))).toEqual([3]);
    expect(missingPanel(sample, board("W1000-19"), 22)!.id).toBe("MEL-22");
    expect(missingPanel(profile, board("W1000-19"), 22)).toBeNull();
    expect(missingPanel(sample, board("W1000-19"), 16)).toBeNull();
  });
});

describe("thicknesses per kind of piece", () => {
  it("change nothing when nothing is set, or when they are the boards' own", () => {
    const before = parts(design());
    expect(parts(design(), withThicknesses({ side: 19, top: 19, bottom: 19, upright: 19, divider: 19, shelf: 19 }))).toEqual(before);
    expect(resolved(design()).pieces).toBeUndefined();
  });

  it("give the top its own board: the sides keep their length, the clear height shrinks", () => {
    const before = resolved(design());
    const list = parts(design({ thicknesses: { top: 22 } }));
    const top = of(list, "c/top");
    expect(top.thickness).toBe(22);
    expect(top.boardId).toBe("MEL-22");
    expect(of(list, "c/sideL").length).toBe(870);
    expect(of(list, "c/sideL").thickness).toBe(19);
    const after = resolved(design({ thicknesses: { top: 22 } }));
    expect(after.columns[1]!.root.height).toBe(before.columns[1]!.root.height - 3);
    expect(after.columns[1]!.root.z).toBe(before.columns[1]!.root.z);
    // The upright stands between bottom and top.
    expect(of(list, "c/upright1").length).toBe(870 - 19 - 22);
  });

  it("follow the workshop's thickness, and the cabinet's over it", () => {
    const p = withThicknesses({ bottom: 16 });
    expect(of(parts(design(), p), "c/bottom").thickness).toBe(16);
    expect(of(parts(design({ thicknesses: { bottom: 25 } }), p), "c/bottom").thickness).toBe(25);
    expect(resolved(design(), p).columns[0]!.root.z).toBe(16);
  });

  it("give the columns the room the uprights leave", () => {
    const d = design({ thicknesses: { upright: 16 } });
    const c = resolved(d);
    const list = parts(d);
    expect(of(list, "c/upright1").thickness).toBe(16);
    expect(of(list, "c/upright1").boardId).toBe("W1000-16");
    expect(c.columns[0]!.width + c.columns[1]!.width).toBe(800 - 2 * 19 - 16);
    expect(c.columns[1]!.x).toBe(19 + c.columns[0]!.width + 16);
    // The layout places the upright between the columns.
    const u = layoutParts(deriveParts(d, profile), profile).parts.find((x) => x.source === "c/upright1")!;
    expect(u.x).toBe(19 + c.columns[0]!.width);
    expect(u.dx).toBe(16);
  });

  it("make the sides thicker on the outside of the columns", () => {
    const c = resolved(design({ thicknesses: { side: 25 } }));
    expect(c.thickness).toBe(25);
    expect(c.columns[0]!.x).toBe(25);
    // The top and bottom keep the carcass board.
    const list = parts(design({ thicknesses: { side: 25 } }));
    expect(of(list, "c/bottom").thickness).toBe(19);
    expect(of(list, "c/bottom").length).toBe(800 - 2 * 25);
  });

  it("give dividers and shelves theirs, unless they have a board of their own", () => {
    const list = parts(design({ thicknesses: { divider: 25, shelf: 16 } }));
    expect(of(list, "c/col0/sec1/top").thickness).toBe(25);
    expect(of(list, "c/col1/sec3/s0").thickness).toBe(16);
    const own = parseDesign({
      schemaVersion: 2,
      cabinets: [{
        id: "c", width: 600, height: 870, depth: 560, thicknesses: { divider: 25 },
        columns: [{ id: "col0", root: { id: "sec0", split: { along: "height", divider: { boardId: "H1145-19" }, children: [{ id: "sec1" }, { id: "sec2" }] } } }],
      }],
    });
    expect(of(parts(own), "c/col0/sec1/top").thickness).toBe(19);
  });

  it("give the back its own board and the groove follows", () => {
    const p: CompanyProfile = { ...profile, construction: { ...profile.construction, backBoardId: "W1000-19" } };
    const list = parts(design({ thicknesses: { back: 8 } }), p);
    const back = of(list, "c/back");
    expect(back.thickness).toBe(8);
    expect(back.boardId).toBe("MEL-8");
    expect(resolved(design({ thicknesses: { back: 8 } }), p).innerDepth).toBe(560 - profile.construction.back.insetFromRear - 8);
  });

  it("keep the board with a blocking message when the profile has none at that thickness", () => {
    const r = deriveParts(design({ thicknesses: { top: 22 } }), sample);
    expect(r.messages).toContainEqual(expect.objectContaining({ code: "no_board_at_thickness", level: "blocking", cabinetId: "c", params: { kind: "top", thickness: 22, boardId: "W1000-19" } }));
    expect(of(r.parts, "c/top").thickness).toBe(19);
  });

  it("move overlay fronts with the board they cover", () => {
    const door = (more: object = {}) => parseDesign({
      schemaVersion: 2,
      cabinets: [{ id: "c", width: 600, height: 870, depth: 560, base: { kind: "none" }, columns: [{ id: "col0", root: { id: "sec0", front: { kind: "hinged_left" } } }], ...more }],
    });
    const a = resolved(door()).columns[0]!.root.front!;
    const b = resolved(door({ thicknesses: { top: 25 } })).columns[0]!.root.front!;
    // The door covers the whole top: 6 mm more of it.
    expect(b.height).toBe(a.height);
    expect(b.z).toBe(a.z);
  });

  it("split a new column at the uprights' thickness", () => {
    const one = parseDesign({ schemaVersion: 2, cabinets: [{ id: "c", width: 600, height: 870, depth: 560, thicknesses: { upright: 16 }, columns: [{ id: "col0", root: { id: "sec0" } }] }] });
    const next = addColumnAt(one, "c", 0, profile).design;
    const c = resolved(next);
    expect(c.columns[0]!.width + c.columns[1]!.width).toBe(600 - 2 * 19 - 16);
  });

  it("are left out of version 1", () => {
    expect(downgradeDesign(design())).not.toBeNull();
    expect(downgradeDesign(design({ thicknesses: { top: 22 } }))).toBeNull();
  });

  it("are set on a cabinet with the boards inside left where they were", () => {
    const d = parseDesign({
      schemaVersion: 2,
      cabinets: [{
        id: "c", width: 800, height: 870, depth: 560, base: { kind: "none" },
        columns: [
          { id: "col0", width: 300, root: { id: "sec0", elements: [{ id: "s0", type: "shelf", mount: "fixed", at: 400 }] } },
          { id: "col1", width: 443, root: { id: "sec1" } },
        ],
      }],
    });
    const shelfZ = (x: Design) => (resolved(x).columns[0]!.root.elements[0] as { z: number }).z;
    const before = shelfZ(d);
    const next = setCabinetThickness(d, "c", "bottom", 25, profile);
    expect(next.cabinets[0]!.thicknesses).toEqual({ bottom: 25 });
    expect(of(parts(next), "c/bottom").thickness).toBe(25);
    expect(shelfZ(next)).toBe(before);
    // Every column has a width: the last one gives way to thicker uprights.
    const wide = setCabinetThickness(d, "c", "upright", 25, profile);
    expect(wide.cabinets[0]!.columns.map((c) => c.width)).toEqual([300, 437]);
    expect(deriveParts(wide, profile).messages.filter((m) => m.code === "dimensions_adjusted")).toEqual([]);
    // Back to the workshop's: nothing left on the cabinet.
    expect(setCabinetThickness(next, "c", "bottom", undefined, profile).cabinets[0]!.thicknesses).toBeUndefined();
    expect(setCabinetThickness(d, "c", "bottom", undefined, profile)).toBe(d);
  });
});
