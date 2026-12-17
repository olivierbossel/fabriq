import { createBuild, ENGINE_VERSION, flattenProject, parseProfile, textureMaps, texturesUsed, type CompanyProfile, type Design, type DesignInput, type ProjectDesignInput, type Texture } from "@timbr/engine";
import { LIMITS, projectFileName, ProjectFileError, readProjectFile, sceneTextures, writeProjectFile, type ProjectFileContents, type ProjectRef, type RenderRecord, type Scene } from "@timbr/project-file";
import { version } from "../../package.json";
import type { Messages } from "../i18n";
import { platform, type Platform } from "./platform";
import { freeName } from "./project-names";
import { currentDesign, storedScene, type Project, type ProjectInput } from "./projects";
import { thumbnailRender, withoutRender, withRender, withThumbnail } from "./scene/renders";
import { textureThumbnail } from "./textures/thumbnail";
import type { ProjectContent } from "./workspace/project-content";
import { imageThumbnail, pngDataUrl, pngOf, renderThumbnail, type Thumbnail } from "./thumbnail";

/**
 * Opening and saving `.timbr` project files. Every open project has a row in the project store. Those of the workspace
 * are sent to its folder as files by the workspace itself (`workspace/sync.ts`); a project outside it keeps its file's
 * path and modification time. What is edited goes in the row as a draft (`projects.ts`); Save makes it count, and writes
 * all of the project (design, assets, thumbnail) into that file. Opening copies the file into its row (or a new one).
 */

export const APP = { name: "Fabriq", version } as const;

/** What the command palette asks of the open project (a `timbr:file` event on the window). */
export type FileCommand = "save" | "saveAs";
export const FILE_EVENT = "timbr:file";

type Deps = Pick<Platform, "projects" | "files"> & Partial<Pick<Platform, "textures">>;

/** Thumbnails made from renders, by image SHA-256 (a render never changes). */
const renderThumbnails = new Map<string, Thumbnail>();

/**
 * The project's thumbnail: the render chosen in the gallery, or else the front elevation of the design (every meuble,
 * side by side). Never throws: a render that cannot be read gives the elevation.
 */
export async function projectThumbnail(project: Pick<Project, "id" | "scene">, design: ProjectDesignInput, profile: CompanyProfile, deps: Deps = platform): Promise<Thumbnail | null> {
  const chosen = thumbnailRender(project.scene);
  if (chosen) {
    try {
      let thumb = renderThumbnails.get(chosen.sha256);
      if (!thumb) {
        thumb = await imageThumbnail(await deps.projects.readAsset(project.id, chosen.sha256), chosen.mediaType);
        renderThumbnails.set(chosen.sha256, thumb);
      }
      return thumb;
    } catch {
      // the elevation below
    }
  }
  return renderThumbnail(flattenProject(design), profile);
}

const MAP_MEDIA: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", tif: "image/tiff" };

/**
 * The library textures a project uses (its meubles' finishes, the finishes of the profile boards their parts use and its
 * room's floor and walls) with their maps as assets. A texture missing from the library is left out (the furniture then
 * shows the board colour, the room its built-in floor or paint).
 */
export async function projectTextures(project: ProjectDesignInput, profile: CompanyProfile, deps: Deps = platform, scene?: Pick<Scene, "room">): Promise<{ textures: Texture[]; assets: Array<{ name: string; mediaType: string; role: "texture"; bytes: Uint8Array }> }> {
  const store = deps.textures;
  if (!store) return { textures: [], assets: [] };
  const design: DesignInput = flattenProject(project);
  let boardIds: string[] | undefined;
  try {
    boardIds = createBuild(design, profile).parts.map((p) => p.boardId);
  } catch {
    boardIds = undefined;
  }
  const textures: Texture[] = [];
  const assets: Array<{ name: string; mediaType: string; role: "texture"; bytes: Uint8Array }> = [];
  const used = new Set([...texturesUsed(design as Design, profile, boardIds), ...(scene ? sceneTextures(scene) : [])]);
  for (const id of used) {
    const stored = await store.get(id).catch(() => null);
    if (!stored) continue;
    try {
      const maps = await Promise.all(textureMaps(stored.texture).map(async (m) => ({ m, bytes: await store.readMap(m.sha256) })));
      for (const { m, bytes } of maps) assets.push({ name: `${stored.texture.name} ${m.role}.${m.ext}`, mediaType: MAP_MEDIA[m.ext] ?? "application/octet-stream", role: "texture", bytes });
      textures.push(stored.texture);
    } catch {
      // a map is unreadable: the texture stays out of the file
    }
  }
  return { textures, assets };
}

/** The file's bytes for a project, with the thumbnail drawn for it. `origin`: the project of a workspace it is, for who opens the file there. */
async function buildProjectFile(project: Project, profile: CompanyProfile, deps: Deps, origin: ProjectRef | null) {
  const thumb = await projectThumbnail(project, project.design, profile, deps);
  const list = await deps.projects.listAssets(project.id);
  const assets = await Promise.all(list.map(async (a) => ({ name: a.name, mediaType: a.mediaType, role: a.role, bytes: await deps.projects.readAsset(project.id, a.sha256), meuble: a.meubleId ?? null })));
  const carried = await projectTextures(project.design, profile, deps, project.scene);
  const bytes = await writeProjectFile({
    name: project.name, customer: project.customer, notes: project.notes, design: project.design, scene: project.scene,
    assets: [...assets, ...carried.assets], textures: carried.textures,
    thumbnail: thumb ? { png: thumb.png, width: thumb.width, height: thumb.height } : null,
    createdAt: project.createdAt, app: APP, engineVersion: ENGINE_VERSION, profile: project.profileLink, project: origin,
  });
  return { bytes, thumbnail: thumb };
}

/**
 * The file of a project in the workspace's folder, from its rows as last saved. The same project at the same time gives
 * the same bytes, so a save cut short is finished with what its record announced.
 */
export async function buildWorkspaceFile(c: ProjectContent, asset: (sha256: string) => Promise<Uint8Array | null>, at: string, origin: ProjectRef | null, deps: Deps & Partial<Pick<Platform, "profiles">> = platform): Promise<Uint8Array> {
  const design = currentDesign(c.design, c.name);
  const scene = storedScene(c.scene);
  const assets = [];
  for (const a of c.assets) {
    const bytes = await asset(a.sha256);
    if (bytes) assets.push({ name: a.name, mediaType: a.mediaType, role: a.role, meuble: a.meuble, bytes });
  }
  const published = (await deps.profiles?.current())?.profile;
  const profile = published && parseProfile(published);
  const carried = profile ? await projectTextures(design, profile, deps, scene) : { textures: [], assets: [] };
  const png = c.thumbnail ? pngOf(c.thumbnail) : null;
  const bytes = await writeProjectFile({
    name: c.name, customer: c.customer, notes: c.notes, design, scene, assets: [...assets, ...carried.assets], textures: carried.textures, thumbnail: png,
    createdAt: c.createdAt, app: APP, engineVersion: ENGINE_VERSION, profile: c.profileLink, project: origin, now: () => new Date(at),
  });
  if (bytes.length > LIMITS.fileBytes) throw new Error("too_large: the project file");
  return bytes;
}

/** Writes of one project run one after the other, never at the same time. */
const queues = new Map<string, Promise<unknown>>();
function queued<T>(id: string, f: () => Promise<T>): Promise<T> {
  const next = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(f);
  queues.set(id, next);
  void next.finally(() => queues.get(id) === next && queues.delete(id)).catch(() => {});
  return next;
}

async function writeTo(project: Project, path: string, profile: CompanyProfile, deps: Deps): Promise<Project> {
  const built = await buildProjectFile(project, profile, deps, project.origin);
  const modified = await deps.files.write(path, built.bytes);
  if (built.thumbnail) await deps.projects.update(project.id, { thumbnail: built.thumbnail.dataUrl });
  return deps.projects.linkFile(project.id, path, modified);
}

/** `changed`: the file was changed elsewhere since it was read, and nothing was written. */
export type SaveOutcome = { kind: "saved"; project: Project } | { kind: "changed"; path: string };

/** Saves the project; one outside the workspace into its file. `over`: also when that file was changed elsewhere. */
export function saveProject(id: string, profile: CompanyProfile, { over = false } = {}, deps: Deps = platform): Promise<SaveOutcome> {
  return queued(id, async () => {
    const project = await deps.projects.get(id);
    if (!project) throw new Error(`no project ${id}`);
    if (project.filePath && deps.files.native) {
      const now = await deps.files.stat(project.filePath);
      if (!over && now !== null && now !== project.modified) return { kind: "changed", path: project.filePath };
      await writeTo(project, project.filePath, profile, deps);
      await deps.files.addRecent(project.filePath, project.name);
    }
    return { kind: "saved", project: await deps.projects.save(id) };
  });
}

/** Browser preview: the project as a `.timbr` download, with its unsaved changes. Nothing is saved. */
export function downloadProject(id: string, profile: CompanyProfile, deps: Deps = platform): Promise<string> {
  return queued(id, async () => {
    const project = await deps.projects.get(id);
    if (!project) throw new Error(`no project ${id}`);
    const built = await buildProjectFile(project, profile, deps, null);
    const name = projectFileName(project.name);
    deps.files.download(name, built.bytes);
    return name;
  });
}

export type OutsideOutcome = { kind: "saved"; path: string; project: Project } | { kind: "cancelled" } | { kind: "inside" };

/**
 * Saves the project, with its unsaved changes, in a file chosen now, outside the workspace. The project of the workspace
 * stays as it was last saved, and the one returned, in that file, is the one to go on with. One that is outside already
 * goes on in the new file. `inside`: the place is one of the workspace's own (`isInside`), and nothing was written.
 */
export function saveOutside(id: string, profile: CompanyProfile, { workspace, isInside }: { workspace: string | null; isInside: (path: string) => boolean }, deps: Deps = platform): Promise<OutsideOutcome> {
  return queued(id, async () => {
    const project = await deps.projects.get(id);
    if (!project) throw new Error(`no project ${id}`);
    const path = await deps.files.pickSave(projectFileName(project.name), project.filePath);
    if (!path) return { kind: "cancelled" };
    if (isInside(path)) return { kind: "inside" };
    await deps.files.addRecent(path, project.name);
    if (project.filePath) {
      await writeTo(project, path, profile, deps);
      return { kind: "saved", path, project: await deps.projects.save(id) };
    }
    const built = await buildProjectFile(project, profile, deps, workspace ? { id, workspace } : null);
    const modified = await deps.files.write(path, built.bytes);
    const outside = await openOutside(await readProjectFile(built.bytes), { path, modified }, deps);
    await deps.projects.discard(id);
    return { kind: "saved", path, project: outside };
  });
}

/** Puts the project back as it was last saved, after what is being written. */
export function discardChanges(id: string, deps: Deps = platform): Promise<Project> {
  return queued(id, () => deps.projects.discard(id));
}

/** Keeps the design (with a new thumbnail) in the store, as a change to save. */
export function saveDesign(id: string, design: ProjectDesignInput, profile: CompanyProfile, deps: Deps = platform): Promise<Project> {
  return queued(id, async () => {
    const stored = await deps.projects.get(id);
    const thumbnail = stored ? await projectThumbnail(stored, design, profile, deps) : await renderThumbnail(flattenProject(design), profile);
    return deps.projects.update(id, { design, ...(thumbnail ? { thumbnail: thumbnail.dataUrl } : {}) });
  });
}

/**
 * Keeps a change of the presentation scene (room, light, camera, render settings, gallery) in the store, as a change to
 * save. The thumbnail follows when the chosen render changed.
 */
export function saveScene(id: string, change: (scene: Scene) => Scene, profile: CompanyProfile, deps: Deps = platform): Promise<Project> {
  return queued(id, async () => {
    const before = await deps.projects.get(id);
    if (!before) throw new Error(`no project ${id}`);
    const scene = change(before.scene);
    let project = await deps.projects.update(id, { scene });
    if (scene.thumbnailRender !== before.scene.thumbnailRender) {
      const thumbnail = await projectThumbnail(project, project.design, profile, deps);
      if (thumbnail) project = await deps.projects.update(id, { thumbnail: thumbnail.dataUrl });
    }
    return project;
  });
}

/** Keeps a finished render: its image as a project asset (role "render") and its record first in the gallery. */
export async function addRender(id: string, image: { bytes: Uint8Array; mediaType: "image/png" | "image/jpeg"; name: string }, record: Omit<RenderRecord, "sha256" | "mediaType">, profile: CompanyProfile, deps: Deps = platform): Promise<Project> {
  const asset = await deps.projects.addAsset(id, { name: image.name, mediaType: image.mediaType, role: "render", bytes: image.bytes });
  return saveScene(id, (s) => withRender(s, { ...record, sha256: asset.sha256, mediaType: image.mediaType }), profile, deps);
}

/** Removes a render from the gallery, and its image when no other render uses it. */
export async function deleteRender(id: string, renderId: string, profile: CompanyProfile, deps: Deps = platform): Promise<Project> {
  const before = await deps.projects.get(id);
  if (!before) throw new Error(`no project ${id}`);
  const { orphan } = withoutRender(before.scene, renderId);
  if (orphan) await deps.projects.removeAsset(id, orphan);
  return saveScene(id, (s) => withoutRender(s, renderId).scene, profile, deps);
}

/** Shows a render as the project's thumbnail (null: the front elevation again). */
export function setThumbnailRender(id: string, renderId: string | null, profile: CompanyProfile, deps: Deps = platform): Promise<Project> {
  return saveScene(id, (s) => withThumbnail(s, renderId), profile, deps);
}

/**
 * A new name, customer or notes. The file of a project outside the workspace follows, unless there are changes to save:
 * it then gets them together.
 */
export async function saveDetails(id: string, patch: Pick<ProjectInput, "name" | "customer" | "notes">, profile: CompanyProfile, deps: Deps = platform): Promise<void> {
  const before = await deps.projects.get(id);
  // What was done to the file elsewhere comes first, or it would be lost.
  const there = before ? await syncWithFile(before, deps) : null;
  await queued(id, async () => {
    const project = await deps.projects.update(id, patch);
    if (project.filePath && deps.files.native && !project.unsaved && there?.state === "current") await writeTo(project, project.filePath, profile, deps);
  });
}

type Place = { path: string; modified: string | null };

/** Copies a file's content into a project row: an existing one (`into`), or a new one, in that file or in the workspace. */
async function importContents(c: ProjectFileContents, into: string | null, deps: Deps, file?: Place, name = c.manifest.name): Promise<Project> {
  const fields = { name, customer: c.manifest.customer, notes: c.manifest.notes, design: c.design as ProjectDesignInput };
  let project = into
    ? await deps.projects.update(into, fields)
    : await deps.projects.create(fields, file && { ...file, createdAt: c.manifest.createdAt, origin: c.manifest.project ?? null });
  project = await deps.projects.update(project.id, { scene: c.scene, ...(c.manifest.profile ? { profileLink: c.manifest.profile } : {}) });
  if (c.thumbnail) project = await deps.projects.update(project.id, { thumbnail: pngDataUrl(c.thumbnail) });
  await importAssets(c, project.id, deps);
  return deps.projects.save(project.id);
}

/** Texture maps go to the library, not to the project's own assets. */
async function importAssets(c: ProjectFileContents, id: string, deps: Deps): Promise<void> {
  const maps = new Set(c.textures.flatMap((t) => textureMaps(t).map((m) => m.sha256)));
  const own = c.assets.filter((a) => !(a.role === "texture" && maps.has(a.sha256)));
  for (const a of own) await deps.projects.addAsset(id, { name: a.name, mediaType: a.mediaType, role: a.role, bytes: a.bytes, meubleId: a.meuble ?? null });
  for (const a of await deps.projects.listAssets(id)) if (!own.some((x) => x.sha256 === a.sha256)) await deps.projects.removeAsset(id, a.sha256);
  await restoreTextures(c, deps);
}

/**
 * Puts what a file says in a project of the workspace, as changes to save: the project can be looked at, then saved or
 * discarded. It keeps its name, which is its folder's. Unsaved changes it had are replaced.
 */
export function updateFromFile(id: string, c: ProjectFileContents, deps: Deps = platform): Promise<Project> {
  return queued(id, async () => {
    await deps.projects.discard(id);
    await deps.projects.update(id, { customer: c.manifest.customer, notes: c.manifest.notes, design: c.design as ProjectDesignInput, scene: c.scene, draft: true });
    await importAssets(c, id, deps);
    const project = (await deps.projects.get(id))!;
    return project.unsaved && c.thumbnail ? deps.projects.update(id, { thumbnail: pngDataUrl(c.thumbnail) }) : project;
  });
}

/** What the file of a project would hold, with its unsaved changes. */
export function contentsOf(id: string, profile: CompanyProfile, deps: Deps = platform): Promise<ProjectFileContents> {
  return queued(id, async () => {
    const project = await deps.projects.get(id);
    if (!project) throw new Error(`no project ${id}`);
    return readProjectFile((await buildProjectFile(project, profile, deps, project.origin)).bytes);
  });
}

/** A project outside the workspace becomes one of it, with its unsaved changes still to save; its file stays, as a copy. */
export function addToWorkspace(id: string, { name, asNew }: { name: string; asNew: boolean }, deps: Deps = platform): Promise<Project> {
  return queued(id, async () => {
    const project = await deps.projects.get(id);
    if (project && project.name !== name) await deps.projects.update(id, { name });
    return deps.projects.toWorkspace(id, asNew);
  });
}

/** A file's content as a new project of the workspace. */
export const importAsNew = (c: ProjectFileContents, name: string, deps: Deps = platform): Promise<Project> => importContents(c, null, deps, undefined, name);

/** Adds the textures a project file carries that the library does not have, marked as coming from a project. */
export async function restoreTextures(c: Pick<ProjectFileContents, "textures" | "assets">, deps: Deps = platform): Promise<string[]> {
  const store = deps.textures;
  if (!store) return [];
  const added: string[] = [];
  for (const t of c.textures) {
    if (await store.get(t.id).catch(() => null)) continue;
    try {
      for (const m of textureMaps(t)) {
        const a = c.assets.find((x) => x.sha256 === m.sha256);
        if (a) await store.addMap(a.bytes);
      }
      const albedo = c.assets.find((x) => x.sha256 === t.maps.albedo.sha256);
      let thumb: string | null = null;
      if (albedo && typeof createImageBitmap === "function") thumb = await textureThumbnail(albedo.bytes, `a.${t.maps.albedo.ext}`).catch(() => null);
      await store.put({ ...t, fromProject: true }, thumb);
      added.push(t.id);
    } catch {
      // a texture that cannot be stored is left out; the furniture shows the board colour
    }
  }
  return added;
}

/** A project file read, not opened yet. `known`: the project outside the workspace that is in it, as it was last read. */
export interface ReadFile extends Place {
  contents: ProjectFileContents;
  known: Project | null;
}
export async function readFileAt(path: string, deps: Deps = platform): Promise<ReadFile> {
  const contents = await readProjectFile(await deps.files.read(path));
  return { path, contents, modified: await deps.files.stat(path), known: await deps.projects.findByFile(path) };
}

/** The file's content in the project outside the workspace that is in it, or a new one. `into`: that one, whatever its file was. */
export async function openOutside(contents: ProjectFileContents, file: Place, deps: Deps = platform, into: string | null = null): Promise<Project> {
  const target = into ?? (await deps.projects.findByFile(file.path))?.id ?? null;
  if (!target) return importContents(contents, null, deps, file);
  return queued(target, async () => {
    await importContents(contents, target, deps);
    return deps.projects.linkFile(target, file.path, file.modified);
  });
}

/** Opens a project file outside the workspace. `into` reads it into a given project instead (Locate… of a missing file). */
export async function openProjectFile(path: string, { into = null as string | null } = {}, deps: Deps = platform): Promise<Project> {
  const { contents, modified } = await readFileAt(path, deps);
  const project = await openOutside(contents, { path, modified }, deps, into);
  await deps.files.addRecent(path, contents.manifest.name);
  return project;
}

/** Browser preview: a `.timbr` chosen in the file picker becomes a new project. */
export async function importProjectFile(file: File, deps: Deps = platform): Promise<Project> {
  const contents = await readProjectFile(new Uint8Array(await file.arrayBuffer()));
  return importAsNew(contents, freeName(await deps.projects.list(), contents.manifest.name), deps);
}

export type FileState = "none" | "current" | "missing";

/**
 * Before a file-backed project is shown: "missing" when its file is not there; when the file changed outside the app
 * (another modification time), its content is read into the project again.
 */
export async function syncWithFile(project: Project, deps: Deps = platform): Promise<{ state: FileState; project: Project }> {
  if (!project.filePath || !deps.files.native) return { state: "none", project };
  const modified = await deps.files.stat(project.filePath);
  if (modified === null) return { state: "missing", project };
  // Changes still to save are not lost to the file: Save puts them in it.
  if (modified === project.modified || project.unsaved) return { state: "current", project };
  return { state: "current", project: await openProjectFile(project.filePath, { into: project.id }, deps) };
}

/** The file name of a path, for display. */
export const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** What went wrong with a project file, in the interface language. */
export function fileErrorText(t: Messages, e: unknown): string {
  const f = t.files.errors;
  if (e instanceof ProjectFileError) {
    if (e.code === "newer") return f.newer;
    if (e.code === "too_large") return f.tooLarge;
    if (e.code === "asset") return f.asset;
    return f.invalid;
  }
  const m = e instanceof Error ? e.message : String(e);
  const code = /^(invalid|newer|too_large|not_found|not_allowed):/.exec(m)?.[1];
  switch (code) {
    case "invalid": return f.invalid;
    case "newer": return f.newer;
    case "too_large": return f.tooLarge;
    case "not_found": return f.notFound;
    default: return f.other(m);
  }
}
