import { describe, expect, it } from "vitest";
import { closedPoint, dragAmount, pointAt } from "./front-drag";
import { FrontAnimator, planTransition, springStep, TRANSITION, verifyPlan, type PlanFront, type Retarget } from "./front-transitions";
import type { FrontMotion } from "./motion";
import type { Vec3 } from "../preview3d";

const DT = 1 / 60;
const run = (a: FrontAnimator, seconds: number, each?: (t: number) => void) => {
  for (let t = DT; t <= seconds + 1e-9; t += DT) {
    a.step(DT);
    each?.(t);
  }
};
const targets = (list: Array<[string, Retarget["kind"], number, number?]>) =>
  new Map(list.map(([s, kind, target, order]) => [s, { kind, target, order: order ?? 0 }]));

describe("spring", () => {
  it("eases out to the target in about the set time, without passing it", () => {
    let s = { value: 0, velocity: 0 };
    const omega = 7.43 / TRANSITION.turn;
    let max = 0;
    const samples: number[] = [];
    for (let t = 0; t < TRANSITION.turn; t += DT) {
      s = springStep(s.value, s.velocity, 1, omega, DT);
      max = Math.max(max, s.value);
      samples.push(s.value);
    }
    expect(s.value).toBeGreaterThan(0.99);
    expect(max).toBeLessThanOrEqual(1);
    // Ease-out: the first third covers most of the way.
    expect(samples[Math.floor(samples.length / 3)]!).toBeGreaterThan(0.6);
  });
});

describe("choreography", () => {
  const f = (source: string, kind: PlanFront["kind"], from: number, to: number, order = 0): PlanFront => ({ source, kind, from, to, order });

  it("a front alone starts at once", () => {
    expect([...planTransition([f("d", "slide", 0, 1)])]).toEqual([["d", 0]]);
    expect([...planTransition([f("door", "turn", 1, 0)])]).toEqual([["door", 0]]);
  });

  it("opening: doors first, the drawers behind them after", () => {
    const d = planTransition([f("inner", "slide", 0, 1, 1), f("door", "turn", 0, 1, 0)]);
    expect(d.get("door")).toBe(0);
    expect(d.get("inner")!).toBeCloseTo(TRANSITION.overlap * TRANSITION.turn);
  });

  it("closing: the drawers go in before the door closes", () => {
    const d = planTransition([f("inner", "slide", 1, 0, 1), f("door", "turn", 1, 0, 0)]);
    expect(d.get("inner")).toBe(0);
    expect(d.get("door")!).toBeCloseTo(TRANSITION.overlap * TRANSITION.slide);
  });

  it("many fronts start a short stagger apart, in list order, capped", () => {
    const doors = Array.from({ length: 4 }, (_, i) => f(`door${i}`, "turn", 0, 1, i));
    const d = planTransition(doors.reverse());
    expect([0, 1, 2, 3].map((i) => d.get(`door${i}`))).toEqual([0, 0.05, 0.1, 0.15].map((x) => expect.closeTo(x, 9)));
    const many = Array.from({ length: 20 }, (_, i) => f(`d${i}`, "slide", 0, 1, i));
    const dm = planTransition(many);
    expect(Math.max(...dm.values())).toBeCloseTo(TRANSITION.maxStagger);
  });

  it("fronts that do not move are left out", () => {
    expect(planTransition([f("a", "turn", 0.5, 0.5)]).size).toBe(0);
  });

  it("a front that would pass through another waits until it has stopped", () => {
    // Two doors whose openings must not both be between 0.2 and 0.8 at the same time.
    const plan = [f("a", "turn", 0, 1, 0), f("b", "turn", 1, 0, 1)];
    const check = (k: ReadonlyMap<string, number>) => {
      const mid = (s: string) => (k.get(s) ?? 0) > 0.2 && (k.get(s) ?? 0) < 0.8;
      return mid("a") && mid("b") ? (["a", "b"] as [string, string]) : null;
    };
    const values = new Map([["a", 0], ["b", 1]]);
    const delays = verifyPlan(values, new Map(), plan, planTransition(plan), check);
    expect(delays.get("a")).toBe(0);
    expect(delays.get("b")!).toBeGreaterThanOrEqual(TRANSITION.turn);
  });
});

describe("animator", () => {
  it("shows a front at its pose the first time, then moves it", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["door", "turn", 0.8]]));
    expect(a.value("door")).toBe(0.8);
    expect(a.busy).toBe(false);
    a.retarget(targets([["door", "turn", 0]]));
    expect(a.busy).toBe(true);
    run(a, 0.1);
    expect(a.value("door")).toBeGreaterThan(0);
    expect(a.value("door")).toBeLessThan(0.8);
    run(a, 1);
    expect(a.value("door")).toBe(0);
    expect(a.busy).toBe(false);
    expect(a.step(DT)).toBe(false);
  });

  it("a front seeded before the first frame is already at its pose; a seed does not touch a known front", () => {
    const a = new FrontAnimator();
    a.seed("door", "turn", 1);
    expect(a.value("door")).toBe(1);
    expect(a.busy).toBe(false);
    a.retarget(targets([["door", "turn", 1]]));
    expect(a.busy).toBe(false);
    a.retarget(targets([["door", "turn", 0]]));
    a.seed("door", "turn", 1);
    expect(a.targets().get("door")).toBe(0);
  });

  it("opens the door, then the drawer behind it; closes them the other way round", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["door", "turn", 0, 0], ["inner", "slide", 0, 1]]));
    a.retarget(targets([["door", "turn", 1, 0], ["inner", "slide", 1, 1]]));
    let drawerStartDoor = -1;
    run(a, 1.5, () => {
      if (drawerStartDoor < 0 && a.value("inner") > 0) drawerStartDoor = a.value("door");
    });
    expect(drawerStartDoor).toBeGreaterThan(0.9);
    expect([a.value("door"), a.value("inner")]).toEqual([1, 1]);

    a.retarget(targets([["door", "turn", 0, 0], ["inner", "slide", 0, 1]]));
    let doorStartDrawer = -1;
    run(a, 1.5, () => {
      if (doorStartDrawer < 0 && a.value("door") < 1) doorStartDrawer = a.value("inner");
    });
    expect(doorStartDrawer).toBeLessThan(0.1);
    expect([a.value("door"), a.value("inner")]).toEqual([0, 0]);
  });

  it("a new target midway continues from where the front is, with no jump", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["d", "slide", 0]]));
    a.retarget(targets([["d", "slide", 1]]));
    run(a, 0.1);
    const mid = a.value("d");
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(1);
    a.retarget(targets([["d", "slide", 0]]));
    let prev = mid;
    let maxStep = 0;
    run(a, 1, () => {
      maxStep = Math.max(maxStep, Math.abs(a.value("d") - prev));
      prev = a.value("d");
      expect(a.value("d")).toBeGreaterThanOrEqual(0);
      expect(a.value("d")).toBeLessThanOrEqual(1);
    });
    // Each frame moves a small step (a jump would be the whole way at once).
    expect(maxStep).toBeLessThan(0.15);
    expect(a.value("d")).toBe(0);
  });

  it("a front waiting its turn keeps going the way it was, then turns back smoothly", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["door", "turn", 0, 0], ["inner", "slide", 0, 1]]));
    a.retarget(targets([["door", "turn", 1, 0], ["inner", "slide", 1, 1]]));
    run(a, 0.35);
    const door = a.value("door");
    // Close all midway: the drawer goes in first; the door does not jump.
    a.retarget(targets([["door", "turn", 0, 0], ["inner", "slide", 0, 1]]));
    a.step(DT);
    expect(Math.abs(a.value("door") - door)).toBeLessThan(0.1);
    run(a, 2);
    expect([a.value("door"), a.value("inner")]).toEqual([0, 0]);
  });

  it("with reduced motion every front jumps to its end pose", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["door", "turn", 0], ["d", "slide", 0]]));
    a.retarget(targets([["door", "turn", 1], ["d", "slide", 0.5]]), { reduced: true });
    expect([a.value("door"), a.value("d")]).toEqual([1, 0.5]);
    expect(a.busy).toBe(false);
  });

  it("settles at once before a render, and a drag sets a front directly", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["door", "turn", 0], ["inner", "slide", 0, 1]]));
    a.retarget(targets([["door", "turn", 1], ["inner", "slide", 1, 1]]));
    a.step(DT);
    a.settle();
    expect([a.value("door"), a.value("inner")]).toEqual([1, 1]);
    expect(a.busy).toBe(false);
    a.set("door", 0.4);
    expect(a.value("door")).toBe(0.4);
    expect(a.busy).toBe(false);
  });

  it("a front making way during a drag heads for its new target at once, on its spring", () => {
    const a = new FrontAnimator();
    a.retarget(targets([["inner", "slide", 1], ["door", "turn", 1, 1]]));
    // A pending choreographed target is replaced: no delay.
    a.retarget(targets([["inner", "slide", 0], ["door", "turn", 0, 1]]));
    a.head("door", 0.8);
    expect(a.targets().get("door")).toBe(0.8);
    run(a, 0.1);
    expect(a.value("door")).toBeLessThan(1);
    expect(a.value("door")).toBeGreaterThan(0.8);
    run(a, 1);
    expect(a.value("door")).toBe(0.8);
    expect(a.busy).toBe(false);
  });
});

describe("dragging a front", () => {
  // Looking down the scene's −Z axis from the front, orthographic: 1 px per mm, Y up on screen.
  const front = (p: Vec3): [number, number] => [p[0], -p[1]];
  // Looking down from above: X to the right, Z (out of the furniture) down the screen.
  const top = (p: Vec3): [number, number] => [p[0], p[2]];
  const door: FrontMotion = { kind: "turn", axis: "y", pivot: [0, 0, 0], angle: (-110 * Math.PI) / 180 };
  const drawer: FrontMotion = { kind: "slide", distance: 500 };

  it("a point grabbed on an open front maps back to its closed place and forth again", () => {
    const grab: Vec3 = [300, 200, -10];
    const seen = pointAt(door, grab, 0.5);
    const back = closedPoint(door, seen, 0.5);
    back.forEach((v, i) => expect(v).toBeCloseTo(grab[i]!));
  });

  it("a door follows the pointer's angle about its hinge", () => {
    const grab: Vec3 = [400, 300, 0];
    // From above, the pointer at 45° out from the hinge: the door turns 45° (of its 110°).
    const at45: [number, number] = [400 * Math.cos(Math.PI / 4), 400 * Math.sin(Math.PI / 4)];
    expect(dragAmount({ full: door, grab, project: top, pointer: at45, range: [0, 1], prev: 0 })).toBeCloseTo(45 / 110, 2);
  });

  it("follows the pointer continuously: of two openings that look the same, the nearest wins", () => {
    // Seen from the side (only Z shows), the door's edge is as far out at 80° as at 100°.
    const side = (p: Vec3): [number, number] => [p[2], 0];
    const grab: Vec3 = [400, 300, 0];
    const pointer: [number, number] = [400 * Math.sin((80 * Math.PI) / 180), 0];
    expect(dragAmount({ full: door, grab, project: side, pointer, range: [0, 1], prev: 0.6 })).toBeCloseTo(80 / 110, 2);
    expect(dragAmount({ full: door, grab, project: side, pointer, range: [0, 1], prev: 0.95 })).toBeCloseTo(100 / 110, 2);
  });

  it("a door whose edge first moves away from the pointer still follows it", () => {
    // From the front and above, the free edge of a door first moves right, then swings left toward the viewer.
    const view = (p: Vec3): [number, number] => [p[0] + 0.3 * p[2] - 300, 0.5 * p[2] - p[1]];
    const grab: Vec3 = [400, 300, 0];
    const target = pointAt(door, grab, 0.6);
    const k = dragAmount({ full: door, grab, project: view, pointer: view(target), range: [0, 1], prev: 0 });
    expect(k).toBeCloseTo(0.6, 2);
  });

  it("a drawer follows the drag along its runners", () => {
    const grab: Vec3 = [200, 300, 0];
    expect(dragAmount({ full: drawer, grab, project: top, pointer: [200, 250], range: [0, 1], prev: 0 })).toBeCloseTo(0.5, 2);
    // Seen from the front, a slide does not show: the drawer stays where it is.
    expect(dragAmount({ full: drawer, grab, project: front, pointer: [260, -300], range: [0, 1], prev: 0.3 })).toBeCloseTo(0.3, 2);
  });

  it("a flap turns about its own edge", () => {
    const flap: FrontMotion = { kind: "turn", axis: "x", pivot: [0, 500, 0], angle: (-95 * Math.PI) / 180 };
    // Seen from the side (Z to the right, Y up): pull the flap's lower edge straight out at hinge height.
    const side = (p: Vec3): [number, number] => [p[2], -p[1]];
    const k = dragAmount({ full: flap, grab: [0, 100, 0], project: side, pointer: [400, -500], range: [0, 1], prev: 0 });
    expect(k).toBeCloseTo(90 / 95, 1);
  });

  it("stays within the reachable range: the front stops against what is in its way", () => {
    const grab: Vec3 = [200, 300, 0];
    expect(dragAmount({ full: drawer, grab, project: top, pointer: [200, 480], range: [0, 0.6], prev: 0 })).toBeCloseTo(0.6, 6);
    expect(dragAmount({ full: drawer, grab, project: top, pointer: [200, -50], range: [0.2, 0.6], prev: 0.4 })).toBeCloseTo(0.2, 6);
    expect(dragAmount({ full: drawer, grab, project: top, pointer: [200, 480], range: [0.3, 0.3], prev: 0.3 })).toBe(0.3);
  });
});
