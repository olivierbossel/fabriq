import { migrateDesign, withValueAtPath, type DesignInput, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { parseRecord, recordBytes, sessionFromRecord, toRecord, editedSince, RECORD_SCHEMA } from "./record";
import {
  canSend, compareBase, conversionReducer as reduce, currentVersion, earlierFeedback, firstInstructions, initialConversion, type ConversionAction, type ConversionState,
} from "./session";

const v1: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [{
    id: "c1", name: "Sideboard", width: 1200, height: 800, depth: 450,
    columns: [{ sections: [{ kind: "door", door: "left", shelves: 1 }] }, { sections: [{ kind: "drawers", drawers: 3 }] }],
  }],
};
const d1: DesignInput = migrateDesign(v1);
const DRAWERS = "cabinets.0.columns.1.root.elements.0.count";
const set = (d: DesignInput, path: string, value: unknown) => withValueAtPath(d, path, value)!;

const run = (s: ConversionState, ...actions: ConversionAction[]) => actions.reduce(reduce, s);
const read = (design: DesignInput, extra: Partial<Extract<ConversionAction, { type: "read" }>> = {}): ConversionAction =>
  ({ type: "read", design, notes: [], uncertain: [], at: 1, ...extra });

/** A session with version 1 read. */
const first = () => run(initialConversion, { type: "reading", started: 0, rework: false }, read(d1, { uncertain: ["cabinets.0.depth", DRAWERS], model: "m" }));

describe("conversion session", () => {
  it("the first reading is version 1", () => {
    const s = first();
    expect(s.current).toBe(1);
    expect(currentVersion(s)).toMatchObject({ n: 1, by: "ai", basedOn: null, model: "m", locked: [] });
    expect(s.stage.kind).toBe("idle");
  });

  it("keeps the instructions of the first reading apart from the rounds' feedback", () => {
    const start = run(initialConversion, { type: "feedback", text: " oak fronts " }, { type: "reading", started: 0, rework: false });
    // A failed or cancelled reading keeps the text to try again.
    expect(run(start, { type: "failed", error: "x" }).draft.feedback).toBe(" oak fronts ");
    expect(run(start, { type: "cancelled" }).draft.feedback).toBe(" oak fronts ");
    let s = run(start, read(d1));
    expect(currentVersion(s)).toMatchObject({ n: 1, feedback: "oak fronts" });
    expect(s.draft.feedback).toBe("");
    s = run(s, { type: "feedback", text: "4 drawers" }, { type: "reading", started: 0, rework: true }, read(set(d1, DRAWERS, 4)));
    expect(firstInstructions(s)).toBe("oak fronts");
    expect(earlierFeedback(s)).toEqual(["4 drawers"]);
    expect(firstInstructions(first())).toBeUndefined();
  });

  it("a rework round makes the next version from the shown one, with the feedback and pointed parts", () => {
    let s = run(first(), { type: "feedback", text: " 4 drawers " }, { type: "point", part: { path: "cabinets.0.columns.1", label: "column 2" } });
    expect(canSend(s)).toBe(true);
    s = run(s, { type: "reading", started: 0, rework: true });
    expect(canSend(s)).toBe(false);
    s = run(s, read(set(d1, DRAWERS, 4)));
    expect(currentVersion(s)).toMatchObject({ n: 2, by: "ai", basedOn: 1, feedback: "4 drawers", pointed: [{ path: "cabinets.0.columns.1", label: "column 2" }] });
    expect(s.draft).toEqual({ feedback: "", pointed: [] });
    expect(compareBase(s)?.n).toBe(1);
  });

  it("hand edits make one edit version and lock what changed", () => {
    let s = run(first(), { type: "edit", design: set(d1, "cabinets.0.width", 1300), at: 2 });
    s = run(s, { type: "edit", design: set(set(d1, "cabinets.0.width", 1300), "cabinets.0.depth", 600), at: 3 });
    expect(s.versions).toHaveLength(2);
    const v = currentVersion(s)!;
    expect(v).toMatchObject({ n: 2, by: "edit", basedOn: 1 });
    expect(v.locked).toEqual(expect.arrayContaining([{ path: "cabinets.0.width", value: 1300 }, { path: "cabinets.0.depth", value: 600 }]));
    // The edited depth is no longer a guess.
    expect(v.uncertain).toEqual([DRAWERS]);
  });

  it("keeps where each cabinet is drawn: edits inherit it, and the record saves it", () => {
    const boxes = { c1: [100, 200, 600, 900] as [number, number, number, number] };
    let s = run(initialConversion, { type: "reading", started: 0, rework: false }, read(d1, { boxes }));
    expect(currentVersion(s)!.boxes).toEqual(boxes);
    s = run(s, { type: "edit", design: set(d1, "cabinets.0.width", 1300), at: 2 });
    expect(currentVersion(s)).toMatchObject({ by: "edit", boxes });
    const r = toRecord(s, { source: "abc", fileName: "s.png", kept: 2 });
    expect(parseRecord(recordBytes(r))!.versions[1]!.boxes).toEqual(boxes);
    // Reopened after more edits in Design: the new edit version keeps them too.
    expect(currentVersion(sessionFromRecord(r, set(d1, "cabinets.0.depth", 600), 9))!.boxes).toEqual(boxes);
  });

  it("locks are inherited by rework rounds", () => {
    let s = run(first(), { type: "edit", design: set(d1, "cabinets.0.depth", 600), at: 2 });
    s = run(s, { type: "feedback", text: "x" }, { type: "reading", started: 0, rework: true }, read(set(set(d1, "cabinets.0.depth", 600), DRAWERS, 4)));
    expect(currentVersion(s)!.locked).toEqual([{ path: "cabinets.0.depth", value: 600 }]);
  });

  it("feedback on an earlier version is based on it", () => {
    let s = run(first(), { type: "feedback", text: "a" }, { type: "reading", started: 0, rework: true }, read(set(d1, DRAWERS, 4)));
    s = run(s, { type: "feedback", text: "b" }, { type: "reading", started: 0, rework: true }, read(set(d1, DRAWERS, 5)));
    expect(earlierFeedback(s)).toEqual(["a", "b"]);
    s = run(s, { type: "open", n: 1 }, { type: "feedback", text: "c" }, { type: "reading", started: 0, rework: true }, read(set(d1, DRAWERS, 2)));
    expect(currentVersion(s)).toMatchObject({ n: 4, basedOn: 1 });
    expect(earlierFeedback(s)).toEqual(["c"]);
  });

  it("edits on an older edit version start a new one", () => {
    let s = run(first(), { type: "edit", design: set(d1, "cabinets.0.width", 1300), at: 2 });
    s = run(s, { type: "feedback", text: "x" }, { type: "reading", started: 0, rework: true }, read(set(d1, DRAWERS, 4)));
    s = run(s, { type: "open", n: 2 }, { type: "edit", design: set(d1, "cabinets.0.width", 1400), at: 3 });
    expect(s.versions.map((v) => v.n)).toEqual([1, 2, 3, 4]);
    expect(currentVersion(s)).toMatchObject({ n: 4, basedOn: 2 });
  });

  it("steps between versions, toggles compare and point mode, removes chips", () => {
    let s = run(first(), { type: "edit", design: set(d1, "cabinets.0.width", 1300), at: 2 });
    s = run(s, { type: "step", by: -1 });
    expect(s.current).toBe(1);
    s = run(s, { type: "step", by: -1 });
    expect(s.current).toBe(1);
    s = run(s, { type: "compare" }, { type: "pointMode" }, { type: "point", part: { path: "a", label: "A" } }, { type: "point", part: { path: "b", label: "B" } }, { type: "unpoint", path: "a" });
    expect(s.compare && s.pointMode).toBe(true);
    expect(s.draft.pointed).toEqual([{ path: "b", label: "B" }]);
    s = run(s, { type: "point", part: { path: "b", label: "B" } });
    expect(s.draft.pointed).toEqual([]);
  });

  it("a failed or cancelled round keeps the shown version and the feedback", () => {
    let s = run(first(), { type: "feedback", text: "x" }, { type: "reading", started: 0, rework: true }, { type: "failed", problems: [] });
    expect(s.stage).toMatchObject({ kind: "failed", rework: true });
    expect(s.current).toBe(1);
    expect(s.draft.feedback).toBe("x");
    s = run(s, { type: "reading", started: 0, rework: true }, { type: "cancelled" });
    expect(s.stage.kind).toBe("idle");
  });

  it("confirms a guess", () => {
    const s = run(first(), { type: "confirm", path: "cabinets.0.depth" });
    expect(currentVersion(s)!.uncertain).toEqual([DRAWERS]);
  });
});

describe("conversion record", () => {
  const session = run(first(), { type: "feedback", text: "4 drawers" }, { type: "reading", started: 0, rework: true }, read(set(d1, DRAWERS, 4)));

  it("round-trips through bytes", () => {
    const r = toRecord(session, { source: "abc", fileName: "sideboard.png", kept: 2 });
    expect(parseRecord(recordBytes(r))).toEqual(r);
    expect(r.schema).toBe(RECORD_SCHEMA);
  });

  it("ignores another schema or broken bytes", () => {
    const r = toRecord(session, { source: "abc", fileName: "s.png", kept: 2 });
    expect(parseRecord(JSON.stringify({ ...r, schema: 2 }))).toBeNull();
    expect(parseRecord(JSON.stringify({ ...r, kept: 9 }))).toBeNull();
    expect(parseRecord("{")).toBeNull();
  });

  it("reopens on the kept version, or on a new edit version when the meuble changed", () => {
    const r = toRecord(session, { source: "abc", fileName: "s.png", kept: 2 });
    const same = sessionFromRecord(r, set(d1, DRAWERS, 4), 9);
    expect(same.current).toBe(2);
    expect(same.versions).toHaveLength(2);

    const changed = set(set(d1, DRAWERS, 4), "cabinets.0.width", 1500);
    expect(editedSince(r, changed)).toEqual([{ path: "cabinets.0.width", kind: "changed", before: 1200, after: 1500 }]);
    const s = sessionFromRecord(r, changed, 9);
    expect(currentVersion(s)).toMatchObject({ n: 3, by: "edit", basedOn: 2, locked: [{ path: "cabinets.0.width", value: 1500 }] });
  });
});
