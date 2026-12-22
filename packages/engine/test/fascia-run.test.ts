import { describe, expect, it } from "vitest";
import type { Design } from "../src/design.ts";
import { parseDesign, setTrimRun, trimRun } from "../src/index.ts";

const cab = (id: string, width: number, more: object = {}) =>
  ({ id, width, height: 2400, depth: 560, columns: [{ id: "col0", root: { id: "sec0" } }], ...more });
/** A tall case on its own, a gap, two tall cases side by side, a gap, a last one: one fascia over them all. */
const apart = (): Design => parseDesign({
  schemaVersion: 2,
  cabinets: [cab("a", 1200), cab("b", 1200, { placement: { x: 1500, y: 0 } }), cab("c", 600), cab("d", 600, { placement: { x: 3600, y: 0 } })],
  trims: [{ id: "f", kind: "fascia", from: "a", to: "d", height: 150 }],
});
const fascia = (d: Design) => d.trims!.find((t) => t.id === "f")!;

describe("a fascia over cases apart", () => {
  it("can end at any case on its top line under it, across the gaps", () => {
    const d = apart();
    expect(trimRun(d, fascia(d))).toEqual({ options: ["a", "b", "c", "d"], from: "a", to: "d" });
    const short = setTrimRun(d, "f", "a", "b");
    expect(fascia(short)).toMatchObject({ from: "a", to: "b" });
    // And back out to the last one.
    expect(trimRun(short, fascia(short))!.options).toContain("d");
  });
});
