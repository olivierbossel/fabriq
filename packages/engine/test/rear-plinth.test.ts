import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { joinedLengths } from "../src/derive.ts";
import { createBuild, deriveParts, parseDesign, parseProfile, sampleSwissWorkshop, setTurned } from "../src/index.ts";

const profile = parseProfile(sampleSwissWorkshop);
const cab = (id: string, width: number, extra: object = {}) =>
  ({ id, width, height: 870, depth: 560, base: { kind: "plinth", height: 100 }, columns: [{ id: "col0", root: { id: "sec0" } }], ...extra });
const design = (...cabinets: object[]): Design => parseDesign({ schemaVersion: 2, cabinets });
const perCabinet = { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "cabinet" } } };
const perRow = { ...sampleSwissWorkshop, construction: { ...sampleSwissWorkshop.construction, base: { ...sampleSwissWorkshop.construction.base, rearPlinth: "row" } } };
/** The rear plinth boards in 3D: source, left, length, depth line. */
const rears = (d: Design, p: object = sampleSwissWorkshop) => createBuild(d, p as typeof sampleSwissWorkshop, { nesting: false }).layout.parts
  .filter((x) => x.source.endsWith("/plinthRear")).map((x) => [x.source.split("/")[0], x.x, x.dx, x.y + x.dy]);
const rearLines = (d: Design, p: object = sampleSwissWorkshop) => deriveParts(d, p as typeof sampleSwissWorkshop).parts.filter((x) => x.role === "plinth" && x.sources.some((s) => s.endsWith("/plinthRear")));

describe("the rear plinth board", () => {
  it("is not there by default: adjustable feet stand behind the plinth front instead", () => {
    const d = design(cab("a", 600), cab("b", 600), cab("c", 600));
    expect(rears(d)).toEqual([]);
    expect(rearLines(d)).toEqual([]);
    expect(deriveParts(d, sampleSwissWorkshop).parts.filter((x) => x.role === "plinth").map((l) => l.length)).toEqual([1800]);
    const feet = createBuild(d, sampleSwissWorkshop, { nesting: false }).hardware.filter((h) => h.kind === "foot");
    expect(feet.reduce((n, h) => n + h.quantity, 0)).toBe(12);
  });

  it("is one per cabinet when the workshop chooses it, so that each cabinet stands on its own", () => {
    const d = design(cab("a", 600), cab("b", 600), cab("c", 600));
    expect(rears(d, perCabinet)).toEqual([["a", 0, 600, 560], ["b", 600, 600, 560], ["c", 1200, 600, 560]]);
    expect(rearLines(d, perCabinet).map((l) => l.length)).toEqual([600, 600, 600]);
    expect(createBuild(d, perCabinet as typeof sampleSwissWorkshop, { nesting: false }).hardware.filter((h) => h.kind === "foot")).toEqual([]);
  });

  it("is one board behind the cabinets of a row, as the front board is, when the workshop chooses it", () => {
    const d = design(cab("a", 600), cab("b", 600), cab("c", 600));
    expect(rears(d, perRow)).toEqual([["a", 0, 1800, 560]]);
    expect(rearLines(d, perRow).map((l) => l.length)).toEqual([1800]);
  });

  it("is cut where the front board is cut, where the backs are not on one line, and where a cabinet has none", () => {
    expect(rears(design(cab("a", 600), cab("b", 600, { base: { kind: "plinth", height: 100, split: true } }), cab("c", 600)), perRow))
      .toEqual([["a", 0, 600, 560], ["b", 600, 1200, 560]]);
    expect(rears(design(cab("a", 600), cab("b", 600, { depth: 400 }), cab("c", 600)), perRow)).toEqual([["a", 0, 600, 560], ["b", 600, 600, 400], ["c", 1200, 600, 560]]);
    expect(rears(design(cab("a", 600), cab("b", 600, { removed: ["plinthRear"] }), cab("c", 600)), perRow)).toEqual([["a", 0, 600, 560], ["c", 1200, 600, 560]]);
  });

  it("comes in equal lengths past a board's length, and in more of them turned", () => {
    const d = design(...["a", "b", "c", "d", "e"].map((id) => cab(id, 1000)));
    const board = profile.boards.find((b) => b.id === profile.construction.carcassBoardId)!;
    const j = joinedLengths(profile, board, 5000);
    expect(j.count).toBeGreaterThan(1);
    expect(rears(d, perRow).map((r) => r[2])).toEqual(Array(j.count).fill(j.length));
    expect(rears(d, perRow).reduce((n, r) => n + (r[2] as number), 0)).toBeCloseTo(5000);
    const turned = setTurned(d, [{ source: "a/plinthRear", role: "plinth" }], true);
    expect(rears(turned, perRow).length).toBeGreaterThanOrEqual(j.count);
  });
});
