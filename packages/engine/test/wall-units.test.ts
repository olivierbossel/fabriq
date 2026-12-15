import { describe, expect, it } from "vitest";
import { alignToRaised, createBuild, fasciasOf, handleDefaults, mergeFascias, remove, deriveParts, downgradeDesign, machineParts, migrateDesign, parseDesign, parseProfile, type DesignV1Input } from "../src/index.ts";
import { sampleSwissWorkshop } from "../src/samples/swiss-workshop.ts";

/** A kitchen run: a tall unit, a base unit, a wall unit hung above the base unit, with a fascia and fillers. */
const kitchen: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [
    {
      id: "tall", width: 600, height: 2279, depth: 552, fascia: { height: 110 },
      columns: [{ sections: [{ kind: "door", door: "left", shelves: 4, height: 1505 }, { kind: "door", door: "left", shelves: 1, handle: { orientation: "horizontal", position: "bottom" } }] }],
    },
    { id: "base", width: 600, height: 882, depth: 552, fillers: { right: 100 }, columns: [{ sections: [{ kind: "door", door: "right", shelves: 1 }] }] },
    {
      id: "wall", width: 600, height: 635, depth: 320, placement: { x: 600, z: 1644 }, fillers: { right: 100 }, fascia: { height: 110 },
      handle: { orientation: "horizontal", position: "bottom" }, columns: [{ sections: [{ kind: "door", door: "right", shelves: 1 }] }],
    },
    { id: "after", width: 400, height: 882, depth: 552, columns: [{ sections: [{ kind: "open", shelves: 1 }] }] },
  ],
};

describe("wall units, fascia and fillers from version 1", () => {
  const build = createBuild(kitchen, sampleSwissWorkshop, { nesting: false });
  const cab = (id: string) => build.layout.cabinets.find((c) => c.cabinetId === id)!;
  const parts = (id: string) => build.layout.parts.filter((p) => p.cabinetId === id);

  it("migrates placement, fillers, fascia and handle, and downgrades them back", () => {
    const v2 = migrateDesign(kitchen);
    const wall = v2.cabinets[2]!;
    expect(wall.placement).toEqual({ x: 600, y: 0, z: 1644 });
    expect(wall.handle).toEqual({ kind: "model", orientation: "horizontal", position: "bottom" });
    // Fillers and fascias become pieces of the unit.
    expect(v2.trims).toEqual([
      { id: "base-fillerR", kind: "filler", cabinet: "base", side: "right", width: 100 },
      { id: "wall-fillerR", kind: "filler", cabinet: "wall", side: "right", width: 100 },
      { id: "tall-fascia", kind: "fascia", from: "tall", height: 110 },
      { id: "wall-fascia", kind: "fascia", from: "wall", height: 110 },
    ]);
    expect(parseDesign(v2)).toEqual(v2);
    expect(migrateDesign(downgradeDesign(v2)!)).toEqual(v2);
  });

  it("hangs the wall unit at its height, with no base, and leaves the next cabinet where it was", () => {
    expect(cab("wall")).toMatchObject({ x: 600, z: 1644 });
    expect(Math.min(...parts("wall").map((p) => p.z))).toBe(1644);
    expect(parts("wall").some((p) => p.role === "plinth")).toBe(false);
    expect(build.cabinets.find((c) => c.id === "wall")!.baseHeight).toBe(0);
    // After the base unit and its 100 mm filler, not after the wall unit.
    expect(cab("after").x).toBe(1300);
    expect(cab("after").z).toBe(0);
  });

  it("puts a fascia across the cabinet and its fillers, on its top", () => {
    const tall = parts("tall").find((p) => p.role === "fascia")!;
    expect(tall).toMatchObject({ x: 0, z: 2279, dx: 600, dz: 110 });
    const wall = parts("wall").find((p) => p.role === "fascia")!;
    expect(wall).toMatchObject({ x: 600, z: 1644 + 635, dx: 700, dz: 110 });
    const line = build.parts.find((p) => p.role === "fascia" && p.length === 700)!;
    expect(line.width).toBe(110);
    expect(parts("base").some((p) => p.role === "fascia")).toBe(false);
  });

  it("gives a section its own handle direction, and a cabinet's to all its fronts", () => {
    const [low, high] = build.cabinets[0]!.columns[0]!.root.split!.children;
    expect(low!.front!.handle).not.toMatchObject({ orientation: "horizontal" });
    expect(high!.front!.handle).toMatchObject({ kind: "model", orientation: "horizontal", position: "bottom" });
    expect(build.cabinets[2]!.columns[0]!.root.front!.handle).toMatchObject({ orientation: "horizontal", position: "bottom" });
  });

  it("puts the filler next to the wall unit at its height", () => {
    const f = parts("wall").find((p) => p.role === "filler")!;
    expect(f).toMatchObject({ x: 1200, z: 1644, dx: 100 });
  });

  it("drills a horizontal door handle with its own spacing, inside the door", () => {
    const profile = parseProfile(sampleSwissWorkshop);
    const spacing = profile.hardware.find((h) => h.id === profile.construction.handleId)!.holeSpacing!;
    const door = machineParts(deriveParts(kitchen, profile), profile).pieces.find((pm) => pm.piece.cabinetId === "wall" && pm.piece.role === "door")!;
    const holes = door.operations.filter((o) => o.kind === "bore" && o.purpose === "handle") as Array<{ x: number; y: number }>;
    expect(holes).toHaveLength(2);
    expect(Math.hypot(holes[0]!.x - holes[1]!.x, holes[0]!.y - holes[1]!.y)).toBeCloseTo(spacing, 3);
    const length = door.piece.dz;
    const width = door.piece.dx;
    for (const h of holes) {
      expect(h.x).toBeGreaterThan(0); expect(h.x).toBeLessThan(length);
      expect(h.y).toBeGreaterThan(0); expect(h.y).toBeLessThan(width);
    }
  });

  it("runs one front plinth under the floor cabinets side by side and their fillers, as a piece of the unit", () => {
    const plinths = build.layout.parts.filter((p) => p.role === "plinth" && p.source.startsWith("@unit/"));
    expect(plinths).toHaveLength(1);
    expect(plinths[0]).toMatchObject({ source: "@unit/plinth-tall", x: 0, dx: 1700 });
    expect(build.parts.filter((p) => p.sources.includes("@unit/plinth-tall"))).toMatchObject([{ length: 1700, quantity: 1 }]);
  });

  it("starts a new plinth board where the plinth changes", () => {
    const d = migrateDesign(kitchen);
    d.cabinets[3]!.base = { kind: "plinth", height: 120 };
    const b = createBuild(d, sampleSwissWorkshop, { nesting: false });
    expect(b.layout.parts.filter((p) => p.role === "plinth" && p.source.startsWith("@unit/")).map((p) => [p.source, p.x, p.dx])).toEqual([["@unit/plinth-tall", 0, 1300], ["@unit/plinth-after", 1300, 400]]);
  });

  it("cuts a piece of the unit longer than a board in equal lengths, end to end", () => {
    const d: DesignV1Input = { schemaVersion: 1, cabinets: [1, 2, 3, 4, 5].map((n) => ({ id: `c${n}`, width: 800, height: 720, depth: 560, columns: [{ sections: [{ kind: "open" as const }] }] })) };
    const b = createBuild(d, sampleSwissWorkshop, { nesting: false });
    expect(b.parts.filter((p) => p.sources.includes("@unit/plinth-c1"))).toMatchObject([{ length: 2000, quantity: 2 }]);
    expect(b.layout.parts.filter((p) => p.source === "@unit/plinth-c1").map((p) => [p.x, p.dx])).toEqual([[0, 2000], [2000, 2000]]);
    expect(b.messages.filter((m) => m.level === "blocking")).toEqual([]);
  });

  it("reads a door opening upwards as a lift-up flap, and back", () => {
    const up: DesignV1Input = { schemaVersion: 1, cabinets: [{ id: "w", width: 600, height: 635, depth: 320, placement: { x: 0, z: 1644 }, columns: [{ sections: [{ kind: "door", door: "up", shelves: 1 }] }] }] };
    const v2 = migrateDesign(up);
    expect(v2.cabinets[0]!.columns[0]!.root.front).toEqual({ kind: "lift_up" });
    expect(downgradeDesign(v2)).toEqual({ schemaVersion: 1, cabinets: [{ ...up.cabinets[0], columns: [{ sections: [{ kind: "door", door: "up", shelves: 1 }] }] }] });
    const b = createBuild(up, sampleSwissWorkshop, { nesting: false });
    expect(b.layout.parts.some((p) => p.role === "flap")).toBe(true);
  });

  it("moves a tall unit's split to the wall units' underside, so their fronts line up", () => {
    const profile = parseProfile(sampleSwissWorkshop);
    // Sizes as a reading writes them: matched to the wall unit, not adding up with the workshop's plinth.
    const read: DesignV1Input = {
      schemaVersion: 1,
      cabinets: [
        { id: "t", width: 600, height: 2279, depth: 560, columns: [{ sections: [{ kind: "door", door: "left", height: 1390 }, { kind: "door", door: "up", height: 682 }] }] },
        { id: "n", width: 600, height: 2279, depth: 560, columns: [{ sections: [{ kind: "door", door: "left", height: 701 }, { kind: "open" }, { kind: "door", door: "up", height: 682 }] }] },
        { id: "w", width: 600, height: 720, depth: 320, placement: { x: 1200, z: 1559 }, columns: [{ sections: [{ kind: "door", door: "up" }] }] },
      ],
    };
    const aligned = alignToRaised(migrateDesign(read), profile);
    const b = createBuild(aligned, profile, { nesting: false });
    const flapBottom = (id: string) => b.layout.parts.find((p) => p.cabinetId === id && p.role === "flap")!.z;
    expect(flapBottom("t")).toBeCloseTo(flapBottom("w"), 1);
    expect(flapBottom("n")).toBeCloseTo(flapBottom("w"), 1);
    expect(b.messages.filter((m) => m.level === "blocking")).toEqual([]);
    // Nothing to line up with: unchanged.
    const floor = migrateDesign({ ...read, cabinets: read.cabinets.slice(0, 2) });
    expect(alignToRaised(floor, profile)).toBe(floor);
  });

  it("puts a unit standing on others over their side, so the fillers line up from floor to top", () => {
    const profile = parseProfile(sampleSwissWorkshop);
    // As read: the column on the base unit placed at 0, forgetting the base unit's left filler.
    const read: DesignV1Input = {
      schemaVersion: 1,
      cabinets: [
        { id: "b1", width: 1000, height: 392, depth: 559, fillers: { left: 50 }, columns: [{ sections: [{ kind: "drawers", drawers: 1 }] }] },
        { id: "b2", width: 1000, height: 392, depth: 559, columns: [{ sections: [{ kind: "drawers", drawers: 1 }] }] },
        { id: "t1", width: 600, height: 1797, depth: 559, placement: { x: 0, z: 392 }, fillers: { left: 50 }, columns: [{ sections: [{ kind: "door", door: "right" }] }] },
        { id: "t2", width: 600, height: 1797, depth: 559, placement: { x: 1200, z: 392 }, columns: [{ sections: [{ kind: "door", door: "left" }] }] },
      ],
    };
    const aligned = alignToRaised(migrateDesign(read), profile);
    expect(aligned.cabinets[2]!.placement).toMatchObject({ x: 50, z: 392 });
    // Its sides (1200, 1800) are not near a floor side (50, 1050, 2050): it stays.
    expect(aligned.cabinets[3]!.placement).toMatchObject({ x: 1200 });
    const b = createBuild(aligned, profile, { nesting: false });
    const filler = (id: string) => b.layout.parts.find((p) => p.cabinetId === id && p.role === "filler")!.x;
    expect(filler("t1")).toBe(filler("b1"));
  });

  it("puts one worktop over several units, on the highest, overhanging them (sketch 09)", () => {
    const d: DesignV1Input = {
      schemaVersion: 1,
      cabinets: [
        { id: "c1", width: 924, height: 884, depth: 600, worktop: { span: 3, thickness: 36, overhang: { front: 41, left: 64, right: 63, back: 59 } }, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] },
        { id: "c2", width: 924, height: 688, depth: 600, columns: [{ sections: [{ kind: "door", door: "double" }] }] },
        { id: "c3", width: 924, height: 196, depth: 320, placement: { x: 924, z: 688 }, columns: [{ sections: [{ kind: "open" }] }] },
      ],
    };
    const b = createBuild(d, sampleSwissWorkshop, { nesting: false });
    const line = b.parts.find((p) => p.role === "worktop")!;
    expect(line).toMatchObject({ length: 1975, width: 700, thickness: 36, quantity: 1 });
    expect(b.layout.parts.find((p) => p.role === "worktop")).toMatchObject({ x: -64, y: -41, z: 884, dx: 1975, dy: 700, dz: 36 });
    expect(migrateDesign(downgradeDesign(migrateDesign(d))!)).toEqual(migrateDesign(d));
  });

  it("puts the handles of high doors near their bottom and of base-unit doors near their top, unless given", () => {
    const profile = parseProfile(sampleSwissWorkshop);
    const read: DesignV1Input = {
      schemaVersion: 1,
      cabinets: [
        { id: "tall", width: 600, height: 2200, depth: 560, columns: [{ sections: [{ kind: "door", door: "left", height: 1300 }, { kind: "door", door: "left" }] }] },
        { id: "base", width: 600, height: 880, depth: 560, columns: [{ sections: [{ kind: "door", door: "double" }] }] },
        { id: "wall", width: 600, height: 700, depth: 320, placement: { x: 600, z: 1600 }, columns: [{ sections: [{ kind: "door", door: "right" }] }] },
        { id: "given", width: 600, height: 700, depth: 320, placement: { x: 0, z: 1600 }, handle: { position: "middle" }, columns: [{ sections: [{ kind: "door", door: "right" }] }] },
        { id: "drawers", width: 600, height: 880, depth: 560, columns: [{ sections: [{ kind: "drawers", drawers: 3 }] }] },
      ],
    };
    const d = handleDefaults(migrateDesign(read), profile);
    const fronts = (id: string) => d.cabinets.find((c) => c.id === id)!.columns.flatMap((c) => (c.root.split?.children ?? [c.root]).map((n) => n.front?.handle));
    expect(fronts("tall")).toEqual([undefined, { kind: "model", position: "bottom" }]);
    expect(fronts("base")).toEqual([{ kind: "model", position: "top" }]);
    expect(fronts("wall")).toEqual([{ kind: "model", position: "bottom" }]);
    expect(fronts("given")).toEqual([undefined]);
    expect(fronts("drawers")).toEqual([undefined]);
    expect(createBuild(d, profile, { nesting: false }).messages.filter((m) => m.level === "blocking")).toEqual([]);
  });
});

describe("a fascia over several cabinets", () => {
  it("merges the fascias of a band into one, from its leftmost cabinet to its rightmost, whatever the design order", () => {
    // The tall unit and the wall unit share the top line and touch; the base unit lies between them in design order.
    const merged = mergeFascias(migrateDesign(kitchen));
    expect(fasciasOf(merged)).toEqual([{ id: "tall-fascia", kind: "fascia", from: "tall", to: "wall", height: 110 }]);
    // Nothing more to merge.
    expect(mergeFascias(merged)).toBe(merged);
  });

  it("cuts one fascia part across the band, fillers included, named after the unit", () => {
    const merged = mergeFascias(migrateDesign(kitchen));
    const build = createBuild(merged, sampleSwissWorkshop, { nesting: false });
    const fascias = build.parts.filter((p) => p.role === "fascia");
    expect(fascias).toHaveLength(1);
    expect(fascias[0]!).toMatchObject({ length: 1300, width: 110, quantity: 1, sources: ["@unit/tall-fascia"] });
    const tall = build.cabinets.find((c) => c.id === "tall")!;
    expect(tall.fasciaRun).toEqual({ x: 0, length: 1300 });
  });

  it("stretches a fascia over the whole top line, whatever cabinets the reading gave it", () => {
    for (const to of [undefined, "base", "after"]) {
      const d = migrateDesign(kitchen);
      d.trims = [...d.trims!.filter((t) => t.kind !== "fascia"), { id: "f", kind: "fascia", from: "wall", ...(to ? { to } : {}), height: 110 }];
      expect(fasciasOf(mergeFascias(d))).toEqual([{ id: "f", kind: "fascia", from: "tall", to: "wall", height: 110 }]);
    }
  });

  it("keeps cabinets on another top line out of the band", () => {
    const d = migrateDesign(kitchen);
    d.cabinets[2]!.placement = { ...d.cabinets[2]!.placement!, z: 1500 };
    expect(fasciasOf(mergeFascias(d)).map((f) => [f.from, f.to])).toEqual([["tall", undefined], ["wall", undefined]]);
  });

  it("keeps the band through version 1", () => {
    const merged = mergeFascias(migrateDesign(kitchen));
    const v1 = downgradeDesign(merged)!;
    expect(v1.cabinets[0]!.fascia).toEqual({ height: 110, span: 2 });
    expect(fasciasOf(migrateDesign(v1))).toEqual([{ id: "tall-fascia", kind: "fascia", from: "tall", to: "wall", height: 110 }]);
  });

  it("lifts the fillers and fascias of files written before trims", () => {
    const old = { schemaVersion: 2, cabinets: [
      { id: "a", width: 600, height: 2000, depth: 560, fillers: { left: 40 }, fascia: { height: 100, span: 2 }, columns: [{ id: "col0", root: { id: "r" } }] },
      { id: "b", width: 600, height: 2000, depth: 560, columns: [{ id: "col0", root: { id: "r" } }] },
    ] };
    const d = parseDesign(old);
    expect(d.cabinets.every((c) => !("fillers" in c) && !("fascia" in c))).toBe(true);
    expect(d.trims).toEqual([
      { id: "a-fillerL", kind: "filler", cabinet: "a", side: "left", width: 40 },
      { id: "a-fascia", kind: "fascia", from: "a", to: "b", height: 100 },
    ]);
  });

  it("removes a cabinet's fillers with it, and ends a fascia over it on its neighbour", () => {
    const profile = parseProfile(sampleSwissWorkshop);
    const merged = mergeFascias(migrateDesign(kitchen));
    const d = remove(merged, { cabinetId: "wall" }, profile);
    expect(d.trims).toEqual([
      { id: "base-fillerR", kind: "filler", cabinet: "base", side: "right", width: 100 },
      { id: "tall-fascia", kind: "fascia", from: "tall", height: 110 },
    ]);
  });
});
