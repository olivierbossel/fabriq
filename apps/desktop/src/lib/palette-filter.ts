/** Text as it is compared: no case, no accents, straight apostrophes. */
export const plain = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/’/g, "'").toLowerCase();

/** The words of a text: what stands between spaces and punctuation ("Open a workspace…" has three). */
const wordsOf = (s: string): string[] => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * What the palette lists: the entries whose words hold everything typed (a whole word before the start of one, before
 * the inside of one; a shorter name first). Scattered letters do not count: cmdk orders entries within their group only,
 * so loose matches in the first groups would hide the entry meant.
 * Compared with the entry's keywords, what the user reads, when it has some: its value may hold ids.
 */
export function paletteFilter(value: string, search: string, keywords?: string[]): number {
  const typed = wordsOf(search);
  if (!typed.length) return 1;
  const words = wordsOf(keywords?.length ? keywords.join(" ") : value);
  let sum = 0;
  for (const w of typed) {
    const best = words.reduce((b, x) => Math.max(b, x === w ? 1 : x.startsWith(w) ? 0.9 : x.includes(w) ? 0.6 : 0), 0);
    if (!best) return 0;
    sum += best;
  }
  return (sum / typed.length) * (0.9 + 0.1 / words.length);
}
