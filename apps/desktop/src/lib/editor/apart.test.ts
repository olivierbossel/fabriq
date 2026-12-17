import { cabinetOverlaps, parseDesign, parseProfile, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { apart } from "./apart";

const profile = parseProfile(sampleSwissWorkshop);
const box = (id: string, height: number, x?: number) => ({ id, width: 600, height, depth: 400, columns: [{ id: "a", root: { id: "r" } }], ...(x === undefined ? {} : { placement: { x, y: 0, z: 1400 } }) });
const design = (...cabinets: ReturnType<typeof box>[]): DesignInput => ({ schemaVersion: 2, cabinets });

describe("edits in the drawing review", () => {
  it("a deleted base unit sends the wall unit with no place left to the end", () => {
    const before = design(box("b", 800), box("t", 2200), box("w", 600, 0));
    const r = apart(before, design(box("t", 2200), box("w", 600, 0)), profile);
    expect(r.ended).toEqual(["w"]);
    expect(cabinetOverlaps(parseDesign(r.design), profile)).toEqual([]);
  });

  it("leaves an overlap of the reading itself, and a design that is not valid yet", () => {
    const read = design(box("t", 2200), box("w", 600, 0));
    const wider = design({ ...box("t", 2200), depth: 450 }, box("w", 600, 0));
    expect(apart(read, wider, profile)).toMatchObject({ design: wider, moved: [], ended: [] });
    const broken = design({ ...box("t", 2200), width: -1 }, box("w", 600, 0));
    expect(apart(read, broken, profile).design).toBe(broken);
  });
});
