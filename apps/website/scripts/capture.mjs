#!/usr/bin/env node
/**
 * Captures the app's screens for the website, in every language and theme: `pnpm --filter @timbr/website capture`.
 *
 * Starts the app's browser preview (Vite dev server of apps/desktop) on a port of its own, or uses CAPTURE_URL when one
 * is given (a running `pnpm dev:web`). Each screen is reached through the interface in English, then the app switches
 * to the target language in place (the same channel the app uses when a workspace's settings change), so dialogs stay
 * open. The demo project is the app's own sample, renamed for each language; the drawing read in the Drawing step is a
 * synthetic drawing (scripts/demo/), and its reading is a prepared answer from a fake AI service, as in the end-to-end
 * tests: no real model is called.
 *
 * Writes WebP files to src/assets/screens/<lang>/<theme>/<name>.webp (2× density) and, with --videos, short muted
 * loops to public/videos/<lang>/<name>.{mp4,webm} with a poster (needs ffmpeg).
 *
 * Options: --only <name,name>  --lang <en,fr>  --theme <light,dark>  --videos  --no-shots
 */
import { spawn, execFileSync } from "node:child_process";
import { mkdir, readFile, rm, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createServer } from "node:net";
import { chromium } from "@playwright/test";

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, "..");
const repo = join(site, "../..");
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; };
const LANGS = (option("lang") ?? "en,fr,de,it").split(",");
const THEMES = (option("theme") ?? "light,dark").split(",");
const ONLY = option("only")?.split(",");
const VIDEOS = args.includes("--videos");
const SHOTS = !args.includes("--no-shots");

const VIEWPORT = { width: 1440, height: 900 };
const GL = process.platform === "darwin" ? ["--use-angle=metal", "--ignore-gpu-blocklist"]
  : process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"]
  : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

/** The sample project, named in each language. Made-up demo furniture: no customer. */
const DEMO = {
  en: { project: "Living-room wall unit", customer: "Demo project", cabinet: "Wall unit" },
  fr: { project: "Meuble de séjour", customer: "Projet de démonstration", cabinet: "Meuble mural" },
  de: { project: "Wohnwand", customer: "Demoprojekt", cabinet: "Wandschrank" },
  it: { project: "Parete attrezzata", customer: "Progetto dimostrativo", cabinet: "Mobile a parete" },
};
const SAMPLE = { project: "Living-room wall unit", customer: "Sample project", cabinet: "Wall unit" };

const drawing = await readFile(join(here, "demo/sideboard.png"));
const reading = JSON.parse(await readFile(join(here, "demo/sideboard.reading.json"), "utf8"));

// ---------------------------------------------------------------------------------------------------------------------
// The app

async function freePort() {
  return new Promise((resolve) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
}

async function startApp() {
  if (process.env.CAPTURE_URL) return { url: process.env.CAPTURE_URL, stop() {} };
  const port = await freePort();
  const child = spawn("pnpm", ["--filter", "@timbr/desktop", "exec", "vite", "--port", String(port), "--strictPort", "--bypass-lock"], { cwd: repo, stdio: "ignore" });
  const url = `http://localhost:${port}`;
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(url)).ok) return { url, stop: () => child.kill() }; } catch { /* starting */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error("The app's dev server did not start");
}

/** A fresh browser context on the demo project, named for `lang`, in `theme`; the interface stays in English. */
async function open(browser, url, lang, theme, { video } = {}) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    locale: "en-US",
    colorScheme: theme,
    reducedMotion: "no-preference",
    ...(video ? { recordVideo: { dir: video, size: VIEWPORT } } : {}),
  });
  await context.addInitScript(({ theme }) => {
    localStorage.setItem("timbr.locale", "en");
    localStorage.setItem("timbr.theme", theme);
    // A fake AI service that reads images: the Drawing step's reading comes from it (see the route below).
    const ok = { ok: true };
    localStorage.setItem("timbr.settings.ai", JSON.stringify({
      version: 1,
      providers: [{ id: "demo", kind: "openai_compatible", name: "Demo", baseUrl: "http://ai.demo/v1", checks: { "vision-model": { checkedAt: "2026-12-01", results: { text: ok, vision: ok, json: ok } } } }],
      routes: { drawing_intake: { providerId: "demo", model: "vision-model" } },
    }));
  }, { theme });
  await context.route("http://ai.demo/**", async (route) => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    await new Promise((r) => setTimeout(r, 1200));
    return route.fulfill({ status: 200, headers: cors, json: { choices: [{ message: { content: JSON.stringify({ design: reading, notes: [], uncertain: [] }) } }] } });
  });
  const page = await context.newPage();
  // Messages stay as long as the screen is taken (as in e2e/tests/fixtures.ts).
  await page.addInitScript(() => {
    const native = window.setTimeout.bind(window);
    window.setTimeout = ((run, ms, ...rest) => native(run, typeof run === "function" && run.toString().includes("onAutoClose") ? 600_000 : ms, ...rest));
  });
  await page.goto(url);
  await page.getByRole("dialog", { name: "Panels" }).waitFor({ timeout: 90_000 });
  // The sample, renamed for the language.
  const names = DEMO[lang];
  await page.evaluate(({ names, sample }) => {
    const doc = JSON.parse(localStorage.getItem("timbr.projects"));
    for (const p of doc.projects) {
      if (p.name !== sample.project) continue;
      p.name = names.project;
      p.customer = names.customer;
      p.designJson = p.designJson.replaceAll(JSON.stringify(sample.cabinet), JSON.stringify(names.cabinet));
    }
    localStorage.setItem("timbr.projects", JSON.stringify(doc));
  }, { names, sample: SAMPLE });
  await page.reload();
  return { context, page, names };
}

/** Switches the interface language in place, as the app does when a workspace's settings change. */
async function language(page, lang) {
  await page.evaluate(async (lang) => {
    localStorage.setItem("timbr.locale", lang);
    const events = await import("/src/lib/workspace/events.ts");
    events.settingsApplied.emit();
  }, lang);
  await page.waitForFunction((lang) => document.documentElement.lang === lang, lang);
  await page.waitForTimeout(600);
}

async function home(page, names) {
  const panels = page.getByRole("dialog", { name: "Panels" });
  const heading = page.getByRole("heading", { level: 1, name: names.project });
  await Promise.race([panels.waitFor({ timeout: 90_000 }), heading.waitFor({ timeout: 90_000 })]).catch(() => {});
  if (await panels.isVisible()) {
    await page.getByRole("tab", { name: "Projects", exact: true }).click();
    await page.getByRole("button", { name: `Open ${names.project}`, exact: true }).click();
  }
  await heading.waitFor();
}

/** Sets the fronts of the 3D view open or closed (the choice is kept between visits, so it is set each time). */
async function fronts(page, open) {
  const button = page.getByRole("button", { name: "Open fronts" });
  await button.waitFor();
  const pressed = (await button.getAttribute("aria-pressed")) === "true";
  if (pressed !== open) await button.click();
  await page.waitForTimeout(2400);
}

/** Hides the box around a line of text that only the browser preview shows. */
async function hide(page, text) {
  const line = page.getByText(text, { exact: true }).first();
  if (await line.count()) await line.evaluate((el) => { (el.closest("[role=status], [role=note], .rounded-md, .rounded-lg") ?? el).style.display = "none"; });
}

async function step(page, name) {
  await page.getByRole("radiogroup", { name: "Steps" }).getByRole("radio", { name }).click();
  await page.waitForTimeout(1500);
}

async function command(page, text) {
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Search and commands" });
  await dialog.waitFor();
  await dialog.getByRole("combobox").fill(text);
  await dialog.getByRole("option", { name: new RegExp(`^${text}(\\s|…|$)`) }).first().click();
  await dialog.waitFor({ state: "hidden" });
}

async function overlay(page, tab) {
  await command(page, tab === "Profile" ? "Company profile" : tab);
  await page.getByRole("dialog", { name: "Panels" }).waitFor();
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.waitForTimeout(700);
  return page.getByRole("tabpanel", { name: tab });
}

// ---------------------------------------------------------------------------------------------------------------------
// The screens. Each one is reached in English from the open demo project; the returned function, if any, undoes what
// the language switch would lose.

const screens = {
  async design({ page }) { await step(page, "Design"); await fronts(page, false); },
  async "design-open"({ page }) { await step(page, "Design"); await fronts(page, true); },
  async build({ page }) { await step(page, "Build"); },
  async "build-sheets"({ page }) {
    await step(page, "Build");
    await page.getByRole("radio", { name: "Sheets" }).or(page.getByRole("button", { name: "Sheets", exact: true })).first().click();
    await page.waitForTimeout(1500);
  },
  async "build-3d"({ page }) {
    await step(page, "Build");
    await page.getByRole("radio", { name: "3D", exact: true }).or(page.getByRole("button", { name: "3D", exact: true })).first().click();
    await page.waitForTimeout(2500);
  },
  async hardware({ page }) {
    await step(page, "Build");
    await page.getByRole("complementary", { name: "Project details" }).getByRole("tab", { name: /^Hardware/ }).click();
    await page.waitForTimeout(800);
  },
  async export({ page }) {
    await step(page, "Build");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await page.getByRole("menu").waitFor();
    await page.waitForTimeout(400);
  },
  async drawing({ page }) {
    await step(page, "Drawing");
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Choose a file…" }).click();
    await (await choosing).setFiles({ name: "sideboard.png", mimeType: "image/png", buffer: drawing });
    const conversion = page.getByRole("dialog", { name: /sideboard\.png/ });
    await conversion.getByRole("button", { name: "Read the drawing" }).click();
    await conversion.getByRole("list", { name: "Versions" }).getByText("v1", { exact: true }).waitFor({ timeout: 30_000 });
    await page.waitForTimeout(2500);
  },
  async scene({ page }) { await step(page, "Scene"); await page.waitForTimeout(2500); },
  async "room-plan"({ page }) {
    await step(page, "Scene");
    await page.getByRole("complementary", { name: "Scene settings" }).getByRole("button", { name: "Draw a plan" }).click();
    await page.getByRole("dialog", { name: "Room plan" }).waitFor();
    await page.waitForTimeout(1500);
  },
  async render({ page }) { await step(page, "Render"); await page.waitForTimeout(4000); },
  async profile({ page }) { await overlay(page, "Profile"); },
  async rules({ page }) {
    const profile = await overlay(page, "Profile");
    await profile.getByRole("complementary", { name: "Profile sections" }).getByRole("button", { name: /^Drawing rules/ }).click();
    await page.waitForTimeout(800);
  },
  async "ai-models"({ page }) {
    const settings = await overlay(page, "Settings");
    await settings.getByRole("button", { name: "AI models" }).click();
    await page.waitForTimeout(800);
    // The browser preview says local models need the desktop app; the desktop app, which this picture stands for,
    // does not show that line.
    await hide(page, "Local models need the desktop app.");
  },
  async boards({ page }) {
    const profile = await overlay(page, "Profile");
    await profile.getByRole("button", { name: /^Boards/ }).click();
    await page.waitForTimeout(800);
  },
  async "build-textures"({ page }) {
    await step(page, "Build");
    await page.getByRole("button", { name: "Textures", exact: true }).click();
    await page.waitForTimeout(1800);
  },
  async projects({ page }) { await overlay(page, "Projects"); },
  async palette({ page }) {
    await step(page, "Design");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("dialog", { name: "Search and commands" }).waitFor();
    await page.waitForTimeout(500);
  },
};

// ---------------------------------------------------------------------------------------------------------------------
// Videos: short loops, recorded in each language (light theme). The interface is already in the target language while
// they record, so they click its own labels (from apps/desktop/src/i18n: shortcuts.*.ts steps, editor3d.*.ts, *.ts
// sheets mode).

const LABELS = {
  en: { steps: ["Drawing", "Design", "Scene", "Render", "Build"], sheets: "Sheets", openFronts: "Open fronts" },
  fr: { steps: ["Plan", "Conception", "Scène", "Rendu", "Fabrication"], sheets: "Débit", openFronts: "Ouvrir les façades" },
  de: { steps: ["Plan", "Entwurf", "Szene", "Rendering", "Fertigung"], sheets: "Zuschnitt", openFronts: "Fronten öffnen" },
  it: { steps: ["Disegno", "Progetto", "Scena", "Rendering", "Produzione"], sheets: "Taglio", openFronts: "Apri frontali" },
};
const stepIn = async (page, label) => { await page.getByRole("radio", { name: label, exact: true }).click(); };
const sheetsIn = (page, label) => page.getByRole("radio", { name: label, exact: true }).or(page.getByRole("button", { name: label, exact: true })).first();

/** The poster of each video, in seconds from its start: a frame that shows what the video is about. */
const POSTER = { steps: 7, "open-fronts": 2.5 };

const videos = {
  /** The four steps of a project, ending on the cutting plan. */
  async steps({ page, l }) {
    await page.waitForTimeout(800);
    for (const s of l.steps.slice(2)) { await stepIn(page, s); await page.waitForTimeout(1800); }
    await sheetsIn(page, l.sheets).click();
    await page.waitForTimeout(2500);
  },
  /** Fronts opening and closing in the 3D view. */
  async "open-fronts"({ page, l }) {
    const button = page.getByRole("button", { name: l.openFronts });
    if ((await button.getAttribute("aria-pressed")) === "true") { await button.click(); }
    await page.waitForTimeout(1200);
    await button.click();
    await page.waitForTimeout(2600);
    await button.click();
    await page.waitForTimeout(2200);
  },
};

// ---------------------------------------------------------------------------------------------------------------------

const app = await startApp();
const browser = await chromium.launch({ args: GL });
const failures = [];
try {
  if (SHOTS) {
    for (const theme of THEMES) for (const lang of LANGS) {
      const { context, page, names } = await open(browser, app.url, lang, theme);
      for (const [name, reach] of Object.entries(screens)) {
        if (ONLY && !ONLY.includes(name)) continue;
        try {
          await page.goto(app.url);
          await home(page, names);
          await reach({ page });
          await language(page, lang);
          const dir = join(site, "src/assets/screens", lang, theme);
          await mkdir(dir, { recursive: true });
          const png = join(dir, `${name}.png`);
          await page.screenshot({ path: png, animations: "disabled", caret: "hide" });
          execFileSync("cwebp", ["-quiet", "-q", "88", "-m", "6", png, "-o", join(dir, `${name}.webp`)]);
          await rm(png);
          console.log(`✓ ${lang} ${theme} ${name}`);
        } catch (e) {
          failures.push(`${lang} ${theme} ${name}: ${e.message.split("\n")[0]}`);
          console.log(`✗ ${lang} ${theme} ${name}: ${e.message.split("\n")[0]}`);
        }
      }
      await context.close();
    }
  }
  if (VIDEOS) {
    for (const lang of LANGS) for (const [name, act] of Object.entries(videos)) {
      if (ONLY && !ONLY.includes(name)) continue;
      const tmp = join(site, ".impeccable/tmp/video");
      await rm(tmp, { recursive: true, force: true });
      const created = Date.now();
      const { context, page, names } = await open(browser, app.url, lang, "light", { video: tmp });
      try {
        await home(page, names);
        if (name === "open-fronts") await step(page, "Design");
        await language(page, lang);
        const from = ((Date.now() - created) / 1000 + 0.2).toFixed(2);
        await act({ page, l: LABELS[lang] });
        await context.close();
        const [file] = await readdir(tmp);
        const out = join(site, "public/videos", lang);
        await mkdir(out, { recursive: true });
        const raw = join(tmp, file);
        // From the moment the interface is in the target language; 1440 wide, no sound.
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", from, "-i", raw, "-an", "-vf", "scale=1440:-2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-movflags", "+faststart", join(out, `${name}.mp4`)]);
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", from, "-i", raw, "-an", "-vf", "scale=1440:-2", "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "0", join(out, `${name}.webm`)]);
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(Number(from) + (POSTER[name] ?? 0.1)), "-i", raw, "-frames:v", "1", "-vf", "scale=1440:-2", join(out, `${name}.jpg`)]);
        console.log(`✓ video ${lang} ${name}`);
      } catch (e) {
        failures.push(`video ${lang} ${name}: ${e.message.split("\n")[0]}`);
        console.log(`✗ video ${lang} ${name}: ${e.message.split("\n")[0]}`);
        await context.close().catch(() => {});
      }
    }
  }
} finally {
  await browser.close();
  app.stop();
}
if (failures.length) {
  console.error(`\n${failures.length} failed:\n${failures.join("\n")}`);
  process.exit(1);
}
