import { sha256Hex } from "@timbr/project-file";
import { describe, expect, it } from "vitest";
import { folderNameOf, listItems, readAsset, readIdentity, readItem, writeAsset, writeIdentity, writeItem, type SharedItem } from "./files";
import { diskFiles, type Disk } from "./testing";

const item = (p: Partial<SharedItem> = {}): SharedItem => ({ app: "1", kind: "project", id: "p1", number: 1, at: "2026-12-16T10:00:00Z", author: "Anna", deleted: false, data: { a: 1, gone: undefined }, ...p });
const put = (disk: Disk, path: string, bytes: Uint8Array) => disk.set(path, { bytes, modified: 0 });

describe("the files of a workspace", () => {
  it("gives a version back, and finds them newest first", async () => {
    const files = diskFiles(new Map());
    expect((await listItems(files)).size).toBe(0);
    await writeItem(files, item());
    await writeItem(files, item({ number: 2, deleted: true, data: null }));
    expect((await listItems(files)).get("project.p1")).toEqual({ kind: "project", id: "p1", numbers: [2, 1] });
    expect(await readItem(files, "project", "p1", 1)).toEqual({ ...item(), v: 2, data: { a: 1 } });
    expect((await readItem(files, "project", "p1", 2)).deleted).toBe(true);
  });

  it("never replaces a number taken", async () => {
    const files = diskFiles(new Map());
    await writeItem(files, item());
    await expect(writeItem(files, item({ author: "Marc" }))).rejects.toThrow("exists");
    expect((await readItem(files, "project", "p1", 1)).author).toBe("Anna");
  });

  it("refuses a file cut short, changed, renamed or from a later Fabriq", async () => {
    const disk: Disk = new Map();
    const files = diskFiles(disk);
    await writeItem(files, item());
    const path = "items/project.p1.000001.json";
    const whole = disk.get(path)!.bytes;
    const text = new TextDecoder().decode(whole);
    put(disk, path, whole.slice(0, 40));
    await expect(readItem(files, "project", "p1", 1)).rejects.toThrow("damaged");
    put(disk, path, new TextEncoder().encode(text.replace('"a":1', '"a":2')));
    await expect(readItem(files, "project", "p1", 1)).rejects.toThrow("damaged");
    put(disk, "items/project.p1.000002.json", whole);
    await expect(readItem(files, "project", "p1", 2)).rejects.toThrow("damaged");
    put(disk, path, new TextEncoder().encode(text.replace('"v":2', '"v":3')));
    await expect(readItem(files, "project", "p1", 1)).rejects.toThrow("newer");
  });

  it("ignores other files in the folder", async () => {
    const disk: Disk = new Map();
    for (const n of ["items/desktop.ini", "items/project.p1.000001.json.tmp", "items/other.p1.000001.json", "items/project.p1.1.json"]) put(disk, n, new Uint8Array());
    expect((await listItems(diskFiles(disk))).size).toBe(0);
  });

  it("writes a file left incomplete again, and checks what it reads", async () => {
    const disk: Disk = new Map();
    const files = diskFiles(disk);
    const bytes = new Uint8Array([1, 2, 3]);
    const sha = await sha256Hex(bytes);
    put(disk, `assets/${sha}`, bytes.slice(0, 1));
    await expect(readAsset(files, sha)).rejects.toThrow("damaged");
    await writeAsset(files, sha, bytes, 1);
    expect(await readAsset(files, sha)).toEqual(bytes);
    await writeAsset(files, sha, bytes, undefined); // a colleague was faster
  });

  it("tells an empty folder, a workspace, a damaged one and a later one apart", async () => {
    const disk: Disk = new Map();
    const files = diskFiles(disk);
    expect(await readIdentity(files)).toBeNull();
    await writeIdentity(files, { id: "w1", name: "Atelier" });
    expect(await readIdentity(files)).toEqual({ id: "w1", name: "Atelier" });
    await expect(writeIdentity(files, { id: "w2", name: "Other" })).rejects.toThrow("exists");
    const text = new TextDecoder().decode(disk.get("workspace.json")!.bytes);
    put(disk, "workspace.json", new TextEncoder().encode(text.replace('"v":1', '"v":9')));
    await expect(readIdentity(files)).rejects.toThrow("newer");
    put(disk, "workspace.json", new TextEncoder().encode("{"));
    await expect(readIdentity(files)).rejects.toThrow("damaged");
  });

  it("makes folder names every system takes", () => {
    expect(folderNameOf('Atelier: "Dupont/Fils"?.')).toBe("Atelier Dupont Fils");
    expect(folderNameOf("...")).toBe("workspace");
    expect(folderNameOf(" .. ", "Project")).toBe("Project");
    expect(folderNameOf("Aux.")).toBe("_Aux");
    expect(folderNameOf("con.1")).toBe("_con.1");
    expect(folderNameOf("Console")).toBe("Console");
    expect(folderNameOf("Cuisine e\u0301te\u0301")).toBe("Cuisine été");
    expect(folderNameOf(`${"a".repeat(59)} b`)).toBe("a".repeat(59));
  });
});
