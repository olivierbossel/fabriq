import { describe, expect, it } from "vitest";
import { readRoom, runRoomIntake, type HttpRequest, type ProviderConfig } from "../src/index.ts";

const provider: ProviderConfig = { id: "p", kind: "ollama", name: "Ollama", baseUrl: "http://ai.test/v1", checks: {} };
const size = { width: 1000, height: 800 };
const types = ["kitchen", "living"];
const wall = { id: "w1", from: [100, 100], to: [900, 100], length: 4200 };
const good = {
  roomType: "kitchen", ceiling: 2450, walls: [wall], openings: [{ kind: "window", wall: "w1", from: [200, 100], to: [400, 100], width: 1200 }],
  furniture: [{ box: [500, 100, 800, 180], wall: "w1", width: 2400, depth: 600 }], dimensions: [{ mm: 900, from: [100, 60], to: [200, 60] }], notes: ["The door is hard to see."],
};

function fake(...answers: unknown[]) {
  const texts: string[] = [];
  const transport = async (req: HttpRequest) => {
    const body = JSON.parse(req.body!);
    texts.push(body.messages.at(-1).content.filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("\n"));
    return { status: 200, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(answers[texts.length - 1]) } }] }) };
  };
  return { texts, run: (extra = {}) => runRoomIntake({ transport, provider, model: "m", image: { type: "image", mediaType: "image/png", base64: "AA" }, ...size, roomTypes: types, ...extra }) };
}

describe("room reading", () => {
  it("takes what is drawn and written, and leaves the rest empty", () => {
    const { reading, problems } = readRoom(good, size, types);
    expect(problems).toEqual([]);
    expect(reading).toMatchObject({ roomType: "kitchen", ceiling: 2450, obstacles: [], slopes: [], notes: good.notes });
    expect(reading!.walls[0]).toMatchObject({ length: 4200, thickness: null, inner: false, cutFrom: false });
    expect(reading!.openings[0]).toMatchObject({ width: 1200, sill: null, hinge: "from", swing: "in" });
  });

  it("names what it cannot use", () => {
    const { reading, problems } = readRoom({
      walls: [wall, { id: "w2", from: [5000, 0], to: [900, 700] }], roomType: "cellar",
      openings: [{ kind: "door", wall: "w9", from: [100, 100], to: [180, 100], width: -3 }], obstacles: [{ kind: "plant", box: [1, 2, 3, 4] }], dimensions: [{ from: [0, 0], to: [10, 0] }],
    }, size, types);
    expect(problems.map((p) => `${p.path} ${p.code}`)).toEqual(["walls.1.from bad_point", "openings.0.wall unknown_wall", "openings.0.width bad_length", "obstacles.0.kind bad_kind", "dimensions.0.mm bad_length"]);
    expect(reading).toMatchObject({ roomType: null, obstacles: [], dimensions: [] });
    expect(reading!.walls).toHaveLength(1);
    expect(reading!.openings[0]).toMatchObject({ wall: null, width: null });
  });

  it("has no reading without a wall around the room", () => {
    expect(readRoom({ walls: [{ ...wall, inner: true }] }, size, types)).toMatchObject({ reading: null, problems: [{ code: "no_wall" }] });
    expect(readRoom("no", size, types).reading).toBeNull();
  });

  it("sends a wrong answer back, then uses the corrected one", async () => {
    const f = fake({ walls: [] }, good);
    const r = await f.run({ instructions: "Ceiling 2450" });
    expect(r.status).toBe("ok");
    expect(f.texts[0]).toContain("1000 × 800 pixels");
    expect(f.texts[0]).toContain("Ceiling 2450");
    expect(f.texts[1]).toContain("walls · no_wall");
  });

  it("keeps what is right in the last answer, and fails without any wall", async () => {
    const partly = { ...good, openings: [{ ...good.openings[0], wall: "w9" }] };
    const r = await fake(partly, partly, partly).run();
    expect(r).toMatchObject({ status: "ok", value: { openings: [{ wall: null }] } });
    expect(r.attempts).toHaveLength(3);
    expect(await fake({}, {}, {}).run()).toMatchObject({ status: "invalid", problems: [{ code: "no_wall" }] });
  });

  it("reads again with the answer before and the correction", async () => {
    const f = fake(good);
    await f.run({ previous: readRoom(good, size, types).reading!, correction: "The window is on the left wall" });
    expect(f.texts[0]).toContain('"length":4200');
    expect(f.texts[0]).toContain("The window is on the left wall");
  });
});
