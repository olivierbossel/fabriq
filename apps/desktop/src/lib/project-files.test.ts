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
const { fileErrorText, openProjectFile, saveDesign, saveProject, syncWithFile, importProjectFile } = await import("./project-files");

const profile = parseProfile(sampleSwissWorkshop);

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

/** A disk of files by path, the save dialog answering `chosen`, and project links kept beside the browser store. */
function fakeDesktop(chosen: string | null = "/docs/Kitchen.timbr") {
  const disk = new Map<string, { bytes: Uint8Array; mtime: number }>();
  let clock = 1000;
  const recent: string[] = [];
  const base = localProjectStore(memoryStorage(), undefined, undefined, memoryAssetBlobs());
  const links = new Map<string, { path: string | null; modified: string | null }>();
  const withLink = <T extends { id: string; filePath: string | null; modified: string | null }>(p: T): T => ({ ...p, filePath: links.get(p.id)?.path ?? null, modified: links.get(p.id)?.modified ?? null });
  const projects = {
    ...base,
    get: async (id: string) => { const p = await base.get(id); return p && withLink(p); },
    update: async (id: string, patch: Parameters<typeof base.update>[1]) => withLink(await base.update(id, patch)),
    create: async (i: Parameters<typeof base.create>[0]) => withLink(await base.create(i)),
    findByFile: async (path: string) => {
      const id = [...links].find(([, l]) => l.path === path)?.[0];
      return id ? projects.get(id) : null;
    },
    linkFile: async (id: string, path: string | null, modified: string | null) => {
      for (const [k, l] of links) if (l.path === path && k !== id) links.delete(k);
      links.set(id, { path, modified: path && modified });
      return (await projects.get(id))!;
    },
  };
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

const drawing = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);

describe("project files", () => {
  it("saves as a file with the design and the source drawing, then writes it again with Save only", async () => {
    const { deps, projects, disk, recent } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: drawing });
    const r = await saveProject(p.id, profile, { as: true }, deps);
    expect(r).toMatchObject({ kind: "saved", path: "/docs/Kitchen.timbr" });
    expect(recent).toEqual(["/docs/Kitchen.timbr"]);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.manifest.name).toBe("Kitchen");
    expect(file.assets.map((a) => a.name)).toEqual(["plan.png"]);
    expect((await projects.get(p.id))!.filePath).toBe("/docs/Kitchen.timbr");

    const wider = projectOf(templateDesign("bookcase"), "Kitchen");
    const before = disk.get("/docs/Kitchen.timbr")!.mtime;
    expect((await saveDesign(p.id, wider, profile, deps)).unsaved).toBe(true);
    expect(disk.get("/docs/Kitchen.timbr")!.mtime).toBe(before);
    expect((await syncWithFile((await projects.get(p.id))!, deps)).project.unsaved).toBe(true);
    expect((await saveProject(p.id, profile, {}, deps)).kind).toBe("saved");
    expect((await projects.get(p.id))!.unsaved).toBe(false);
    const again = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(again.design).toEqual(parseProjectDesign(wider));
    expect((await projects.get(p.id))!.modified).toBe(String(disk.get("/docs/Kitchen.timbr")!.mtime));
  });

  it("keeps a project without a file in the store only", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await saveDesign(p.id, projectOf(templateDesign("desk"), "Kitchen"), profile, deps);
    expect(disk.size).toBe(0);
  });

  it("cancelling Save as writes nothing", async () => {
    const { deps, projects, disk } = fakeDesktop(null);
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    expect(await saveProject(p.id, profile, { as: true }, deps)).toEqual({ kind: "cancelled" });
    expect(disk.size).toBe(0);
  });

  it("opens a file into a new project, and into the same project the next time", async () => {
    const { deps, projects } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await projects.addAsset(p.id, { name: "plan.png", mediaType: "image/png", role: "source", bytes: drawing });
    await saveProject(p.id, profile, { as: true }, deps);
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
    await saveProject(p.id, profile, { as: true }, deps);
    const linked = (await projects.get(p.id))!;
    expect((await syncWithFile(linked, deps)).state).toBe("current");

    // Another computer saved a new name into the file.
    const other = fakeDesktop();
    const q = await other.projects.create({ ...sampleProject, name: "Kitchen (Anna)" });
    await saveProject(q.id, profile, { as: true }, other.deps);
    disk.set("/docs/Kitchen.timbr", { bytes: other.disk.get("/docs/Kitchen.timbr")!.bytes, mtime: 99_999 });
    const synced = await syncWithFile(linked, deps);
    expect(synced.project.name).toBe("Kitchen (Anna)");
    expect(synced.project.id).toBe(p.id);

    disk.clear();
    expect((await syncWithFile(synced.project, deps)).state).toBe("missing");
  });

  it("imports an uploaded file in the browser preview", async () => {
    const { deps, projects, disk } = fakeDesktop();
    const p = await projects.create({ ...sampleProject, name: "Kitchen" });
    await saveProject(p.id, profile, { as: true }, deps);
    const file = new File([disk.get("/docs/Kitchen.timbr")!.bytes as BlobPart], "Kitchen.timbr");
    const imported = await importProjectFile(file, deps);
    expect(imported.id).not.toBe(p.id);
    expect(imported.name).toBe("Kitchen");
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
    const p = await projects.create(sampleProject);
    await saveProject(p.id, profile, { as: true }, deps);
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
    const p = await projects.create(sampleProject);
    await saveProject(p.id, profile, { as: true }, deps);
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
    await saveProject(p.id, profile, { as: true }, { ...(deps as object), textures } as never);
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
    await saveProject(p.id, profile, { as: true }, { ...(deps as object), textures } as never);
    const file = await readProjectFile(disk.get("/docs/Kitchen.timbr")!.bytes);
    expect(file.textures.map((t) => t.id)).toEqual([saved.texture.id]);
    expect(file.scene.room.floorTexture).toEqual({ textureId: saved.texture.id, rotation: 90, scale: 1 });
  });
});
