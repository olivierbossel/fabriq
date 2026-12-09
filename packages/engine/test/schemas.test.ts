import { describe, expect, it } from "vitest";
import { EngineInputError, deriveParts, designJsonSchema, parseDesign, parseProfile, sampleSwissWorkshop } from "../src/index.ts";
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

  it("exports a JSON Schema describing cabinets, columns, compartments and elements", () => {
    const schema = designJsonSchema();
    const text = JSON.stringify(schema);
    expect(schema.type).toBe("object");
    for (const k of ["cabinets", "columns", "root", "split", "elements", "drawers", "front"]) expect(text).toContain(k);
  });
});

describe("company profile", () => {
  it("validates the bundled sample profile", () => {
    const p = parseProfile(sampleSwissWorkshop);
    expect(p.id).toBe("atelier-demo");
  });

  it("accepts a profile from before sheet optimisation, with area mode and no kerf", () => {
    const old = profileWith((p) => {
      delete (p as { nesting?: unknown }).nesting;
      delete p.machines[0]!.kerf;
    });
    const parsed = parseProfile(old);
    expect(parsed.nesting).toEqual({ mode: "area", minOffcutLength: 600, minOffcutWidth: 300, offcutCredit: 0 });
    expect(parsed.machines[0]!.kerf).toBeUndefined();
  });

  it("names an unknown board reference", () => {
    const p = profileWith((x) => { x.construction.carcassBoardId = "B-404"; });
    expect(() => parseProfile(p)).toThrow(/B-404/);
  });

  it("requires a foot when the base type is feet", () => {
    const p = profileWith((x) => { x.construction.base = { type: "feet", height: 100 }; delete x.construction.footId; });
    expect(() => parseProfile(p)).toThrow(/footId/);
  });
});

describe("coded validation issues", () => {
  const issues = (design: unknown, profile = sampleSwissWorkshop) => {
    try {
      deriveParts(design, profile);
    } catch (e) {
      expect(e).toBeInstanceOf(EngineInputError);
      return (e as EngineInputError).issues;
    }
    return expect.unreachable();
  };
  const withCab = (patch: Record<string, unknown>, extra: unknown[] = []) => ({
    schemaVersion: 1,
    cabinets: [{ ...bookcase.cabinets[0], ...patch }, ...extra],
  });

  it("codes a missing drawer count and door type from the design checks", () => {
    const got = issues(withCab({ columns: [{ sections: [{ kind: "drawers" }, { kind: "door" }] }] }));
    expect(got).toContainEqual(expect.objectContaining({ path: "cabinets.0.columns.0.sections.0.drawers", code: "drawers_required" }));
    expect(got).toContainEqual(expect.objectContaining({ path: "cabinets.0.columns.0.sections.1.door", code: "door_required" }));
  });

  it("keeps zod codes with their parameters", () => {
    const got = issues(withCab({ width: undefined, columns: [{ width: -10, sections: [{ kind: "open", shelves: 1.5 }] }] }));
    expect(got).toContainEqual(expect.objectContaining({ path: "cabinets.0.width", code: "invalid_type", params: { expected: "number" } }));
    expect(got).toContainEqual(expect.objectContaining({ path: "cabinets.0.columns.0.width", code: "too_small", params: { origin: "number", minimum: 0, inclusive: false } }));
    expect(got).toContainEqual(expect.objectContaining({ path: "cabinets.0.columns.0.sections.0.shelves", code: "invalid_type", params: { expected: "int" } }));
  });

  it("codes duplicate references and unsupported versions", () => {
    expect(issues(withCab({}, [bookcase.cabinets[0]]))).toEqual([
      expect.objectContaining({ path: "cabinets.1.id", code: "duplicate_id", params: { id: "c1" } }),
    ]);
    expect(issues({ ...bookcase, schemaVersion: 99 })).toEqual([
      expect.objectContaining({ path: "schemaVersion", code: "unsupported_version" }),
    ]);
  });

  it("names an unknown board at the cabinet's schema path", () => {
    const second = { ...bookcase.cabinets[0], id: "c2", frontBoardId: "B-404" };
    expect(issues(withCab({}, [second]))).toEqual([
      { path: "cabinets.1.frontBoardId", message: "unknown board B-404", code: "unknown_board", params: { boardId: "B-404" } },
    ]);
  });
});
