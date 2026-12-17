/**
 * The splash screen (DESIGN.md: Splash screen): a big drawn F over the window while the app starts under it, another one
 * every half second for 3 s, then a 0.3 s fade. Plain DOM, shown before the interface is there. The times are CSS
 * animations (styles.css), which keep their pace while the app loads.
 */

/** How many F's there are (`public/splash/01.webp` …, made by `scripts/splash-images.mjs`). */
export const SPLASH_IMAGES = 80;
/** How many a splash shows: 3 s, one every 0.5 s. */
export const SPLASH_SHOWN = 6;
/** Images that do not load never hold the app back longer than this (ms). */
const LOAD_LIMIT = 1000;

/** `count` different numbers from 1 to `of`, each as likely as any other, in random order. */
export function pickSplash(random: () => number = Math.random, count = SPLASH_SHOWN, of = SPLASH_IMAGES): number[] {
  const all = Array.from({ length: of }, (_, i) => i + 1);
  return Array.from({ length: Math.min(count, of) }, () => all.splice(Math.floor(random() * all.length), 1)[0]!);
}

/** Shows the splash screen, from its start when it is already there. */
export function showSplash(): void {
  document.querySelector(".splash")?.remove();
  const splash = document.createElement("div");
  splash.className = "splash";
  splash.setAttribute("aria-hidden", "true");
  const images = pickSplash().map((n, i) => {
    const img = new Image();
    img.src = `/splash/${String(n).padStart(2, "0")}.webp`;
    img.alt = "";
    img.draggable = false;
    img.style.setProperty("--i", String(i));
    return img;
  });
  splash.append(...images);
  splash.addEventListener("animationend", (e) => {
    if (e.target === splash) splash.remove();
  });
  document.body.append(splash);
  // All are ready before the first shows: none is missing at its turn.
  const loaded = Promise.allSettled(images.map((i) => i.decode()));
  void Promise.race([loaded, new Promise((done) => setTimeout(done, LOAD_LIMIT))]).then(() => splash.classList.add("splash-play"));
}
