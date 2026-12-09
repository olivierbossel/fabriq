import { migrateDesign, sampleSwissWorkshop, templateDesign, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import {
  EXAMPLES_HEADING, intakeSystemPrompt, jobUserText, KINDS, MAX_TEXT, parseAmount, parseDate, priceItem, runIntake, runJobExtraction, runPriceListExtraction,
  type HttpRequest, type HttpResponse, type ProviderConfig,
} from "../src/index.ts";

const provider: ProviderConfig = { id: "p", kind: "ollama", name: "Ollama", baseUrl: KINDS.ollama.defaultBaseUrl, checks: {} };
const profile = sampleSwissWorkshop;
const answer = (body: unknown): HttpResponse => ({
  status: 200,
  body: JSON.stringify({ choices: [{ message: { content: typeof body === "string" ? body : JSON.stringify(body) } }] }),
});
function scripted(...answers: HttpResponse[]) {
  const calls: HttpRequest[] = [];
  const transport = async (req: HttpRequest) => {
    calls.push(req);
    const next = answers[calls.length - 1];
    if (!next) throw new Error("no more answers");
    return next;
  };
  const user = (i: number) => JSON.parse(calls[i]!.body!).messages.at(-1).content as Array<{ type: string; text?: string }>;
  const system = (i: number) => JSON.parse(calls[i]!.body!).messages[0].content as string;
  return { calls, transport, user, system };
}

const design: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{ id: "c1", width: 1800, height: 900, depth: 450, columns: [
    { sections: [{ kind: "door", door: "left", shelves: 1 }] },
    { sections: [{ kind: "drawers", drawers: 3 }] },
    { sections: [{ kind: "door", door: "right", shelves: 1 }] },
  ] }],
};
const job = {
  kind: "quote", title: "Oak sideboard", customer: "Muller AG", date: "14.03.2025", currency: "chf",
  priceNet: "3'150.00", priceGross: 3405.15, cost: null, dimensions: { width: 1800, height: 900, depth: 450 }, tags: ["Sideboard", "oak", "sideboard"],
  notes: ["VAT 8.1 %"], uncertain: ["priceNet", "design.cabinets[0].depth", "design.cabinets.0.nothing", "unknownField"],
};

describe("lenient values", () => {
  it("reads amounts written in several styles", () => {
    expect(parseAmount("3'150.00")).toBe(3150);
    expect(parseAmount("CHF 1’234.–")).toBe(1234);
    expect(parseAmount("1.234,50")).toBe(1234.5);
    expect(parseAmount("1 234,5 €")).toBe(1234.5);
    expect(parseAmount("1,234")).toBe(1234);
    expect(parseAmount(12.5)).toBe(12.5);
    expect(parseAmount("n/a")).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });

  it("reads dates as YYYY-MM-DD", () => {
    expect(parseDate("2025-03-14")).toBe("2025-03-14");
    expect(parseDate("14.03.2025")).toBe("2025-03-14");
    expect(parseDate("4/3/2025")).toBe("2025-03-04");
    expect(parseDate("March 2025")).toBeNull();
    expect(parseDate("2025-13-01")).toBeNull();
  });
});

describe("job extraction", () => {
  it("accepts a valid answer: metadata cleaned, design validated, guesses split", async () => {
    const t = scripted(answer({ ...job, design }));
    const r = await runJobExtraction({ transport: t.transport, provider, model: "gemma3:12b", text: "Offerte 2025-114 …", fileNames: ["offerte.pdf"], profile });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.attempts).toHaveLength(1);
    expect(r.job).toEqual({
      kind: "quote", title: "Oak sideboard", customer: "Muller AG", date: "2025-03-14", currency: "CHF",
      priceNet: 3150, priceGross: 3405.15, cost: null, dimensions: { width: 1800, height: 900, depth: 450 }, tags: ["sideboard", "oak"],
    });
    expect(r.design?.cabinets[0]!.columns).toHaveLength(3);
    expect(r.designProblems).toEqual([]);
    expect(r.uncertainFields).toEqual(["priceNet"]);
    expect(r.uncertainDesign).toEqual(["cabinets.0.depth"]);
    expect(r.notes).toEqual(["VAT 8.1 %"]);
    // Text route: no image, JSON format, the design schema and the boards in the prompt, the text in the user turn.
    const body = JSON.parse(t.calls[0]!.body!);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(t.system(0)).toContain("BOTTOM TO TOP");
    expect(t.system(0)).toContain("W1000-19");
    expect(t.user(0)).toHaveLength(1);
    expect(t.user(0)[0]!.text).toContain("Offerte 2025-114");
  });

  it("sends an image first when there is one", async () => {
    const image = { type: "image" as const, mediaType: "image/png" as const, base64: "AAAA" };
    const t = scripted(answer({ ...job, design: null }));
    const r = await runJobExtraction({ transport: t.transport, provider, model: "m", images: [image, image], fileNames: ["scan.png"], profile });
    expect(r.status).toBe("ok");
    expect(t.user(0).map((c) => c.type)).toEqual(["image_url", "text"]);
    expect(t.user(0)[1]!.text).toContain("no text layer");
  });

  it("repairs a design the engine rejects and keeps the second answer", async () => {
    const overflow = structuredClone(design) as { cabinets: Array<{ columns: Array<{ width?: number }> }> };
    overflow.cabinets[0]!.columns[0]!.width = 1800;
    const t = scripted(answer({ ...job, design: overflow }), answer({ ...job, title: "Oak sideboard, fixed", design }));
    const r = await runJobExtraction({ transport: t.transport, provider, model: "m", text: "…", fileNames: ["a.pdf"], profile });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.attempts).toHaveLength(2);
    expect(r.attempts[0]!.problems[0]).toMatchObject({ code: "dimensions_overflow", path: "design.cabinets.0.columns" });
    expect(r.job.title).toBe("Oak sideboard, fixed");
    expect(r.design).not.toBeNull();
    const repair = t.user(1).map((c) => c.text).join("");
    expect(repair).toContain("design.cabinets.0.columns · dimensions_overflow");
    expect(repair).toContain("Text of the documents");
  });

  it("repairs an answer that is not JSON", async () => {
    const t = scripted(answer("Sorry, here is the job: Oak sideboard."), answer({ ...job, design: null }));
    const r = await runJobExtraction({ transport: t.transport, provider, model: "m", text: "…", fileNames: ["a.pdf"], profile });
    expect(r.status).toBe("ok");
    expect(r.attempts[0]!.problems[0]!.code).toBe("not_json");
  });

  it("keeps the metadata and drops a design that is never valid", async () => {
    const broken = { schemaVersion: 1, cabinets: [{ id: "c1", width: 800, height: 700, depth: 400, columns: [{ sections: [{ kind: "door" }] }] }] };
    const t = scripted(answer({ ...job, design: broken }), answer({ ...job, design: broken }), answer({ ...job, design: broken }));
    const r = await runJobExtraction({ transport: t.transport, provider, model: "m", text: "…", fileNames: ["a.pdf"], profile });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.attempts).toHaveLength(3);
    expect(r.design).toBeNull();
    expect(r.job.priceNet).toBe(3150);
    expect(r.designProblems).toEqual([expect.objectContaining({ path: "design.cabinets.0.columns.0.sections.0.door", code: "door_required" })]);
    expect(r.uncertainDesign).toEqual([]);
  });

  it("is invalid when no answer is ever a JSON object", async () => {
    const t = scripted(answer("no"), answer("[1,2]"), answer("still no"));
    const r = await runJobExtraction({ transport: t.transport, provider, model: "m", text: "…", fileNames: ["a.pdf"], profile });
    expect(r).toMatchObject({ status: "invalid", problems: [{ code: "not_json" }] });
  });

  it("stops on a provider error", async () => {
    const t = scripted({ status: 500, body: "{\"error\":\"boom\"}" });
    const r = await runJobExtraction({ transport: t.transport, provider, model: "m", text: "…", fileNames: ["a.pdf"], profile });
    expect(r).toMatchObject({ status: "provider_error", error: "HTTP 500: boom" });
  });

  it("cuts long text", () => {
    const text = jobUserText(["a.pdf"], "x".repeat(MAX_TEXT + 50));
    expect(text).toContain("[…cut]");
    expect(text.length).toBeLessThan(MAX_TEXT + 200);
  });
});

describe("price list extraction", () => {
  it("keeps priced lines, normalises units and drops lines without a price", async () => {
    const t = scripted(answer({
      supplier: "Holz AG", currency: "chf",
      items: [
        { ref: "W1000 ST9", name: "Premium white 19", category: "board", thickness: "19", price: "14.10", unit: "m²" },
        { ref: null, name: "ABS 1 mm W1000", category: "edge_band", thickness: 1, price: 0.6, unit: "m" },
        { ref: "HG-110", name: "Hinge", category: "hardware", price: "on request", unit: "piece" },
        { name: "Shelf pins", category: "hardware", price: 9, unit: "pack", packSize: 100 },
      ],
    }));
    const r = await runPriceListExtraction({ transport: t.transport, provider, model: "m", text: "Holz AG Preisliste…", fileName: "preise.csv", profile });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.supplier).toBe("Holz AG");
    expect(r.currency).toBe("CHF");
    expect(r.items).toEqual([
      { ref: "W1000 ST9", name: "Premium white 19", category: "board", thickness: 19, price: 14.1, unit: "m2", packSize: null },
      { ref: null, name: "ABS 1 mm W1000", category: "edge_band", thickness: 1, price: 0.6, unit: "m", packSize: null },
      { ref: null, name: "Shelf pins", category: "hardware", thickness: null, price: 9, unit: "pack", packSize: 100 },
    ]);
    expect(t.system(0)).toContain("board \"W1000-19\"");
  });

  it("repairs an answer without an item list, then fails after the last attempt", async () => {
    const t = scripted(answer({ supplier: "x" }), answer({ items: [{ name: "x", price: "—" }] }), answer({ items: "none" }));
    const r = await runPriceListExtraction({ transport: t.transport, provider, model: "m", text: "…", fileName: "p.pdf", profile, maxRepairs: 2 });
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") return;
    expect(r.attempts.map((a) => a.problems[0]?.code)).toEqual(["invalid_type", "no_prices", "invalid_type"]);
  });

  it("item parsing", () => {
    expect(priceItem({ name: "x", price: 0 })).toBeNull();
    expect(priceItem({ ref: "R1", price: 2, unit: "Stk" })).toMatchObject({ name: "R1", unit: "piece", category: "other" });
  });
});

describe("intake examples", () => {
  const examples = [
    { description: "Oak sideboard, 3 columns, 2 doors and 3 drawers", design },
    { description: "White wardrobe", design: { ...design, cabinets: [{ ...design.cabinets[0]!, height: 2200 }] } },
    { description: "Third, never used", design },
  ];

  it("adds at most two examples before the answer format", () => {
    const prompt = intakeSystemPrompt(profile, examples);
    expect(prompt).toContain(EXAMPLES_HEADING);
    expect(prompt).toContain("Example 1: Oak sideboard, 3 columns, 2 doors and 3 drawers");
    expect(prompt).toContain("Example 2: White wardrobe");
    expect(prompt).not.toContain("Third, never used");
    expect(prompt.indexOf(EXAMPLES_HEADING)).toBeLessThan(prompt.indexOf("Answer with ONE JSON object"));
    expect(prompt).toContain(JSON.stringify(design));
  });

  it("shows version 2 examples in the version 1 shape and leaves out those it cannot describe", () => {
    const glass = templateDesign("sideboard");
    const prompt = intakeSystemPrompt(profile, [
      { description: "Migrated", design: migrateDesign(design) },
      { description: "Glass doors", design: glass },
      { description: "Bookcase", design: templateDesign("bookcase") },
    ]);
    expect(prompt).toContain("Example 1: Migrated");
    expect(prompt).toContain('{"schemaVersion":1,"cabinets":[{"id":"c1","width":1800');
    expect(prompt).toContain("Example 2: Bookcase");
    expect(prompt).not.toContain("Glass doors");
  });

  it("no examples: no heading", () => {
    expect(intakeSystemPrompt(profile)).not.toContain(EXAMPLES_HEADING);
    expect(intakeSystemPrompt(profile, [])).toBe(intakeSystemPrompt(profile));
  });

  it("runIntake sends the examples in the system prompt", async () => {
    const t = scripted(answer({ design, notes: [], uncertain: [] }));
    const image = { type: "image" as const, mediaType: "image/png" as const, base64: "AAAA" };
    const r = await runIntake({ transport: t.transport, provider, model: "m", image, profile, examples });
    expect(r.status).toBe("ok");
    expect(t.system(0)).toContain("Example 2: White wardrobe");
  });
});
