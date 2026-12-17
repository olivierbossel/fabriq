import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  addMeuble, createBuild, createProjectBuild, createProjectQuote, createQuote, deriveParts, duplicateMeuble, EngineInputError, flattenProject, freeMeubleName,
  LEGACY_MEUBLE_ID, meubleDesign, meubleOfCabinet, meublePath, migrateDesign, migrateProjectDesign, newMeubleId, parseDesign, parseProjectDesign, projectOf,
  quoteLines, removeMeuble, renameMeuble, sampleSwissWorkshop, splitMeublePath, templateDesign, withMeubleDesign, parseProfile,
  type DesignInput, type DesignV1Input, type ProjectDesignInput,
} from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);

const section = fc.oneof(
  fc.record({ kind: fc.constant("open" as const), shelves: fc.integer({ min: 0, max: 3 }) }),
  fc.record({ kind: fc.constant("door" as const), door: fc.constantFrom("left" as const, "right" as const, "double" as const), shelves: fc.integer({ min: 0, max: 2 }) }),
  fc.record({ kind: fc.constant("drawers" as const), drawers: fc.integer({ min: 1, max: 4 }), shelves: fc.constant(0) }),
);
const cabinetV1 = fc.record({
  width: fc.integer({ min: 400, max: 2400 }),
  height: fc.integer({ min: 500, max: 2300 }),
  depth: fc.integer({ min: 300, max: 650 }),
  columns: fc.array(fc.record({ sections: fc.array(section, { minLength: 1, maxLength: 3 }) }), { minLength: 1, maxLength: 3 }),
});
const v1Designs = fc.array(cabinetV1, { minLength: 1, maxLength: 3 }).map((cabs): DesignV1Input => ({ schemaVersion: 1, cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c })) }));
/** Version 2 designs: migrated v1 designs, some with design defaults and placements. */
const v2Designs = fc.tuple(v1Designs, fc.boolean(), fc.boolean()).map(([d, defaults, placed]): DesignInput => {
  const v2 = migrateDesign(d);
  const out: DesignInput = defaults ? { ...v2, defaults: { materials: { carcass: { boardId: "W1000-19" } } } } : v2;
  if (placed) out.cabinets = out.cabinets.map((c, i) => ({ ...c, placement: { x: i * 3000, y: 0 } }));
  return out;
});
const names = fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim().length > 0);

describe("version 2 → 3 migration", () => {
  it("gives one meuble m_1, named after the project, that is exactly the version 2 design", () => {
    fc.assert(fc.property(v2Designs, names, (d, name) => {
      const p = migrateProjectDesign(d, name);
      expect(p.schemaVersion).toBe(3);
      expect(p.meubles).toHaveLength(1);
      expect(p.meubles[0]!.id).toBe(LEGACY_MEUBLE_ID);
      expect(p.meubles[0]!.name).toBe(name.trim());
      // The meuble reads back as the version 2 design it came from.
      expect(meubleDesign(p, LEGACY_MEUBLE_ID)).toEqual(d);
    }), runs(80));
  });

  it("is deterministic and idempotent", () => {
    fc.assert(fc.property(v2Designs, names, (d, name) => {
      const a = migrateProjectDesign(d, name);
      expect(migrateProjectDesign(JSON.parse(JSON.stringify(d)), name)).toEqual(a);
      expect(migrateProjectDesign(a, "other name")).toBe(a);
    }), runs(60));
  });

  it("derives the same parts, hardware and messages as the version 2 design", () => {
    fc.assert(fc.property(v2Designs, (d) => {
      const before = deriveParts(d, profile);
      const p = parseProjectDesign(d, "Kitchen");
      const after = deriveParts(meubleDesign(p, LEGACY_MEUBLE_ID), profile);
      expect(after.parts).toEqual(before.parts);
      expect(after.hardware).toEqual(before.hardware);
      expect(after.messages).toEqual(before.messages);
      // A one-meuble project's whole build is the design's build.
      const all = createProjectBuild(p, profile, { nesting: false }).all;
      expect(all.parts).toEqual(before.parts);
      expect(all.layout).toEqual(createBuild(d, profile, { nesting: false }).layout);
    }), { ...runs(40) });
  }, PROPERTY_TIMEOUT);

  it("migrates version 1 through version 2", () => {
    fc.assert(fc.property(v1Designs, (d) => {
      const p = migrateProjectDesign(d, "Hall");
      expect(meubleDesign(p, LEGACY_MEUBLE_ID)).toEqual(migrateDesign(d));
    }), runs(40));
  });

  it("keeps unknown versions for the parser to refuse", () => {
    expect(migrateProjectDesign({ schemaVersion: 9 }, "x")).toEqual({ schemaVersion: 9 });
    expect(() => parseProjectDesign({ schemaVersion: 9 })).toThrowError(EngineInputError);
    try {
      parseProjectDesign({ schemaVersion: 9 });
    } catch (e) {
      expect((e as EngineInputError).issues[0]!.code).toBe("unsupported_version");
    }
  });

  it("names the meuble in validation issues", () => {
    const p: ProjectDesignInput = { schemaVersion: 3, meubles: [{ id: "m_a", name: "A", cabinets: templateDesign("bookcase").cabinets }, { id: "m_b", name: "B", cabinets: [{ ...templateDesign("bookcase").cabinets[0]!, columns: [{ id: "col0", root: { id: "r" } }, { id: "col0", root: { id: "r" } }] }] }] };
    try {
      parseProjectDesign(p);
      expect.unreachable();
    } catch (e) {
      expect((e as EngineInputError).issues.some((i) => i.path.startsWith("meubles.1.cabinets.0"))).toBe(true);
    }
  });

  it("refuses duplicate meuble ids", () => {
    const m = { id: "m_a", name: "A", cabinets: templateDesign("bookcase").cabinets };
    expect(() => parseProjectDesign({ schemaVersion: 3, meubles: [m, { ...m, name: "B" }] })).toThrowError(/duplicate meuble id/);
  });
});

describe("editing meubles", () => {
  const base = projectOf(templateDesign("bookcase"), "Living");

  it("replaces one meuble's design and hands the same object back", () => {
    const d = meubleDesign(base, LEGACY_MEUBLE_ID);
    const wider: DesignInput = { ...d, cabinets: [{ ...d.cabinets[0]!, width: 1234 }] };
    const next = withMeubleDesign(base, LEGACY_MEUBLE_ID, wider);
    expect(meubleDesign(next, LEGACY_MEUBLE_ID)).toBe(wider);
    expect(next.meubles[0]!.cabinets[0]!.width).toBe(1234);
    expect(withMeubleDesign(base, LEGACY_MEUBLE_ID, d)).toBe(base);
  });

  it("keeps ids and design paths unique when meubles are added and duplicated", () => {
    fc.assert(fc.property(fc.array(fc.constantFrom("add", "dup", "remove"), { minLength: 1, maxLength: 12 }), fc.integer(), (ops, seed) => {
      let s = seed;
      const random = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);
      let p = base;
      for (const op of ops) {
        if (op === "add") p = addMeuble(p, templateDesign("wardrobe"), "Wardrobe", { id: newMeubleId(p, random) }).project;
        else if (op === "dup") p = duplicateMeuble(p, p.meubles[p.meubles.length - 1]!.id, { id: newMeubleId(p, random) })?.project ?? p;
        else p = removeMeuble(p, p.meubles[0]!.id) ?? p;
      }
      const ids = p.meubles.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(new Set(p.meubles.map((m) => m.name.toLowerCase())).size).toBe(ids.length);
      const paths = p.meubles.flatMap((m) => m.cabinets.map((c) => meublePath(m.id, c.id)));
      expect(new Set(paths).size).toBe(paths.length);
      for (const path of paths) expect(splitMeublePath(path).meubleId).toMatch(/^m_/);
      expect(() => parseProjectDesign(p)).not.toThrow();
      // Flattened cabinet ids are unique too.
      const flat = flattenProject(p).cabinets.map((c) => c.id);
      expect(new Set(flat).size).toBe(flat.length);
    }), runs(60));
  });

  it("names copies and keeps the last meuble", () => {
    const two = addMeuble(base, templateDesign("bookcase"), "Living").project;
    expect(two.meubles.map((m) => m.name)).toEqual(["Living", "Living 2"]);
    expect(freeMeubleName(two, "Living 2")).toBe("Living 3");
    expect(removeMeuble(base, LEGACY_MEUBLE_ID)).toBeNull();
    expect(renameMeuble(two, two.meubles[1]!.id, "Living").meubles[1]!.name).toBe("Living 2");
    expect(renameMeuble(two, two.meubles[1]!.id, "  Desk ").meubles[1]!.name).toBe("Desk");
  });

  it("makes new ids that start with m_", () => {
    expect(newMeubleId(null)).toMatch(/^m_[a-z0-9]{8}$/);
  });
});

describe("whole-project build", () => {
  const two = addMeuble(projectOf(templateDesign("bookcase"), "A"), templateDesign("wardrobe"), "B").project;

  it("puts the meubles side by side without overlap, and every part keeps its meuble", () => {
    const pb = createProjectBuild(two, profile, { nesting: false });
    expect(pb.meubles.map((m) => m.name)).toEqual(["A", "B"]);
    const [a, b] = pb.all.layout.cabinets;
    expect(a!.cabinetId).toBe("1.c1");
    expect(b!.cabinetId).toBe("2.c1");
    expect(b!.x).toBeGreaterThanOrEqual(a!.x + a!.width);
    for (const part of pb.all.parts) expect(meubleOfCabinet(two, part.cabinetId)).not.toBeNull();
    // The whole project has as many pieces as its meubles together.
    const count = (parts: { quantity: number }[]) => parts.reduce((s, p) => s + p.quantity, 0);
    expect(count(pb.all.parts)).toBe(count(pb.meubles[0]!.build.parts) + count(pb.meubles[1]!.build.parts));
  });

  it("parses the flattened design", () => {
    expect(() => parseDesign(flattenProject(two))).not.toThrow();
  });
});

describe("project quote", () => {
  const opts = { market: "CH", channel: "pro", now: "2026-12-10T10:00:00.000Z" };

  it("adds the meubles' lines up to the total", () => {
    fc.assert(fc.property(fc.array(fc.constantFrom("bookcase", "wardrobe", "desk", "sideboard") as fc.Arbitrary<Parameters<typeof templateDesign>[0]>, { minLength: 1, maxLength: 4 }), (templates) => {
      let p = projectOf(templateDesign(templates[0]!), "P");
      for (const t of templates.slice(1)) p = addMeuble(p, templateDesign(t), t).project;
      const q = createProjectQuote(p, profile, opts);
      expect(q.lines).toHaveLength(templates.length);
      if (!q.price) return;
      const sum = (k: "net" | "vat" | "gross") => Math.round(q.lines.reduce((s, l) => s + l.price![k] * 100, 0)) / 100;
      expect(q.price.gross).toBeCloseTo(sum("gross"), 6);
      expect(q.price.net).toBeCloseTo(sum("net"), 6);
      expect(q.price.vat).toBeCloseTo(sum("vat"), 6);
      expect(q.price.gross).toBeCloseTo(q.price.net + q.price.vat, 6);
      // Each line is the meuble priced alone.
      q.lines.forEach((l, i) => {
        expect(l.price).toEqual(createQuote(meubleDesign(p, p.meubles[i]!.id), profile, opts).price);
      });
    }), runs(8));
  }, PROPERTY_TIMEOUT);

  it("reads a quote stored before meubles as one line", () => {
    const old = createQuote(templateDesign("bookcase"), profile, opts);
    const lines = quoteLines(old, "Bookcase");
    expect(lines).toHaveLength(1);
    expect(lines[0]!.price).toEqual(old.price);
    expect(lines[0]!.name).toBe("Bookcase");
  });

  it("is frozen", () => {
    const q = createProjectQuote(projectOf(templateDesign("bookcase"), "P"), profile, opts);
    expect(Object.isFrozen(q.lines[0])).toBe(true);
  });
});

describe("pieces of the unit in a project", () => {
  const cab = (id: string) => ({ id, width: 600, height: 2000, depth: 560, columns: [{ id: "col0", root: { id: "r" } }] });
  const trims = [{ id: "f", kind: "fascia" as const, from: "a", to: "b", height: 100 }, { id: "g", kind: "filler" as const, cabinet: "b", side: "right" as const, width: 40 }];
  const project = { schemaVersion: 3 as const, meubles: [{ id: "m1", name: "One", cabinets: [cab("a"), cab("b")], trims }, { id: "m2", name: "Two", cabinets: [cab("a")] }] };

  it("keeps a meuble's trims in its design, and writes them back", () => {
    const d = meubleDesign(project, "m1");
    expect(d.trims).toEqual(trims);
    const next = withMeubleDesign(project, "m1", { ...d, trims: [trims[0]!] });
    expect(next.meubles[0]!.trims).toEqual([trims[0]]);
    expect(withMeubleDesign(next, "m1", { ...meubleDesign(next, "m1"), trims: [] }).meubles[0]).not.toHaveProperty("trims");
  });

  it("renames them with the cabinets in the whole project", () => {
    expect(flattenProject(project).trims).toEqual([
      { id: "1.f", kind: "fascia", from: "1.a", to: "1.b", height: 100 },
      { id: "1.g", kind: "filler", cabinet: "1.b", side: "right", width: 40 },
    ]);
  });

  it("lifts the fillers of meubles written before trims", () => {
    const old = { schemaVersion: 3, meubles: [{ id: "m1", name: "One", cabinets: [{ ...cab("a"), fillers: { left: 30 } }] }] };
    expect(migrateProjectDesign(old, "x").meubles[0]!.trims).toEqual([{ id: "a-fillerL", kind: "filler", cabinet: "a", side: "left", width: 30 }]);
  });
});

describe("cutting choices of a project", () => {
  const project: ProjectDesignInput = { ...projectOf(templateDesign("bookcase"), "P"), cutting: { maxRecuts: 0, priority: "simple" } };

  it("stay in the stored design and decide the cutting plan of its build and quote", () => {
    expect(parseProjectDesign(JSON.parse(JSON.stringify(project)), "P").cutting).toEqual({ maxRecuts: 0, priority: "simple" });
    const build = createProjectBuild(project, profile).all.nesting!;
    const quote = createProjectQuote(project, profile, { market: "CH", channel: "b2c", now: "2026-01-01T00:00:00Z" }).nesting!;
    for (const n of [build, quote]) expect([n.maxRecuts, n.priority]).toEqual([0, "simple"]);
  });

  it("without them, the plan follows the workshop", () => {
    const build = createProjectBuild({ ...project, cutting: undefined }, profile).all.nesting!;
    expect([build.maxRecuts, build.priority]).toEqual([1, "waste"]);
  });

  it("refuses a limit that does not exist", () => {
    expect(() => parseProjectDesign({ ...project, cutting: { maxRecuts: 7 } }, "P")).toThrow(EngineInputError);
  });
});
