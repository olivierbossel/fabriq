import { projectOf } from "@timbr/engine";
import { defaultPlacement, defaultScene, sceneSettings } from "@timbr/project-file";
import { describe, expect, it, vi } from "vitest";
import { sampleDesign } from "../sample-project";
import { createBook, forgetProjectHistory, madeOf, profileHistory, projectHistory } from "./history-store";
import { openDesign, openScene } from "./project-history";
import { localProjectStore } from "./projects";
import { sceneChanges, sceneWith, sketchesIn } from "./scene/scene-history";
import { viewOf } from "./step-history";
import { watched } from "./unsaved";

const [a, b, c] = ["A", "B", "C"].map((n) => projectOf(sampleDesign, n)) as [ReturnType<typeof projectOf>, ReturnType<typeof projectOf>, ReturnType<typeof projectOf>];
const copy = <T>(v: T) => JSON.parse(JSON.stringify(v)) as T;

describe("history of a project", () => {
  it("goes on when the project is opened again as it was left, and starts anew when it was changed elsewhere", () => {
    const book = createBook();
    expect(openDesign(book, a)).toBe(a);
    book.record("design", [{ path: ["design"], before: a, after: b }]);
    book.left.set("design", b);
    expect(openDesign(book, copy(b))).toBe(b);
    expect(book.entries()).toHaveLength(1);
    expect(openDesign(book, c)).toBe(c);
    expect(book.entries()).toHaveLength(0);
  });

  it("a drawing read into it is one more change", () => {
    const book = createBook();
    openDesign(book, a);
    book.expected = "drawing";
    openDesign(book, b);
    expect(viewOf(book.entries(), "design").done[0]).toMatchObject({ note: "drawing" });
    expect(book.undo("design").slice(-1)[0]!.value).toBe(a);
    expect(book.expected).toBeUndefined();
  });

  it("a scene changed elsewhere forgets the scene's changes only", () => {
    const book = createBook();
    openScene(book, defaultScene());
    openDesign(book, a);
    book.record("design", [{ path: ["design"], before: a, after: b }]);
    book.record("scene", [{ path: ["decor"], before: true, after: false }]);
    openScene(book, defaultScene());
    expect(book.entries()).toHaveLength(2);
    openScene(book, { ...defaultScene(), decor: false });
    expect(book.entries().map((e) => e.step)).toEqual(["design"]);
  });

  it("is forgotten when the changes are discarded or the project deleted", async () => {
    const m = new Map<string, string>();
    const store = watched(localProjectStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }));
    const p = await store.create({ name: "Kitchen", customer: "", notes: "", design: a });
    const fill = () => projectHistory(p.id).record("design", [{ path: ["design"], before: a, after: b }]);
    fill();
    await store.save(p.id);
    expect(projectHistory(p.id).entries()).toHaveLength(1);
    await store.update(p.id, { design: b });
    await store.discard(p.id);
    expect(projectHistory(p.id).entries()).toHaveLength(0);
    fill();
    await store.remove(p.id);
    expect(projectHistory(p.id).entries()).toHaveLength(0);
    forgetProjectHistory("none"); // nothing to forget
  });

  it("a message undoes its own change, and goes once that is no longer possible", () => {
    const book = createBook();
    const id = book.record("scene", [{ path: ["decor"], before: true, after: false }])!;
    const undo = vi.fn(), gone = vi.fn();
    const made = madeOf(book, id, undo);
    made.onGone(gone);
    book.record("scene", [{ path: ["room", "door"], before: true, after: false }]);
    expect(gone).not.toHaveBeenCalled();
    made.undo();
    expect(undo).toHaveBeenCalledOnce();
    book.record("render", [{ path: ["decor"], before: false, after: true }]);
    expect(gone).toHaveBeenCalledOnce();
    made.undo();
    expect(undo).toHaveBeenCalledOnce();
  });

  it("the profile's is that of the profile in use", () => {
    const one = profileHistory(1);
    expect(profileHistory(1)).toBe(one);
    expect(profileHistory(2)).not.toBe(one);
  });
});

describe("history of the scene", () => {
  const base = sceneSettings(defaultScene());
  it("a unit never placed before goes back to no placement", () => {
    const book = createBook();
    const placed = { ...base, placements: { A: { ...defaultPlacement(), x: 500, y: 0 } } };
    const changes = sceneChanges(book, base, placed);
    expect(changes.map((x) => x.path.slice(0, 2).join("/"))).toEqual(expect.arrayContaining(["placements/A"]));
    expect(sceneWith(book, placed, changes.map((x) => ({ path: x.path, value: x.before })))).toEqual(base);
  });
  it("keeps the sketches a plan of the history was read from", () => {
    const book = createBook();
    book.record("scene", [{ path: ["room", "plan"], before: { sourceSha: "old" }, after: { sourceSha: "new" } }]);
    expect([...sketchesIn(book, base)].sort()).toEqual(["new", "old"]);
  });
});

