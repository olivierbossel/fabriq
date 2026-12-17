import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import {
  addFascia, addPlinth, addWorktop, createBuild, freeRun, joinPlinth, joinTrim, liftTrims, migrateProjectDesign, parseDesign, plinthBeside, plinthRun, remove, removePlinth, removeTrim, sampleSwissWorkshop, setPlinthRun, setTrimRun, splitPlinth, splitTrim, trimBeside,
  trimRun, updateTrim, worktopOver, worktopsOf, type Trim, parseProfile,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, height: number, extra: object = {}) =>
  ({ id, width, height, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...extra });
/** A kitchen: a tall unit, then three base units side by side. */
const kitchen = (trims?: Trim[]): Design =>
  parseDesign({ schemaVersion: 2, cabinets: [cab("t", 600, 2200), cab("b1", 600, 870), cab("b2", 800, 870), cab("b3", 600, 870)], ...(trims ? { trims } : {}) });
const build = (d: Design) => createBuild(d, sampleSwissWorkshop, { nesting: false });
const worktops = (d: Design) => build(d).layout.parts.filter((p) => p.role === "worktop");
const top: Trim = { id: "w", kind: "worktop", cabinets: ["b1", "b2", "b3"], thickness: 38, overhang: { front: 20, left: 10, right: 30 } };

describe("a worktop is a piece of the unit", () => {
  it("lifts the worktop of a file written before, with its grain and finish", () => {
    const old = {
      schemaVersion: 2,
      cabinets: [
        cab("a", 600, 870, { worktop: { span: 2, thickness: 38 }, turned: [{ source: "sideL", role: "side" }, { source: "worktop", role: "worktop" }], finishes: [{ source: "worktop", role: "worktop", finish: { tint: "#aabbcc" } }] }),
        cab("b", 600, 870),
      ],
    };
    const d = parseDesign(old);
    expect(d.trims).toEqual([{ id: "a-worktop", kind: "worktop", cabinets: ["a", "b"], thickness: 38, turned: true, finish: { tint: "#aabbcc" } }]);
    expect(d.cabinets[0]).not.toHaveProperty("worktop");
    expect(d.cabinets[0]!.turned).toEqual([{ source: "sideL", role: "side" }]);
    expect(d.cabinets[0]).not.toHaveProperty("finishes");
    expect(liftTrims(d)).toBe(d);
    // A stored project too.
    const p = migrateProjectDesign({ schemaVersion: 3, meubles: [{ id: "m_1", name: "K", cabinets: old.cabinets }] }, "K");
    expect(p.meubles[0]!.trims).toEqual(d.trims);
  });

  it("names its part after the piece, never after a cabinet, and takes its own board", () => {
    const d = kitchen([{ ...top, material: { boardId: profile.boards[1]!.id } } as Trim]);
    const line = build(d).parts.find((p) => p.role === "worktop")!;
    expect(line.sources).toEqual(["@unit/w"]);
    expect(line).toMatchObject({ length: 2040, thickness: 38, boardId: profile.boards[1]!.id });
    expect(worktops(d)[0]).toMatchObject({ x: 590, y: -20, z: 870, dx: 2040 });
  });

  it("follows the cabinets when one gets wider, and gets shorter when one goes", () => {
    const d = kitchen([top]);
    const wider: Design = { ...d, cabinets: d.cabinets.map((c) => (c.id === "b2" ? { ...c, width: 900 } : c)) };
    expect(worktops(wider)[0]!.dx).toBe(2140);
    const gone = remove(d, { cabinetId: "b1" }, profile);
    expect(worktopsOf(gone)[0]!.cabinets).toEqual(["b2", "b3"]);
    expect(worktops(gone)[0]!.dx).toBe(1440);
    const last = remove(kitchen([{ ...top, cabinets: ["b1"] } as Trim]), { cabinetId: "b1" }, profile);
    expect(last.trims).toBeUndefined();
  });

  it("is edited, taken away and put on a run of cabinets that has none", () => {
    const d = kitchen([top]);
    expect(worktops(removeTrim(d, "w"))).toEqual([]);
    const plain = updateTrim(d, "w", { thickness: undefined, overhang: { front: 5 } });
    expect(worktopsOf(plain)[0]).toEqual({ id: "w", kind: "worktop", cabinets: ["b1", "b2", "b3"], overhang: { front: 5 } });
    const added = addWorktop(kitchen(), "b2", { thickness: 30 });
    expect(worktopsOf(added.design)).toEqual([{ id: "worktop", kind: "worktop", cabinets: ["b1", "b2", "b3"], thickness: 30 }]);
    expect(addWorktop(added.design, "b1").id).toBeNull();
    expect(worktopOver(added.design, "b3")?.id).toBe("worktop");
  });

  it("runs from one cabinet to another, is cut in two and joined again", () => {
    const d = kitchen([top]);
    expect(trimRun(d, top)).toEqual({ options: ["b1", "b2", "b3"], from: "b1", to: "b3" });
    const short = setTrimRun(d, "w", "b1", "b2");
    expect(worktopsOf(short)[0]!.cabinets).toEqual(["b1", "b2"]);
    expect(freeRun(short, "b3", "worktop")).toEqual(["b3"]);
    const two = splitTrim(d, "w", "b1");
    // Nothing sticks out where the two meet.
    expect(worktopsOf(two)).toEqual([
      { id: "w", kind: "worktop", cabinets: ["b1"], thickness: 38, overhang: { front: 20, left: 10 } },
      { id: "w2", kind: "worktop", cabinets: ["b2", "b3"], thickness: 38, overhang: { front: 20, right: 30 } },
    ]);
    expect(worktops(two).map((p) => [p.x, p.dx])).toEqual([[590, 610], [1200, 1430]]);
    expect(trimBeside(two, worktopsOf(two)[0]!)?.id).toBe("w2");
    expect(trimBeside(two, worktopsOf(two)[1]!)).toBeNull();
    expect(joinTrim(two, "w").trims).toEqual(d.trims);
    // Pulled over the next one's cabinets, it takes them.
    expect(worktopsOf(setTrimRun(two, "w", "b1", "b2")).map((t) => t.cabinets)).toEqual([["b1", "b2"], ["b3"]]);
    expect(worktopsOf(setTrimRun(two, "w", "b1", "b3")).map((t) => t.id)).toEqual(["w"]);
    expect(splitTrim(d, "w", "b3")).toBe(d);
  });

  it("keeps the units a worktop covers under the others", () => {
    const d = parseDesign({
      schemaVersion: 2,
      cabinets: [cab("c1", 900, 884), cab("c2", 900, 688), cab("c3", 900, 196, { placement: { x: 900, y: 0, z: 688 } })],
      trims: [{ id: "w", kind: "worktop", cabinets: ["c1", "c2", "c3"] }],
    });
    expect(trimRun(d, d.trims![0]!)).toEqual({ options: ["c1", "c3"], from: "c1", to: "c3" });
    const two = splitTrim(d, "w", "c1");
    expect(worktopsOf(two).map((t) => t.cabinets)).toEqual([["c1"], ["c2", "c3"]]);
    expect(worktops(two).map((p) => p.z)).toEqual([884, 884]);
    expect(worktopsOf(joinTrim(two, "w"))[0]!.cabinets).toEqual(["c1", "c2", "c3"]);
  });

  it("cuts and joins a fascia the same way", () => {
    const d = addFascia(kitchen(), "b2", 100);
    expect(d.design.trims).toEqual([{ id: "fascia", kind: "fascia", from: "b1", to: "b3", height: 100 }]);
    const two = splitTrim(d.design, "fascia", "b2");
    expect(two.trims).toEqual([{ id: "fascia", kind: "fascia", from: "b1", to: "b2", height: 100 }, { id: "fascia2", kind: "fascia", from: "b3", height: 100 }]);
    expect(joinTrim(two, "fascia")).toEqual(d.design);
    expect(addFascia(two, "b3", 100).id).toBeNull();
  });

  it("refuses a worktop on a cabinet or a board that is not there, or two starting on one cabinet", () => {
    expect(() => kitchen([{ ...top, cabinets: ["b1", "x"] } as Trim])).toThrow(/unknown cabinet x/);
    expect(() => kitchen([top, { ...top, id: "w2" } as Trim])).toThrow(/two worktops/);
    expect(() => build(kitchen([{ ...top, material: { boardId: "nope" } } as Trim]))).toThrow(/unknown board nope/);
  });
});

describe("the plinth front is edited like the other pieces", () => {
  // Three base units on the workshop's plinth, the tall unit further away.
  const row = (): Design => parseDesign({ schemaVersion: 2, cabinets: [cab("a", 600, 870), cab("b", 800, 870), cab("c", 600, 870)] });
  const built = (d: Design) => build(d).cabinets;
  const boards = (d: Design) => build(d).layout.parts.filter((p) => p.source.startsWith("@unit/plinth-")).map((p) => [p.source.slice(13), p.x, p.dx]);
  const run = (e: { design: Design }, id: string) => plinthRun(e.design, built(e.design), id);

  it("is one board, then shorter, with none under the cabinets it leaves", () => {
    const d = row();
    expect(boards(d)).toEqual([["a", 0, 2000]]);
    const short = setPlinthRun(d, built(d), "plinth-a", "b", "c");
    expect(short.id).toBe("plinth-b");
    expect(boards(short.design)).toEqual([["b", 600, 1400]]);
    expect(run(short, "plinth-b")).toEqual({ options: ["a", "b", "c"], from: "b", to: "c" });
    expect(built(short.design)[0]!.plinthId).toBeUndefined();
    // It keeps its height, and stays short when a cabinet gets wider.
    expect(built(short.design)[0]!.baseHeight).toBe(built(d)[0]!.baseHeight);
    const wider = { ...short.design, cabinets: short.design.cabinets.map((c) => (c.id === "c" ? { ...c, width: 700 } : c)) };
    expect(boards(parseDesign(JSON.parse(JSON.stringify(wider))))).toEqual([["b", 600, 1500]]);
    // Back over the whole row: nothing is left of the change.
    const whole = setPlinthRun(short.design, built(short.design), "plinth-b", "a", "c");
    expect(boards(whole.design)).toEqual([["a", 0, 2000]]);
    expect(whole.design.cabinets.some((c) => c.base?.front === false || c.base?.split)).toBe(false);
  });

  it("is cut in two, the second one takes over a cabinet, and they are joined again", () => {
    const d = row();
    const cut = splitPlinth(d, built(d), "plinth-a", "b");
    expect(boards(cut.design)).toEqual([["a", 0, 1400], ["c", 1400, 600]]);
    expect(plinthBeside(cut.design, built(cut.design), "plinth-a")).toBe("plinth-c");
    const over = setPlinthRun(cut.design, built(cut.design), "plinth-c", "b", "c");
    expect(boards(over.design)).toEqual([["a", 0, 600], ["b", 600, 1400]]);
    const joined = joinPlinth(cut.design, built(cut.design), "plinth-a");
    expect(boards(joined.design)).toEqual([["a", 0, 2000]]);
    expect(splitPlinth(d, built(d), "plinth-a", "c").design).toBe(d);
  });

  it("keeps its turned grain when it starts under another cabinet", () => {
    const d = row();
    d.cabinets[0]!.turned = [{ source: "plinthFront", role: "plinth" }];
    const short = setPlinthRun(d, built(d), "plinth-a", "b", "c").design;
    expect(short.cabinets[0]!.turned).toBeUndefined();
    expect(short.cabinets[1]!.turned).toEqual([{ source: "plinthFront", role: "plinth" }]);
  });

  it("is deleted: the cabinets keep their height, or stand on the floor with the same openings", () => {
    const d = row();
    const h = built(d)[0]!.baseHeight;
    expect(h).toBeGreaterThan(0);
    const open = removePlinth(d, built(d), "plinth-a", "keep");
    expect(boards(open)).toEqual([]);
    expect(built(open).map((c) => [c.height, c.baseHeight])).toEqual([[870, h], [870, h], [870, h]]);
    // A new one goes over every cabinet that has none.
    expect(boards(addPlinth(open, built(open), "b").design)).toEqual([["a", 0, 2000]]);

    const floor = removePlinth(d, built(d), "plinth-a", "floor");
    expect(boards(floor)).toEqual([]);
    expect(built(floor).map((c) => [c.height, c.baseHeight, c.carcassHeight])).toEqual(built(d).map((c) => [870 - h, 0, c.carcassHeight]));
    expect(built(floor)[0]!.columns[0]!.root.height).toBe(built(d)[0]!.columns[0]!.root.height);
    expect(addPlinth(floor, built(floor), "a").id).toBeNull();
  });

  it("takes down with it what stands on the cabinets, and the sizes measured from the floor", () => {
    const d = parseDesign({ schemaVersion: 2, cabinets: [
      cab("a", 600, 870, { top: { kind: "board", slope: { low: "left", height: 700 } } }),
      { ...cab("b", 800, 870), columns: [{ id: "col0", height: 600, root: { id: "sec0" } }, { id: "col1", root: { id: "sec1" } }] },
      cab("on", 600, 400, { placement: { x: 0, y: 0, z: 870 } }), cab("wall", 800, 400, { placement: { x: 600, y: 0, z: 1400 } }),
    ] });
    const h = built(d)[0]!.baseHeight;
    const floor = removePlinth(d, built(d), built(d)[0]!.plinthId!, "floor");
    expect(floor.cabinets[0]!.top!.slope!.height).toBe(700 - h);
    expect(floor.cabinets[1]!.columns[0]!.height).toBe(600 - h);
    expect(floor.cabinets.slice(2).map((c) => c.placement!.z)).toEqual([870 - h, 1400]);
  });
});
