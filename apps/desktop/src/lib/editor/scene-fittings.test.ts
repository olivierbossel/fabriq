import { createBuild, parseDesign, parseProfile, removeBoard, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { sceneFittings } from "./scene-fittings";

const profile = parseProfile(sampleSwissWorkshop);
const build = (d: DesignInput) => createBuild(parseDesign(d), profile, { nesting: false });
const total = (b: ReturnType<typeof build>, roles: string[]) =>
  b.hardware.filter((l) => l.role && roles.includes(l.role)).reduce((n, l) => n + l.quantity, 0);

describe("hardware in the 3D scene", () => {
  const b = build(sampleDesign);
  const fittings = sceneFittings(b, profile);

  it("puts one cup per hinge of the hardware list on the doors, moving with them", () => {
    const cups = fittings.filter((f) => f.shape === "cylinder" && f.axis === "z");
    expect(cups.length).toBe(total(b, ["hinge", "wideHinge", "glassHinge"]));
    expect(cups.every((c) => c.source && b.layout.parts.some((p) => p.source === c.source && p.role === "door"))).toBe(true);
  });

  it("follows a door's hinge count when the design changes it", () => {
    const d = parseDesign(sampleDesign);
    const front = d.cabinets[0]!.columns.flatMap((c) => [c.root, ...(c.root.split?.children ?? [])]).find((n) => n.front?.kind === "double")!;
    front.front!.hinges = { count: 3 };
    const b2 = createBuild(d, profile, { nesting: false });
    const cups = sceneFittings(b2, profile).filter((f) => f.shape === "cylinder" && f.axis === "z");
    expect(cups.length).toBe(total(b2, ["hinge", "wideHinge", "glassHinge"]));
    expect(cups.length).toBe(total(b, ["hinge", "wideHinge", "glassHinge"]) + 2);
  });

  it("puts four pins under each adjustable shelf and two rails beside each drawer side", () => {
    const pins = fittings.filter((f) => f.shape === "cylinder" && f.axis === "x");
    expect(pins.length).toBe(total(b, ["shelfPin"]));
    const sides = b.layout.parts.filter((p) => p.role === "drawer_side").length;
    expect(fittings.filter((f) => f.shape === "box" && f.size[0] === 5).length).toBe(sides * 2);
  });

  it("stands a cabinet on feet on as many feet as the list counts", () => {
    const d = parseDesign(sampleDesign);
    d.cabinets[0]!.base = { kind: "feet", height: 100 };
    const b2 = createBuild(d, profile, { nesting: false });
    const feet = sceneFittings(b2, profile).filter((f) => f.axis === "y");
    expect(feet.length).toBe(total(b2, ["foot"]));
    expect(feet.every((f) => f.center[1] === 50 && f.size[1] === 100)).toBe(true);
  });

  it("draws no hinge arm to a side that was taken out", () => {
    const d = removeBoard(parseDesign(sampleDesign), "c1/sideL", profile);
    const after = sceneFittings(createBuild(d, profile, { nesting: false }), profile);
    const arms = (list: typeof after) => list.filter((f) => f.shape === "box" && f.size[1] === 34);
    expect(arms(after).length).toBe(arms(fittings).length - 2);
    expect(Math.max(...arms(after).map((f) => f.size[0]))).toBeLessThan(100);
  });
});
