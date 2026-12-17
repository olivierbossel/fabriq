import type { ProjectSummary } from "./projects";

/**
 * One name, one project: a project's folder in the workspace carries its name, and folders on Windows and macOS ignore
 * capitals. Projects outside the workspace (those with a file of their own) don't count.
 */
type Named = Pick<ProjectSummary, "id" | "name" | "filePath">;

const key = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export const sameName = (a: string, b: string): boolean => key(a) === key(b);

/** The project of the workspace that has this name, other than `self`. */
export function nameTaken<P extends Named>(projects: readonly P[], name: string, self?: string): P | null {
  if (!key(name)) return null;
  return projects.find((p) => p.id !== self && !p.filePath && sameName(p.name, name)) ?? null;
}

/** The name itself when it is free, else with a number: "Kitchen 2", "Kitchen (copy 2)". */
export function freeName(projects: readonly Named[], name: string): string {
  const base = name.trim().replace(/\s+/g, " ");
  if (!nameTaken(projects, base)) return base;
  const inside = /^(.*\S) \(([^()]+)\)$/.exec(base);
  for (let n = 2; ; n++) {
    const next = inside ? `${inside[1]} (${inside[2]} ${n})` : `${base} ${n}`;
    if (!nameTaken(projects, next)) return next;
  }
}

/** The projects that share a name with another one: made on two computers at once, or before names were unique. */
export function sharedNames(projects: readonly Named[]): Set<string> {
  const byName = new Map<string, string[]>();
  for (const p of projects) {
    if (p.filePath) continue;
    const ids = byName.get(key(p.name)) ?? [];
    ids.push(p.id);
    byName.set(key(p.name), ids);
  }
  return new Set([...byName.values()].filter((ids) => ids.length > 1).flat());
}

/** Says no when the name was taken since it was checked. */
export function requireFree(projects: readonly Named[], name: string, self?: string): void {
  if (nameTaken(projects, name, self)) throw new Error(`exists: a project is called ${name.trim()}`);
}
