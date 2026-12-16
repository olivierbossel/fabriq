import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { titleBarClass } from "./use-title-bar-inset";

describe("title bar", () => {
  it("keeps the bar's height and starts after the macOS window buttons, whose place is fixed", () => {
    const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
    const { x, y } = conf.app.windows[0].trafficLightPosition as { x: number; y: number };
    // Measured on macOS 27: the buttons' centre is y − 2 px from the top, and the three take 60 px.
    expect(y - 2).toBe(56 / 2);
    expect(titleBarClass(true)).toBe(`h-14 pl-[${x + 60 + 24}px]`);
  });

  it("is lower in short windows without them (Windows, Linux, full screen)", () => {
    expect(titleBarClass(false)).toContain("short:h-12");
  });
});
