import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { addCabinetFromTemplate, parseDesign, parseProfile, remove, sampleSwissWorkshop, setCabinetWidth, setFiller, updateCabinet, wallUnitsFollow } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, height: number, x?: number) =>
  ({ id, width, height, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...(x === undefined ? {} : { placement: { x, y: 0, z: 1559 } }) });
/** A tall unit, two base units, and three wall units over the base units (two over the first). */
const kitchen = (): Design => parseDesign({ schemaVersion: 2, cabinets: [cab("tall", 1200, 2279), cab("b1", 1200, 870), cab("b2", 600, 870), cab("w1", 600, 720, 1200), cab("w2", 600, 720, 1800), cab("w3", 600, 720, 2400)] });
const walls = (d: Design) => d.cabinets.filter((c) => c.placement).map((c) => c.placement!.x);
const edit = (f: (d: Design) => Design) => walls(wallUnitsFollow(kitchen(), f(kitchen())));

describe("wall units follow the floor cabinets under them", () => {
  it("when a cabinet is added before them, removed, or gets wider", () => {
    expect(edit((d) => updateCabinet(addCabinetFromTemplate(d, "free_form", "tall").design, "c1", { width: 1200 }))).toEqual([2400, 3000, 3600]);
    expect(edit((d) => remove(d, { cabinetId: "tall" }, profile))).toEqual([0, 600, 1200]);
    expect(edit((d) => setCabinetWidth(d, "tall", 1300, "proportional", profile))).toEqual([1300, 1900, 2500]);
    expect(edit((d) => setFiller(d, "tall", "left", 50))).toEqual([1250, 1850, 2450]);
  });

  it("but not for a change after them, or that moves nothing", () => {
    expect(edit((d) => addCabinetFromTemplate(d, "free_form", "b2").design)).toEqual([1200, 1800, 2400]);
    const d = kitchen();
    const taller = updateCabinet(d, "tall", { height: 2300 });
    expect(wallUnitsFollow(d, taller)).toBe(taller);
  });

  it("and never onto each other: the unit under two of them goes, or gets narrower", () => {
    expect(edit((d) => remove(d, { cabinetId: "b1" }, profile))).toEqual([1200, 1800, 2400]);
    expect(edit((d) => setCabinetWidth(d, "b1", 1000, "proportional", profile))).toEqual([1200, 1800, 2400]);
  });

  it("keeps the place an edit gives to a wall unit itself", () => {
    expect(edit((d) => updateCabinet(setCabinetWidth(d, "tall", 1300, "proportional", profile), "w3", { placement: { x: 3000, y: 0, z: 1559 } }))).toEqual([1300, 1900, 3000]);
  });
});
