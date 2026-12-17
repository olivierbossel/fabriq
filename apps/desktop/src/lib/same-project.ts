import type { ProjectRef } from "@timbr/project-file";
import type { FolderLocation } from "./folders/api";
import type { ProjectSummary } from "./projects";

/** What a file, or a project outside the workspace, says of where it comes from. */
export interface Origin {
  createdAt: string;
  project?: ProjectRef | null | undefined;
}

/**
 * The project of the workspace a file is of: the one it was made from, or the one created at the very same moment
 * (files from before they named their project, and those saved in another workspace). A duplicate has a date of its own.
 */
export function sameProject<P extends Pick<ProjectSummary, "id" | "createdAt" | "filePath">>(projects: readonly P[], origin: Origin, workspace: string | null): P | null {
  const inside = projects.filter((p) => !p.filePath);
  const named = origin.project && origin.project.workspace === workspace ? inside.find((p) => p.id === origin.project!.id) : undefined;
  if (named) return named;
  const at = Date.parse(origin.createdAt);
  const dated = Number.isNaN(at) ? [] : inside.filter((p) => Date.parse(p.createdAt) === at);
  return dated.length === 1 ? dated[0]! : null;
}

/** The path inside a folder of this computer, with `/`; null when it is not in it. Windows and macOS take no notice of capitals. */
export function pathInside(folder: string, path: string): string | null {
  const plain = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "").normalize("NFC");
  const [root, p] = [plain(folder), plain(path)];
  return root && p.toLowerCase().startsWith(`${root.toLowerCase()}/`) ? p.slice(root.length + 1) : null;
}

/** Where files of a connected folder can be named from this computer: its path, or that of a share once mounted. */
export function foldersOnDisk(folder: FolderLocation | null): string[] {
  if (!folder) return [];
  if (folder.kind === "local") return [folder.path];
  const on = [folder.share, folder.path].filter(Boolean).join("/");
  return [`//${folder.server}/${on}`, `/Volumes/${on}`];
}

/** The path inside the workspace's folder; null for a place outside it. */
export function inWorkspace(folder: FolderLocation | null, path: string): string | null {
  for (const root of foldersOnDisk(folder)) {
    const inside = pathInside(root, path);
    if (inside !== null) return inside;
  }
  return null;
}
