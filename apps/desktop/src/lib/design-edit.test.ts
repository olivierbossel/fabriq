import { deriveParts, EngineInputError, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleProject } from "../sample-project";
import {
  addCabinet, addColumn, addSection, duplicateCabinet, duplicateColumn, editorPaths, fieldPath, issueAt, moveColumn, moveSection,
  nextCabinetId, parseNumber, removeCabinet, removeColumn, removeSection, selectionOfPath, setSectionKind, updateCabinet,
  updateColumn, updateSection, withKind,
} from "./design-edit";

const frozen = <T>(o: T): T => {
  if (o && typeof o === "object") {
    Object.freeze(o);
    Object.values(o).forEach(frozen);
  }
  return o;
};
const sample = () => frozen(structuredClone(sampleProject.design));
const issues = (d: DesignInput) => {
  try {
    deriveParts(d, sampleSwissWorkshop);
    return [];
  } catch (e) {
    if (e instanceof EngineInputError) return e.issues;
    throw e;
  }
};

describe("cabinets", () => {
  it("adds a cabinet with the next free reference and the selected cabinet's size, without changing the input", () => {
    const d = sample();
    const { design, index } = addCabinet(d, 0);
    expect(index).toBe(1);
    expect(design.cabinets[1]).toEqual({ id: "c2", width: 2400, height: 2000, depth: 420, columns: [{ sections: [{ kind: "open", shelves: 0 }] }] });
    expect(d.cabinets).toHaveLength(1);
    expect(issues(design)).toEqual([]);
  });

  it("duplicates a cabinet deeply under a new reference and name", () => {
    const { design } = duplicateCabinet(sample(), 0, "Wall unit (copy)");
    expect(design.cabinets[1]!.id).toBe("c2");
    expect(design.cabinets[1]!.name).toBe("Wall unit (copy)");
    expect(design.cabinets[1]!.columns).toEqual(design.cabinets[0]!.columns);
    expect(design.cabinets[1]!.columns).not.toBe(design.cabinets[0]!.columns);
    expect(issues(design)).toEqual([]);
  });

  it("keeps the last cabinet and removes others", () => {
    const d = sample();
    expect(removeCabinet(d, 0)).toBe(d);
    const two = addCabinet(d, 0).design;
    expect(removeCabinet(two, 0).cabinets.map((c) => c.id)).toEqual(["c2"]);
  });

  it("finds the first free reference", () => {
    const d = { ...sample(), cabinets: [{ ...sample().cabinets[0]!, id: "c2" }] };
    expect(nextCabinetId(d)).toBe("c1");
  });

  it("patches fields; undefined removes optional ones", () => {
    const d = updateCabinet(sample(), 0, { width: 2000, frontBoardId: undefined, carcassBoardId: "H1145-19" });
    expect(d.cabinets[0]).toMatchObject({ width: 2000, carcassBoardId: "H1145-19" });
    expect("frontBoardId" in d.cabinets[0]!).toBe(false);
  });

  it("a cleared required field becomes a schema issue at its path", () => {
    const d = updateCabinet(sample(), 0, { width: undefined });
    expect(issueAt(issues(d), fieldPath(0) + ".width")).toMatchObject({ code: "invalid_type" });
  });
});

describe("columns", () => {
  it("adds an automatic column to the right of the selected one", () => {
    const { design, index } = addColumn(sample(), 0, 0);
    expect(index).toBe(1);
    expect(design.cabinets[0]!.columns).toHaveLength(4);
    expect(design.cabinets[0]!.columns[1]).toEqual({ sections: [{ kind: "open", shelves: 0 }] });
  });

  it("duplicates, moves and removes columns, keeping the last one", () => {
    const d = sample();
    const dup = duplicateColumn(d, 0, 1);
    expect(dup.index).toBe(2);
    expect(dup.design.cabinets[0]!.columns[2]).toEqual(d.cabinets[0]!.columns[1]);
    const moved = moveColumn(d, 0, 1, -1);
    expect(moved.cabinets[0]!.columns[0]!.width).toBe(600);
    expect(moveColumn(d, 0, 0, -1)).toBe(d);
    expect(moveColumn(d, 0, 2, 1)).toBe(d);
    expect(removeColumn(d, 0, 1).cabinets[0]!.columns).toHaveLength(2);
    const single = removeColumn(removeColumn(d, 0, 0), 0, 0);
    expect(single.cabinets[0]!.columns).toHaveLength(1);
    expect(removeColumn(single, 0, 0)).toBe(single);
  });

  it("makes a column width automatic again", () => {
    const d = updateColumn(sample(), 0, 1, { width: undefined });
    expect(d.cabinets[0]!.columns[1]).toEqual({ sections: sample().cabinets[0]!.columns[1]!.sections });
  });
});

describe("sections", () => {
  it("adds an open section above the selected one, or at the bottom with -1", () => {
    const above = addSection(sample(), 0, 0, 0);
    expect(above.index).toBe(1);
    expect(above.design.cabinets[0]!.columns[0]!.sections.map((s) => s.kind)).toEqual(["door", "open", "open"]);
    const bottom = addSection(sample(), 0, 0, -1);
    expect(bottom.index).toBe(0);
    expect(bottom.design.cabinets[0]!.columns[0]!.sections[0]).toEqual({ kind: "open", shelves: 0 });
  });

  it("moves and removes sections, keeping the last one", () => {
    const d = sample();
    expect(moveSection(d, 0, 0, 0, 1).cabinets[0]!.columns[0]!.sections.map((s) => s.kind)).toEqual(["open", "door"]);
    expect(moveSection(d, 0, 0, 0, -1)).toBe(d);
    const one = removeSection(d, 0, 0, 0);
    expect(one.cabinets[0]!.columns[0]!.sections).toHaveLength(1);
    expect(removeSection(one, 0, 0, 0)).toBe(one);
  });

  it("changes kind with sensible fields", () => {
    expect(withKind({ kind: "open", shelves: 2, height: 500 }, "drawers")).toEqual({ kind: "drawers", shelves: 0, height: 500, drawers: 2 });
    expect(withKind({ kind: "open", shelves: 2 }, "door")).toEqual({ kind: "door", shelves: 2, door: "left" });
    expect(withKind({ kind: "door", door: "double", shelves: 1 }, "open")).toEqual({ kind: "open", shelves: 1 });
    const d = setSectionKind(sample(), 0, 1, 1, "door");
    expect(d.cabinets[0]!.columns[1]!.sections[1]).toEqual({ kind: "door", shelves: 2, door: "left" });
    expect(issues(d)).toEqual([]);
  });

  it("updates section fields; a drawer count of zero is a schema issue", () => {
    const d = updateSection(sample(), 0, 1, 0, { drawers: 0 });
    expect(issueAt(issues(d), fieldPath(0, 1, 0) + ".drawers")).toMatchObject({ code: "too_small" });
  });
});

describe("paths and numbers", () => {
  it("reads selections from design paths and part sources", () => {
    const d = sample();
    expect(selectionOfPath(d, "c1")).toEqual({ cabinet: 0, column: null, section: null });
    expect(selectionOfPath(d, "c1/col2/sec0/doorL")).toEqual({ cabinet: 0, column: 2, section: 0 });
    expect(selectionOfPath(d, "c1/col1")).toEqual({ cabinet: 0, column: 1, section: null });
    expect(selectionOfPath(d, "c1/sideL")).toEqual({ cabinet: 0, column: null, section: null });
    expect(selectionOfPath(d, "c9/col0")).toBeNull();
  });

  it("lists the paths the editor shows", () => {
    const paths = editorPaths(sample());
    expect(paths.has("cabinets.0.frontBoardId")).toBe(true);
    expect(paths.has("cabinets.0.columns.2.sections.1.shelves")).toBe(true);
    expect(paths.has("schemaVersion")).toBe(false);
  });

  it("parses numbers with a dot or a comma", () => {
    expect(parseNumber("600,5")).toBe(600.5);
    expect(parseNumber(" 1’200.0 ")).toBe(1200);
    expect(parseNumber("")).toBeUndefined();
    expect(parseNumber("12a")).toBeNaN();
    expect(parseNumber("-3")).toBe(-3);
  });
});
