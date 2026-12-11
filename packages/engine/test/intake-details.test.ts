import { describe, expect, it } from "vitest";
import { createBuild, downgradeDesign, migrateDesign, parseDesign, type DesignV1Input } from "../src/index.ts";
import { DesignV1Schema } from "../src/design-v1.ts";
import { sampleSwissWorkshop } from "../src/samples/swiss-workshop.ts";

/**
 * A wardrobe on a 130 mm plinth with two inner drawers under shelves behind its doors, a tall unit on feet whose lower
 * part has a partial upright behind one door, and a desk with a top on its sides overhanging the drawer fronts.
 */
const room: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [
    {
      id: "wardrobe", width: 1000, height: 1810, depth: 550, base: { kind: "plinth", height: 130, setback: 30 },
      columns: [{ sections: [{ kind: "door", door: "double", shelves: 0, inside: { along: "height", parts: [{ size: 420, drawers: 2 }, { shelves: 2 }] } }] }],
    },
    {
      id: "tall", width: 600, height: 2040, depth: 550, base: { kind: "feet", height: 90 },
      columns: [{
        sections: [{
          kind: "door", door: "right", shelves: 0,
          inside: { along: "height", parts: [{ size: 1600, inside: { along: "width", parts: [{ shelves: 4 }, { shelves: 4 }] } }, {}] },
        }],
      }],
    },
    {
      id: "desk", width: 1200, height: 184, depth: 560, placement: { x: 1600, z: 870 }, overhang: { front: 21 },
      columns: [{ sections: [{ kind: "drawers", drawers: 1 }] }, { sections: [{ kind: "drawers", drawers: 1 }] }],
    },
  ],
};

describe("base, overhang and split sections from version 1", () => {
  it("migrates them and downgrades them back unchanged", () => {
    const v2 = migrateDesign(room);
    expect(v2.cabinets[0]!.base).toEqual({ kind: "plinth", height: 130, setback: 30 });
    expect(v2.cabinets[2]!.top).toEqual({ kind: "board", overhang: { front: 21 } });
    const wardrobe = v2.cabinets[0]!.columns[0]!.root;
    expect(wardrobe.front).toEqual({ kind: "double" });
    expect(wardrobe.split!.children.map((c) => c.id)).toEqual(["sec0p0", "sec0p1"]);
    expect(wardrobe.split!.children[0]!.elements).toEqual([{ id: "drawers", type: "drawers", count: 2 }]);
    const tall = v2.cabinets[1]!.columns[0]!.root;
    expect(tall.split!.children[0]!.split!.along).toBe("width");
    expect(tall.split!.children[0]!.split!.children.map((c) => c.id)).toEqual(["sec0p0p0", "sec0p0p1"]);
    expect(parseDesign(v2).cabinets).toHaveLength(3);
    expect(migrateDesign(downgradeDesign(v2)!)).toEqual(v2);
  });

  it("builds them without blocking messages", () => {
    const build = createBuild(room, sampleSwissWorkshop, { nesting: false });
    expect(build.messages.filter((m) => m.level === "blocking")).toEqual([]);
    const cab = (id: string) => build.cabinets.find((c) => c.id === id)!;
    expect(cab("wardrobe").baseHeight).toBe(130);
    expect(cab("tall").baseHeight).toBe(90);
    expect(cab("desk").top.kind).toBe("on");
    // The drawers behind the wardrobe's doors are inner drawers.
    const drawers = cab("wardrobe").columns[0]!.root.split!.children[0]!.elements[0]!;
    expect(drawers).toMatchObject({ type: "drawers", count: 2, inner: true });
    // The partial upright is one more upright-like board in the tall unit's lower part.
    const lower = cab("tall").columns[0]!.root.split!.children[0]!;
    expect(lower.split!.children).toHaveLength(2);
    expect(lower.split!.children.every((c) => c.elements.filter((e) => e.type === "shelf").length === 4)).toBe(true);
  });

  it("refuses shelves beside a split, and drawers and a split in one part", () => {
    const bad = (section: object) => DesignV1Schema.safeParse({ schemaVersion: 1, cabinets: [{ id: "c", width: 600, height: 800, depth: 500, columns: [{ sections: [section] }] }] }).success;
    expect(bad({ kind: "door", door: "left", shelves: 2, inside: { along: "height", parts: [{}, {}] } })).toBe(false);
    expect(bad({ kind: "drawers", drawers: 2, inside: { along: "height", parts: [{}, {}] } })).toBe(false);
    expect(bad({ kind: "door", door: "left", inside: { along: "height", parts: [{ drawers: 2, inside: { along: "width", parts: [{}, {}] } }, {}] } })).toBe(false);
    expect(bad({ kind: "door", door: "left", inside: { along: "height", parts: [{ drawers: 2 }, { shelves: 1 }] } })).toBe(true);
  });
});
