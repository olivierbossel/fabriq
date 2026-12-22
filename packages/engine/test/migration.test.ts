import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROPERTY_TIMEOUT, runs } from "./property.ts";
import {
  deriveParts, designJsonSchema, downgradeDesign, templateDesign, DesignV1Schema, designV1JsonSchema, layoutParts, machineParts, migrateDesign, migrateDesignPath, parseDesign, parseProfile,
  sampleSwissWorkshop, v1PathOf, type CompanyProfileInput, type Design, type DesignV1Input, type HandleRef,
} from "../src/index.ts";
import { deriveParts as legacyDerive } from "./legacy-v1/engine.ts";
import { layoutParts as legacyLayout } from "./legacy-v1/layout.ts";
import { machineParts as legacyMachine } from "./legacy-v1/machining.ts";
import { profileWith, withoutUnitPieces } from "./helpers.ts";

/** The older engines have no width rule for hinges: compared with them, it is off. */
/** As the engines before: no more hinges for wide doors, and a rear plinth board under each cabinet (not feet). */
const noWidthRule = <P extends { construction: { hingeWidthExtra?: unknown; base: object } }>(p: P): P =>
  ({ ...p, construction: { ...p.construction, hingeWidthExtra: { over: 600, add: 0 }, base: { ...p.construction.base, rearPlinth: "cabinet" } } });


const section = fc.oneof(
  fc.record({ kind: fc.constant("open" as const), shelves: fc.integer({ min: 0, max: 4 }) }, { requiredKeys: ["kind"] }),
  fc.record({ kind: fc.constant("door" as const), door: fc.constantFrom("left" as const, "right" as const, "double" as const), shelves: fc.integer({ min: 0, max: 3 }) }, { requiredKeys: ["kind", "door"] }),
  fc.record({ kind: fc.constant("drawers" as const), drawers: fc.integer({ min: 1, max: 5 }), shelves: fc.integer({ min: 0, max: 2 }) }, { requiredKeys: ["kind", "drawers"] }),
).chain((s) => fc.option(fc.integer({ min: 120, max: 900 }), { nil: undefined, freq: 3 }).map((height) => (height === undefined ? s : { ...s, height })));

const cabinet = fc.record({
  width: fc.integer({ min: 300, max: 2600 }),
  height: fc.integer({ min: 350, max: 2400 }),
  depth: fc.integer({ min: 250, max: 700 }),
  columns: fc.array(
    fc.record({ sections: fc.array(section, { minLength: 1, maxLength: 4 }) }).chain((c) =>
      fc.option(fc.integer({ min: 150, max: 900 }), { nil: undefined, freq: 3 }).map((width) => (width === undefined ? c : { ...c, width }))),
    { minLength: 1, maxLength: 4 },
  ),
  carcassBoardId: fc.option(fc.constantFrom("W1000-19", "H1145-19"), { nil: undefined }),
  frontBoardId: fc.option(fc.constantFrom("W1000-19", "H1145-19"), { nil: undefined }),
}, { requiredKeys: ["width", "height", "depth", "columns"] });

const profiles = fc.constantFrom<CompanyProfileInput>(
  sampleSwissWorkshop,
  profileWith((p) => { p.construction.back.type = "overlay"; }),
  profileWith((p) => { p.construction.back.type = "none"; p.construction.base = { type: "none", height: 0 }; }),
  profileWith((p) => { p.construction.base = { type: "feet", height: 100 }; p.construction.footId = "foot-adj"; }),
  profileWith((p) => { p.machining = { shelfPins: { layout: "rows" }, connectors: { dowels: 2 }, hinges: { plateHoles: 1 } }; p.construction.connectorsPerJoint = 3; }),
  profileWith((p) => { p.machining = { connectors: { dowels: 0 } }; p.construction.connectorsPerJoint = 1; delete p.construction.handleId; }),
);

const designs = fc.array(cabinet, { minLength: 1, maxLength: 3 }).map((cabs): DesignV1Input => ({ schemaVersion: 1, cabinets: cabs.map((c, i) => ({ id: `c${i + 1}`, ...c })) }));

describe("v1 → v2 migration", () => {
  it("derives exactly the parts, hardware, messages, layout and machining of the v1 engine", () => {
    fc.assert(fc.property(designs, profiles, (design, profileInput) => {
      const profile = noWidthRule(parseProfile(profileInput));
      const now = deriveParts(design, profile);
      const before = legacyDerive(design, profile);
      // The pieces of the unit (one plinth board per run) are compared in their own tests.
      const n = (v: unknown) => withoutUnitPieces(v, now.parts);
      const b = (v: unknown) => withoutUnitPieces(v, before.parts);
      expect(n(now.parts)).toEqual(b(before.parts));
      // Lines gained `role` and `pieces` (hardware step); the older engines have neither.
      expect(n(now.hardware.map(({ role: _r, pieces: _p, ...l }) => l))).toEqual(b(before.hardware));
      expect(n(now.messages)).toEqual(b(before.messages));
      expect(now.manufacturable).toBe(before.manufacturable);
      // The migrated design itself gives the same result.
      const migrated = deriveParts(migrateDesign(design), profile);
      expect(migrated.parts).toEqual(now.parts);
      expect(migrated.messages).toEqual(now.messages);
      const layout = layoutParts(now, profile);
      const old = legacyLayout(before, profile);
      expect(n(layout.parts)).toEqual(b(old.parts));
      expect(layout.cabinets.map(({ rotation, ...c }) => (expect(rotation).toBe(0), c))).toEqual(old.cabinets);
      if (now.manufacturable) expect(n(machineParts(now, profile).programs)).toEqual(b(legacyMachine(before, profile).programs));
    }), runs(150));
  }, PROPERTY_TIMEOUT);

  it("parseDesign returns the migrated design for v1 and keeps v2 as it is", () => {
    fc.assert(fc.property(designs, (design) => {
      const v2 = parseDesign(design);
      expect(v2.schemaVersion).toBe(2);
      expect(v2).toEqual(migrateDesign(design));
      expect(parseDesign(v2)).toEqual(v2);
    }), runs(60));
  });

  it("goes back to v1 for designs v1 can describe, and only for those", () => {
    fc.assert(fc.property(designs, (design) => {
      const v2 = parseDesign(design);
      const back = downgradeDesign(v2)!;
      expect(back).not.toBeNull();
      // The same design again (shelves in drawer sections, ignored by v1, are not kept).
      expect(parseDesign(DesignV1Schema.parse(back))).toEqual(v2);
    }), runs(60));
    expect(downgradeDesign(templateDesign("bookcase"))).toMatchObject({ schemaVersion: 1, cabinets: [{ columns: [{ sections: [{ kind: "open", shelves: 5 }] }, {}] }] });
    for (const t of ["wardrobe", "tv_unit", "desk", "sideboard"] as const) expect(downgradeDesign(templateDesign(t)), t).toBeNull();
    // A handle moved from its preset: version 1 has no offset.
    const placed = templateDesign("bookcase");
    const withHandle = (handle: HandleRef): Design => ({ ...placed, cabinets: placed.cabinets.map((c) => ({ ...c, handle })) });
    expect(downgradeDesign(withHandle({ kind: "model", position: "top" }))).not.toBeNull();
    expect(downgradeDesign(withHandle({ kind: "model", position: "top", offset: { z: 30 } }))).toBeNull();
  });

  it("keeps v1 ids so design paths do not change", () => {
    const d = migrateDesign({ schemaVersion: 1, cabinets: [{ id: "c1", width: 800, height: 900, depth: 400, carcassBoardId: "H1145-19", columns: [
      { sections: [{ kind: "drawers", drawers: 2, shelves: 1, height: 300 }, { kind: "door", door: "double", shelves: 2 }] },
      { width: 300, sections: [{ kind: "open", shelves: 1 }] },
    ] }] });
    expect(d).toEqual({ schemaVersion: 2, cabinets: [{ id: "c1", width: 800, height: 900, depth: 400, materials: { carcass: { boardId: "H1145-19" } }, columns: [
      { id: "col0", root: { id: "root", split: { along: "height", children: [
        { id: "sec0", size: 300, elements: [{ id: "drawers", type: "drawers", count: 2 }] },
        { id: "sec1", front: { kind: "double" }, elements: [{ id: "shelf0", type: "shelf" }, { id: "shelf1", type: "shelf" }] },
      ] } } },
      { id: "col1", width: 300, root: { id: "sec0", elements: [{ id: "shelf0", type: "shelf" }] } },
    ] }] });
  });

  it("maps v1 field paths to v2 and back", () => {
    const v1: DesignV1Input = { schemaVersion: 1, cabinets: [{ id: "c1", width: 800, height: 900, depth: 400, columns: [
      { sections: [{ kind: "drawers", drawers: 2 }, { kind: "door", door: "left" }] }, { sections: [{ kind: "open" }] },
    ] }] };
    const d = migrateDesign(v1);
    expect(migrateDesignPath("cabinets.0.depth", d)).toBe("cabinets.0.depth");
    expect(migrateDesignPath("cabinets.0.frontBoardId", d)).toBe("cabinets.0.materials.front.boardId");
    expect(migrateDesignPath("cabinets.0.columns.0.sections.0.drawers", d)).toBe("cabinets.0.columns.0.root.split.children.0.elements.0.count");
    expect(migrateDesignPath("cabinets.0.columns.0.sections.1.door", d)).toBe("cabinets.0.columns.0.root.split.children.1.front.kind");
    expect(migrateDesignPath("cabinets.0.columns.1.sections.0.height", d)).toBe("cabinets.0.columns.1.root.size");
    expect(migrateDesignPath("cabinets.0.columns.1.sections", d)).toBe("cabinets.0.columns.1.root");
    expect(v1PathOf("cabinets.2.materials.carcass.boardId")).toBe("cabinets.2.carcassBoardId");
  });

  it("rejects newer versions and names v1 fields in v1 issues", () => {
    expect(() => parseDesign({ schemaVersion: 3, cabinets: [] })).toThrow(/unsupported schema version 3/);
    try {
      deriveParts({ schemaVersion: 1, cabinets: [{ id: "c1", width: 600, height: 700, depth: 400, carcassBoardId: "X", columns: [{ sections: [{ kind: "open" }] }] }] }, sampleSwissWorkshop);
      expect.unreachable();
    } catch (e) {
      expect((e as { issues: unknown[] }).issues).toEqual([{ path: "cabinets.0.carcassBoardId", message: "unknown board X", code: "unknown_board", params: { boardId: "X" } }]);
    }
  });

  it("exports the JSON Schema of both versions", () => {
    const v2 = JSON.stringify(designJsonSchema());
    expect(v2).toContain("\"root\"");
    expect(v2).toContain("pullout_shelf");
    expect(JSON.stringify(designV1JsonSchema())).toContain("\"sections\"");
  });
});
