import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { createBuild, machineParts, mirrorCabinet, missingBoards, parseDesign, parseProfile, putBoardBack, removeBoard, removeCabinet, sampleSwissWorkshop, templateDesign } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: Design) => createBuild(d, sampleSwissWorkshop, { nesting: false });
const sources = (d: Design) => build(d).parts.flatMap((p) => p.sources);
const col = (id: string, extra: object = {}) => ({ id, root: { id: "sec0" }, ...extra });
const unit = (columns: object[] = [col("col0"), col("col1"), col("col2")]): Design =>
  parseDesign({ schemaVersion: 2, cabinets: [{ id: "c1", width: 1800, height: 2000, depth: 400, columns }] });
const stepped = () => unit([col("col0", { width: 500, height: 1200 }), col("col1", { width: 600 }), col("col2")]);

describe("a board taken out of a cabinet", () => {
  it("goes with its joints, whichever it is, and everything else stays where it was", () => {
    for (const d of [templateDesign("bookcase"), templateDesign("wardrobe"), templateDesign("sideboard"), unit(), stepped()]) {
      const before = build(d);
      const own = new Set(before.parts.flatMap((p) => p.sources).filter((s) => /^[^@/]+\/(sideL|sideR|top\d*|bottom\d*|back\d*|plinthRear)$/.test(s)));
      expect(own.size).toBeGreaterThan(4);
      for (const source of own) {
        const next = removeBoard(d, source, profile);
        const after = build(next);
        expect(after.parts.flatMap((p) => p.sources), source).not.toContain(source);
        const openings = (b: typeof after) => b.cabinets[0]!.columns.map((c) => [c.root.x, c.root.width]);
        expect(openings(after), source).toEqual(openings(before));
        expect(after.layout.parts.length, source).toBe(before.layout.parts.length - 1);
        expect(machineParts(after, profile).pieces.length, source).toBe(after.layout.parts.length);
        expect(after.messages.filter((m) => m.level === "blocking"), source).toEqual(before.messages.filter((m) => m.level === "blocking"));
      }
    }
  });

  it("counts the connectors that are left", () => {
    const connectors = (d: Design) => build(d).hardware.filter((h) => h.kind === "connector").reduce((n, h) => n + h.quantity, 0);
    const bolts = (d: Design) => machineParts(build(d), profile).pieces.flatMap((p) => p.operations).filter((o) => o.purpose === "bolt").length;
    const d = removeBoard(unit(), "c1/sideL", profile);
    expect(connectors(d)).toBeLessThan(connectors(unit()));
    expect(connectors(d)).toBe(bolts(d));
  });

  it("warns, never blocks, when the cabinet needs it; the rear plinth board is not needed", () => {
    const warned = (d: Design) => build(d).messages.filter((m) => m.code === "carcass_board_missing").map((m) => m.level);
    expect(warned(removeBoard(unit(), "c1/bottom", profile))).toEqual(["warning"]);
    expect(warned(removeBoard(unit(), "c1/plinthRear", profile))).toEqual([]);
    expect(warned(unit())).toEqual([]);
  });

  it("is kept in the file and put back", () => {
    const d = removeBoard(removeBoard(unit(), "c1/sideR", profile), "c1/bottom", profile);
    const read = parseDesign(JSON.parse(JSON.stringify(d)));
    expect(missingBoards(build(read).cabinets[0]!)).toEqual(["bottom", "sideR"]);
    expect(putBoardBack(putBoardBack(read, "c1", "sideR"), "c1", "bottom")).toEqual(unit());
  });

  it("uses the cabinet's own setting for its top and back", () => {
    expect(removeBoard(unit(), "c1/top", profile).cabinets[0]).toMatchObject({ top: { kind: "none" } });
    expect(removeBoard(unit(), "c1/back", profile).cabinets[0]).toMatchObject({ back: { kind: "none" } });
    const d = removeBoard(stepped(), "c1/top1", profile);
    expect(sources(d)).toContain("c1/top0");
    expect(sources(d)).not.toContain("c1/top1");
  });

  it("changes sides when the cabinet is mirrored", () => {
    const d = removeBoard(removeBoard(stepped(), "c1/sideL", profile), "c1/bottom1", profile);
    const m = mirrorCabinet(d, "c1", profile);
    // The two columns of the right are now the first run.
    expect(m.cabinets[0]!.removed).toEqual(["bottom0", "sideR"]);
    expect(mirrorCabinet(m, "c1", profile).cabinets[0]!.removed).toEqual(["bottom1", "sideL"]);
  });
});

describe("an upright taken out", () => {
  it("gives its space to the column on its left; the others do not move", () => {
    const d = unit();
    d.cabinets[0]!.turned = [{ source: "upright2", role: "upright" }];
    const before = build(d).cabinets[0]!;
    const next = removeBoard(d, "c1/upright1", profile);
    const after = build(next).cabinets[0]!;
    expect(after.columns.map((c) => c.id)).toEqual(["col0", "col2"]);
    expect(after.columns[1]!.x).toBeCloseTo(before.columns[2]!.x, 0);
    expect(next.cabinets[0]!.turned).toEqual([{ source: "upright1", role: "upright" }]);
    expect(build(next).messages.filter((m) => m.code === "dimensions_overflow")).toEqual([]);
  });

  it("makes one column as high as the higher of the two", () => {
    const after = build(removeBoard(stepped(), "c1/upright1", profile)).cabinets[0]!;
    expect(after.height).toBe(2000);
    expect(after.columns.map((c) => c.height)).toEqual([2000, 2000]);
    const single = removeBoard(removeBoard(unit(), "c1/upright1", profile), "c1/upright1", profile);
    expect(build(single).cabinets[0]!.columns.map((c) => c.width)).toEqual([1800 - 2 * build(single).cabinets[0]!.thickness]);
  });
});

it("a cabinet goes, the next one is shown, and the last one stays", () => {
  const d = parseDesign({ schemaVersion: 2, cabinets: ["a", "b"].map((id) => ({ id, width: 600, height: 870, depth: 560, columns: [col("col0")] })) });
  expect(removeCabinet(d, "a", profile)).toMatchObject({ next: "b" });
  expect(removeCabinet(d, "b", profile)).toMatchObject({ next: "a" });
  expect(removeCabinet(removeCabinet(d, "a", profile)!.design, "b", profile)).toBeNull();
});
