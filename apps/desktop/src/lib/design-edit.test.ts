import { deriveParts, EngineInputError, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../sample-project";
import {
  addCabinet, addColumn, addRow, duplicateCabinet, duplicateColumn, editorPaths, fieldPath, issueAt, moveColumn, moveRow, nextCabinetId,
  parseNumber, removeCabinet, schemaPathOf, removeColumn, removeRow, rowDrawers, rowFieldPaths, rowHasMore, rowKind, rowShelves, rowsOf, selectionOfPath,
  setCabinetBoard, setRowKind, updateCabinet, updateColumn, updateRow, withKind,
} from "./design-edit";

const frozen = <T>(o: T): T => {
  if (o && typeof o === "object") {
    Object.freeze(o);
    Object.values(o).forEach(frozen);
  }
  return o;
};
const sample = () => frozen(structuredClone(sampleDesign));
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
  it("adds an empty cabinet with the next free reference and the selected cabinet's size, without changing the input", () => {
    const d = sample();
    const { design, index } = addCabinet(d, 0);
    expect(index).toBe(1);
    expect(design.cabinets[1]).toMatchObject({ id: "c2", width: 2400, height: 2000, depth: 420 });
    expect(design.cabinets[1]!.columns.map((c) => c.root)).toEqual([{ id: "sec0" }, { id: "sec0" }]);
    expect(d.cabinets).toHaveLength(1);
    expect(issues(design)).toEqual([]);
  });

  it("adds a cabinet from a template", () => {
    const { design } = addCabinet(sample(), 0, "wardrobe");
    expect(design.cabinets[1]).toMatchObject({ id: "c2", name: "Wardrobe", height: 2300 });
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
    const d = updateCabinet(sample(), 0, { width: 2000, name: undefined });
    expect(d.cabinets[0]).toMatchObject({ width: 2000 });
    expect("name" in d.cabinets[0]!).toBe(false);
    expect(updateCabinet(sample(), 0, { id: "k1" }).cabinets[0]!.id).toBe("k1");
  });

  it("sets the cabinet's carcass and front boards as its materials", () => {
    const d = setCabinetBoard(sample(), 0, "carcass", "H1145-19");
    expect(d.cabinets[0]!.materials).toEqual({ carcass: { boardId: "H1145-19" }, front: { boardId: "H1145-19" } });
    expect(setCabinetBoard(d, 0, "front", undefined).cabinets[0]!.materials).toEqual({ carcass: { boardId: "H1145-19" } });
    expect(deriveParts(d, sampleSwissWorkshop).parts.find((p) => p.role === "side")!.boardId).toBe("H1145-19");
  });

  it("a cleared required field becomes a schema issue at its path", () => {
    const d = updateCabinet(sample(), 0, { width: undefined });
    expect(issueAt(issues(d), fieldPath(0) + ".width")).toMatchObject({ code: "invalid_type" });
  });
});

describe("columns", () => {
  it("adds an automatic column with a fresh id to the right of the selected one", () => {
    const { design, index } = addColumn(sample(), 0, 0);
    expect(index).toBe(1);
    expect(design.cabinets[0]!.columns).toHaveLength(4);
    expect(design.cabinets[0]!.columns[1]).toEqual({ id: "col3", root: { id: "sec0" } });
    expect(issues(design)).toEqual([]);
  });

  it("duplicates, moves and removes columns, keeping the last one", () => {
    const d = sample();
    const dup = duplicateColumn(d, 0, 1);
    expect(dup.index).toBe(2);
    expect(dup.design.cabinets[0]!.columns[2]).toEqual({ ...d.cabinets[0]!.columns[1], id: "col3" });
    expect(issues(dup.design)).toEqual([]);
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
    expect(d.cabinets[0]!.columns[1]).toEqual({ id: "col1", root: sample().cabinets[0]!.columns[1]!.root });
  });
});

describe("rows", () => {
  const kinds = (d: DesignInput, col: number) => rowsOf(d.cabinets[0]!.columns[col]!).map(rowKind);

  it("reads the rows of a column: the children of its height split, or its root", () => {
    const d = sample();
    expect(kinds(d, 0)).toEqual(["door", "open"]);
    expect(kinds(d, 1)).toEqual(["drawers", "open"]);
    const r = rowsOf(d.cabinets[0]!.columns[1]!);
    expect(rowDrawers(r[0]!)?.count).toBe(3);
    expect(rowShelves(r[1]!)).toBe(2);
  });

  it("adds an open row above the selected one, or at the bottom with -1", () => {
    const above = addRow(sample(), 0, 0, 0);
    expect(above.index).toBe(1);
    expect(kinds(above.design, 0)).toEqual(["door", "open", "open"]);
    expect(rowsOf(above.design.cabinets[0]!.columns[0]!)[1]).toEqual({ id: "sec2" });
    const bottom = addRow(sample(), 0, 0, -1);
    expect(bottom.index).toBe(0);
    expect(issues(bottom.design)).toEqual([]);
  });

  it("a single compartment becomes a split when a row is added, and again a single one when removed", () => {
    const one = removeRow(sample(), 0, 0, 1);
    expect(one.cabinets[0]!.columns[0]!.root).toMatchObject({ id: "sec0", size: 720, front: { kind: "double" } });
    const two = addRow(one, 0, 0, 0).design;
    expect(two.cabinets[0]!.columns[0]!.root.split?.children.map((c) => c.id)).toEqual(["sec0", "sec1"]);
    expect(two.cabinets[0]!.columns[0]!.root.id).toBe("root0");
    expect(issues(two)).toEqual([]);
  });

  it("moves and removes rows, keeping the last one", () => {
    const d = sample();
    expect(kinds(moveRow(d, 0, 0, 0, 1), 0)).toEqual(["open", "door"]);
    expect(moveRow(d, 0, 0, 0, -1)).toBe(d);
    const one = removeRow(d, 0, 0, 0);
    expect(rowsOf(one.cabinets[0]!.columns[0]!)).toHaveLength(1);
    expect(removeRow(one, 0, 0, 0)).toBe(one);
  });

  it("changes kind with sensible content", () => {
    expect(withKind({ id: "a", size: 500, elements: [{ id: "shelf0", type: "shelf" }] }, "drawers"))
      .toEqual({ id: "a", size: 500, elements: [{ id: "drawers0", type: "drawers", count: 2 }] });
    expect(withKind({ id: "a", elements: [{ id: "shelf0", type: "shelf" }] }, "door"))
      .toEqual({ id: "a", elements: [{ id: "shelf0", type: "shelf" }], front: { kind: "hinged_left" } });
    expect(withKind({ id: "a", front: { kind: "double" } }, "open")).toEqual({ id: "a" });
    const d = setRowKind(sample(), 0, 1, 1, "door");
    expect(rowsOf(d.cabinets[0]!.columns[1]!)[1]!.front).toEqual({ kind: "hinged_left" });
    expect(issues(d)).toEqual([]);
  });

  it("updates height, shelves, front and drawers; a drawer count of zero is a schema issue at its path", () => {
    let d = updateRow(sample(), 0, 0, 1, { height: 600, shelves: 4 });
    const row = rowsOf(d.cabinets[0]!.columns[0]!)[1]!;
    expect(row.size).toBe(600);
    expect(row.elements!.map((e) => e.id)).toEqual(["shelf0", "shelf1", "shelf2", "shelf3"]);
    d = updateRow(d, 0, 0, 1, { shelves: 1 });
    expect(rowShelves(rowsOf(d.cabinets[0]!.columns[0]!)[1]!)).toBe(1);
    d = updateRow(d, 0, 0, 0, { front: "lift_up" });
    expect(rowsOf(d.cabinets[0]!.columns[0]!)[0]!.front).toEqual({ kind: "lift_up" });
    const zero = updateRow(sample(), 0, 1, 0, { drawers: 0 });
    expect(issueAt(issues(zero), rowFieldPaths(zero, 0, 1, 0).drawers)).toMatchObject({ code: "too_small" });
  });

  it("says when a row holds more than the form shows, and keeps it", () => {
    const d = updateRow(sample(), 0, 0, 1, { shelves: 0 });
    expect(rowHasMore(rowsOf(d.cabinets[0]!.columns[0]!)[1]!)).toBe(false);
    const glass = { id: "x", elements: [{ id: "g", type: "shelf" as const, glass: true }, { id: "shelf0", type: "shelf" as const }] };
    expect(rowHasMore(glass)).toBe(true);
    expect(rowShelves(glass)).toBe(1);
  });
});

describe("paths and numbers", () => {
  it("reads selections from design paths and part sources, by ids", () => {
    const d = sample();
    expect(selectionOfPath(d, "c1")).toEqual({ cabinet: 0, column: null, section: null });
    expect(selectionOfPath(d, "c1/col2/sec0/doorL")).toEqual({ cabinet: 0, column: 2, section: 0 });
    expect(selectionOfPath(d, "c1/col1")).toEqual({ cabinet: 0, column: 1, section: null });
    expect(selectionOfPath(d, "c1/col1/sec1/shelf0")).toEqual({ cabinet: 0, column: 1, section: 1 });
    expect(selectionOfPath(d, "c1/sideL")).toEqual({ cabinet: 0, column: null, section: null });
    expect(selectionOfPath(d, "c9/col0")).toBeNull();
  });

  it("lists the paths the editor shows", () => {
    const paths = editorPaths(sample());
    expect(paths.has("cabinets.0.materials.front.boardId")).toBe(true);
    expect(paths.has("cabinets.0.columns.2.root.split.children.1.elements")).toBe(true);
    expect(paths.has("cabinets.0.columns.1.root.split.children.0.elements.0.count")).toBe(true);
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

describe("schemaPathOf", () => {
  it("names a cabinet, column, compartment and element by their places in the design, and null when one is gone", () => {
    const d = sample();
    const cab = d.cabinets[0]!;
    const col = cab.columns[0]!;
    expect(schemaPathOf(d, { cabinetId: cab.id })).toBe("cabinets.0");
    expect(schemaPathOf(d, { cabinetId: cab.id, columnId: col.id })).toBe("cabinets.0.columns.0");
    expect(schemaPathOf(d, { cabinetId: cab.id, columnId: col.id, nodeId: col.root.id })).toBe("cabinets.0.columns.0.root");
    const leafOf = (n: typeof col.root, path: string): { n: typeof col.root; path: string } => {
      const first = n.split?.children[0];
      return first ? leafOf(first, `${path}.split.children.0`) : { n, path };
    };
    const leaf = leafOf(col.root, "cabinets.0.columns.0.root");
    expect(schemaPathOf(d, { cabinetId: cab.id, columnId: col.id, nodeId: leaf.n.id })).toBe(leaf.path);
    const el = leaf.n.elements?.[0];
    if (el) expect(schemaPathOf(d, { cabinetId: cab.id, columnId: col.id, nodeId: leaf.n.id, elementId: el.id })).toBe(`${leaf.path}.elements.0`);
    expect(schemaPathOf(d, { cabinetId: "nope" })).toBeNull();
    expect(schemaPathOf(d, { cabinetId: cab.id, columnId: "nope" })).toBeNull();
    expect(schemaPathOf(d, { cabinetId: cab.id, columnId: col.id, nodeId: "nope" })).toBeNull();
  });
});
