import { migrateDesign, sampleSwissWorkshop, setTurned, withValueAtPath, type Design, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { KINDS, reworkText, runRework, type HttpRequest, type HttpResponse, type ProviderConfig, type ReworkOptions } from "../src/index.ts";

const provider: ProviderConfig = { id: "p-ollama", kind: "ollama", name: "Ollama", baseUrl: KINDS.ollama.defaultBaseUrl, checks: {} };
const image = { type: "image" as const, mediaType: "image/png" as const, base64: "AAAA" };
const profile = sampleSwissWorkshop;

const v1: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{
    id: "c1", name: "Sideboard", width: 1200, height: 800, depth: 450,
    columns: [
      { sections: [{ kind: "door", door: "left", shelves: 1 }] },
      { sections: [{ kind: "drawers", drawers: 3 }] },
    ],
  }],
};
const current: Design = migrateDesign(v1);
const fourDrawers: DesignV1Input = { ...v1, cabinets: [{ ...v1.cabinets[0]!, columns: [v1.cabinets[0]!.columns[0]!, { sections: [{ kind: "drawers", drawers: 4 }] }] }] };

const answer = (body: unknown): HttpResponse => ({
  status: 200,
  body: JSON.stringify({ choices: [{ message: { content: typeof body === "string" ? body : JSON.stringify(body) } }] }),
});

function scripted(...answers: Array<HttpResponse | (() => Promise<HttpResponse>)>) {
  const calls: HttpRequest[] = [];
  const transport = async (req: HttpRequest) => {
    calls.push(req);
    const next = answers[calls.length - 1];
    if (!next) throw new Error("no more answers");
    return typeof next === "function" ? next() : next;
  };
  const userText = (i: number) => {
    const body = JSON.parse(calls[i]!.body!);
    return body.messages.at(-1).content.filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("\n");
  };
  const hasImage = (i: number) => JSON.parse(calls[i]!.body!).messages.at(-1).content.some((c: { type: string }) => c.type === "image_url");
  return { calls, transport, userText, hasImage };
}

const run = (transport: (r: HttpRequest) => Promise<HttpResponse>, extra: Partial<ReworkOptions> = {}) =>
  runRework({ transport, provider, model: "gemma3:12b", image, profile, current, feedback: "the right column has 4 drawers", ...extra });

describe("rework", () => {
  it("sends the drawing, the design in version 1, the feedback, pointed parts and kept values", async () => {
    const t = scripted(answer({ design: fourDrawers, notes: ["Counted 4 drawers."] }));
    const r = await run(t.transport, {
      pointed: [{ path: "cabinets.0.columns.1", label: "column 2 of Sideboard · 3 drawers" }],
      keep: [{ path: "cabinets.0.depth", value: 450 }],
      earlier: ["a", "b", "c", "the door hinges on the left"],
    });
    expect(r.status).toBe("ok");
    const text = t.userText(0);
    expect(t.hasImage(0)).toBe(true);
    expect(text).toContain(JSON.stringify(v1).slice(0, 40));
    expect(text).toContain("the right column has 4 drawers");
    expect(text).toContain("- cabinets.0.columns.1: column 2 of Sideboard · 3 drawers");
    expect(text).toContain("- cabinets.0.depth = 450");
    expect(text).toContain("the door hinges on the left");
    expect(text).not.toContain("- a\n");
    if (r.status !== "ok") return;
    expect(r.design.cabinets[0]!.columns[1]!.root.elements?.[0]).toMatchObject({ type: "drawers", count: 4 });
    expect(r.conflicts).toEqual([]);
  });

  it("still carries the first reading's instructions after many rounds", async () => {
    const t = scripted(answer({ design: fourDrawers }));
    await run(t.transport, { instructions: "oak fronts", earlier: ["a", "b", "c", "d"] });
    expect(t.userText(0)).toContain("oak fronts");
  });

  it("keeps the turned grains without telling the model about them", async () => {
    const turned = setTurned(current, [{ source: "c1/sideL", role: "side" }], true);
    const cab = turned.cabinets[0]!;
    expect(cab.turned).toHaveLength(1);
    const t = scripted(answer({ design: fourDrawers }));
    const r = await run(t.transport, { current: turned, keep: [{ path: "cabinets.0.turned.0.source", value: "sideL" }] });
    expect(t.userText(0)).not.toContain("turned");
    expect(r.status === "ok" && r.design.cabinets[0]!.turned).toEqual(cab.turned);
    expect(r.status === "ok" && r.conflicts).toEqual([]);
  });

  it("names kept values in version 1 terms", () => {
    const text = reworkText(current, "x", [], [{ path: "cabinets.0.columns.0.root.front.kind", value: "hinged_left" }]);
    expect(text).toContain('- cabinets.0.columns.0.sections.0.door = "left"');
  });

  it("writes a kept value back and reports it", async () => {
    const t = scripted(answer({ design: { ...fourDrawers, cabinets: [{ ...fourDrawers.cabinets[0]!, depth: 600 }] } }));
    const r = await run(t.transport, { keep: [{ path: "cabinets.0.depth", value: 450 }] });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets[0]!.depth).toBe(450);
    expect(r.conflicts).toEqual([{ path: "cabinets.0.depth", value: 450, proposed: 600, kept: true }]);
  });

  it("reports a kept value whose element is gone", async () => {
    const one: DesignV1Input = { ...v1, cabinets: [{ ...v1.cabinets[0]!, columns: [v1.cabinets[0]!.columns[0]!] }] };
    const t = scripted(answer({ design: one }));
    const r = await run(t.transport, { keep: [{ path: "cabinets.0.columns.1.width", value: 500 }] });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.conflicts).toEqual([{ path: "cabinets.0.columns.1.width", value: 500, proposed: undefined, kept: false }]);
  });

  it("repairs an answer that is not JSON", async () => {
    const t = scripted(answer("Sure, here it is."), answer({ design: fourDrawers }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    expect(r.attempts).toHaveLength(2);
    expect(t.userText(1)).toContain("not a JSON object");
  });

  it("sends a design version 1 cannot describe in version 2, and accepts a version 2 answer", async () => {
    const v2only = withValueAtPath(current, "cabinets.0.columns.0.root.front.glass", true)!;
    const t = scripted(answer({ design: v2only }));
    const r = await run(t.transport, { current: v2only });
    expect(t.userText(0)).toContain('"schemaVersion":2');
    expect(r.status).toBe("ok");
  });

  it("stops when cancelled", async () => {
    const controller = new AbortController();
    let release!: (r: HttpResponse) => void;
    const t = scripted(() => new Promise<HttpResponse>((res) => { release = res; }));
    const pending = run(t.transport, { signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    const r = await pending;
    release(answer({ design: fourDrawers }));
    expect(r.status).toBe("cancelled");
  });
});
