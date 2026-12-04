import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

describe("README", () => {
  it("shows the quick-start example verbatim", () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const example = readFileSync(new URL("../examples/quick-start.ts", import.meta.url), "utf8").replace("\nexport { result };\n", "").trimEnd();
    expect(readme).toContain(example);
  });

  it("runs the quick-start example", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const { result } = await import("../examples/quick-start.ts");
    log.mockRestore();
    expect(result.manufacturable).toBe(true);
    expect(result.parts.length).toBeGreaterThan(5);
    expect(result.hardware.find((h) => h.kind === "slide")?.quantity).toBe(3);
  });
});

describe("README quote example", () => {
  it("is shown verbatim and runs", async () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const example = readFileSync(new URL("../examples/quote.ts", import.meta.url), "utf8").replace("\nexport { quote };\n", "").trimEnd();
    expect(readme).toContain(example);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const { quote } = await import("../examples/quote.ts");
    log.mockRestore();
    expect(quote.price?.currency).toBe("CHF");
    expect(Math.round(quote.price!.gross * 100) % 5).toBe(0);
  });
});
