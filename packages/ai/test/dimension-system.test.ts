import { describe, expect, it } from "vitest";
import { sampleSwissWorkshop } from "@timbr/engine";
import { defaultsFor, INDUSTRY_DEFAULTS, intakeSystemPrompt, jobSystemPrompt } from "../src/index.ts";

describe("intake prompt and the workshop's dimension system", () => {
  it("without a system: industry defaults and round 600 modules, no grid", () => {
    const p = intakeSystemPrompt(sampleSwissWorkshop);
    expect(defaultsFor(undefined)).toBe(INDUSTRY_DEFAULTS);
    expect(p).toContain("multiples of 50 mm; 600 is the most common module");
    expect(p).not.toContain("Size grid");
    expect(p).not.toContain("{module}");
  });

  it("SMS: 550 module, SMS plinth and heights, grid for all furniture", () => {
    const p = intakeSystemPrompt({ ...sampleSwissWorkshop, dimensionSystem: "sms" });
    expect(p).toContain("550 is the most common module, units drawn twice as wide are 2 modules = 1100");
    expect(p).toContain("builds ALL its furniture");
    expect(p).toContain("sixths of 127");
    expect(p).toContain("872 high, base included (on a 110 plinth)");
    expect(p).toContain("worktops 30 thick");
  });

  it("explicit defaults still win; the job prompt follows the grid too", () => {
    const p = intakeSystemPrompt({ ...sampleSwissWorkshop, dimensionSystem: "sms" }, { defaults: INDUSTRY_DEFAULTS });
    expect(p).not.toContain("Size grid");
    expect(jobSystemPrompt({ ...sampleSwissWorkshop, dimensionSystem: "euro" })).toContain("EURO (EN 1116) grid below; 600");
    expect(jobSystemPrompt(sampleSwissWorkshop)).not.toContain("{module}");
  });
});
