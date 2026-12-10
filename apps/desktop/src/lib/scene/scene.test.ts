import { defaultPlacement, defaultScene, type MeublePlacement, type Room } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { aspectRatio, cameraDepth, cameraPose, fieldOfView, fitFrame, FILM_DIAGONAL, focusDistance, outputSize, WALL_CLEARANCE } from "./camera";
import { BACK_GAP, roomLayout, roomObstacles, type Box3 } from "./room";
import { azimuth, environmentTurn, extractSun, pixelDirection, rotateEquirect, skyPortal, SUN_AZIMUTH, turnAzimuth } from "./sun";

const room = (over: Partial<Room> = {}): Room => ({ ...defaultScene().room, ...over });
/** One meuble at these bounds, its placement the defaults with `p`. */
const one = (bounds: Box3, p: Partial<MeublePlacement> = {}) => [{ id: "m_1", bounds, placement: { ...defaultPlacement(), ...p } }];
// A sideboard 1800 × 800 × 450 built around an arbitrary origin.
const sideboard: Box3 = { min: [200, 0, -450], max: [2000, 800, 0] };

describe("room obstacles for open fronts", () => {
  it("are the walls, the ceiling and the footprints of the props on the floor, never the furniture", () => {
    const r = roomLayout(room({ preset: "living" }), one(sideboard));
    const obs = roomObstacles(r);
    expect(obs.some((b) => b.max[0] === -r.width / 2)).toBe(true);
    expect(obs.some((b) => b.min[0] === r.width / 2)).toBe(true);
    expect(obs.some((b) => b.min[1] === r.height)).toBe(true);
    // Props stand clear of the furniture: no footprint overlaps its box.
    const f = r.furniture;
    for (const b of obs.slice(4)) {
      const apart = [0, 1, 2].some((i) => b.max[i]! <= f.min[i]! || b.min[i]! >= f.max[i]!);
      expect(apart).toBe(true);
    }
    expect(roomObstacles(roomLayout(room({ props: false, preset: "studio" }), one(sideboard)))).toHaveLength(3);
  });
});

describe("room layout", () => {
  it("snaps the furniture to the back wall, on the floor, centred", () => {
    const r = roomLayout(room(), one({ min: [200, 15, -450], max: [2000, 815, 0] }));
    expect(r.furniture.min).toEqual([-900, 0, BACK_GAP]);
    expect(r.furniture.max).toEqual([900, 800, BACK_GAP + 450]);
    expect(r.meubles[0]).toMatchObject({ position: [0, 0, BACK_GAP + 225], pivot: [1100, 15, -225], rotation: 0, auto: true, atWall: true });
  });

  it("keeps the offset inside the side walls", () => {
    const r = roomLayout(room({ width: 3000 }), one(sideboard, { x: 5000 }));
    expect(r.furniture.max[0]).toBeLessThanOrEqual(1500);
    expect(r.meubles[0]!.x).toBeGreaterThan(0);
    expect(roomLayout(room(), one(sideboard, { x: 300 })).furniture.min[0]).toBe(-600);
  });

  it("grows the room with the furniture, never below the preset", () => {
    expect(roomLayout(room(), one(sideboard))).toMatchObject({ width: 5200, depth: 4800, height: 2600 });
    const wall: Box3 = { min: [0, 0, -600], max: [6000, 2500, 0] };
    const r = roomLayout(room(), one(wall));
    expect(r.width).toBeGreaterThanOrEqual(6000 + 2 * 1500);
    expect(r.depth).toBeGreaterThanOrEqual(600 + 3000);
    const tall: Box3 = { min: [0, 0, -600], max: [1000, 2800, 0] };
    expect(roomLayout(room(), one(tall)).height).toBeGreaterThanOrEqual(2900);
  });

  it("uses the room's own size when given", () => {
    expect(roomLayout(room({ width: 3500, depth: 3200, height: 2800 }), one(sideboard))).toMatchObject({ width: 3500, depth: 3200, height: 2800 });
  });

  it("asks for depth for the camera", () => {
    expect(roomLayout(room(), one(sideboard), 6000).depth).toBeGreaterThanOrEqual(6000 + 450);
  });

  it("puts the window in the right wall, inside it, and the door near the front", () => {
    const r = roomLayout(room({ door: true }), one(sideboard));
    expect(r.window!.z0).toBeGreaterThan(0);
    expect(r.window!.z1).toBeLessThan(r.depth);
    expect(r.window!.y1).toBeLessThanOrEqual(r.height - 300);
    expect(r.door!.z1).toBeLessThan(r.depth);
    expect(roomLayout(room({ window: false }), one(sideboard)).window).toBeNull();
  });

  it("places the preset's props inside the room, clear of the furniture", () => {
    for (const preset of ["kitchen", "living", "bedroom", "office", "entrance"] as const) {
      const r = roomLayout(room({ preset, door: true }), one(sideboard));
      expect(r.props.length).toBeGreaterThan(2);
      for (const p of r.props) {
        expect(Math.abs(p.position[0])).toBeLessThanOrEqual(r.width / 2);
        expect(p.position[2]).toBeGreaterThan(0);
        expect(p.position[2]).toBeLessThan(r.depth);
        const inside = p.position[0] > r.furniture.min[0] && p.position[0] < r.furniture.max[0] && p.position[2] < r.furniture.max[2];
        expect(inside, `${preset} ${p.kind}`).toBe(false);
      }
    }
    expect(roomLayout(room({ preset: "studio" }), one(sideboard))).toMatchObject({ props: [], ceiling: false, skirting: null, studio: true });
    expect(roomLayout(room({ props: false }), one(sideboard)).props).toEqual([]);
  });
});

describe("camera framing", () => {
  it("gives output sizes per aspect from the long side", () => {
    expect(outputSize("16:9", 1920)).toEqual({ width: 1920, height: 1080 });
    expect(outputSize("4:3", 2560)).toEqual({ width: 2560, height: 1920 });
    expect(outputSize("1:1", 3840)).toEqual({ width: 3840, height: 3840 });
    expect(outputSize("a4", 1920)).toEqual({ width: 1358, height: 1920 });
    expect(aspectRatio("a4")).toBeCloseTo(0.7071, 4);
  });

  it("measures the field of view on the film diagonal", () => {
    const f = fieldOfView(35, 3 / 2);
    expect((f.horizontal * 180) / Math.PI).toBeCloseTo(54.43, 1);
    expect((f.vertical * 180) / Math.PI).toBeCloseTo(37.85, 1);
    // Same diagonal angle at any aspect.
    const d = (a: number) => { const v = fieldOfView(50, a); return Math.hypot(Math.tan(v.horizontal / 2), Math.tan(v.vertical / 2)); };
    expect(d(1)).toBeCloseTo(d(16 / 9), 6);
    expect(d(1)).toBeCloseTo(FILM_DIAGONAL / 2 / 50, 6);
  });

  it("fits the output frame in the view", () => {
    expect(fitFrame(1000, 1000, 16 / 9)).toEqual({ x: 0, y: 218.75, width: 1000, height: 562.5 });
    expect(fitFrame(1600, 600, 1, 20)).toEqual({ x: 520, y: 20, width: 560, height: 560 });
  });

  it("frames the furniture in front of it, at eye height, and turns the three-quarter views", () => {
    const r = roomLayout(room(), one(sideboard), cameraDepth(sideboard, { focalLength: 35, aspect: "16:9" }));
    const cam = { focalLength: 35, aspect: "16:9" as const, free: null };
    const front = cameraPose("front", cam, r.furniture, r);
    expect(front.position[0]).toBeCloseTo(0, 6);
    expect(front.position[2]).toBeGreaterThan(r.furniture.max[2] + 1000);
    expect(front.position[1]).toBe(1250);
    const left = cameraPose("left", cam, r.furniture, r);
    const right = cameraPose("right", cam, r.furniture, r);
    expect(left.position[0]).toBeLessThan(0);
    expect(right.position[0]).toBeGreaterThan(0);
    expect(left.position[0]).toBeCloseTo(-right.position[0], 6);
    const close = cameraPose("closeUp", cam, r.furniture, r);
    expect(focusDistance(close)).toBeLessThan(focusDistance(front));
  });

  it("keeps the camera inside the room", () => {
    const r = roomLayout(room({ width: 3000, depth: 2000 }), one(sideboard));
    for (const p of ["front", "left", "right", "closeUp"] as const) {
      const pose = cameraPose(p, { focalLength: 85, aspect: "16:9", free: null }, r.furniture, r);
      expect(pose.position[2]).toBeLessThanOrEqual(r.depth - WALL_CLEARANCE + 1e-6);
      expect(Math.abs(pose.position[0])).toBeLessThanOrEqual(r.width / 2 - WALL_CLEARANCE + 1e-6);
    }
  });

  it("returns the stored pose of the free camera", () => {
    const r = roomLayout(room(), one(sideboard));
    const free = { position: [1, 2, 3] as [number, number, number], target: [4, 5, 6] as [number, number, number] };
    expect(cameraPose("free", { focalLength: 35, aspect: "1:1", free }, r.furniture, r)).toMatchObject(free);
  });
});

describe("environment sun", () => {
  /** A dim sky with a bright 3 × 3 sun at (col, row). */
  const sky = (w: number, h: number, col: number, row: number, sun = 50000) => {
    const d = new Float32Array(w * h * 4).fill(1);
    for (let r = row - 1; r <= row + 1; r++) for (let c = col - 1; c <= col + 1; c++) {
      const i = (r * w + c) * 4;
      d[i] = sun; d[i + 1] = sun * 0.9; d[i + 2] = sun * 0.7;
    }
    return d;
  };

  it("finds the sun's direction and colour, and takes it out of the sky", () => {
    const w = 256, h = 128;
    const data = sky(w, h, 192, 32);
    const sun = extractSun(data, w, h)!;
    const expected = pixelDirection(192, 32, w, h);
    expect(sun.direction[0]).toBeCloseTo(expected[0], 2);
    expect(sun.direction[1]).toBeCloseTo(expected[1], 2);
    expect(sun.direction[2]).toBeCloseTo(expected[2], 2);
    expect(sun.color[0]).toBeCloseTo(1, 5);
    expect(sun.color[2]).toBeCloseTo(0.7, 2);
    expect(sun.irradiance).toBeGreaterThan(0);
    expect(data.reduce((m, v) => Math.max(m, v), 0)).toBeLessThan(10);
  });

  it("finds no sun in an overcast sky", () => {
    const data = new Float32Array(64 * 32 * 4).fill(2);
    expect(extractSun(data, 64, 32)).toBeNull();
  });

  it("turns the environment so the sun comes from the front right", () => {
    const w = 256;
    const h = 128;
    const data = sky(w, h, 40, 40);
    const sun = extractSun(data.slice(), w, h)!;
    const a = environmentTurn(sun, 0);
    const d = turnAzimuth(sun.direction, a);
    expect(d[0]).toBeGreaterThan(0);
    expect(d[2]).toBeGreaterThan(0);
    expect(azimuth(d)).toBeCloseTo(SUN_AZIMUTH, 6);
    expect(environmentTurn(null, 90)).toBeCloseTo(Math.PI / 2, 9);
    // The pixels turn the same way: the sun found in the turned image is where the light is put.
    const turned = extractSun(rotateEquirect(data, w, h, 4, a), w, h)!;
    expect(azimuth(turned.direction)).toBeCloseTo(SUN_AZIMUTH, 1);
    expect(turned.direction[1]).toBeCloseTo(sun.direction[1], 2);
  });

  it("rotates an equirectangular image by whole columns", () => {
    const data = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8]); // 4 × 2, one channel
    expect([...rotateEquirect(data, 4, 2, 1, Math.PI / 2)]).toEqual([4, 1, 2, 3, 8, 5, 6, 7]);
    expect([...rotateEquirect(data, 4, 2, 1, -Math.PI / 2)]).toEqual([2, 3, 4, 1, 6, 7, 8, 5]);
    expect([...rotateEquirect(data, 4, 2, 1, 0)]).toEqual([...data]);
  });
});

describe("sky portal", () => {
  it("gives a uniform sky its own radiance", () => {
    const w = 64;
    const h = 32;
    const data = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) data.set([2, 1, 0.5, 1], i * 4);
    const p = skyPortal(data, w, h, [1, 0, 0]);
    expect(p.radiance).toBeCloseTo(0.2126 * 2 + 0.7152 + 0.0722 * 0.5, 1);
    expect(p.color[0]).toBeCloseTo(1, 5);
    expect(p.color[1]).toBeCloseTo(0.5, 1);
  });
});
