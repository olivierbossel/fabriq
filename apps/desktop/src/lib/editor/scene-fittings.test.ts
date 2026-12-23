import { createBuild, parseDesign, parseProfile, removeBoard, sampleSwissWorkshop, type DesignInput } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { sampleDesign } from "../../sample-project";
import { sceneHandles } from "./motion";
import { FOOT_DIAMETER } from "../elevation-geometry";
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
    const pins = fittings.filter((f) => f.shape === "cylinder" && f.axis === "x" && f.size[0] === 5);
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

  it("keeps the feet clear of rounded bottom corners, on feet or behind a plinth", () => {
    const xs = (base: Record<string, unknown>) => {
      const b2 = build({ schemaVersion: 2, cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base, back: { kind: "none" }, corners: { bottomLeft: { radius: 120 }, bottomRight: { radius: 80 } }, columns: [{ id: "col0", root: { id: "sec0" } }] }] } as DesignInput);
      const x0 = b2.layout.parts.reduce((m, p) => Math.min(m, p.x), Infinity);
      return sceneFittings(b2, profile).filter((f) => f.axis === "y").map((f) => f.center[0] - x0);
    };
    for (const base of [{ kind: "feet", height: 100 }, { kind: "plinth", height: 100, setback: 30 }]) {
      const at = xs(base);
      expect(at.length).toBeGreaterThan(0);
      expect(Math.min(...at)).toBeCloseTo(50 + 120, 0);
      expect(Math.max(...at)).toBeCloseTo(1000 - 50 - 80, 0);
    }
  });

  it("stands a cabinet on a plinth on feet behind the plinth front, as many as the list counts", () => {
    const d = parseDesign(sampleDesign);
    d.cabinets[0]!.base = { kind: "plinth", height: 100, setback: 30 };
    const b2 = createBuild(d, profile, { nesting: false });
    const cab = b2.cabinets[0]!;
    const feet = sceneFittings(b2, profile).filter((f) => f.axis === "y");
    expect(feet.length).toBe(total(b2, ["foot"]));
    expect(feet.length).toBe(cab.plinthFeet!.at.length);
    expect(feet.every((f) => f.center[1] === 50 && f.size[1] === 100 && f.finish === "black")).toBe(true);
    // All behind the plinth front board (set back 30 mm), none past the back.
    const front = b2.layout.parts.find((p) => p.role === "plinth")!;
    for (const f of feet) {
      expect(-f.center[2]).toBeGreaterThan(front.y + front.dy);
      expect(-f.center[2]).toBeLessThan(cab.depth);
    }
  });

  it("draws no hinge arm to a side that was taken out", () => {
    const d = removeBoard(parseDesign(sampleDesign), "c1/sideL", profile);
    const after = sceneFittings(createBuild(d, profile, { nesting: false }), profile);
    const arms = (list: typeof after) => list.filter((f) => f.shape === "box" && f.size[1] === 34);
    expect(arms(after).length).toBe(arms(fittings).length - 2);
    expect(Math.max(...arms(after).map((f) => f.size[0]))).toBeLessThan(100);
  });

  /** A cabinet 800 wide with what `root` holds, turned in the room. */
  const one = (root: object, rotation: 0 | 90 | 180 | 270 = 0) => build({
    schemaVersion: 2, cabinets: [{ id: "c1", width: 800, height: 2000, depth: 600, placement: { x: 0, y: 0, rotation }, columns: [{ id: "a", root: { id: "n", ...root } }] }],
  } as unknown as DesignInput);

  it.each(["fixed", "fold_down", "pull_out"] as const)("draws a %s clothes rail inside its compartment, at its height", (kind) => {
    const b2 = one({ elements: [{ id: "r", type: "rail", kind, at: 1500 }] });
    const node = b2.cabinets[0]!.columns[0]!.root;
    const rail = node.elements[0] as { z: number; path: string };
    const solids = sceneFittings(b2, profile).filter((f) => f.source === rail.path);
    const bar = solids.find((f) => f.shape === "cylinder" && f.axis === (kind === "pull_out" ? "z" : "x"))!;
    expect(bar.center[1]).toBe(rail.z);
    expect(bar.size[1]).toBeGreaterThan(400);
    expect(solids.length).toBeGreaterThan(2);
    for (const f of solids.filter((s) => s.shape === "box")) {
      expect(f.center[0] - f.size[0] / 2).toBeGreaterThanOrEqual(node.x - 0.01);
      expect(f.center[0] + f.size[0] / 2).toBeLessThanOrEqual(node.x + node.width + 0.01);
    }
  });

  it("draws the push latches of doors and drawers, and the clips of a fixed panel", () => {
    // Black too, the feet behind the plinth front are left out.
    const black = (b2: ReturnType<typeof build>) => sceneFittings(b2, profile).filter((f) => f.finish === "black" && !(f.axis === "y" && f.size[0] === FOOT_DIAMETER)).length;
    expect(black(one({ front: { kind: "double", handle: { kind: "push" } } }))).toBe(2);
    expect(black(one({ elements: [{ id: "d", type: "drawers", count: 3, handle: { kind: "push" } }] }))).toBe(3);
    expect(black(one({ front: { kind: "panel" } }))).toBe(4);
  });

  it.each([90, 180, 270] as const)("turns the hardware and the handles with a cabinet turned by %s°", (rotation) => {
    const root = { front: { kind: "hinged_left", handle: { kind: "model", hardwareId: profile.hardware.find((h) => h.kind === "handle")!.id } }, elements: [{ id: "r", type: "rail", at: 1500 }, { id: "s", type: "shelf", at: 800 }] };
    const [square, turned] = [one(root), one(root, rotation)];
    expect(sceneFittings(turned, profile).length).toBe(sceneFittings(square, profile).length);
    const c = turned.layout.parts.filter((p) => p.role === "side" || p.role === "bottom" || p.role === "door");
    const [x0, x1] = [Math.min(...c.map((p) => p.x)), Math.max(...c.map((p) => p.x + p.dx))];
    const [z0, z1] = [Math.min(...c.map((p) => -p.y - p.dy)), Math.max(...c.map((p) => -p.y))];
    for (const f of sceneFittings(turned, profile)) {
      expect(f.center[0]).toBeGreaterThan(x0);
      expect(f.center[0]).toBeLessThan(x1);
      expect(f.center[2]).toBeGreaterThan(z0);
      expect(f.center[2]).toBeLessThan(z1);
    }
    expect(sceneHandles(turned.cabinets, turned.layout)).toMatchObject([{ turn: rotation }]);
  });

  it("draws the handles of drawers behind a door as flat pulls", () => {
    const handle = { kind: "model", hardwareId: profile.hardware.find((h) => h.kind === "handle")!.id };
    const b2 = one({ front: { kind: "hinged_left", handle: { kind: "push" } }, elements: [{ id: "d", type: "drawers", count: 2, handle }] });
    const handles = sceneHandles(b2.cabinets, b2.layout);
    expect(handles.map((h) => h.flat)).toEqual([true, true]);
    expect(handles.every((h) => b2.layout.parts.some((p) => p.source === h.source))).toBe(true);
  });
});
