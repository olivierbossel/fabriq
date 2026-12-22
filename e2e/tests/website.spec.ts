import { expect, test, type Page } from "@playwright/test";

/**
 * The website (apps/website), built by playwright.config.ts with a fake PostHog key. GitHub, PostHog and the contact
 * function are faked by routes: nothing leaves the machine.
 */

/** Makes the page believe it runs on this system (navigator.platform and userAgentData, which Chromium sets from the real one). */
async function fakeSystem(page: Page, platform: "MacIntel" | "Win32" | "Linux x86_64") {
  const uaPlatform = { MacIntel: "macOS", Win32: "Windows", "Linux x86_64": "Linux" }[platform];
  await page.addInitScript(([p, u]) => {
    Object.defineProperty(navigator, "platform", { get: () => p });
    Object.defineProperty(navigator, "userAgentData", { get: () => ({ platform: u }) });
  }, [platform, uaPlatform] as const);
}

/** Records the requests to PostHog, answered with nothing. */
async function watchPosthog(page: Page) {
  const calls: string[] = [];
  await page.route("https://posthog.e2e.test/**", (route) => {
    calls.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  return calls;
}

/** Answers the consent question so that the banner stays out of the way. */
const consentGiven = (page: Page, choice: "accepted" | "refused" = "refused") =>
  page.addInitScript((c) => localStorage.setItem("fabriq.consent", c), choice);

const release = {
  tag_name: "v9.9.9",
  published_at: "2026-12-01T10:00:00Z",
  html_url: "https://github.com/olivierbossel/timbr-releases/releases/tag/v9.9.9",
  assets: ["Fabriq_9.9.9_aarch64.dmg", "Fabriq_9.9.9_x64-setup.exe", "Fabriq_9.9.9_x64-setup.exe.sig", "Fabriq_9.9.9_x64_en-US.msi", "Fabriq_9.9.9_amd64.AppImage", "Fabriq_9.9.9_amd64.deb", "Fabriq-9.9.9-1.x86_64.rpm", "latest.json"]
    .map((name) => ({ name, size: 120_000_000, browser_download_url: `https://downloads.e2e.test/${name}` })),
};
const fakeGithub = (page: Page, answer: { status: number; body?: unknown }) =>
  page.route("https://api.github.com/repos/olivierbossel/timbr-releases/releases/latest", (route) =>
    route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body ?? {}) }));

test.describe("navigation", () => {
  test.beforeEach(({ page }) => consentGiven(page));

  test("the menu leads to each page, and a feature page tells what the feature does", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("From a drawing to the parts you cut.");
    const menu = page.getByRole("banner").getByRole("navigation", { name: "Menu" });
    for (const [link, heading] of [["Download", "Download Fabriq"], ["Changelog", "Changelog"], ["Contact", "Contact"]] as const) {
      await menu.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    }
    await menu.getByRole("link", { name: "Features" }).click();
    await expect(page).toHaveURL(/\/en\/features\/$/);
    await page.getByRole("main").getByRole("link", { name: /Design editor/ }).click();
    await expect(page).toHaveURL(/\/en\/features\/design\/$/);
    await expect(page.getByRole("main").getByRole("img").first()).toBeVisible();
  });

  test("the language menu opens the same page in another language", async ({ page }) => {
    await page.goto("/en/download/");
    await page.getByLabel("Language: English").click();
    await page.getByRole("link", { name: "Français" }).click();
    await expect(page).toHaveURL(/\/fr\/download\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Télécharger Fabriq");
  });

  test("the changelog lists the versions, newest first", async ({ page }) => {
    await page.goto("/en/changelog/");
    const versions = page.getByRole("main").getByRole("heading", { level: 2 });
    await expect(versions).toContainText(["0.1.4", "0.1.3", "0.1.1", "0.1.0"]);
    // Each release adds its own at the top: newest first, whatever the newest is.
    const shown = (await versions.allTextContents()).map((v) => v.trim());
    const order = (v: string) => v.split(".").reduce((n, part) => n * 1000 + Number(part), 0);
    expect(shown).toEqual([...shown].sort((a, b) => order(b) - order(a)));
  });

  test("an unknown address shows the page-not-found page, with a way home in each language", async ({ page }) => {
    const res = await page.goto("/en/no-such-page/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page does not exist");
    await page.getByRole("link", { name: "Page d’accueil" }).click();
    await expect(page).toHaveURL(/\/fr\/$/);
  });
});

test.describe("root address in French", () => {
  test.use({ locale: "fr-CH" });
  test("sends a French browser to the French site", async ({ page }) => {
    await consentGiven(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/fr\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});

test.describe("download", () => {
  test.beforeEach(({ page }) => consentGiven(page));

  test("the button names the visitor's system and opens its installers", async ({ page }) => {
    await fakeSystem(page, "Win32");
    await fakeGithub(page, { status: 200, body: release });
    await page.goto("/en/");
    const button = page.getByRole("link", { name: "Download for Windows" }).first();
    await expect(button).toBeVisible();
    await button.click();
    await expect(page).toHaveURL(/\/en\/download\/#windows$/);
    const windows = page.locator("#windows");
    await expect(windows).toContainText("For this computer");
    await expect(windows.getByRole("link", { name: /Installer \(\.exe\)/ })).toHaveAttribute("href", "https://downloads.e2e.test/Fabriq_9.9.9_x64-setup.exe");
  });

  test("the list shows the latest release from GitHub, every system, and no signature files", async ({ page }) => {
    await fakeSystem(page, "MacIntel");
    await fakeGithub(page, { status: 200, body: release });
    await page.goto("/en/download/");
    await expect(page.getByRole("main")).toContainText("9.9.9");
    await expect(page.locator("#mac")).toContainText("For this computer");
    const files = page.getByRole("main").locator("a[href^='https://downloads.e2e.test/']");
    await expect(files).toHaveCount(6);
    for (const name of ["Disk image (.dmg)", "Installer (.exe)", "Windows Installer (.msi)", "AppImage", "Debian, Ubuntu (.deb)", "Fedora, openSUSE (.rpm)"]) {
      await expect(page.getByRole("link", { name: new RegExp(`^${name.replace(/[.()]/g, "\\$&")}`) })).toBeVisible();
    }
    // Signatures and update files are not installers.
    await expect(page.locator("a[href$='.sig'], a[href$='latest.json']")).toHaveCount(0);
  });

  test("when GitHub does not answer, the page offers the release page", async ({ page }) => {
    await fakeGithub(page, { status: 500 });
    await page.goto("/en/download/");
    await expect(page.getByRole("link", { name: "All files on GitHub" })).toHaveAttribute("href", /github\.com\/olivierbossel\/timbr-releases\/releases/);
  });
});

/** Opens the contact page and waits for its form to run (Astro drops `ssr` from the island once React has taken over). */
async function openContact(page: Page, hash = "") {
  await page.goto(`/en/contact/${hash}`);
  await page.locator("astro-island:not([ssr])").filter({ has: page.locator("form") }).waitFor();
}

test.describe("contact", () => {
  test.beforeEach(({ page }) => consentGiven(page));

  test("sends the form and says it is on its way", async ({ page }) => {
    let sent: Record<string, unknown> | null = null;
    await page.route("**/api/contact", (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
    });
    await openContact(page);
    await page.getByLabel("Name").fill("Anna Muster");
    await page.getByLabel("Workshop").fill("Muster AG");
    await page.getByLabel("Email").fill("anna@example.test");
    await page.getByLabel("Message").fill("We would like to try one of our drawings.");
    await page.getByLabel("I'd like a demo").check();
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("status")).toContainText("Your message is on its way");
    expect(sent).toMatchObject({ name: "Anna Muster", workshop: "Muster AG", email: "anna@example.test", demo: true, lang: "en" });
    await page.getByRole("button", { name: "Send another message" }).click();
    await expect(page.getByLabel("Name")).toBeVisible();
  });

  test("names the fields to correct, and sends nothing", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/contact", (route) => { calls++; return route.fulfill({ status: 200, body: "{}" }); });
    await openContact(page);
    await page.getByLabel("Email").fill("not an address");
    await page.getByLabel("Message").fill("short");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await expect(page.getByText("Enter an email address we can answer")).toBeVisible();
    await expect(page.getByText("Write a message of at least 10 characters.")).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
    expect(calls).toBe(0);
  });

  test("says so when the message could not be sent, and keeps what was typed", async ({ page }) => {
    await page.route("**/api/contact", (route) => route.fulfill({ status: 502, body: '{"error":"send"}' }));
    await openContact(page);
    await page.getByLabel("Name").fill("Anna Muster");
    await page.getByLabel("Email").fill("anna@example.test");
    await page.getByLabel("Message").fill("We would like to try one of our drawings.");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("alert")).toContainText("could not be sent");
    await expect(page.getByLabel("Message")).toHaveValue("We would like to try one of our drawings.");
  });

  test("the demo link ticks the demo box", async ({ page }) => {
    await openContact(page, "#demo");
    await expect(page.getByLabel("I'd like a demo")).toBeChecked();
  });
});

test.describe("consent", () => {
  test("refused: PostHog never loads, and the answer is kept after a reload", async ({ page }) => {
    const calls = await watchPosthog(page);
    await page.goto("/en/");
    const banner = page.getByRole("dialog", { name: "Visit statistics" });
    await expect(banner).toBeVisible();
    await page.waitForTimeout(500);
    expect(calls).toEqual([]);
    await banner.getByRole("button", { name: "Refuse" }).click();
    await expect(banner).toBeHidden();
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(banner).toBeHidden();
    expect(calls).toEqual([]);
  });

  test("accepted: PostHog loads, now and after a reload", async ({ page }) => {
    const calls = await watchPosthog(page);
    await page.goto("/en/");
    await page.getByRole("dialog", { name: "Visit statistics" }).getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => calls.length).toBeGreaterThan(0);
    calls.length = 0;
    await page.reload();
    await expect(page.getByRole("dialog", { name: "Visit statistics" })).toBeHidden();
    await expect.poll(() => calls.length).toBeGreaterThan(0);
  });

  test("the footer asks again, and refusing then stops PostHog", async ({ page }) => {
    await consentGiven(page, "accepted");
    const calls = await watchPosthog(page);
    await page.goto("/en/");
    await expect.poll(() => calls.length).toBeGreaterThan(0);
    await page.getByRole("contentinfo").getByRole("button", { name: "Cookie settings" }).click();
    await page.getByRole("dialog", { name: "Visit statistics" }).getByRole("button", { name: "Refuse" }).click();
    expect(await page.evaluate(() => localStorage.getItem("fabriq.consent"))).toBe("refused");
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("ph_")))).toEqual([]);
  });
});

test.describe("legal pages", () => {
  test.beforeEach(({ page }) => consentGiven(page));

  test("each is reached from the footer, in the page's language", async ({ page }) => {
    await page.goto("/de/");
    const footer = page.getByRole("contentinfo");
    const pages: [RegExp, RegExp][] = [
      [/Impressum/, /Impressum/],
      [/Datenschutz/, /Datenschutz/],
      [/Nutzungsbedingungen/, /Nutzungsbedingungen/],
      [/Softwarelizenz/, /Softwarelizenz/],
      [/Lizenzen Dritter/, /Lizenzen Dritter/],
    ];
    for (const [link, heading] of pages) {
      await footer.getByRole("link", { name: link }).click();
      await expect(page).toHaveURL(/\/de\/legal\//);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    }
  });

  test("the privacy policy names the services, and the licence the check before cutting", async ({ page }) => {
    await page.goto("/en/legal/privacy/");
    for (const service of ["Cloudflare", "PostHog", "Resend", "Turnstile", "GitHub", "Hugging Face", "mtextur"]) {
      await expect(page.getByRole("main")).toContainText(service);
    }
    await expect(page.getByRole("main")).toContainText("Fabriq Ltd");
    await page.goto("/en/legal/licence/");
    await expect(page.getByRole("heading", { name: "6. Check before you cut" })).toBeVisible();
  });

  test("the third-party page lists the app's open-source software", async ({ page }) => {
    await page.goto("/en/legal/third-party/");
    await expect(page.getByRole("link", { name: "llama.cpp (llama-server)" })).toBeVisible();
    await page.getByText("JavaScript packages").click();
    await expect(page.getByRole("link", { name: "react", exact: true })).toBeVisible();
  });
});
