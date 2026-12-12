import { meubleDesign, type CompanyProfile, type ProjectDesignInput } from "@timbr/engine";
import { evaluate } from "./evaluate";
import { thumbnailSvg } from "./thumbnail";

/** A meuble's front view for the switcher: an SVG data URL, its aspect, and its overall size in mm. */
export interface MeublePreview {
  src: string;
  aspect: number;
  width: number;
  height: number;
}

/** Kept per meuble's cabinets (unchanged meubles keep the same array) and the defaults and profile it was drawn with. */
const cache = new WeakMap<object, { key: unknown[]; value: MeublePreview | null }>();

/** The front view of a meuble of the project, or null while it cannot be built. Drawn once per change of the meuble. */
export function meublePreview(project: ProjectDesignInput, meubleId: string, profile: CompanyProfile): MeublePreview | null {
  const m = project.meubles.find((x) => x.id === meubleId);
  if (!m) return null;
  const key = [project.defaults, m.defaults, profile];
  const known = cache.get(m.cabinets);
  if (known && known.key.every((k, i) => k === key[i])) return known.value;
  let value: MeublePreview | null = null;
  const r = evaluate(meubleDesign(project, meubleId), profile, false);
  if (r.build) {
    const t = thumbnailSvg(r.build.cabinets, profile.boards, { side: 160 });
    if (t) {
      const xs = r.build.layout.cabinets;
      const width = Math.round((Math.max(...xs.map((c) => c.x + c.width)) - Math.min(...xs.map((c) => c.x))) * 10) / 10;
      const height = Math.round(Math.max(...xs.map((c) => c.z + c.height)) * 10) / 10;
      value = { src: `data:image/svg+xml;utf8,${encodeURIComponent(t.svg)}`, aspect: t.width / t.height, width, height };
    }
  }
  cache.set(m.cabinets, { key, value });
  return value;
}
