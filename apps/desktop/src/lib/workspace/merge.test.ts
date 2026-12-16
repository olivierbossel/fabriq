import { describe, expect, it } from "vitest";
import { merge } from "./merge";

describe("merge", () => {
  it("takes each field from the one who changed it", () => {
    expect(merge({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 })).toEqual({ a: 2, b: 3 });
  });
  it("keeps mine where both changed the same field", () => {
    expect(merge({ a: { x: 1, y: 1 } }, { a: { x: 2, y: 1 } }, { a: { x: 3, y: 4 } })).toEqual({ a: { x: 2, y: 4 } });
  });
  it("merges lists by id: additions of both, removals, edits", () => {
    const base = [{ id: "a", p: 1 }, { id: "b", p: 1 }, { id: "c", p: 1 }];
    const mine = [{ id: "a", p: 2 }, { id: "c", p: 1 }, { id: "m", p: 1 }];
    const theirs = [{ id: "a", p: 1 }, { id: "b", p: 1 }, { id: "c", p: 5 }, { id: "t", p: 1 }];
    expect(merge(base, mine, theirs)).toEqual([{ id: "a", p: 2 }, { id: "c", p: 5 }, { id: "m", p: 1 }, { id: "t", p: 1 }]);
  });
  it("keeps a thing one removed and the other changed", () => {
    const base = [{ id: "a", p: 1 }];
    expect(merge(base, [], [{ id: "a", p: 2 }])).toEqual([{ id: "a", p: 2 }]);
    expect(merge(base, [{ id: "a", p: 2 }], [])).toEqual([{ id: "a", p: 2 }]);
  });
  it("takes a removed field out", () => {
    expect(merge({ a: 1, b: 1 }, { a: 1 }, { a: 2, b: 1 })).toEqual({ a: 2 });
  });
  it("does not mix plain lists, or lists with an id twice", () => {
    expect(merge([1, 2], [1, 3], [4])).toEqual([1, 3]);
    expect(merge([], [{ id: "a", p: 1 }, { id: "a", p: 2 }], [{ id: "a", p: 3 }])).toEqual([{ id: "a", p: 1 }, { id: "a", p: 2 }]);
  });
});
