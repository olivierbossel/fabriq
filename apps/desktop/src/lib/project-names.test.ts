import { describe, expect, it } from "vitest";
import { freeName, nameTaken, requireFree, sameName, sharedNames } from "./project-names";

const p = (id: string, name: string, filePath: string | null = null) => ({ id, name, filePath });
const list = [p("a", "Kitchen Dupont"), p("b", "Café"), p("c", "Outside", "/tmp/Outside.timbr")];

describe("project names", () => {
  it("capitals, spaces and the way an accent is written make no difference; the accent does", () => {
    expect(sameName(" kitchen   DUPONT ", "Kitchen Dupont")).toBe(true);
    expect(sameName("Café", "Café")).toBe(true);
    expect(sameName("Cafe", "Café")).toBe(false);
  });
  it("finds who has a name: not itself, not a project outside the workspace, nobody for an empty one", () => {
    expect(nameTaken(list, "kitchen dupont")?.id).toBe("a");
    expect(nameTaken(list, "kitchen dupont", "a")).toBeNull();
    expect(nameTaken(list, "Outside")).toBeNull();
    expect(nameTaken([p("x", " ")], "  ")).toBeNull();
    expect(() => requireFree(list, "café")).toThrow(/^exists:/);
    expect(() => requireFree(list, "Garage")).not.toThrow();
  });
  it("finds a free one, with the number inside the brackets of a copy", () => {
    expect(freeName(list, "Garage")).toBe("Garage");
    expect(freeName(list, "Café")).toBe("Café 2");
    expect(freeName([...list, p("d", "café 2")], "Café")).toBe("Café 3");
    expect(freeName([p("a", "K (copy)")], "K (copy)")).toBe("K (copy 2)");
    expect(freeName([p("a", "K (copy)"), p("b", "K (COPY 2)")], "K (copy)")).toBe("K (copy 3)");
  });
  it("names the projects that share one", () => {
    expect([...sharedNames([...list, p("d", "KITCHEN dupont"), p("e", "Outside")])].sort()).toEqual(["a", "d"]);
  });
});
