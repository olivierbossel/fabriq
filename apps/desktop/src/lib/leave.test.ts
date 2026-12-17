import { describe, expect, it } from "vitest";
import { askToLeave, guardLeaving } from "./leave";

describe("leaving a project", () => {
  it("goes on without a project, and as the project's screen answers with one", async () => {
    expect(await askToLeave()).toBe(true);
    const stop = guardLeaving(async () => false);
    expect(await askToLeave()).toBe(false);
    const next = guardLeaving(async () => true);
    stop(); // the screen before goes after the next one came
    expect(await askToLeave()).toBe(true);
    next();
    expect(await askToLeave()).toBe(true);
  });

  it("asks once for two ways out at the same time, and again later", async () => {
    let asked = 0;
    let answer = (_: boolean) => {};
    const stop = guardLeaving(() => {
      asked++;
      return new Promise((r) => (answer = r));
    });
    const both = [askToLeave(), askToLeave()];
    answer(false);
    expect(await Promise.all(both)).toEqual([false, false]);
    expect(asked).toBe(1);
    const again = askToLeave();
    answer(true);
    expect(await again).toBe(true);
    expect(asked).toBe(2);
    stop();
  });
});
