import type { ImageMetadata } from "astro";
import type { Lang } from "@/i18n";
import type { Screen } from "./features";

/** Every capture made by scripts/capture.mjs: src/assets/screens/<lang>/<theme>/<screen>.webp. */
const files = import.meta.glob<{ default: ImageMetadata }>("/src/assets/screens/*/*/*.webp", { eager: true });

export type Theme = "light" | "dark";

/** The capture of a screen in a language and theme; English, then the light theme, when it is missing. */
export function screen(lang: Lang, theme: Theme, name: Screen): ImageMetadata {
  const tries = [`${lang}/${theme}`, `en/${theme}`, `${lang}/light`, "en/light"];
  for (const t of tries) {
    const file = files[`/src/assets/screens/${t}/${name}.webp`];
    if (file) return file.default;
  }
  throw new Error(`No capture of the screen "${name}": run pnpm --filter @timbr/website capture`);
}
