import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { cabinetOverlaps, freePlace, keepApart, parseDesign, parseProfile, sampleSwissWorkshop, separate, updateCabinet } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, height: number, x?: number, more: object = {}) =>
  ({ id, width, height, depth: x === undefined ? 560 : 320, columns: [{ id: "col0", root: { id: "sec0" } }], ...(x === undefined ? {} : { placement: { x, y: 0, z: 1559 } }), ...more });
const design = (...cabinets: object[]): Design => parseDesign({ schemaVersion: 2, cabinets });
const xs = (d: Design) => d.cabinets.filter((c) => c.placement).map((c) => c.placement!.x);

/** Two wall units inside tall ones, over a run with room for two above the base unit at its end. */
const broken = () => design(cab("tall", 1200, 2279), cab("niche", 600, 2279), cab("base", 1800, 870), cab("w1", 600, 720, 600), cab("w2", 600, 720, 1200), cab("w3", 600, 720, 3000));

describe("cabinets in the same place", () => {
  it("finds a wall unit inside a tall one, not one beside or over another", () => {
    expect(cabinetOverlaps(broken(), profile)).toEqual([["w1", "tall"], ["w2", "niche"]]);
    expect(cabinetOverlaps(design(cab("tall", 1200, 2279), cab("base", 600, 870), cab("w", 600, 720, 1200)), profile)).toEqual([]);
    // Sides a little off are still side by side.
    expect(cabinetOverlaps(design(cab("tall", 1200, 2279), cab("base", 600, 870), cab("w", 600, 720, 1197)), profile)).toEqual([]);
  });

  it("lets a unit stand on a low column of a stepped cabinet", () => {
    const stepped = { ...cab("s", 1200, 2000), columns: [{ id: "a", root: { id: "n" } }, { id: "b", height: 900, root: { id: "n" } }] };
    const on = (x: number) => cabinetOverlaps(design(stepped, cab("u", 500, 600, x, { placement: { x, y: 0, z: 900 } })), profile).length;
    expect(on(640)).toBe(0);
    expect(on(100)).toBe(1);
  });

  it("finds one turned in the room where its turn puts it", () => {
    const turned = (x: number) => cabinetOverlaps(design(cab("a", 1000, 900), cab("b", 1000, 900, undefined, { placement: { x, y: 0, rotation: 90 } })), profile).length;
    // Turned a quarter, it stands to the left of its corner.
    expect(turned(1400)).toBe(1);
    expect(turned(1600)).toBe(0);
  });
});

describe("a free place", () => {
  it("is the closest one over the furniture, against a side", () => {
    expect(freePlace(broken(), "w1", profile)).toBe(1800);
    expect(freePlace(broken(), "w3", profile)).toBe(3000);
    expect(freePlace(broken(), "w1", profile, 2300)).toBe(2300);
    expect(freePlace(broken(), "w1", profile, 2380, 40)).toBe(2400);
  });

  it("is null when the furniture has none at that height", () => {
    expect(freePlace(design(cab("tall", 1200, 2279), cab("base", 500, 870), cab("w", 600, 720, 0)), "w", profile)).toBeNull();
  });

  it("separates every cabinet of an old project", () => {
    const r = separate(broken(), profile);
    expect(r.moved).toEqual(["w1", "w2"]);
    expect(xs(r.design)).toEqual([1800, 2400, 3000]);
    expect(cabinetOverlaps(r.design, profile)).toEqual([]);
  });
});

describe("an edit never puts a cabinet inside another one", () => {
  const ok = () => design(cab("tall", 600, 2279), cab("b1", 600, 870), cab("b2", 1200, 870), cab("w1", 600, 720, 600), cab("w2", 600, 720, 1200));

  it("moves the wall unit over a base unit that becomes tall", () => {
    const r = keepApart(ok(), updateCabinet(ok(), "b1", { height: 2279 }), profile);
    expect(r.moved).toEqual(["w1"]);
    expect(xs(r.design)).toEqual([1800, 1200]);
  });

  it("moves the neighbour of one that gets wider, and the one placed by the edit itself", () => {
    expect(xs(keepApart(ok(), updateCabinet(ok(), "w1", { width: 700 }), profile).design)).toEqual([600, 1300]);
    const typed = keepApart(ok(), updateCabinet(ok(), "w1", { placement: { x: 100, y: 0, z: 1559 } }), profile);
    expect(xs(typed.design)).toEqual([600, 1200]);
  });

  it("says which ones have no place, and leaves what was already so", () => {
    const full = design(cab("b1", 600, 870), cab("w1", 600, 720, 0));
    expect(keepApart(full, updateCabinet(full, "b1", { height: 2279 }), profile)).toMatchObject({ moved: [], stuck: [["w1", "b1"]] });
    const old = broken();
    expect(keepApart(old, updateCabinet(old, "base", { depth: 500 }), profile)).toMatchObject({ moved: [], stuck: [] });
  });
});
