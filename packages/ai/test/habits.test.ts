import type { DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { habitsText, intakeSystemPrompt, INDUSTRY_DEFAULTS } from "../src/index.ts";
import { sampleSwissWorkshop } from "@timbr/engine";

const unit = (id: string, width: number, height: number, depth: number) => ({ id, width, height, depth, columns: [{ sections: [{ kind: "drawers" as const, drawers: 3 }] }] });
const job = (...cabinets: ReturnType<typeof unit>[]): DesignV1Input => ({ schemaVersion: 1, cabinets });

describe("workshop habits", () => {
  it("one design teaches nothing", () => {
    expect(habitsText([job(unit("c1", 900, 880, 559))])).toBe("");
    expect(habitsText([])).toBe("");
  });

  it("learns runs of several units, widths and depths by height band", () => {
    const text = habitsText([
      job(unit("c1", 900, 880, 559), unit("c2", 900, 880, 559)),
      job(unit("c1", 600, 882, 552), unit("c2", 600, 2279, 552)),
      job(unit("c1", 1200, 2040, 550)),
    ]);
    expect(text).toMatch(/2 of 3 jobs are built from several units/);
    expect(text).toMatch(/Low units[^\n]*depth most often 559 \(2×\)/);
    expect(text).toMatch(/Tall units[^\n]*height 2040, 2279/);
    expect(text).not.toMatch(/Middle-height/);
  });

  it("unreadable designs are skipped", () => {
    expect(habitsText([{ schemaVersion: 1, cabinets: [] } as unknown as DesignV1Input, job(unit("c1", 900, 880, 559))])).toBe("");
  });

  it("the prompt carries the defaults, the habits, and edited defaults", () => {
    const designs = [job(unit("c1", 900, 880, 559)), job(unit("c1", 600, 880, 559))];
    const base = intakeSystemPrompt(sampleSwissWorkshop);
    expect(base).toMatch(/wall units 320/);
    expect(base).not.toMatch(/Habits of this workshop/);
    expect(intakeSystemPrompt(sampleSwissWorkshop, { habits: designs })).toMatch(/Habits of this workshop, learned from 2/);
    const edited = intakeSystemPrompt(sampleSwissWorkshop, { defaults: { ...INDUSTRY_DEFAULTS, depth: { ...INDUSTRY_DEFAULTS.depth, wall: 350 } } });
    expect(edited).toMatch(/wall units 350/);
  });
});
