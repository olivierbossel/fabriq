import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  diffDesigns, downgradeDesignPath, migrateDesign, migrateDesignPath, templateDesign, valueAtPath, withValueAtPath, type Design, type DesignV1Input,
} from "../src/index.ts";
import { runs } from "./property.ts";

const v1: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{
    id: "c1", name: "Sideboard", width: 1800, height: 900, depth: 450, carcassBoardId: "W1000-19",
    columns: [
      { width: 600, sections: [{ kind: "drawers", drawers: 3, shelves: 0 }] },
      { sections: [{ kind: "door", door: "double", shelves: 1, height: 500 }, { kind: "open", shelves: 0 }] },
    ],
  }],
};

describe("diffDesigns", () => {
  const a = migrateDesign(v1);

  it("is empty for equal designs", () => {
    expect(diffDesigns(a, structuredClone(a))).toEqual([]);
  });

  it("finds a changed drawer count", () => {
    const b = withValueAtPath(a, "cabinets.0.columns.0.root.elements.0.count", 4)!;
    expect(diffDesigns(a, b)).toEqual([{ path: "cabinets.0.columns.0.root.elements.0.count", kind: "changed", before: 3, after: 4 }]);
  });

  it("matches by id, so an added column is one change", () => {
    const b = structuredClone(a);
    b.cabinets[0]!.columns.splice(1, 0, { id: "new", root: { id: "root" } });
    expect(diffDesigns(a, b)).toEqual([{ path: "cabinets.0.columns.1", kind: "added", after: { id: "new", root: { id: "root" } } }]);
  });

  it("reports a removed cabinet and an added key", () => {
    const two = { ...a, cabinets: [...a.cabinets, { ...a.cabinets[0]!, id: "c2" }] };
    const b = withValueAtPath(a, "cabinets.0.columns.1.width", 700)!;
    const changes = diffDesigns(two, b);
    expect(changes).toContainEqual(expect.objectContaining({ path: "cabinets.1", kind: "removed" }));
    expect(changes).toContainEqual({ path: "cabinets.0.columns.1.width", kind: "added", after: 700 });
  });

  it("works on any template", () => {
    const d = templateDesign("wardrobe");
    expect(diffDesigns(d, d)).toEqual([]);
  });
});

describe("path helpers", () => {
  const a = migrateDesign(v1);
  it("reads and writes values", () => {
    expect(valueAtPath(a, "cabinets.0.depth")).toBe(450);
    expect(valueAtPath(a, "cabinets.3.depth")).toBeUndefined();
    expect(withValueAtPath(a, "cabinets.0.depth", 600)!.cabinets[0]!.depth).toBe(600);
    expect(a.cabinets[0]!.depth).toBe(450);
    expect(withValueAtPath(a, "cabinets.4.depth", 600)).toBeNull();
  });
});

describe("downgradeDesignPath", () => {
  const m: Design = migrateDesign(v1);
  const cases: [string, string][] = [
    ["cabinets.0", "cabinets.0"],
    ["cabinets.0.depth", "cabinets.0.depth"],
    ["cabinets.0.materials.carcass.boardId", "cabinets.0.carcassBoardId"],
    ["cabinets.0.columns.0", "cabinets.0.columns.0"],
    ["cabinets.0.columns.0.width", "cabinets.0.columns.0.width"],
    ["cabinets.0.columns.0.root", "cabinets.0.columns.0.sections.0"],
    ["cabinets.0.columns.0.root.elements.0.count", "cabinets.0.columns.0.sections.0.drawers"],
    ["cabinets.0.columns.1.root", "cabinets.0.columns.1.sections"],
    ["cabinets.0.columns.1.root.split.children.0", "cabinets.0.columns.1.sections.0"],
    ["cabinets.0.columns.1.root.split.children.0.size", "cabinets.0.columns.1.sections.0.height"],
    ["cabinets.0.columns.1.root.split.children.0.front.kind", "cabinets.0.columns.1.sections.0.door"],
    ["cabinets.0.columns.1.root.split.children.0.elements", "cabinets.0.columns.1.sections.0.shelves"],
  ];
  it.each(cases)("%s → %s", (v2, expected) => {
    expect(downgradeDesignPath(v2, m)).toBe(expected);
  });

  it("inverts migrateDesignPath on the fields version 1 has", () => {
    const fields = ["height", "door", "drawers", "shelves"] as const;
    fc.assert(fc.property(
      fc.array(fc.record({ kind: fc.constantFrom("open", "door", "drawers") }), { minLength: 1, maxLength: 4 }),
      fc.integer({ min: 0, max: 3 }),
      (kinds, f) => {
        const sections = kinds.map(({ kind }) => (kind === "door" ? { kind, door: "left" as const, shelves: 1, height: 300 }
          : kind === "drawers" ? { kind, drawers: 2, shelves: 0, height: 300 } : { kind, shelves: 2, height: 300 }));
        const design: DesignV1Input = { schemaVersion: 1, cabinets: [{ id: "c1", width: 900, height: 2000, depth: 500, columns: [{ sections }] }] };
        const migrated = migrateDesign(design);
        sections.forEach((s, k) => {
          const field = fields[f]!;
          if (field === "door" && s.kind !== "door") return;
          if (field === "drawers" && s.kind !== "drawers") return;
          if (field === "shelves" && s.kind === "drawers") return;
          const p = `cabinets.0.columns.0.sections.${k}.${field}`;
          expect(downgradeDesignPath(migrateDesignPath(p, migrated), migrated)).toBe(p);
        });
      },
    ), runs(100));
  });
});
