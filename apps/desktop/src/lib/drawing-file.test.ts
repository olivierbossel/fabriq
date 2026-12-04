import { describe, expect, it } from "vitest";
import { baseName, drawingKind, fitWithin, MAX_SIDE } from "./drawing-file";

describe("drawing files", () => {
  it("reduces a large scan to 2000 px on the long side, keeping the ratio", () => {
    expect(fitWithin(4960, 3508)).toEqual({ width: 2000, height: 1415, scaled: true });
    expect(fitWithin(2480, 3508)).toEqual({ width: 1414, height: 2000, scaled: true });
  });

  it("never enlarges a small image", () => {
    expect(fitWithin(1200, 800)).toEqual({ width: 1200, height: 800, scaled: false });
    expect(fitWithin(MAX_SIDE, 10)).toEqual({ width: MAX_SIDE, height: 10, scaled: false });
  });

  it("accepts PNG, JPEG, WebP and PDF by type, or by extension when the type is empty", () => {
    expect(drawingKind("a.png", "image/png")).toBe("png");
    expect(drawingKind("scan.JPG", "")).toBe("jpeg");
    expect(drawingKind("plan.pdf", "application/octet-stream")).toBe("pdf");
    expect(drawingKind("photo.webp", "image/webp")).toBe("webp");
  });

  it("refuses other files", () => {
    expect(drawingKind("plan.dxf", "")).toBeNull();
    expect(drawingKind("a.gif", "image/gif")).toBeNull();
    expect(drawingKind("noext", "")).toBeNull();
  });

  it("names a project after the file", () => {
    expect(baseName("wardrobe.pdf")).toBe("wardrobe");
    expect(baseName("scan 12.03.jpeg")).toBe("scan 12.03");
  });
});
