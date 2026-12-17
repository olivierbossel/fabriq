import type { ProfileLink, ProjectFileContents } from "@timbr/project-file";
import type { AssetRole } from "../projects";

/**
 * A project's rows, as an item travels (`items.ts`), read and changed without knowing which store they are from: the
 * shell's columns are `design`, `media_type`…, the preview's `designJson`, `mediaType`….
 */
export interface ProjectContent {
  name: string;
  customer: string;
  notes: string;
  createdAt: string;
  design: unknown;
  /** JSON text, or nothing. */
  scene: string | null;
  profileLink: ProfileLink | null;
  /** A PNG as a data URL. */
  thumbnail: string | null;
  assets: ContentAsset[];
}
export interface ContentAsset { sha256: string; name: string; mediaType: string; role: AssetRole; meuble: string | null; /** When it was added. */ at: string }

type Row = Record<string, unknown>;
interface Rows { projects: Row[]; project_assets: Row[]; quotes: Row[] }

const text = (v: unknown): string => (typeof v === "string" ? v : "");
const orNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export function contentOf(data: unknown): ProjectContent {
  const { projects, project_assets } = data as Rows;
  const p = projects[0]!;
  const link = p.profileLink ?? p.profile_link ?? null;
  return {
    name: text(p.name), customer: text(p.customer), notes: text(p.notes), createdAt: text(p.createdAt ?? p.created_at),
    design: JSON.parse(text(p.designJson ?? p.design)), scene: orNull(p.sceneJson ?? p.scene),
    profileLink: typeof link === "string" ? (JSON.parse(link) as ProfileLink) : (link as ProfileLink | null),
    thumbnail: orNull(p.thumbnail),
    assets: project_assets.map((a) => ({
      sha256: text(a.sha256), name: text(a.name), mediaType: text(a.mediaType ?? a.media_type), role: text(a.role) as AssetRole, meuble: orNull(a.meubleId ?? a.meuble_id), at: text(a.addedAt ?? a.added_at),
    })),
  };
}

/** The rows with what a project file says in place of what they said; the quotes, which it does not have, stay. */
export function withFile(data: unknown, c: ProjectFileContents, at: string): unknown {
  const rows = structuredClone(data) as Rows;
  const p = rows.projects[0]!;
  const shell = "design" in p;
  const set = (preview: string, column: string, v: unknown) => void (p[shell ? column : preview] = v);
  Object.assign(p, { name: c.manifest.name, customer: c.manifest.customer, notes: c.manifest.notes });
  set("designJson", "design", JSON.stringify(c.design));
  set("sceneJson", "scene", JSON.stringify(c.scene));
  set("updatedAt", "updated_at", at);
  const maps = new Set(c.textures.flatMap((t) => Object.values(t.maps).map((m) => (m as { sha256?: string } | undefined)?.sha256)));
  rows.project_assets = c.assets.filter((a) => !(a.role === "texture" && maps.has(a.sha256))).map((a) => {
    const known = rows.project_assets.find((x) => x.sha256 === a.sha256);
    const added = known?.addedAt ?? known?.added_at ?? at;
    return shell
      ? { sha256: a.sha256, name: a.name, media_type: a.mediaType, size: a.size, role: a.role, added_at: added, meuble_id: a.meuble ?? null }
      : { sha256: a.sha256, name: a.name, mediaType: a.mediaType, size: a.size, role: a.role, addedAt: added, meubleId: a.meuble ?? null };
  });
  return rows;
}
