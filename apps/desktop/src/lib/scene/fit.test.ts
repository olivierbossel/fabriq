import { createBuild, parseDesign, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { defaultPlacement, defaultScene, RoomPlanSchema, type MeublePlacement, type RoomPlanInput } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { sceneBounds } from "../preview3d";
import { roomFit } from "./fit";
import { roomLayout } from "./room";

const build = createBuild(parseDesign(sampleDesign), parseProfile(sampleSwissWorkshop), { nesting: false });
const bounds = sceneBounds(build.layout);
const [w, h, d] = [0, 1, 2].map((i) => Math.round(bounds.max[i]! - bounds.min[i]!)) as [number, number, number];

/** What does not fit when the sample stands in this room, its cross `over` at the top wall of a 5 × 4 m room. */
function fit(p: Partial<RoomPlanInput> = {}, over: object = {}, height = 2600, placement: Partial<MeublePlacement> = {}) {
  const plan = RoomPlanSchema.parse({
    walls: [{ id: "n", x: 0, y: 0 }, { id: "e", x: 5000, y: 0 }, { id: "s", x: 5000, y: 4000 }, { id: "w", x: 0, y: 4000 }],
    spots: [{ id: "f1", x: 2500, y: d / 2 + 15, width: w, depth: d, meuble: "m_1", ...over }], ...p,
  });
  const r = roomLayout({ ...defaultScene().room, plan, height }, [{ id: "m_1", bounds, placement: { ...defaultPlacement(), ...placement } }]);
  return roomFit(r, plan, [{ id: "m_1", layout: build.layout, cabinets: build.cabinets }]);
}

describe("whether the units fit the real room", () => {
  it("says nothing when they do", () => {
    expect(fit()).toEqual([]);
    // A few millimetres of drawing are not a problem.
    expect(fit({}, { width: w - 8, depth: d - 8 })).toEqual([]);
  });

  it("compares a unit with its cross and with the ceiling", () => {
    expect(fit({}, { width: w - 60, depth: d - 40 })).toEqual([{ unit: "m_1", kind: "wider", by: 60 }, { unit: "m_1", kind: "deeper", by: 40 }]);
    expect(fit({}, { width: w + 60 })).toEqual([{ unit: "m_1", kind: "narrower", by: 60 }]);
    expect(fit({}, {}, h - 30).find((i) => i.kind === "tall")).toEqual({ unit: "m_1", kind: "tall", by: 30 });
  });

  it("finds a wall or something built in the way", () => {
    expect(fit({}, {}, 2600, { x: 2400, y: null })).toEqual([{ unit: "m_1", kind: "wall" }]);
    const slope = fit({ obstacles: [{ kind: "slope", id: "sl", wall: "n", low: 1000, depth: 1500 }] });
    expect(slope).toEqual([{ unit: "m_1", kind: "built", what: "slope", item: "sl" }]);
  });

  it("finds the fronts a radiator or a pillar keeps from opening", () => {
    const issues = fit({ obstacles: [{ kind: "pillar", id: "p", x: 2500 - w / 2 + 200, y: d + 15 + 300, width: 200, depth: 200 }] });
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.kind === "front")).toBe(true);
    expect(fit({ obstacles: [{ kind: "pillar", id: "p", x: 2500, y: 3500, width: 200, depth: 200 }] })).toEqual([]);
  });

  it("finds a room door that opens onto a unit, but not one that opens out", () => {
    // At the left end of the unit: its leaf sweeps over the unit's side.
    const door = (swing: "in" | "out") => ({ openings: [{ id: "o1", kind: "door" as const, wall: "w", at: 4000 - 100 - 830, width: 830, sill: 0, height: 2050, hinge: "start" as const, swing }] });
    const left = { x: w / 2 + 300 };
    expect(fit(door("in"), left).map((i) => i.kind)).toContain("swing");
    expect(fit(door("out"), left).map((i) => i.kind)).not.toContain("swing");
  });
});
