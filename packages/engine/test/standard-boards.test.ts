import { describe, expect, it } from "vitest";
import { GENERIC_PANELS, parseProfile, sampleSwissWorkshop, STANDARD_BOARDS } from "../src/index.ts";

describe("generic panels", () => {
  it("are valid boards with a code of their own, for every type", () => {
    expect(new Set(STANDARD_BOARDS.map((b) => b.id)).size).toBe(STANDARD_BOARDS.length);
    expect([...new Set(STANDARD_BOARDS.map((b) => b.generic))]).toEqual([...GENERIC_PANELS]);
    const p = parseProfile({ ...sampleSwissWorkshop, boards: [...sampleSwissWorkshop.boards.filter((b) => b.id !== "HDF-3"), ...STANDARD_BOARDS] });
    expect(p.boards.find((b) => b.id === "PLY-18")).toMatchObject({ kind: "plywood", generic: "plywood", grain: true, sheetLength: 2500, sheetWidth: 1250 });
  });
});
