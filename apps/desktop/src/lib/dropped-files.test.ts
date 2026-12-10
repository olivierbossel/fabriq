import { describe, expect, it } from "vitest";
import { dropTarget, fileNameOf, toFile } from "./dropped-files";

describe("dropped files", () => {
  it("names and types a dropped file from its path", () => {
    expect(fileNameOf("/Users/a/Scans/kitchen plan.PNG")).toBe("kitchen plan.PNG");
    expect(fileNameOf("C:\\Scans\\wall.pdf")).toBe("wall.pdf");
    const f = toFile("/tmp/plan.jpg", new Uint8Array([1, 2, 3]));
    expect(f.name).toBe("plan.jpg");
    expect(f.type).toBe("image/jpeg");
    expect(f.size).toBe(3);
    expect(toFile("/tmp/notes.xyz", new Uint8Array()).type).toBe("");
  });

  it("finds the drop area under the point, in points or in physical pixels", () => {
    const zones = [
      { id: 1, rect: { left: 0, top: 0, width: 400, height: 300 } },
      { id: 2, rect: { left: 500, top: 0, width: 400, height: 300 } },
      { id: 3, rect: { left: 0, top: 0, width: 0, height: 0 } },
    ];
    expect(dropTarget(zones, 600, 100, 2)).toBe(2);
    // 1200 physical px at 2× is 600 points.
    expect(dropTarget(zones, 1200, 200, 2)).toBe(2);
    expect(dropTarget(zones, 1900, 900, 1)).toBeNull();
  });

  it("a single shown area takes a drop anywhere", () => {
    const zones = [{ id: 7, rect: { left: 300, top: 100, width: 600, height: 500 } }, { id: 8, rect: { left: 0, top: 0, width: 0, height: 0 } }];
    expect(dropTarget(zones, 5, 5, 2)).toBe(7);
    expect(dropTarget([], 5, 5, 2)).toBeNull();
  });

  it("the fallback takes drops outside every area, before the single-area rule", () => {
    const zones = [{ id: 7, rect: { left: 300, top: 100, width: 600, height: 500 } }];
    // Inside the area: the area keeps it.
    expect(dropTarget(zones, 400, 200, 1, 99)).toBe(7);
    // Outside: the fallback when it accepts the files, else the single shown area as before.
    expect(dropTarget(zones, 5, 5, 1, 99)).toBe(99);
    expect(dropTarget(zones, 5, 5, 1, null)).toBe(7);
    expect(dropTarget([], 5, 5, 1, 99)).toBe(99);
  });
});
