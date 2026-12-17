import { createBuild, parseProfile, parseProjectDesign, projectOf, sampleSwissWorkshop, templateDesign } from "@timbr/engine";
import { readProjectFile } from "@timbr/project-file";
import { describe, expect, it, vi } from "vitest";
import { en } from "../i18n/en";
import { sampleDesign, sampleProject } from "../sample-project";
import type { ProjectFilesApi } from "./platform";
import { localProjectStore, memoryAssetBlobs } from "./projects";
import { thumbnailSvg } from "./thumbnail";
import { memoryBlobStore } from "./library/store";
import { localTextureStore } from "./textures/store";
import { commitImport } from "./textures/import";

vi.mock("./platform", () => ({ platform: {} }));
const { addToWorkspace, contentsOf, downloadProject, fileErrorText, importProjectFile, openProjectFile, readFileAt, saveDesign, saveDetails, saveOutside, saveProject, syncWithFile, updateFromFile } = await import("./project-files");

const profile = parseProfile(sampleSwissWorkshop);

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

/** A disk of files by path, the dialogs answering `chosen`. */
function fakeDesktop(chosen: string | null = "/docs/Kitchen.timbr") {
  const disk = new Map<string, { bytes: Uint8Array; mtime: number }>();
  let clock = 1000;
  const recent: string[] = [];
  const projects = localProjectStore(memoryStorage(), undefined, undefined, memoryAssetBlobs());
  const files: ProjectFilesApi = {
    native: true,
    pickOpen: async () => chosen,
    pickSave: async () => chosen,
    read: async (p) => { const f = disk.get(p); if (!f) throw new Error(`not_found: ${p}`); return f.bytes; },
    write: async (p, bytes) => { disk.set(p, { bytes, mtime: ++clock }); return String(clock); },
    stat: async (p) => (disk.has(p) ? String(disk.get(p)!.mtime) : null),
    pending: async () => [],
    onOpen: () => () => {},
    recent: async () => [],
    addRecent: async (p) => { recent.unshift(p); },
    removeRecent: async () => {},
    download: () => {},
    upload: async () => null,
  };
  return { deps: { projects, files } as never, projects, disk, recent };
}

/** Saves a project of the workspace in the chosen file, and goes on there. */
const outside = async (id: string, deps: never, workspace = "w1") => {
  const r = await saveOutside(id, profile, { workspace, isInside: (p) => p.startsWith("/ws/") }, deps);
  if (r.kind !== "saved") throw new Error(r.kind);
  return r.project;
};

const drawing = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);

describe("project files", () => {
  it("saved outside the workspace, goes on in the file, written again with Save only; the workspace's stays as last saved", async () => {
    const { deps, projects, disk, recent } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: drawing });
    await projects.save(p.id);
    const narrow = projectOf(templateDesign("desk"), "Kitchen");
    await saveDesign(p.id, narrow, profile, deps);
    const q = await outside(p.id, deps);
    expect(q).toMatchObject({ filePath: "/docs/Kitchen.timbr", unsaved: false, createdAt: p.createdAt, origin: { id: p.id, workspace: "w1" } });
    expect(q.id).not.toBe(p.id);
    expect(recent).toEqual(["/docs/Kitchen.timbr"]);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.manifest).toMatchObject({ name: "Kitchen", project: { id: p.id, workspace: "w1" }, createdAt: p.createdAt });
    expect(file.design).toEqual(parseProjectDesign(narrow));
    expect(file.assets.map((a) => a.name)).toEqual(["plan.png"]);
    expect(await projects.get(p.id)).toMatchObject({ filePath: null, unsaved: false, design: parseProjectDesign(sampleProject.design) });

    const wider = projectOf(templateDesign("bookcase"), "Kitchen");
    const before = disk.get("/docs/Kitchen.timbr")!.mtime;
    expect((await saveDesign(q.id, wider, profile, deps)).unsaved).toBe(true);
    expect(disk.get("/docs/Kitchen.timbr")!.mtime).toBe(before);
    expect((await syncWithFile((await projects.get(q.id))!, deps)).project.unsaved).toBe(true);
    expect((await saveProject(q.id, profile, {}, deps)).kind).toBe("saved");
    const again = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(again.design).toEqual(parseProjectDesign(wider));
    expect(again.manifest.project).toEqual({ id: p.id, workspace: "w1" });
    expect(await projects.get(q.id)).toMatchObject({ unsaved: false, modified: String(disk.get("/docs/Kitchen.timbr")!.mtime) });
  });

  it("a project of the workspace writes no file itself", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await saveDesign(p.id, projectOf(templateDesign("desk"), "Kitchen"), profile, deps);
    expect(await saveProject(p.id, profile, {}, deps)).toMatchObject({ kind: "saved", project: { unsaved: false } });
    expect(disk.size).toBe(0);
  });

  it("no place chosen, or one inside the workspace's folder: nothing is written and nothing changes", async () => {
    for (const [chosen, kind] of [[null, "cancelled"], ["/ws/projects/Kitchen.timbr", "inside"]] as const) {
      const { deps, projects, disk } = fakeDesktop(chosen);
      const p = await projects.create({ ...sampleProject, name: "Kitchen" });
      await saveDesign(p.id, projectOf(templateDesign("desk"), "Kitchen"), profile, deps);
      expect(await saveOutside(p.id, profile, { workspace: "w1", isInside: (x) => x.startsWith("/ws/") }, deps)).toEqual({ kind });
      expect(disk.size).toBe(0);
      expect((await projects.list()).map((x) => [x.filePath, x.unsaved])).toEqual([[null, true]]);
    }
  });

  it("outside already, Save as goes on in the new file and leaves the first one", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    const q = await outside(p.id, deps);
    const first = disk.get("/docs/Kitchen.timbr")!.mtime;
    (deps as { files: ProjectFilesApi }).files.pickSave = async () => "/usb/Kitchen.timbr";
    expect((await outside(q.id, deps))).toMatchObject({ id: q.id, filePath: "/usb/Kitchen.timbr", unsaved: false });
    expect(disk.get("/docs/Kitchen.timbr")!.mtime).toBe(first);
    expect(disk.has("/usb/Kitchen.timbr")).toBe(true);
  });

  it("a file changed elsewhere is only replaced when told to", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const q = await outside((await projects.create({ ...sampleProject, name: "Kitchen" })).id, deps);
    await saveDesign(q.id, projectOf(templateDesign("desk"), "Kitchen"), profile, deps);
    const theirs = disk.get("/docs/Kitchen.timbr")!.bytes;
    disk.set("/docs/Kitchen.timbr", { bytes: theirs, mtime: 99_999 });
    expect(await saveProject(q.id, profile, {}, deps)).toEqual({ kind: "changed", path: "/docs/Kitchen.timbr" });
    expect(disk.get("/docs/Kitchen.timbr")!.bytes).toBe(theirs);
    expect((await projects.get(q.id))!.unsaved).toBe(true);
    expect((await saveProject(q.id, profile, { over: true }, deps)).kind).toBe("saved");
    expect(disk.get("/docs/Kitchen.timbr")!.bytes).not.toBe(theirs);
  });

  it("a new name goes in the file at once, with what was done to it elsewhere; with changes to save, at Save", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const q = await outside((await projects.create({ ...sampleProject, name: "Kitchen" })).id, deps);
    const named = async () => (await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes)).manifest.name;
    await saveDetails(q.id, { name: "Villa", customer: "Muller", notes: "" }, profile, deps);
    expect(await named()).toBe("Villa");
    await saveDesign(q.id, projectOf(templateDesign("desk"), "Villa"), profile, deps);
    await saveDetails(q.id, { name: "Chalet", customer: "Muller", notes: "" }, profile, deps);
    expect(await named()).toBe("Villa");
    await saveProject(q.id, profile, {}, deps);
    expect(await named()).toBe("Chalet");
  });

  it("updates the workspace's project with a file: changes to save, or to discard", async () => {
    const { deps, projects } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: drawing });
    await projects.save(p.id);
    const q = await outside(p.id, deps);
    const desk = projectOf(templateDesign("desk"), "Kitchen");
    await saveDesign(q.id, desk, profile, deps);
    for (const a of await projects.listAssets(q.id)) await projects.removeAsset(q.id, a.sha256);
    await projects.addAsset(q.id, { name: "new.png", mediaType: "image/png", role: "source", bytes: new Uint8Array([9, 9, 9]) });
    await saveProject(q.id, profile, {}, deps);
    await saveDetails(q.id, { name: "Kitchen bis", customer: "Muller", notes: "Oak" }, profile, deps);

    const { contents, known } = await readFileAt("/docs/Kitchen.timbr", deps);
    expect(known?.id).toBe(q.id);
    const assets = async () => (await projects.listAssets(p.id)).map((a) => a.name);
    const updated = await updateFromFile(p.id, contents, deps);
    expect(updated).toMatchObject({ id: p.id, name: "Kitchen", customer: "Muller", notes: "Oak", unsaved: true, filePath: null, design: parseProjectDesign(desk) });
    expect(await assets()).toEqual(["new.png"]);
    expect(await projects.discard(p.id)).toMatchObject({ customer: sampleProject.customer, unsaved: false, design: parseProjectDesign(sampleProject.design) });
    expect(await assets()).toEqual(["plan.png"]);
    expect(await projects.readAsset(p.id, (await projects.listAssets(p.id))[0]!.sha256)).toEqual(drawing);

    await updateFromFile(p.id, contents, deps);
    expect(await projects.save(p.id)).toMatchObject({ customer: "Muller", unsaved: false });
    // The same content again is nothing to save.
    expect((await updateFromFile(p.id, contents, deps)).unsaved).toBe(false);
  });

  it("added to the workspace: the file stays, the changes are still to save", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    const q = await outside(p.id, deps);
    await saveDesign(q.id, projectOf(templateDesign("desk"), "Kitchen"), profile, deps);
    expect((await contentsOf(q.id, profile, deps)).design).toEqual(parseProjectDesign(projectOf(templateDesign("desk"), "Kitchen")));
    const before = disk.get("/docs/Kitchen.timbr")!.mtime;
    const added = await addToWorkspace(q.id, { name: "Kitchen 2", asNew: true }, deps);
    expect(added).toMatchObject({ id: q.id, name: "Kitchen 2", filePath: null, origin: null, unsaved: true });
    expect(added.createdAt).not.toBe("");
    expect(disk.get("/docs/Kitchen.timbr")!.mtime).toBe(before);
  });

  it("downloads in the browser with the changes, without saving them", async () => {
    const { deps, projects } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    const desk = projectOf(templateDesign("desk"), "Kitchen");
    await saveDesign(p.id, desk, profile, deps);
    let bytes: Uint8Array | undefined;
    (deps as { files: ProjectFilesApi }).files.download = (_name, b) => void (bytes = b);
    expect(await downloadProject(p.id, profile, deps)).toBe("Kitchen.timbr");
    expect((await readProjectFile(bytes!)).design).toEqual(parseProjectDesign(desk));
    expect((await projects.get(p.id))!.unsaved).toBe(true);
  });

  it("opens a file into a new project, and into the same project the next time", async () => {
    const { deps, projects } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: drawing });
    await projects.remove((await outside(p.id, deps)).id);
    await projects.remove(p.id);

    const opened = await openProjectFile("/docs/Kitchen.timbr", {}, deps);
    expect(opened.name).toBe("Kitchen");
    expect(opened.filePath).toBe("/docs/Kitchen.timbr");
    expect(opened.unsaved).toBe(false);
    expect(opened.design).toEqual(parseProjectDesign(sampleProject.design));
    const assets = await projects.listAssets(opened.id);
    expect(assets.map((a) => a.name)).toEqual(["plan.png"]);
    expect(await projects.readAsset(opened.id, assets[0]!.sha256)).toEqual(drawing);

    const twice = await openProjectFile("/docs/Kitchen.timbr", {}, deps);
    expect(twice.id).toBe(opened.id);
    expect((await projects.list()).length).toBe(1);
  });

  it("reads the file again when it changed outside the app, and reports a missing file", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    const linked = await outside(p.id, deps);
    expect((await syncWithFile(linked, deps)).state).toBe("current");

    // Another computer saved a new name into the file.
    const other = fakeDesktop();
    const q = await other.projects.create({ ...sampleProject, name: "Kitchen (Anna)" });
    await outside(q.id, other.deps);
    disk.set("/docs/Kitchen.timbr", { bytes: other.disk.get("/docs/Kitchen.timbr")!.bytes, mtime: 99_999 });
    const synced = await syncWithFile(linked, deps);
    expect(synced.project.name).toBe("Kitchen (Anna)");
    expect(synced.project.id).toBe(linked.id);

    disk.clear();
    expect((await syncWithFile(synced.project, deps)).state).toBe("missing");
  });

  it("imports an uploaded file in the browser preview", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await outside(p.id, deps);
    const file = new File([disk.get("/docs/Kitchen.timbr")!.bytes as BlobPart], "Kitchen.timbr");
    const imported = await importProjectFile(file, deps);
    expect(imported.id).not.toBe(p.id);
    expect(imported).toMatchObject({ name: "Kitchen 2", filePath: null });
  });

  it("names file errors in the interface language", () => {
    expect(fileErrorText(en, new Error("newer:2: the file was saved by a newer version"))).toBe(en.files.errors.newer);
    expect(fileErrorText(en, new Error("invalid: damaged"))).toBe(en.files.errors.invalid);
    expect(fileErrorText(en, new Error("not_found: /x"))).toBe(en.files.errors.notFound);
    expect(fileErrorText(en, new Error("disk full"))).toBe("disk full");
  });
});

describe("thumbnail", () => {
  it("draws every cabinet's front elevation with the board colours on a white sheet", () => {
    const build = createBuild(sampleDesign, profile, { nesting: false });
    const { svg, width, height } = thumbnailSvg(build.cabinets, profile.boards)!;
    expect(Math.max(width, height)).toBe(640);
    expect(width / height).toBeGreaterThanOrEqual(0.75);
    expect(width / height).toBeLessThanOrEqual(1.6);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('fill="#ffffff"');
    const front = profile.boards.find((b) => b.id === "H1145-19")?.color;
    if (front) expect(svg).toContain(`fill="${front}"`);
    // Everything inside the sheet.
    for (const m of svg.matchAll(/ x="(-?[\d.]+)"/g)) expect(Number(m[1])).toBeGreaterThanOrEqual(0);
  });

  it("draws nothing for no cabinet", () => {
    expect(thumbnailSvg([], profile.boards)).toBeNull();
  });
});

describe("renders in the project", () => {
  const settings = { room: undefined } as never;
  const image = { bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 7, 7, 7]), mediaType: "image/png" as const, name: "render.png" };
  const record = (id: string) => ({ id, width: 1920, height: 1080, createdAt: "2026-12-09T10:00:00.000Z", engine: "pathtraced" as const, samples: 128, denoised: true, durationMs: 1000, settings });

  it("keeps a render in the store and the file, and restores it on open", async () => {
    const { addRender, saveScene } = await import("./project-files");
    const { defaultScene, sceneSettings } = await import("@timbr/project-file");
    const { deps, projects, disk } = fakeDesktop();
    const p = await outside((await projects.create(sampleProject)).id, deps);
    await saveScene(p.id, (s) => ({ ...s, room: { ...s.room, preset: "kitchen" } }), profile, deps);
    const withRecord = { ...record("r1"), settings: sceneSettings(defaultScene()) };
    const after = await addRender(p.id, image, withRecord, profile, deps);
    expect(after.scene.renders.map((r) => r.id)).toEqual(["r1"]);
    expect((await projects.listAssets(p.id)).filter((a) => a.role === "render")).toHaveLength(1);
    await saveProject(p.id, profile, {}, deps);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.scene.room.preset).toBe("kitchen");
    expect(file.scene.renders[0]!.sha256).toBe(file.assets.find((a) => a.role === "render")!.sha256);
    expect(file.manifest.assets.some((a) => a.path.startsWith("renders/"))).toBe(true);
    // Opened on another computer: a new project with the scene and the render.
    const other = fakeDesktop();
    other.disk.set("/docs/Kitchen.timbr", disk.get("/docs/Kitchen.timbr")!);
    const opened = await openProjectFile("/docs/Kitchen.timbr", {}, other.deps);
    expect(opened.scene.room.preset).toBe("kitchen");
    expect(opened.scene.renders).toHaveLength(1);
    expect(await other.projects.readAsset(opened.id, opened.scene.renders[0]!.sha256)).toEqual(image.bytes);
  });

  it("deletes a render and its image, and resets the thumbnail", async () => {
    const { addRender, deleteRender, setThumbnailRender } = await import("./project-files");
    const { defaultScene, sceneSettings } = await import("@timbr/project-file");
    const { deps, projects, disk } = fakeDesktop();
    const p = await outside((await projects.create(sampleProject)).id, deps);
    await addRender(p.id, image, { ...record("r1"), settings: sceneSettings(defaultScene()) }, profile, deps);
    const chosen = await setThumbnailRender(p.id, "r1", profile, deps);
    expect(chosen.scene.thumbnailRender).toBe("r1");
    const after = await deleteRender(p.id, "r1", profile, deps);
    expect(after.scene.renders).toEqual([]);
    expect(after.scene.thumbnailRender).toBeNull();
    expect((await projects.listAssets(p.id)).filter((a) => a.role === "render")).toEqual([]);
    await saveProject(p.id, profile, {}, deps);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.assets.filter((a) => a.role === "render")).toEqual([]);
  });

  it("carries the textures a project uses and restores them in a fresh library", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const textures = localTextureStore(memoryStorage(), memoryBlobStore(), async () => []);
    const albedo = new Uint8Array([9, 8, 7, 6]);
    const saved = await commitImport({ name: "Halifax Oak", maps: { albedo: { name: "oak.png", bytes: albedo } }, normalConvention: "gl", roughnessFrom: "roughness",
      tile: { width: 2800, height: 2070 }, grain: "horizontal", source: { kind: "file" } }, textures, async () => null);
    const design = templateDesign("bookcase");
    design.cabinets[0]!.materials = { front: { boardId: "H1145-19", finish: { textureId: saved.texture.id } } };
    const p = await projects.create({ ...sampleProject, name: "Kitchen", design: projectOf(design, "Kitchen") });
    await outside(p.id, { ...(deps as object), textures } as never);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.textures.map((t) => t.id)).toEqual([saved.texture.id]);

    // Another machine: an empty library and no project.
    const other = fakeDesktop();
    other.disk.set("/docs/Kitchen.timbr", disk.get("/docs/Kitchen.timbr")!);
    const fresh = localTextureStore(memoryStorage(), memoryBlobStore(), async () => []);
    const opened = await openProjectFile("/docs/Kitchen.timbr", {}, { ...(other.deps as object), textures: fresh } as never);
    const back = await fresh.get(saved.texture.id);
    expect(back?.texture).toMatchObject({ name: "Halifax Oak", fromProject: true });
    expect(await fresh.readMap(saved.texture.maps.albedo.sha256)).toEqual(albedo);
    // Maps are library data, not the project's own assets.
    expect(await other.projects.listAssets(opened.id)).toEqual([]);
  });

  it("carries a texture only the room uses", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const textures = localTextureStore(memoryStorage(), memoryBlobStore(), async () => []);
    const saved = await commitImport({ name: "Stone tile", maps: { albedo: { name: "stone.png", bytes: new Uint8Array([1, 2, 3, 4]) } }, normalConvention: "gl", roughnessFrom: "roughness",
      tile: { width: 600, height: 600 }, grain: "horizontal", source: { kind: "file" } }, textures, async () => null);
    const p = await projects.create({ ...sampleProject, name: "Kitchen", design: projectOf(templateDesign("bookcase"), "Kitchen") });
    await projects.update(p.id, { scene: { ...p.scene, room: { ...p.scene.room, floorTexture: { textureId: saved.texture.id, rotation: 90, scale: 1 } } } });
    await outside(p.id, { ...(deps as object), textures } as never);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.textures.map((t) => t.id)).toEqual([saved.texture.id]);
    expect(file.scene.room.floorTexture).toEqual({ textureId: saved.texture.id, rotation: 90, scale: 1 });
  });
});
