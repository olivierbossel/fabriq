import { describe, expect, it } from "vitest";
import { guidesAt, snapEdge, type GuideRect, type MovingEdge } from "./guides";

// Two floor cabinets side by side, a wall unit over the first one and two more wall units with a 100 mm gap between them.
const rects: GuideRect[] = [
  { id: "b1", family: "cabinet", x: 0, z: 0, w: 600, h: 870 },
  { id: "b2", family: "cabinet", x: 600, z: 0, w: 800, h: 870 },
  { id: "w1", family: "cabinet", x: 0, z: 1400, w: 500, h: 700, raised: true },
  { id: "w2", family: "cabinet", x: 700, z: 1400, w: 300, h: 700, raised: true },
  { id: "w3", family: "cabinet", x: 1100, z: 1400, w: 300, h: 600, raised: true },
  { id: "p1", family: "plinth", x: 0, z: 0, w: 600, h: 100 },
];
/** The right side of w1, which sets its width. */
const w1Right: MovingEdge = { id: "w1", family: "cabinet", axis: "x", at: 500, size: 500, sign: 1, min: 200, max: 3000 };

describe("guides of a drag in the whole unit", () => {
  it("lines an edge up with the side of a cabinet below, within the snap distance", () => {
    const s = snapEdge(rects, w1Right, 594, 8);
    expect(s).toMatchObject({ at: 600, size: 600 });
    expect(s.guides).toContainEqual(expect.objectContaining({ kind: "align", axis: "x", at: 600, ids: expect.arrayContaining(["b1", "b2"]) }));
  });

  it("gives the size of another piece of its family", () => {
    // 800 wide as b2: the edge at 800, away from any other edge.
    const s = snapEdge(rects.filter((r) => r.id !== "w2" && r.id !== "w3"), w1Right, 805, 8);
    expect(s).toMatchObject({ at: 800, size: 800 });
    expect(s.guides).toContainEqual({ kind: "same", axis: "x", size: 800, ids: ["b2"] });
  });

  it("gives the same height as another piece, on the z axis", () => {
    const top: MovingEdge = { id: "w3", family: "cabinet", axis: "z", at: 2000, size: 600, sign: 1, min: 150, max: 3000 };
    const s = snapEdge(rects.filter((r) => r.id !== "w2" && r.id !== "w1"), top, 2273, 8);
    expect(s).toMatchObject({ at: 2270, size: 870 });
    expect(s.guides.find((g) => g.kind === "same")).toMatchObject({ ids: ["b1", "b2"] });
  });

  it("leaves a gap equal to the gap between other wall units of the row", () => {
    // w1's right side 100 from w2, as w2 is from w3.
    const s = snapEdge(rects.filter((r) => !r.id.startsWith("b") && r.id !== "p1"), w1Right, 603, 8);
    expect(s.at).toBe(600);
    expect(s.guides).toContainEqual(expect.objectContaining({ kind: "spacing", gap: 100 }));
  });

  it("takes the closest guide, and an aligned edge over a same size on a tie", () => {
    // 700 is w2's left side; 800 would be b2's size.
    expect(snapEdge(rects, w1Right, 702, 8).at).toBe(700);
    const tie = snapEdge([...rects, { id: "x", family: "cabinet", x: 0, z: 3000, w: 650, h: 10 }, { id: "y", family: "other", x: 650, z: 3000, w: 20, h: 1 }], w1Right, 651, 8);
    expect(tie.at).toBe(650);
    expect(tie.guides.map((g) => g.kind)).toEqual(["align", "same"]);
  });

  it("snaps to nothing out of reach, or with Alt: a whole mm, or a tenth", () => {
    expect(snapEdge(rects, w1Right, 552.4, 8)).toEqual({ at: 552, size: 552, guides: [] });
    expect(snapEdge(rects, w1Right, 598.44, 8, true)).toEqual({ at: 598.4, size: 598.4, guides: [] });
  });

  it("stays within the sizes allowed", () => {
    expect(snapEdge(rects, { ...w1Right, max: 520 }, 600, 8)).toMatchObject({ at: 520, size: 520 });
    expect(snapEdge(rects, { ...w1Right, min: 450 }, 100, 8)).toMatchObject({ at: 450, size: 450 });
  });

  it("grows the other way from a left or bottom edge", () => {
    const left: MovingEdge = { id: "w3", family: "cabinet", axis: "x", at: 1100, size: 300, sign: -1, min: 200, max: 3000 };
    // Out to b2's left side: 300 + 500.
    expect(snapEdge(rects, left, 604, 8)).toMatchObject({ at: 600, size: 800 });
  });

  it("goes to the closest stop of a run's end, and shows what it meets there", () => {
    const end: MovingEdge = { id: "p1", family: "plinth", axis: "x", at: 600, size: 600, sign: 1, min: 0, max: Infinity, stops: [600, 1400] };
    const s = snapEdge(rects, end, 1100, 8);
    expect(s).toMatchObject({ at: 1400, size: 1400 });
    expect(s.guides).toContainEqual(expect.objectContaining({ kind: "align", ids: expect.arrayContaining(["b2", "w3"]) }));
  });

  it("never snaps to what moves along with the edge", () => {
    const carried = new Set(["b2", "w2", "w3"]);
    const floor: MovingEdge = { id: "b1", family: "cabinet", axis: "x", at: 600, size: 600, sign: 1, min: 200, max: 3000, carried };
    expect(snapEdge(rects, floor, 703, 8).at).toBe(703);
    expect(guidesAt(rects, floor, 700)).toEqual([]);
  });
});
