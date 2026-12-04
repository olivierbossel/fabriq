import { describe, expect, it } from "vitest";
import { canRedo, canUndo, initHistory, MAX_STEPS, MERGE_MS, record, redo, undo } from "./history";

describe("undo history", () => {
  it("undoes and redoes changes in order", () => {
    let h = initHistory("a");
    h = record(h, "b", null, 0);
    h = record(h, "c", null, 1);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe("b");
    h = undo(h);
    expect(h.present).toBe("a");
    expect(canUndo(h)).toBe(false);
    expect(undo(h)).toBe(h);
    h = redo(h);
    expect(h.present).toBe("b");
    expect(canRedo(h)).toBe(true);
  });

  it("merges typing in one field within the merge window", () => {
    let h = initHistory("");
    h = record(h, "1", "width", 0);
    h = record(h, "12", "width", 300);
    h = record(h, "120", "width", 600);
    expect(h.past).toEqual([""]);
    h = record(h, "1200", "width", 600 + MERGE_MS + 1);
    expect(h.past).toEqual(["", "120"]);
    h = record(h, "x", "height", 600 + MERGE_MS + 2);
    expect(h.past).toEqual(["", "120", "1200"]);
  });

  it("drops the redo branch on a new change and ignores no-op changes", () => {
    let h = record(record(initHistory(1), 2, null, 0), 3, null, 0);
    h = undo(h);
    h = record(h, 4, null, 0);
    expect(canRedo(h)).toBe(false);
    expect(record(h, 4, null, 0)).toBe(h);
  });

  it("keeps at most MAX_STEPS steps", () => {
    let h = initHistory(0);
    for (let i = 1; i <= MAX_STEPS + 20; i++) h = record(h, i, null, i);
    expect(h.past).toHaveLength(MAX_STEPS);
  });
});
