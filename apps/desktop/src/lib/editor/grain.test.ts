import { createBuild, parseProfile, sampleSwissWorkshop, unitSource, type CompanyProfile, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { en } from "../../i18n/en";
import { sampleDesign } from "../../sample-project";
import { cutListSheets } from "../cutlist";
import { GRAIN_FRONTS, grainTarget, turnFronts, turnLine } from "./grain";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: Design, p: CompanyProfile = profile) => createBuild(d, p);
const cab = sampleDesign.cabinets[0]!.id;
const base = build(sampleDesign);
const fronts = (d: Design) => build(d).parts.filter((p) => GRAIN_FRONTS.has(p.role));

describe("turning the grain from the editor", () => {
  it("turns a whole line and back, to the very same design", () => {
    const door = base.parts.find((p) => p.role === "door")!;
    const next = turnLine(sampleDesign, base, profile, door);
    const line = build(next).parts.find((p) => p.role === "door" && p.sources.includes(door.sources[0]!))!;
    expect([line.length, line.width, line.turned, line.quantity]).toEqual([door.width, door.length, true, door.quantity]);
    expect(turnLine(next, build(next), profile, line)).toEqual(sampleDesign);
  });

  it("turns one piece of a line alone", () => {
    const side = base.parts.find((p) => p.role === "side")!;
    const next = turnLine(sampleDesign, base, profile, side, [{ source: `${cab}/sideL`, role: "side" }]);
    expect(build(next).parts.filter((p) => p.role === "side").map((p) => [p.quantity, !!p.turned]).sort()).toEqual([[1, false], [1, true]]);
  });

  it("turns every front, the rest of them when one is turned already, and all back", () => {
    const door = base.parts.find((p) => p.role === "door")!;
    const one = turnLine(sampleDesign, base, profile, door);
    for (const from of [sampleDesign, one]) {
      const all = turnFronts(from, build(from), profile, cab);
      expect(fronts(all).every((p) => p.turned)).toBe(true);
      expect(build(all).parts.filter((p) => !GRAIN_FRONTS.has(p.role)).some((p) => p.turned)).toBe(false);
      expect(turnFronts(all, build(all), profile, null)).toEqual(sampleDesign);
    }
    expect(turnFronts(sampleDesign, base, profile, "another")).toBe(sampleDesign);
  });

  it("targets the piece clicked, else the front or board the selection names", () => {
    const box = base.layout.parts.find((p) => p.role === "drawer_side")!;
    const named = (src: string) => src === box.source;
    expect(grainTarget(base, profile, null, named)!.line.role).toBe("drawer_front");
    expect(grainTarget(base, profile, { source: box.source, role: "drawer_side" }, named)!.line.role).toBe("drawer_side");
    expect(grainTarget(base, profile, { source: "gone", role: "door" }, null)).toBeNull();
    expect(grainTarget(base, profile, null, (s) => s.startsWith("@unit/"))?.pieces[0]?.source ?? "").toMatch(/^@unit\/|^$/);
    expect(unitSource("x")).toBe("@unit/x");
  });

  it("says when the piece no longer fits its sheet, and leaves glass alone", () => {
    const tall: Design = { ...sampleDesign, cabinets: sampleDesign.cabinets.map((c) => ({ ...c, height: 2400 })) };
    const before = build(tall);
    const piece = { source: `${cab}/sideL`, role: "side" as const };
    expect(grainTarget(before, profile, piece, null)!.oversize).toBeNull();
    const next = turnLine(tall, before, profile, before.parts.find((p) => p.role === "side")!, [piece]);
    expect(grainTarget(build(next), profile, piece, null)!.oversize?.params).toMatchObject({ sheetWidth: expect.any(Number) });

    const glass: CompanyProfile = { ...profile, boards: profile.boards.map((b) => ({ ...b, kind: "glass" as const })) };
    const g = build(sampleDesign, glass);
    expect(grainTarget(g, glass, piece, null)!.turnable).toBe(false);
    expect(turnLine(sampleDesign, g, glass, g.parts[0]!)).toBe(sampleDesign);
    expect(turnFronts(sampleDesign, g, glass, null)).toBe(sampleDesign);
  });

  it("exports the swapped length, width and edges, along the grain", () => {
    const door = base.parts.find((p) => p.role === "door")!;
    const next = build(turnLine(sampleDesign, base, profile, door));
    const i = next.parts.findIndex((p) => p.turned);
    const row = cutListSheets(next, en, profile)[0]!.rows[i]!;
    expect(row.slice(6, 8)).toEqual([door.width, door.length]);
    expect(row[9]).toBe(en.exports.grainAlong);
    expect(row.slice(10, 14)).toEqual([door.edges.width1, door.edges.width2, door.edges.length1, door.edges.length2].map((e) => e ?? ""));
  });
});
