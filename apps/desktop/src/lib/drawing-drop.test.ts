import { describe, expect, it } from "vitest";
import { firstDrawing, hasDrawing } from "./dropped-files";

describe("global drawing drop", () => {
  it("accepts drags that hold a drawing", () => {
    expect(hasDrawing(["/Users/a/plan.PNG"])).toBe(true);
    expect(hasDrawing(["C:\\scans\\wall.pdf", "/tmp/notes.txt"])).toBe(true);
    expect(hasDrawing(["/tmp/part.dxf"])).toBe(false);
    expect(hasDrawing([])).toBe(false);
  });

  it("converts the first drawing of a drop", () => {
    const dxf = new File([], "part.dxf");
    const png = new File([], "front.png", { type: "image/png" });
    const pdf = new File([], "plan.pdf");
    expect(firstDrawing([dxf, png, pdf])).toBe(png);
    expect(firstDrawing([dxf])).toBeNull();
  });
});
