import { CameraControlsImpl as CameraControls } from "@react-three/drei";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIRST_STEP, MAX_STEP, steadyCameraSteps } from "./camera-steps";

CameraControls.install({ THREE });
// The tests run without a browser: the controls only need DOMRect to exist.
(globalThis as { DOMRect?: unknown }).DOMRect ??= class {
  constructor(public x = 0, public y = 0, public width = 0, public height = 0) {}
  get left() { return this.x; }
  get top() { return this.y; }
  get right() { return this.x + this.width; }
  get bottom() { return this.y + this.height; }
};

const controls = () => {
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
  camera.position.set(0, 0, 10);
  const c = new CameraControls(camera);
  c.smoothTime = 0.3;
  return c;
};

describe("camera steps", () => {
  it("a zoom after a long idle moves only a little in its first frame, then goes on to where it was asked", () => {
    const c = controls();
    const undo = steadyCameraSteps(c);
    void c.dollyTo(5, true);
    // The first frame after 4 s without one.
    c.update(4);
    expect(c.distance).toBeGreaterThan(9);
    for (let i = 0; i < 120; i++) c.update(1 / 60);
    expect(c.distance).toBeCloseTo(5, 1);
    undo();
  });

  it("without it, the first frame after an idle jumps to the end", () => {
    const c = controls();
    void c.dollyTo(5, true);
    c.update(4);
    expect(c.distance).toBeLessThan(5.5);
  });

  it("counts the first frame after a pause as one frame, then follows real time up to a tenth of a second", () => {
    const seen: number[] = [];
    // Moving until the fourth step, still after.
    const c = { update: (d: number) => { seen.push(d); return seen.length < 4; } };
    const undo = steadyCameraSteps(c);
    c.update(3);
    c.update(0.2);
    c.update(0.05);
    c.update(0.05);
    c.update(2);
    expect(seen).toEqual([FIRST_STEP, MAX_STEP, 0.05, 0.05, FIRST_STEP]);
    undo();
    c.update(3);
    expect(seen[seen.length - 1]).toBe(3);
  });

  it("takes about the same time on a slow machine (5 frames a second) as on a fast one", () => {
    const settle = (dt: number) => {
      const c = controls();
      steadyCameraSteps(c);
      void c.dollyTo(5, true);
      let t = 0;
      for (c.update(dt); Math.abs(c.distance - 5) > 0.05 && t < 20; t += dt) c.update(dt);
      return t;
    };
    expect(settle(0.2)).toBeLessThan(settle(1 / 60) * 2 + 0.5);
  });
});
