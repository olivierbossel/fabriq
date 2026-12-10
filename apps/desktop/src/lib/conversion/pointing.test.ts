import { migrateDesign, type DesignInput, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { isChanged, isPointed, pathsOfSource, pointOfSource, rowContent, rowOf } from "./pointing";

const v1: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{
    id: "c1", name: "Sideboard", width: 1200, height: 800, depth: 450,
    columns: [{ sections: [{ kind: "door", door: "left", shelves: 1 }] }, { sections: [{ kind: "drawers", drawers: 3 }, { kind: "open", shelves: 2 }] }],
  }],
};
const d: DesignInput = migrateDesign(v1);
const cab = d.cabinets[0]!;
const col2 = cab.columns[1]!;
const row0 = col2.root.split!.children[0]!;
const src = `${cab.id}/${col2.id}/${row0.id}/drawer0`;

describe("pointing", () => {
  it("names the section, column or cabinet of a source", () => {
    expect(pointOfSource(d, src)).toEqual({ path: "cabinets.0.columns.1.root.split.children.0", cabinet: 0, column: 1, section: 0 });
    expect(pointOfSource(d, `${cab.id}/${col2.id}`)?.path).toBe("cabinets.0.columns.1");
    expect(pointOfSource(d, `${cab.id}/sideL`)?.path).toBe("cabinets.0");
    expect(pointOfSource(d, "nope/x")).toBeNull();
    expect(pathsOfSource(d, src)).toEqual(["cabinets.0", "cabinets.0.columns.1", "cabinets.0.columns.1.root.split.children.0"]);
  });

  it("outlines what lies in a pointed element", () => {
    expect(isPointed(d, src, ["cabinets.0.columns.1"])).toBe(true);
    expect(isPointed(d, src, ["cabinets.0.columns.0"])).toBe(false);
    expect(isPointed(d, `${cab.id}/sideL`, ["cabinets.0"])).toBe(true);
  });

  it("highlights what a change touches", () => {
    expect(isChanged(d, src, ["cabinets.0.columns.1.root.split.children.0.elements.0.count"])).toBe(true);
    expect(isChanged(d, src, ["cabinets.0.columns.1.root.split.children.1.elements.0.at"])).toBe(false);
    expect(isChanged(d, src, ["cabinets.0.columns.1.width"])).toBe(true);
    expect(isChanged(d, src, ["cabinets.0.width"])).toBe(true);
    expect(isChanged(d, src, ["cabinets.0.columns.0.width"])).toBe(false);
  });

  it("describes a row", () => {
    const t = pointOfSource(d, src)!;
    expect(rowContent(rowOf(d, t)!)).toEqual({ front: null, drawers: 3, shelves: 0, split: false });
  });
});
