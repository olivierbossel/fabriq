import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop, unitSource, worktopsOf, type Design, type Trim } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { elevationGeometry, unitRuns } from "../elevation-geometry";
import { FASCIA_HEIGHT, putFascia, putWorktop } from "./unit-pieces";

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
});
