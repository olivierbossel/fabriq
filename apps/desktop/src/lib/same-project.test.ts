import { describe, expect, it } from "vitest";
import { pathInside, sameProject } from "./same-project";

const at = "2026-11-02T08:00:00.123Z";
const p = (id: string, createdAt = at, filePath: string | null = null) => ({ id, createdAt, filePath });

describe("which project of the workspace a file is of", () => {
  it("the one it names, in this workspace only", () => {
    const all = [p("a"), p("b", "2026-01-01T00:00:00.000Z")];
    expect(sameProject(all, { createdAt: at, project: { id: "b", workspace: "w" } }, "w")?.id).toBe("b");
    expect(sameProject(all, { createdAt: at, project: { id: "b", workspace: "other" } }, "w")?.id).toBe("a");
    expect(sameProject(all, { createdAt: "2025-01-01T00:00:00.000Z", project: { id: "gone", workspace: "w" } }, "w")).toBeNull();
  });

  it("an older file by the moment its project was created, when that tells one apart", () => {
    expect(sameProject([p("a"), p("b", "2026-11-02T08:00:00.124Z")], { createdAt: at }, "w")?.id).toBe("a");
    expect(sameProject([p("a"), p("b")], { createdAt: at }, "w")).toBeNull();
    expect(sameProject([p("a", at, "/usb/a.timbr")], { createdAt: at }, "w")).toBeNull();
    expect(sameProject([p("a", "")], { createdAt: "" }, "w")).toBeNull();
  });
});

describe("a place in the workspace's folder", () => {
  it("is told on macOS and Windows", () => {
    expect(pathInside("/Users/anna/Fabriq", "/Users/anna/fabriq/projects/2026/k.timbr")).toBe("projects/2026/k.timbr");
    expect(pathInside("C:\\Fabriq\\", "c:\\fabriq\\projects\\k.timbr")).toBe("projects/k.timbr");
    expect(pathInside("/Users/anna/Fabriq", "/Users/anna/Fabriq 2/k.timbr")).toBeNull();
    expect(pathInside("/Users/anna/Fabriq", "/Users/anna/k.timbr")).toBeNull();
  });
});
