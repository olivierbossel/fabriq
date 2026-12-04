import { fileURLToPath } from "node:url";
import { runIntake } from "@timbr/ai";
import { createQuote, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { exampleOf, loadLibrary, pickExamples, queryOf } from "../src/examples.ts";

const jobs = loadLibrary(fileURLToPath(new URL("../library", import.meta.url)));

describe("bench library examples", () => {
  it("every synthetic past job is labelled synthetic and has a design the engine accepts", () => {
    expect(jobs.length).toBeGreaterThanOrEqual(3);
    const profile = parseProfile(sampleSwissWorkshop);
    for (const j of jobs) {
      expect(j.title.toLowerCase()).toContain("synthetic");
      expect(j.tags).toContain("synthetic");
      expect(() => createQuote(j.design, profile, { market: "CH", channel: "pro", now: new Date(0) })).not.toThrow();
    }
  });

  it("picks by shared words without an embedding model, at most two", () => {
    expect(queryOf("synthetic-wall-unit")).toBe("wall unit");
    expect(pickExamples("sideboard", jobs).map((j) => j.file)).toEqual(["synthetic-oak-sideboard.json", "synthetic-white-sideboard.json"]);
    expect(pickExamples("wardrobe", jobs).map((j) => j.file)).toEqual(["synthetic-hall-wardrobe.json"]);
    expect(pickExamples("wall unit", jobs)).toEqual([]);
  });

  it("picks by similarity above the threshold when vectors are given", () => {
    const sim = jobs.map((j) => (j.file.includes("bookcase") ? 0.7 : j.file.includes("lowboard") ? 0.6 : 0.5));
    expect(pickExamples("anything", jobs, sim).map((j) => j.file)).toEqual(["synthetic-bookcase.json", "synthetic-tv-lowboard.json"]);
  });

  it("the examples reach the intake prompt", async () => {
    let system = "";
    await runIntake({
      transport: async (req) => {
        system = JSON.parse(req.body!).messages[0].content;
        return { status: 500, body: "stop" };
      },
      provider: { id: "x", kind: "ollama", name: "Ollama", baseUrl: "http://localhost:11434/v1", checks: {} },
      model: "m", image: { type: "image", mediaType: "image/png", base64: "AA==" }, profile: sampleSwissWorkshop, maxRepairs: 0,
      examples: pickExamples("sideboard", jobs).map(exampleOf),
    });
    expect(system).toContain("Synthetic – oak sideboard, three doors");
    expect(system).toContain("Synthetic – white sideboard with drawers");
  });
});
