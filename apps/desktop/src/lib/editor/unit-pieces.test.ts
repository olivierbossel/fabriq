import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop, unitSource, worktopsOf, type Design, type Trim } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { elevationGeometry, unitRuns } from "../elevation-geometry";
import { FASCIA_HEIGHT, FILLER_WIDTH, putFascia, putFiller, putWorktop } from "./unit-pieces";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, height = 870) => ({ id, width: 600, height, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }] });
const kitchen = (trims?: Trim[]): Design => parseDesign({ schemaVersion: 2, cabinets: [cab("t", 2200), cab("b1"), cab("b2")], ...(trims ? { trims } : {}) });
const build = (d: Design) => createBuild(d, profile, { nesting: false });
const put = (d: Design, id: string) => putWorktop(d, id, profile, build(d));

describe("pieces of the unit put from the cabinet menu", () => {
  it("puts a worktop over the cabinets of the same height, past the fronts", () => {
    const r = put(kitchen(), "b2");
    const w = worktopsOf(r.design)[0]!;
    expect(w).toMatchObject({ id: r.id, cabinets: ["b1", "b2"], thickness: 40 });
    const front = profile.boards.find((b) => b.id === build(kitchen()).cabinets[1]!.frontBoardId)!.thickness;
    expect(w.overhang!.front).toBe(front + 20);
  });

  it("selects the worktop or the fascia that is there instead of adding one", () => {
    const top = put(kitchen(), "b1");
    expect(put(top.design, "b2")).toEqual(top);
    const band = putFascia(kitchen(), "b1", build(kitchen()));
    expect(band.design.trims).toEqual([expect.objectContaining({ kind: "fascia", height: FASCIA_HEIGHT })]);
    expect(putFascia(band.design, "b2", build(band.design))).toEqual(band);
  });

  it("is drawn once over the whole unit, and by its share over each cabinet", () => {
    const { design, id } = put(kitchen(), "b1");
    const [t, b1, b2] = build(design).cabinets;
    const source = unitSource(id!);
    const of = (rects: { source: string }[]) => rects.filter((r) => r.source === source);
    expect(of(unitRuns(b1!))).toEqual([expect.objectContaining({ z: 870, w: 1200, h: 40 })]);
    expect([...of(unitRuns(t!)), ...of(unitRuns(b2!))]).toEqual([]);
    for (const c of [b1!, b2!]) expect(of(elevationGeometry(c).unit)).toEqual([expect.objectContaining({ z: 870, w: 600, h: 40 })]);
    expect(of(elevationGeometry(t!).unit)).toEqual([]);
  });

  it("puts a filler on the free side of a cabinet, the right one first, then opens the one there", () => {
    const right = putFiller(kitchen(), "b2");
    expect(right.design.trims).toEqual([{ id: right.id, kind: "filler", cabinet: "b2", side: "right", width: FILLER_WIDTH }]);
    expect(putFiller(right.design, "b2")).toEqual(right); // its left side has b1
    expect(putFiller(kitchen(), "t").design.trims).toEqual([expect.objectContaining({ cabinet: "t", side: "left" })]);
    expect(putFiller(kitchen(), "b1")).toEqual({ design: kitchen(), id: null });

    const alone = parseDesign({ schemaVersion: 2, cabinets: [cab("b1")] });
    const both = putFiller(putFiller(alone, "b1").design, "b1");
    expect(both.design.trims).toMatchObject([{ side: "right" }, { side: "left" }]);
    expect(putFiller(both.design, "b1").id).toBe(both.design.trims![0]!.id);
  });

  it("looks for a filler's room at the cabinet's own height, and fits it in a narrow gap", () => {
    const wall = { ...cab("w", 720), placement: { x: 1200, y: 0, z: 1450 } };
    const d = parseDesign({ schemaVersion: 2, cabinets: [cab("b1"), cab("b2"), wall] });
    expect(putFiller(d, "w").design.trims).toEqual([expect.objectContaining({ cabinet: "w", side: "right" })]);
    expect(putFiller(d, "b2").design.trims).toEqual([expect.objectContaining({ cabinet: "b2", side: "right" })]);
    const gap = parseDesign({ schemaVersion: 2, cabinets: [cab("b1"), { ...cab("b2"), placement: { x: 630, y: 0 } }] });
    expect(putFiller(gap, "b1").design.trims).toEqual([expect.objectContaining({ side: "right", width: 30 })]);
  });
});
