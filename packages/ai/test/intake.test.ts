import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { designV1JsonSchema, parseProfile, sampleSwissWorkshop, STANDARD_BOARDS, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import {
  DESIGN_DESCRIPTION, extractAnswer, intakeSystemPrompt, KINDS, normalisePath, runIntake,
  type HttpRequest, type HttpResponse, type IntakeProgress, type ProviderConfig,
} from "../src/index.ts";
import { boardsText } from "../src/intake.ts";

const provider: ProviderConfig = { id: "p-ollama", kind: "ollama", name: "Ollama", baseUrl: KINDS.ollama.defaultBaseUrl, checks: {} };
const image = { type: "image" as const, mediaType: "image/png" as const, base64: "AAAA" };
const profile = sampleSwissWorkshop;

const valid: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{
    id: "c1", name: "Sideboard", width: 1200, height: 800, depth: 450,
    columns: [
      { sections: [{ kind: "door", door: "left", shelves: 1 }] },
      { sections: [{ kind: "drawers", drawers: 3 }] },
    ],
  }],
};

const answer = (body: unknown): HttpResponse => ({
  status: 200,
  body: JSON.stringify({ choices: [{ message: { content: typeof body === "string" ? body : JSON.stringify(body) } }] }),
});

/** Fake transport answering in turn with the given answers; records the requests. */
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
  return { calls, transport, userText };
}

const run = (transport: (r: HttpRequest) => Promise<HttpResponse>, extra: Partial<Parameters<typeof runIntake>[0]> = {}) =>
  runIntake({ transport, provider, model: "gemma3:12b", image, profile, ...extra });

describe("intake pipeline", () => {
  it("accepts a valid first answer with notes and uncertain paths", async () => {
    const t = scripted(answer({ design: valid, notes: ["Depth not drawn."], uncertain: ["cabinets[0].depth", "cabinets.0.columns.1.sections.0.drawers", "cabinets.0.nothing"] }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.attempts).toHaveLength(1);
    expect(r.design.cabinets[0]!.width).toBe(1200);
    expect(r.notes).toEqual(["Depth not drawn."]);
    // Normalised, only paths that exist in the answer, and carried over to the migrated (version 2) design.
    expect(r.design.schemaVersion).toBe(2);
    expect(r.uncertain).toEqual(["cabinets.0.depth", "cabinets.0.columns.1.root.elements.0.count"]);
    // One request: image first, JSON format, the schema in the system prompt.
    const body = JSON.parse(t.calls[0]!.body!);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.temperature).toBe(0);
    expect(body.messages[0].content).toContain("BOTTOM TO TOP");
    expect(body.messages.at(-1).content[0].type).toBe("image_url");
  });

  it("sends the person's instructions with every attempt, and changes nothing without any", async () => {
    const said = "Façades chêne, 2 tiroirs à gauche";
    const t = scripted(answer("no"), answer({ design: valid }));
    const r = await run(t.transport, { instructions: `  ${said}\n` });
    expect(r.status).toBe("ok");
    expect(t.userText(0)).toContain(said);
    expect(t.userText(1)).toContain("not a JSON object");
    expect(t.userText(1)).toContain(said);
    const plain = scripted(answer({ design: valid }));
    const blank = scripted(answer({ design: valid }));
    await run(plain.transport);
    await run(blank.transport, { instructions: "  " });
    expect(blank.calls[0]!.body).toBe(plain.calls[0]!.body);
    expect(plain.userText(0)).not.toContain("Instructions from the person");
  });

  it("keeps each cabinet's box in the drawing, dropping malformed ones and unknown ids", async () => {
    const id = (valid as { cabinets: Array<{ id: string }> }).cabinets[0]!.id;
    const t = scripted(answer({ design: valid, notes: [], uncertain: [], boxes: { [id]: [100, 200, 600, 950], ghost: [0, 0, 10, 10], bad: [500, 0, 100, 10] } }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.boxes).toEqual({ [id]: [100, 200, 600, 950] });
    expect(JSON.parse(t.calls[0]!.body!).messages[0].content).toContain('"boxes"');
  });

  it("makes one fascia board of a band given on each cabinet of a run, and drops guesses on the merged ones", async () => {
    const one = structuredClone((valid as { cabinets: Array<Record<string, unknown>> }).cabinets[0]!);
    const two = { ...structuredClone(one), id: "c2" };
    const design = { ...(valid as object), cabinets: [{ ...one, fascia: { height: 100 } }, { ...two, fascia: { height: 100 } }] };
    const r = await run(scripted(answer({ design, notes: [], uncertain: ["cabinets.1.fascia.height", "cabinets.0.fascia.height"] })).transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    // One fascia, a piece of the unit over both cabinets; the guess on the merged one goes with it.
    expect(r.design.trims).toEqual([{ id: "c1-fascia", kind: "fascia", from: "c1", to: "c2", height: 100 }]);
    expect(r.design.cabinets.every((c) => !("fascia" in c))).toBe(true);
    expect(r.uncertain).toEqual(["trims.0.height"]);
  });

  it("drops fillers of 0 mm instead of rejecting the answer", async () => {
    const one = structuredClone((valid as { cabinets: Array<Record<string, unknown>> }).cabinets[0]!);
    const design = { ...(valid as object), cabinets: [{ ...one, fillers: { left: 0, right: 50 } }] };
    const t = scripted(answer({ design, notes: [], uncertain: [] }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.attempts).toHaveLength(1);
    expect(r.design.trims).toEqual([{ id: "c1-fillerR", kind: "filler", cabinet: "c1", side: "right", width: 50 }]);
  });

  it("reads no boxes from an answer without them", async () => {
    const r = await run(scripted(answer({ design: valid, notes: [], uncertain: [] })).transport);
    expect(r.status === "ok" && r.boxes).toBeUndefined();
  });

  it("sends the engine's issues back and accepts the repaired answer", async () => {
    const broken = structuredClone(valid) as { cabinets: Array<{ columns: Array<{ sections: Array<Record<string, unknown>> }> }> };
    delete broken.cabinets[0]!.columns[0]!.sections[0]!.door;
    const progress: IntakeProgress[] = [];
    const t = scripted(answer({ design: broken, notes: [], uncertain: [] }), answer({ design: valid, notes: ["Fixed."], uncertain: [] }));
    const r = await run(t.transport, { onProgress: (p) => progress.push(p) });
    expect(r.status).toBe("ok");
    expect(r.attempts).toHaveLength(2);
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.columns.0.sections.0.door", code: "door_required" })]);
    const repair = t.userText(1);
    expect(repair).toContain("cabinets.0.columns.0.sections.0.door · door_required");
    expect(repair).toContain("Your previous answer");
    // The image is sent again with the repair.
    expect(JSON.parse(t.calls[1]!.body!).messages.at(-1).content[0].type).toBe("image_url");
    expect(progress.map((p) => [p.attempt, p.maxAttempts, p.correcting.length])).toEqual([[1, 3, 0], [2, 3, 1]]);
  });

  it("fails as invalid after the last attempt, with the remaining issues", async () => {
    const bad = { ...valid, cabinets: [{ ...valid.cabinets[0]!, columns: [{ width: -10, sections: [{ kind: "open" }] }] }] };
    const t = scripted(answer({ design: bad }), answer({ design: bad }), answer({ design: bad }));
    const r = await run(t.transport);
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") return;
    expect(t.calls).toHaveLength(3);
    expect(r.attempts).toHaveLength(3);
    expect(r.problems).toEqual([expect.objectContaining({ path: "cabinets.0.columns.0.width", code: "too_small" })]);
  });

  it("honours maxRepairs", async () => {
    const t = scripted(answer("no"), answer("no"));
    const r = await run(t.transport, { maxRepairs: 0 });
    expect(r.status).toBe("invalid");
    expect(t.calls).toHaveLength(1);
  });

  it("repairs an answer that is not JSON", async () => {
    const t = scripted(answer("I see a cabinet with two doors."), answer({ design: valid, notes: [], uncertain: [] }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ code: "not_json" })]);
    expect(r.attempts[0]!.text).toBe("I see a cabinet with two doors.");
    expect(t.userText(1)).toContain("not a JSON object");
  });

  it("ignores extra fields such as a price", async () => {
    const withPrice = { ...valid, price: 999, cabinets: [{ ...valid.cabinets[0]!, price: 999, parts: [{ name: "side" }] }] };
    const t = scripted(answer({ design: withPrice, price: 4321, parts: [], notes: "One note.", uncertain: [] }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(JSON.stringify(r.design)).not.toMatch(/price|parts/);
    expect(r).not.toHaveProperty("price");
    expect(r.notes).toEqual(["One note."]);
  });

  it("accepts a bare design and fills in the schema version", async () => {
    const { schemaVersion: _, ...bare } = valid;
    const t = scripted(answer(bare));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
  });

  it("repairs given sizes that overflow the cabinet", async () => {
    const wide = { ...valid, cabinets: [{ ...valid.cabinets[0]!, columns: [{ width: 900, sections: [{ kind: "open" }] }, { width: 900, sections: [{ kind: "open" }] }] }] };
    const t = scripted(answer({ design: wide }), answer({ design: valid }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.columns", code: "dimensions_overflow" })]);
  });

  it("reads a lower, shallower column and carries its guessed height over", async () => {
    const stepped = { ...valid, cabinets: [{ ...valid.cabinets[0]!, columns: [valid.cabinets[0]!.columns[0]!, { ...valid.cabinets[0]!.columns[1]!, height: 600, depth: 350 }] }] };
    const t = scripted(answer({ design: stepped, uncertain: ["cabinets.0.columns.1.height"] }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets[0]!.columns[1]).toMatchObject({ height: 600, depth: 350 });
    expect(r.uncertain).toEqual(["cabinets.0.columns.1.height"]);
  });

  it("repairs a column taller than its cabinet, with a hint", async () => {
    const tall = { ...valid, cabinets: [{ ...valid.cabinets[0]!, columns: [valid.cabinets[0]!.columns[0]!, { ...valid.cabinets[0]!.columns[1]!, height: 950 }] }] };
    const t = scripted(answer({ design: tall }), answer({ design: valid }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.columns.1.height", code: "column_exceeds_cabinet" })]);
    expect(t.userText(1)).toContain("OUTSIDE size and at most the cabinet's");
  });

  it("reads a sloped top, and repairs a low side as high as the cabinet, with a hint", async () => {
    const sloped = { ...valid, cabinets: [{ ...valid.cabinets[0]!, slope: { low: "left", height: 600 } }] };
    const flat = { ...valid, cabinets: [{ ...valid.cabinets[0]!, slope: { low: "left", height: valid.cabinets[0]!.height } }] };
    const t = scripted(answer({ design: flat }), answer({ design: sloped }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets[0]!.top).toEqual({ kind: "board", slope: { low: "left", height: 600 } });
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.slope.height", code: "sloped_top_height" })]);
    expect(t.userText(1)).toContain("OUTSIDE height at the LOWER side");
  });

  it("reads rounded corners, on a plinth too, and repairs top corners under an overhang, with a hint", async () => {
    const round = { ...valid, cabinets: [{ ...valid.cabinets[0]!, base: { kind: "plinth", height: 100 }, corners: { bottomLeft: { radius: 80 }, topLeft: { radius: 120, method: "kerf" } } }] };
    const overhang = { ...valid, cabinets: [{ ...valid.cabinets[0]!, overhang: { front: 20 }, corners: { bottomLeft: { radius: 80 }, topLeft: { radius: 120, method: "kerf" } } }] };
    const t = scripted(answer({ design: overhang }), answer({ design: round }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets[0]!.corners).toEqual({ bottomLeft: { radius: 80 }, topLeft: { radius: 120, method: "kerf" } });
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.corners.topLeft", code: "corner_unsupported" })]);
    expect(t.userText(1)).toContain("need the top between the sides");
  });

  it("reads corners round in the top and side views, and repairs two that meet, with a hint", async () => {
    const [cab] = valid.cabinets;
    const round = { ...valid, cabinets: [{ ...cab!, verticalCorners: { frontLeft: { radius: 80, method: "bent" } } }] };
    const meet = { ...valid, cabinets: [{ ...cab!, verticalCorners: { frontLeft: { radius: 80, method: "bent" } }, sideCorners: { topFront: { radius: 60 } } }] };
    const t = scripted(answer({ design: meet }), answer({ design: round }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.design.cabinets[0]!.planCorners).toEqual({ frontLeft: { radius: 80, method: "bent" } });
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.sideCorners.topFront", code: "corner_unsupported" })]);
    expect(t.userText(1)).toContain("meet at the same corner");
  });

  it("asks again for a board that is not in the profile", async () => {
    const unknown = { ...valid, cabinets: [{ ...valid.cabinets[0]!, frontBoardId: "U999" }] };
    const t = scripted(answer({ design: unknown }), answer({ design: valid }));
    const r = await run(t.transport);
    expect(r.status).toBe("ok");
    expect(r.attempts[0]!.problems).toEqual([expect.objectContaining({ path: "cabinets.0.frontBoardId", code: "unknown_board" })]);
  });

  it("stops at once on a provider error", async () => {
    const t = scripted({ status: 500, body: JSON.stringify({ error: "model crashed" }) });
    const r = await run(t.transport);
    expect(r).toMatchObject({ status: "provider_error", error: "HTTP 500: model crashed" });
    expect(t.calls).toHaveLength(1);
  });

  it("stops when cancelled and ignores the late answer", async () => {
    const controller = new AbortController();
    let release!: (r: HttpResponse) => void;
    const t = scripted(() => new Promise<HttpResponse>((res) => { release = res; }));
    const pending = run(t.transport, { signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    const r = await pending;
    release(answer({ design: valid }));
    expect(r.status).toBe("cancelled");
  });
});

describe("prompt and schema", () => {
  it("the design schema matches the snapshot the prompt was written for", () => {
    // If this fails, the design schema changed: update DESIGN_DESCRIPTION in src/intake.ts, then the snapshot.
    const snapshot = JSON.parse(readFileSync(new URL("./design-schema.json", import.meta.url), "utf8"));
    expect(designV1JsonSchema()).toEqual(snapshot);
  });

  it("the prompt names every property of the schema", () => {
    const names = new Set<string>();
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const n = node as Record<string, unknown>;
      if (n.properties && typeof n.properties === "object") for (const k of Object.keys(n.properties)) names.add(k);
      for (const v of Object.values(n)) walk(v);
    };
    walk(designV1JsonSchema());
    expect(names.size).toBeGreaterThan(10);
    for (const name of names) expect(DESIGN_DESCRIPTION, name).toContain(`"${name}"`);
  });

  it("lists the profile's boards and the answer format", () => {
    const system = intakeSystemPrompt(profile);
    expect(system).toContain('"H1145-19"');
    expect(system).toContain('"uncertain"');
    expect(system).toContain("millimetres");
    expect(system).toContain("LOWER than the cabinet");
    expect(system).toContain("SHALLOWER than the cabinet");
  });

  it("normalises paths", () => {
    expect(normalisePath("cabinets[0].columns[1].width")).toBe("cabinets.0.columns.1.width");
    expect(normalisePath("design.cabinets.0.depth")).toBe("cabinets.0.depth");
    expect(normalisePath("$.cabinets[0].depth")).toBe("cabinets.0.depth");
  });

  it("extracts only design, notes and uncertain", () => {
    expect(extractAnswer({ design: { schemaVersion: 1, cabinets: [] }, notes: ["a", 3], uncertain: "cabinets.0.width", price: 1 }))
      .toEqual({ design: { schemaVersion: 1, cabinets: [] }, notes: ["a"], uncertain: ["cabinets.0.width"] });
    expect(extractAnswer("text").design).toBeUndefined();
  });
});

describe("generic panels in the prompt", () => {
  const generic = (id: string) => structuredClone(STANDARD_BOARDS.find((b) => b.id === id)!);
  it("are left out beside the workshop's own decors, unless the settings use them", () => {
    const own = parseProfile(sampleSwissWorkshop);
    const p = { ...own, boards: [...own.boards, generic("MEL-19"), generic("PLY-18")] };
    expect(boardsText(p)).toBe(boardsText(own));
    const used = boardsText({ ...p, construction: { ...p.construction, carcassBoardId: "MEL-19" } });
    expect(used).toContain('"MEL-19"');
    expect(used).not.toContain('"PLY-18"');
  });
  it("are named when there is nothing else", () => {
    expect(boardsText({ ...parseProfile(sampleSwissWorkshop), boards: [generic("PLY-18")] })).toContain('"PLY-18"');
  });
});

describe("furniture requests", () => {
  // The room reading shares the loop (`askModel`): what is sent for furniture must not move with it. When the furniture
  // prompt is changed on purpose, take the new hash.
  it("stay byte for byte the same", async () => {
    const t = scripted(answer("no"), answer({ design: { schemaVersion: 1, cabinets: [] } }), answer({ design: valid }));
    await run(t.transport, { instructions: "oak fronts", locale: "fr", now: () => 0 });
    expect(t.calls).toHaveLength(3);
    expect(createHash("sha256").update(JSON.stringify(t.calls)).digest("hex")).toBe("f0a53ec662d52e280092fcc0817866a6199bad609c67cef3bc0551819cc4f0af");
  });
});
