import { sampleSwissWorkshop, type Design, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { checkText, KINDS, runIntake, type DrawingImage, type HttpRequest, type HttpResponse, type ProviderConfig } from "../src/index.ts";

const provider: ProviderConfig = { id: "p-ollama", kind: "ollama", name: "Ollama", baseUrl: KINDS.ollama.defaultBaseUrl, checks: {} };
const image: DrawingImage = { type: "image", mediaType: "image/png", base64: "DRAWING" };
const drawn: DrawingImage = { type: "image", mediaType: "image/png", base64: "READING" };
const profile = sampleSwissWorkshop;

const unit = (id: string, width: number) => ({ id, width, height: 880, depth: 560, columns: [{ sections: [{ kind: "drawers" as const, drawers: 3 }] }] });
const oneBlock: DesignV1Input = { schemaVersion: 1, cabinets: [{ ...unit("c1", 1800), columns: [unit("x", 0).columns[0]!, unit("y", 0).columns[0]!] }] };
const twoUnits: DesignV1Input = { schemaVersion: 1, cabinets: [unit("c1", 900), unit("c2", 900)] };

const answer = (design: unknown): HttpResponse => ({
  status: 200,
  body: JSON.stringify({ choices: [{ message: { content: typeof design === "string" ? design : JSON.stringify({ units: [], design, notes: [], uncertain: [] }) } }] }),
});

function scripted(...answers: HttpResponse[]) {
  const calls: HttpRequest[] = [];
  const transport = async (req: HttpRequest) => {
    calls.push(req);
    const next = answers[calls.length - 1];
    if (!next) throw new Error("no more answers");
    return next;
  };
  const images = (i: number) => JSON.parse(calls[i]!.body!).messages.at(-1).content.filter((c: { type: string }) => c.type === "image_url").map((c: { image_url: { url: string } }) => c.image_url.url.split(",")[1]);
  return { calls, transport, images };
}

describe("draw-and-compare check", () => {
  it("shows the reading drawn next to the drawing, and keeps the corrected answer", async () => {
    const s = scripted(answer(oneBlock), answer(twoUnits));
    const seen: Design[] = [];
    const r = await runIntake({ transport: s.transport, provider, model: "m", image, profile, drawReading: async (d) => { seen.push(d); return drawn; } });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets).toHaveLength(2);
    expect(r.attempts).toHaveLength(2);
    expect(seen[0]!.cabinets).toHaveLength(1);
    expect(s.images(0)).toEqual(["DRAWING"]);
    expect(s.images(1)).toEqual(["DRAWING", "READING"]);
  });

  it("without a drawer there is no check round", async () => {
    const s = scripted(answer(oneBlock));
    const r = await runIntake({ transport: s.transport, provider, model: "m", image, profile });
    expect(r.status).toBe("ok");
    expect(s.calls).toHaveLength(1);
  });

  it("a failed check keeps the reading it checked", async () => {
    const s = scripted(answer(oneBlock), answer("no"), answer("no"), answer("no"));
    const r = await runIntake({ transport: s.transport, provider, model: "m", image, profile, drawReading: async () => drawn });
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.design.cabinets).toHaveLength(1);
  });

  it("nothing drawn: no check round", async () => {
    const s = scripted(answer(oneBlock));
    const r = await runIntake({ transport: s.transport, provider, model: "m", image, profile, drawReading: async () => null });
    expect(r.status).toBe("ok");
    expect(s.calls).toHaveLength(1);
  });

  it("the check text carries the previous design in version 1", () => {
    const s = scripted(answer(oneBlock));
    void s;
    const text = checkText({ schemaVersion: 2, cabinets: [] } as unknown as Design);
    expect(text).toMatch(/FIRST image is the drawing/);
  });

  it("overlay: asks for the furniture's frame, lays the reading over the drawing there, and keeps the frame", async () => {
    const framed = (design: unknown, frame?: unknown): HttpResponse => ({
      status: 200,
      body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ units: [], design, notes: [], uncertain: [], ...(frame ? { frame } : {}) }) } }] }),
    });
    const s = scripted(framed(oneBlock, [100, 50, 900, 750]), framed(twoUnits));
    const frames: number[][] = [];
    const r = await runIntake({ transport: s.transport, provider, model: "m", image, profile, overlay: { width: 1000, height: 800, draw: async (_d, f) => { frames.push(f); return drawn; } } });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets).toHaveLength(2);
    expect(frames).toEqual([[100, 50, 900, 750]]);
    expect(r.frame).toEqual([100, 50, 900, 750]);
    const text = (i: number) => JSON.stringify(JSON.parse(s.calls[i]!.body!).messages.at(-1).content);
    expect(text(0)).toMatch(/frame.*1000 × 800 px/);
    expect(text(1)).toMatch(/drawn over it in RED/);
    expect(s.images(1)).toEqual(["DRAWING", "READING"]);
  });

  it("overlay without a frame in the answer: no check round", async () => {
    const s = scripted(answer(oneBlock));
    const r = await runIntake({ transport: s.transport, provider, model: "m", image, profile, overlay: { width: 1000, height: 800, draw: async () => drawn } });
    expect(r.status).toBe("ok");
    expect(s.calls).toHaveLength(1);
  });
});
