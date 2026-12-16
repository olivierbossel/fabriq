import { defaultFilter } from "cmdk";

/** Text as it is compared: no case, no accents, straight apostrophes. */
export const plain = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/’/g, "'").toLowerCase();

/**
 * The palette's order. An entry whose words hold everything typed comes first (a whole word, then the start of one,
 * then the inside of one; a shorter name first); entries that only have the letters scattered come after all of them.
 * Compared with the entry's keywords, what the user reads, when it has some: its value may hold ids.
 */
export function paletteFilter(value: string, search: string, keywords?: string[]): number {
  const typed = plain(search).split(/\s+/).filter(Boolean);
  if (!typed.length) return 1;
  const words = plain(keywords?.length ? keywords.join(" ") : value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let sum = 0;
  for (const w of typed) {
    const best = words.reduce((b, x) => Math.max(b, x === w ? 1 : x.startsWith(w) ? 0.9 : x.includes(w) ? 0.6 : 0), 0);
    if (!best) return defaultFilter(value, search, keywords) * 0.1;
    sum += best;
  }
  return (sum / typed.length) * (0.9 + 0.1 / words.length);
}
