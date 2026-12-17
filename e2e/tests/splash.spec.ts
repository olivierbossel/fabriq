import { expect, SAMPLE, test } from "./fixtures";
import type { Page } from "@playwright/test";

/** The F's on screen and how opaque the splash screen is, at each of these times (ms): its clock, held from the start, is set to each, whatever the machine's pace. */
const at = (page: Page, times: number[]) => page.locator(".splash-play").evaluate((splash, times) => {
  const clocks = splash.getAnimations({ subtree: true });
  const seen = times.map((time) => {
    clocks.forEach((a) => (a.currentTime = time));
    const shown = [...splash.querySelectorAll("img")].filter((i) => getComputedStyle(i).opacity === "1").map((i) => i.getAttribute("src"));
    return { shown, opacity: Number(getComputedStyle(splash).opacity) };
  });
  clocks.forEach((a) => a.play());
  return seen;
}, times);

test.describe("Splash screen", () => {
  // As for a person: the app leaves it out of the other tests.
  test.beforeEach(async ({ page }) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false })));

  test("shows at launch, other F's each time, then lets the app be used", async ({ page }) => {
    const launch = async () => {
      await page.goto("/");
      const splash = page.locator(".splash");
      await expect(splash).toBeVisible();
      const drawn = await splash.locator("img").evaluateAll((all) => all.map((i) => i.getAttribute("src")));
      expect(new Set(drawn).size).toBe(12);
      expect(await splash.locator("img").first().evaluate((i) => (i as HTMLElement).offsetWidth)).toBe(200);
      await expect(splash).toHaveCount(0);
      return drawn;
    };
    const first = await launch();
    expect(await launch()).not.toEqual(first);
    await page.getByRole("button", { name: `Open ${SAMPLE}`, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: SAMPLE })).toBeVisible();
  });

  test("twelve F's in 3 s, one at a time, then a fade", async ({ page }) => {
    await page.addInitScript(() => {
      const held = new CSSStyleSheet();
      held.replaceSync(".splash-play, .splash-play > img { animation-play-state: paused !important; }");
      document.adoptedStyleSheets = [held];
    });
    await page.goto("/");
    // Just after each change and just before the next one, then halfway through the fade.
    const seen = await at(page, [...Array.from({ length: 12 }, (_, i) => [i * 250 + 10, i * 250 + 240]).flat(), 3150]);
    expect(seen.map((s) => s.shown.length)).toEqual(seen.map(() => 1));
    const shown = seen.map((s) => s.shown[0]);
    for (let i = 0; i < 24; i += 2) expect(shown[i + 1]).toBe(shown[i]);
    expect(new Set(shown).size).toBe(12);
    expect(shown[24]).toBe(shown[23]);
    expect(seen.slice(0, 24).every((s) => s.opacity === 1)).toBe(true);
    expect(seen[24]!.opacity).toBeGreaterThan(0);
    expect(seen[24]!.opacity).toBeLessThan(1);
    await expect(page.locator(".splash")).toHaveCount(0);
  });
});
