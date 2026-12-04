import { describe, expect, it } from "vitest";
import { EngineInputError, designJsonSchema, parseDesign, parseProfile, sampleSwissWorkshop } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const bookcase = {
  schemaVersion: 1,
  cabinets: [{ id: "c1", width: 1600, height: 2000, depth: 400, columns: [
    { sections: [{ kind: "open", shelves: 4 }] },
    { sections: [{ kind: "open", shelves: 4 }] },
  ] }],
};

describe("design schema", () => {
  it("accepts a two-column bookcase", () => {
    expect(() => parseDesign(bookcase)).not.toThrow();
  });

  it("rejects a door section without door type, naming the section path", () => {
    const bad = JSON.parse(JSON.stringify(bookcase));
    (bad.cabinets[0]!.columns[1]!.sections[0] as Record<string, unknown>).kind = "door";
    try {
      parseDesign(bad);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(EngineInputError);
      expect((e as EngineInputError).issues[0]!.path).toBe("cabinets.0.columns.1.sections.0.door");
    }
  });

  it("rejects an unsupported schema version explicitly", () => {
    expect(() => parseDesign({ ...bookcase, schemaVersion: 99 })).toThrow(/unsupported schema version 99/);
  });

  it("exports a JSON Schema describing cabinets, columns and sections", () => {
    const schema = designJsonSchema();
    const text = JSON.stringify(schema);
    expect(schema.type).toBe("object");
    for (const k of ["cabinets", "columns", "sections", "drawers"]) expect(text).toContain(k);
  });
});

describe("company profile", () => {
  it("validates the bundled sample profile", () => {
    const p = parseProfile(sampleSwissWorkshop);
    expect(p.id).toBe("atelier-demo");
  });

  it("names an unknown board reference", () => {
    const p = profileWith((x) => { x.construction.carcassBoardId = "B-404"; });
    expect(() => parseProfile(p)).toThrow(/B-404/);
  });

  it("requires a foot when the base type is feet", () => {
    const p = profileWith((x) => { x.construction.base = { type: "feet", height: 100 }; });
    expect(() => parseProfile(p)).toThrow(/footId/);
  });
});
