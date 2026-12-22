import { describe, expect, it } from "vitest";
import {
  deriveParts, layoutParts, machineParts, operationCounts, parseDesign, parseProfile, sampleSwissWorkshop, templateDesign, TEMPLATE_IDS,
  type CompanyProfileInput, type DeriveResult, type PartLine,
} from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const profile = parseProfile(sampleSwissWorkshop);
type Cab = Record<string, unknown>;
/** A version 2 design of one cabinet. */
const one = (cab: Cab) => ({ schemaVersion: 2, cabinets: [{ id: "c1", width: 800, height: 1000, depth: 450, ...cab }] });
/** One column with one compartment holding `node`'s fields. */
const leaf = (node: Cab, cab: Cab = {}) => one({ columns: [{ id: "a", root: { id: "n", ...node } }], ...cab });
const run = (design: unknown, p: CompanyProfileInput = sampleSwissWorkshop) => deriveParts(design, p);
const byRole = (parts: PartLine[], role: string) => parts.filter((p) => p.role === role);
const qty = (parts: PartLine[], role: string) => byRole(parts, role).reduce((s, p) => s + p.quantity, 0);
const hw = (r: DeriveResult, id: string) => r.hardware.find((h) => h.hardwareId === id)?.quantity ?? 0;
const codes = (r: DeriveResult) => r.messages.map((m) => m.code);

/** Machining agrees with the parts list: counts, and one program per piece. */
function consistent(r: DeriveResult) {
  const m = machineParts(r, profile);
  for (const pm of m.pieces) {
    const line = r.parts.find((l) => l.id === pm.piece.partId)!;
    expect(operationCounts(pm.operations), `${line.role} ${pm.piece.source}`).toEqual(line.operations);
  }
  for (const line of r.parts) {
    const progs = m.programs.filter((p) => p.partId === line.id);
    expect(progs.reduce((s, p) => s + p.quantity, 0)).toBe(line.quantity);
  }
  const placed = layoutParts(r, profile).parts;
  expect(placed.length).toBe(r.parts.reduce((s, p) => s + p.quantity, 0));
}

describe("shelves", () => {
  it("adjustable, fixed, half-depth and glass shelves have their own parts", () => {
    const r = run(leaf({ elements: [
      { id: "s0", type: "shelf" },
      { id: "s1", type: "shelf", mount: "fixed" },
      { id: "s2", type: "shelf", depth: "half" },
      { id: "s3", type: "shelf", glass: true },
    ] }));
    const [adj] = byRole(r.parts, "adjustable_shelf").filter((p) => p.sources.includes("c1/a/n/s0"));
    const [half] = byRole(r.parts, "adjustable_shelf").filter((p) => p.sources.includes("c1/a/n/s2"));
    expect(half!.width).toBeLessThan(adj!.width);
    expect(byRole(r.parts, "fixed_shelf")[0]!.sources).toEqual(["c1/a/n/s1"]);
    const [glass] = byRole(r.parts, "glass_shelf");
    expect(glass!.boardId).toBe("GLASS-6");
    expect(glass!.thickness).toBe(6);
    expect(r.manufacturable).toBe(true);
    consistent(r);
  });

  it("an explicit height places the shelf there", () => {
    const r = run(leaf({ elements: [{ id: "s0", type: "shelf", at: 320 }] }));
    const s = r.cabinets[0]!.columns[0]!.root.elements[0]!;
    expect(s.type === "shelf" && s.z - r.cabinets[0]!.columns[0]!.root.z).toBe(320);
  });

  it("a glass shelf without a glass board in the profile is blocking", () => {
    const p = profileWith((x) => { delete x.construction.glassBoardId; x.boards = x.boards.filter((b) => b.kind !== "glass"); });
    const r = run(leaf({ elements: [{ id: "s0", type: "shelf", glass: true }] }), p);
    expect(codes(r)).toContain("no_glass_board");
    expect(r.manufacturable).toBe(false);
  });
});

describe("pull-out shelves, rails and drawers", () => {
  it("a pull-out shelf is a narrower board on a pair of slides", () => {
    const r = run(leaf({ elements: [{ id: "p0", type: "pullout_shelf" }] }));
    const [p] = byRole(r.parts, "pullout_shelf");
    expect(p!.quantity).toBe(1);
    expect(r.hardware.some((h) => h.hardwareId.startsWith("slide-"))).toBe(true);
    consistent(r);
  });

  it("rails of each kind use their fitting", () => {
    for (const [kind, id] of [["fixed", "rail-oval"], ["fold_down", "rail-lift"], ["pull_out", "rail-pullout"]] as const) {
      const r = run(leaf({ elements: [{ id: "r0", type: "rail", kind }] }, { height: 2000, depth: 600 }));
      expect(hw(r, id), kind).toBe(1);
    }
  });

  it("a rail without its fitting in the profile is listed as info", () => {
    const p = profileWith((x) => { delete x.construction.fittings!.rail; });
    const r = run(leaf({ elements: [{ id: "r0", type: "rail" }] }), p);
    expect(r.messages.find((m) => m.code === "fitting_not_set")).toMatchObject({ level: "info", params: { fitting: "rail" } });
    expect(r.manufacturable).toBe(true);
  });

  it("drawers: count, runner and inner drawers behind a door", () => {
    const outer = run(leaf({ elements: [{ id: "d", type: "drawers", count: 3 }] }));
    expect(qty(outer.parts, "drawer_front")).toBe(3);
    const inner = run(leaf({ front: { kind: "hinged_left" }, elements: [{ id: "d", type: "drawers", count: 2 }] }));
    // Behind a door the drawers are inner ones: fronts inside the opening, and the door is still there.
    expect(qty(inner.parts, "door")).toBe(1);
    expect(byRole(inner.parts, "drawer_front")[0]!.length).toBeLessThan(byRole(outer.parts, "drawer_front")[0]!.length);
    expect(byRole(inner.parts, "drawer_front")[0]!.length).toBeLessThan(800 - 2 * 19);
    // A runner type picks a slide of that type; a push handle adds a latch per drawer.
    const p = profileWith((x) => { x.hardware.push({ ...x.hardware.find((h) => h.id === "slide-350")!, id: "slide-350-push", runner: "push" }); });
    const push = run(leaf({ elements: [{ id: "d", type: "drawers", count: 2, runner: "push", handle: { kind: "push" } }] }), p);
    expect(hw(push, "slide-350-push")).toBe(2);
    expect(hw(push, "latch-push")).toBe(2);
    expect(hw(push, "handle-160")).toBe(0);
    consistent(inner);
  });

  it("inner drawers behind hinged doors keep clear of the hinges: fronts and boxes narrowed by the spacer on each side", () => {
    // Opening 800 − 2 × 19 = 762. The sample spacer is 16 mm a side (runners on spacers, like a real inner drawer).
    const spacer = profile.construction.drawer.innerSpacer;
    expect(spacer).toBe(16);
    const box = 16;
    const behind = (front: Cab) => run(leaf({ front, elements: [{ id: "d", type: "drawers", count: 2 }] }));
    for (const r of [behind({ kind: "double" }), behind({ kind: "hinged_left" }), behind({ kind: "hinged_right" })]) {
      expect(byRole(r.parts, "drawer_front")[0]!.length).toBe(762 - 2 * spacer);
      expect(byRole(r.parts, "drawer_box_end")[0]!.length).toBe(762 - 2 * spacer - 42 - 2 * box);
      consistent(r);
    }
    // Placed between the spacers, centred in the opening.
    const placed = layoutParts(behind({ kind: "double" }), profile).parts;
    const front = placed.find((p) => p.role === "drawer_front")!;
    expect(front.x).toBe(19 + spacer);
    const sides = placed.filter((p) => p.role === "drawer_side" && p.source === front.source).map((p) => p.x).sort((a, b) => a - b);
    expect(sides[0]).toBe(19 + spacer + 21);
    expect(sides[1]! + 16).toBe(19 + 762 - spacer - 21);
    // An inset door turns inside the opening: its thickness is added. A flap or no door: as wide as the opening.
    const inset = behind({ kind: "double", position: "inset" });
    expect(byRole(inset.parts, "drawer_front")[0]!.length).toBe(762 - 2 * (spacer + 19));
    expect(byRole(behind({ kind: "lift_up" }).parts, "drawer_front")[0]!.length).toBe(762 - 2 * 3);
    expect(byRole(run(leaf({ elements: [{ id: "d", type: "drawers", count: 2, inner: true }] })).parts, "drawer_front")[0]!.length).toBe(762 - 2 * 3);
    // A spacer thinner than the door's protrusion at 90° is widened to clear it: door 19, half overlay (19 − 3) / 2 = 8,
    // protrusion 11, plus 1 mm.
    const thin = run(leaf({ front: { kind: "double" }, elements: [{ id: "d", type: "drawers", count: 2 }] }), profileWith((x) => { x.construction.drawer.innerSpacer = 0; }));
    expect(byRole(thin.parts, "drawer_front")[0]!.length).toBe(762 - 2 * 12);
  });
});

describe("fronts", () => {
  it("every kind derives its part and fittings", () => {
    const cases: Array<[Cab, string, string]> = [
      [{ kind: "hinged_left" }, "door", "hinge-110"],
      [{ kind: "double" }, "door", "hinge-110"],
      [{ kind: "hinged_right", opening: "wide" }, "door", "hinge-165"],
      [{ kind: "hinged_left", glass: true }, "door", "hinge-glass"],
      [{ kind: "panel" }, "front_panel", "clip-panel"],
      [{ kind: "lift_up" }, "flap", "stay-lift"],
      [{ kind: "drop_down" }, "flap", "stay-flap"],
    ];
    for (const [front, role, fitting] of cases) {
      const r = run(leaf({ front }, { height: 700 }));
      expect(qty(r.parts, role), JSON.stringify(front)).toBe(front.kind === "double" ? 2 : 1);
      expect(hw(r, fitting), JSON.stringify(front)).toBeGreaterThan(0);
      consistent(r);
    }
  });

  it("a glass door is cut from the glass board", () => {
    const r = run(leaf({ front: { kind: "hinged_left", glass: true } }, { height: 700 }));
    expect(byRole(r.parts, "door")[0]!.boardId).toBe("GLASS-6");
  });

  it("an inset door sits inside the opening, an overlay door covers the carcass", () => {
    const over = run(leaf({ front: { kind: "hinged_left" } }));
    const inset = run(leaf({ front: { kind: "hinged_left", position: "inset" } }));
    const [o] = byRole(over.parts, "door");
    const [i] = byRole(inset.parts, "door");
    expect(i!.width).toBeLessThan(o!.width);
    expect(i!.length).toBeLessThan(o!.length);
    expect(i!.width).toBeLessThan(800 - 2 * 19);
  });

  it("a door spanning two compartments is one door covering both", () => {
    const r = run(one({ columns: [{ id: "a", root: { id: "r", front: { kind: "hinged_left" }, split: { along: "height", children: [{ id: "x" }, { id: "y" }] } } }] }));
    const [door] = byRole(r.parts, "door");
    expect(door!.quantity).toBe(1);
    expect(door!.sources).toEqual(["c1/a/r/door"]);
    const single = run(leaf({ front: { kind: "hinged_left" } }));
    expect(door!.length).toBe(byRole(single.parts, "door")[0]!.length);
  });
});

describe("backs and cut-outs", () => {
  it("a compartment back replaces the cabinet back there", () => {
    const r = run(one({ back: { kind: "none" }, columns: [
      { id: "a", root: { id: "n", elements: [{ id: "b", type: "back", position: "middle" }] } },
      { id: "b", root: { id: "n" } },
    ] }));
    expect(byRole(r.parts, "back").map((p) => p.sources)).toEqual([["c1/a/n/b"]]);
    expect(r.messages.find((m) => m.code === "no_back_stability")).toMatchObject({ params: { missing: 1 } });
  });

  it("a cut-out is counted on the board it goes through, on every panel", () => {
    const board: Record<string, string> = { back: "back", left: "side", right: "side", top: "top", bottom: "bottom" };
    for (const panel of ["back", "left", "right", "top", "bottom"] as const) {
      const r = run(leaf({ elements: [{ id: "c", type: "cutout", panel, shape: "round", width: 60, u: 200, v: 200 }] }));
      const cut = r.parts.filter((p) => p.operations.cutouts);
      expect(cut.map((p) => p.role), panel).toEqual([board[panel]]);
      consistent(r);
    }
  });

  it("a cut-out in a back that does not exist is ignored with a warning", () => {
    const r = run(leaf({ elements: [{ id: "c", type: "cutout", panel: "back", shape: "round", width: 60, u: 200, v: 200 }] }, { back: { kind: "none" } }));
    expect(r.messages.find((m) => m.code === "cutout_no_panel")).toMatchObject({ level: "warning", path: "c1/a/n/c", params: { panel: "back" } });
  });

  it("a rectangular cut-out needs a height", () => {
    expect(() => parseDesign(leaf({ elements: [{ id: "c", type: "cutout", panel: "back", shape: "rect", width: 60, u: 200, v: 200 }] }))).toThrow();
  });
});

describe("cabinet construction", () => {
  it("feet replace the plinth; a skirting notch is cut in both sides", () => {
    const r = run(leaf({}, { base: { kind: "feet", height: 100, skirting: { height: 90, depth: 16 } } }));
    expect(byRole(r.parts, "plinth")).toEqual([]);
    expect(hw(r, "foot-adj")).toBe(4);
    expect(byRole(r.parts, "side").every((p) => p.operations.cutouts === 1)).toBe(true);
    consistent(r);
  });

  it("a plinth set back, or no base at all", () => {
    const none = run(leaf({}, { base: { kind: "none" } }));
    expect(byRole(none.parts, "plinth")).toEqual([]);
    expect(byRole(none.parts, "side")[0]!.length).toBe(1000);
    const plinth = run(leaf({}, { base: { kind: "plinth", height: 100, setback: 40 } }));
    // The plinth front, and adjustable feet behind it.
    expect(qty(plinth.parts, "plinth")).toBe(1);
    expect(hw(plinth, "foot-adj")).toBeGreaterThanOrEqual(4);
  });

  it("a top with overhang lies on the sides; no top leaves the carcass open", () => {
    const over = run(leaf({}, { base: { kind: "none" }, top: { kind: "board", overhang: { front: 20, left: 30 } } }));
    const [top] = byRole(over.parts, "top");
    expect([top!.length, top!.width]).toEqual([830, 470]);
    const none = run(leaf({}, { top: { kind: "none" } }));
    expect(byRole(none.parts, "top")).toEqual([]);
  });

  it("fillers and double-sided cabinets", () => {
    const r = run(leaf({}, { fillers: { left: 40, right: 25 } }));
    expect(byRole(r.parts, "filler").map((p) => p.width).sort()).toEqual([25, 40]);
    const ds = run(leaf({}, { doubleSided: true }));
    expect(byRole(ds.parts, "back")).toEqual([]);
    // Both long edges of the sides show: the rear one is banded too.
    const plain = run(leaf({}));
    expect(byRole(plain.parts, "side")[0]!.edges.length2).toBeNull();
    expect(byRole(ds.parts, "side")[0]!.edges.length2).not.toBeNull();
  });

  it("placement rotates the cabinet in the layout", () => {
    const r = run(leaf({}, { placement: { x: 500, y: 200, rotation: 90 } }));
    const l = layoutParts(r, profile);
    expect(l.cabinets[0]).toMatchObject({ x: 500, y: 200, rotation: 90 });
    consistent(r);
  });
});

describe("rules", () => {
  it("glass doors within the profile limits", () => {
    const big = run(leaf({ front: { kind: "hinged_left", glass: true } }, { height: 1400 }));
    expect(big.messages.find((m) => m.code === "glass_too_large")?.level).toBe("blocking");
    const small = run(leaf({ front: { kind: "hinged_left", glass: true } }, { width: 200, height: 400 }));
    expect(codes(small)).toContain("glass_too_small");
  });

  it("flaps: too small is blocking, too large a warning, lift-up above the cabinet is info", () => {
    const small = run(leaf({ front: { kind: "lift_up" } }, { width: 200, height: 300, base: { kind: "none" } }));
    expect(small.messages.find((m) => m.code === "flap_too_small")?.level).toBe("blocking");
    const large = run(leaf({ front: { kind: "drop_down" } }, { width: 1400, height: 800 }));
    expect(large.messages.find((m) => m.code === "flap_too_large")?.level).toBe("warning");
    const lift = run(leaf({ front: { kind: "lift_up" } }, { height: 600 }));
    expect(lift.messages.find((m) => m.code === "lift_up_above_cabinet")).toMatchObject({ level: "info", path: "c1/a/n" });
  });

  it("cut-outs keep their distance to the edges", () => {
    const near = run(leaf({ elements: [{ id: "c", type: "cutout", panel: "back", shape: "round", width: 60, u: 40, v: 200 }] }));
    expect(near.messages.find((m) => m.code === "cutout_too_close")).toMatchObject({ level: "warning", params: { distance: 10, min: 30 } });
    const out = run(leaf({ elements: [{ id: "c", type: "cutout", panel: "back", shape: "round", width: 60, u: 10, v: 200 }] }));
    expect(out.messages.find((m) => m.code === "cutout_too_close")?.level).toBe("blocking");
  });

  it("a top that overhangs too far needs a support", () => {
    const r = run(leaf({}, { top: { kind: "board", overhang: { right: 350 } } }));
    expect(r.messages.find((m) => m.code === "overhang_exceeded")).toMatchObject({ level: "warning", params: { side: "right", overhang: 350, max: 300 }, path: "c1/top" });
  });
});

describe("templates", () => {
  for (const t of TEMPLATE_IDS) {
    it(`${t} parses, is manufacturable without warnings, and machines consistently`, () => {
      const d = templateDesign(t);
      expect(parseDesign(d)).toEqual(d);
      const r = run(d);
      expect(r.manufacturable).toBe(true);
      expect(r.messages.filter((m) => m.level !== "info")).toEqual([]);
      consistent(r);
    });
  }
});
