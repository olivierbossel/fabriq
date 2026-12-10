import { defaultPlacement, defaultScene, type MeublePlacement, type Room } from "@timbr/project-file";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { obbOverlap } from "../editor/open-fronts";
import { blockedBy, layoutMeubles, moveTowards, normalAngle, placeAt, placeExactly, turn, turnedHalf, WALL_GAP, type PlacedMeuble } from "./placement";
import { roomLayout, roomObstacles, type Box3 } from "./room";

const room = (over: Partial<Room> = {}): Room => ({ ...defaultScene().room, ...over });
const box = (w: number, h: number, d: number, at = 0): Box3 => ({ min: [at, 0, -d], max: [at + w, h, 0] });
const item = (id: string, bounds: Box3, p: Partial<MeublePlacement> = {}) => ({ id, bounds, placement: { ...defaultPlacement(), ...p } });
const limits = { width: 5000, depth: 4000, height: 2600 };
const overlaps = (list: readonly PlacedMeuble[]) => list.some((a, i) => list.some((b, j) => j > i && obbOverlap(a.obb, b.obb)));

fc.configureGlobal({ seed: 20261210, numRuns: 200 });

describe("meuble footprints", () => {
  it("turn about their centre: a quarter turn swaps width and depth", () => {
    expect(turnedHalf(1800, 450, 0)).toEqual([900, 225]);
    expect(turnedHalf(1800, 450, 90)).toEqual([225, 900]);
    expect(turnedHalf(1800, 450, -90)).toEqual([225, 900]);
    expect(normalAngle(270)).toBe(-90);
    expect(normalAngle(-180)).toBe(180);
    const p = placeAt({ id: "a", bounds: box(1800, 800, 450) }, { x: 100, y: null, rotation: 90 });
    expect(p.box).toEqual({ min: [-125, 0, WALL_GAP], max: [325, 800, WALL_GAP + 1800] });
  });
});

describe("automatic placement", () => {
  it("puts the first meuble in the middle against the wall, the next ones beside it, right first", () => {
    const [a, b, c] = layoutMeubles([item("a", box(1800, 800, 450)), item("b", box(1000, 2000, 600)), item("c", box(600, 900, 500))]);
    expect(a).toMatchObject({ x: 0, y: WALL_GAP, auto: true, atWall: true });
    expect(b!.box.min[0]).toBeCloseTo(900 + 50, 6);
    expect(c!.box.max[0]).toBeCloseTo(-900 - 50, 6);
    expect(overlaps([a!, b!, c!])).toBe(false);
  });

  it("never overlaps, whatever the sizes and the meubles placed by hand (property)", () => {
    const size = fc.record({ w: fc.integer({ min: 300, max: 4000 }), h: fc.integer({ min: 300, max: 2600 }), d: fc.integer({ min: 200, max: 900 }) });
    fc.assert(fc.property(fc.array(fc.record({ size, x: fc.option(fc.integer({ min: -6000, max: 6000 }), { nil: null }) }), { minLength: 1, maxLength: 8 }), (list) => {
      // Meubles placed by hand do not overlap each other (the moves refuse it); the automatic ones avoid them.
      const handPlaced: PlacedMeuble[] = [];
      const items = list.map((m, i) => {
        const it = item(`m${i}`, box(m.size.w, m.size.h, m.size.d), { x: m.x });
        if (m.x === null) return it;
        const p = placeAt(it, { x: m.x, y: null, rotation: 0 });
        if (handPlaced.some((o) => obbOverlap(p.obb, o.obb))) return item(`m${i}`, box(m.size.w, m.size.h, m.size.d));
        handPlaced.push(p);
        return it;
      });
      expect(overlaps(layoutMeubles(items))).toBe(false);
    }));
  });
});

describe("collisions", () => {
  const a = placeAt({ id: "a", bounds: box(1800, 800, 450) }, { x: 0, y: null, rotation: 0 });
  const b = placeAt({ id: "b", bounds: box(1000, 800, 450) }, { x: 1500, y: null, rotation: 0 });

  it("stops at the walls and at the other meubles", () => {
    expect(blockedBy(a, [b], limits)).toBeNull();
    expect(blockedBy(placeAt({ id: "a", bounds: box(1800, 800, 450) }, { x: 1800, y: null, rotation: 0 }), [], limits)).toEqual({ by: "wall" });
    expect(blockedBy(placeAt({ id: "a", bounds: box(1800, 800, 450) }, { x: 1000, y: null, rotation: 0 }), [b], limits)).toEqual({ by: "meuble", id: "b" });
    // Touching is not overlapping.
    expect(blockedBy(placeAt({ id: "a", bounds: box(1800, 800, 450) }, { x: 100, y: null, rotation: 0 }), [b], limits)).toBeNull();
  });

  it("slides along the free direction, snaps to edges and to the wall", () => {
    // Asked into b and away from the wall: it stays clear of b, and keeps the depth asked.
    const m = moveTowards(a, box(1800, 800, 450), { x: 700, y: 1200 }, [b], limits);
    expect(m.blocked).toBeNull();
    expect(m).toMatchObject({ x: 700, y: 1200 });
    const into = moveTowards(a, box(1800, 800, 450), { x: 700, y: 30 }, [b], limits);
    expect(into.blocked).toEqual({ by: "meuble", id: "b" });
    expect(into.y).toBeNull();
    expect(into.x).toBe(0);
    // Close to b's edge: snaps to touch it; close to the wall: against it.
    expect(moveTowards(a, box(1800, 800, 450), { x: 70, y: 40 }, [b], limits)).toMatchObject({ x: 100, y: null, blocked: null });
  });

  it("never ends in a wall or another meuble, wherever it is dragged (property)", () => {
    const bounds = box(1800, 800, 450);
    fc.assert(fc.property(fc.array(fc.record({ x: fc.integer({ min: -4000, max: 4000 }), y: fc.integer({ min: -500, max: 5000 }) }), { minLength: 1, maxLength: 12 }), (path) => {
      let at = a;
      for (const w of path) {
        const m = moveTowards(at, bounds, w, [b], limits);
        at = placeAt({ id: "a", bounds }, m);
        expect(blockedBy(at, [b], limits)).toBeNull();
      }
    }));
  });

  it("turns a quarter, against the wall it stays against it; a turn into something is refused", () => {
    const t = turn(a, box(1800, 800, 450), 90, [], limits);
    expect(t).toMatchObject({ x: 0, y: null, rotation: 90, blocked: null });
    const near = placeAt({ id: "a", bounds: box(1800, 800, 450) }, { x: 0, y: 3200, rotation: 0 });
    expect(turn(near, box(1800, 800, 450), 90, [], limits).blocked).toEqual({ by: "wall" });
    expect(placeExactly(a, box(1800, 800, 450), { x: 1200, y: null, rotation: 0 }, [b], limits).blocked).toEqual({ by: "meuble", id: "b" });
  });
});

describe("the room around several meubles", () => {
  it("grows to hold them, frames them all, and keeps props out of their footprints", () => {
    const r = roomLayout(room({ preset: "living" }), [item("a", box(1800, 800, 450)), item("b", box(2400, 2200, 600)), item("c", box(900, 900, 900), { x: 0, y: 1800, rotation: 45 })]);
    expect(r.meubles).toHaveLength(3);
    expect(overlaps(r.meubles)).toBe(false);
    for (const m of r.meubles) {
      expect(m.box.min[0]).toBeGreaterThanOrEqual(-r.width / 2);
      expect(m.box.max[0]).toBeLessThanOrEqual(r.width / 2);
      expect(r.furniture.min[0]).toBeLessThanOrEqual(m.box.min[0]);
      expect(r.furniture.max[2]).toBeGreaterThanOrEqual(m.box.max[2]);
    }
    for (const o of roomObstacles(r).slice(4)) {
      for (const m of r.meubles) {
        const apart = o.max[0] <= m.box.min[0] || o.min[0] >= m.box.max[0] || o.max[2] <= m.box.min[2] || o.min[2] >= m.box.max[2];
        if (!apart) expect(m.rotation % 90).not.toBe(0);
      }
    }
  });

  it("keeps its size while frozen, so a dragged meuble meets the walls", () => {
    const r = roomLayout(room(), [item("a", box(1800, 800, 450), { x: 6000 })], 0, { width: 4000, depth: 3500 });
    expect(r).toMatchObject({ width: 4000, depth: 3500 });
    expect(r.meubles[0]!.box.max[0]).toBeLessThanOrEqual(2000);
  });
});
