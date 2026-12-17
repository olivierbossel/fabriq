import { expect, test as base, type Download, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** The sample project every first launch starts with. */
export const SAMPLE = "Living-room wall unit";

/** How long a click in the 3D view has to show the piece it hit, before another spot is tried. */
export const MISS_MS = process.env.CI ? 1500 : 400;

export type Step = "Drawing" | "Design" | "Scene" | "Render" | "Build";

/** Helpers bound to one page. Each test runs in a fresh browser context: an empty localStorage, so a first launch. */
export class App {
  constructor(readonly page: Page) {}

  async launch() {
    await this.page.goto("/");
    await expect(this.panels).toBeVisible();
  }

  /** The overlay with the Projects, Textures, Profile and Settings tabs. */
  get panels() {
    return this.page.getByRole("dialog", { name: "Panels" });
  }

  get main() {
    return this.page.getByRole("main");
  }

  async overlayTab(name: "Projects" | "Textures" | "Profile" | "Settings") {
    await this.page.getByRole("tab", { name, exact: true }).click();
    return this.page.getByRole("tabpanel", { name });
  }

  /** Opens an overlay tab from inside a project, through the command palette. */
  async overlayTabFromProject(name: "Projects" | "Textures" | "Profile" | "Settings") {
    await this.command(name === "Profile" ? "Company profile" : name);
    await expect(this.panels).toBeVisible();
    return this.overlayTab(name);
  }

  async openProject(name = SAMPLE) {
    await this.page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
    await expect(this.page.getByRole("heading", { level: 1, name })).toBeVisible();
  }

  /** Launches and opens the sample project (on the Design step). */
  async openSample() {
    await this.launch();
    await this.openProject(SAMPLE);
  }

  async step(name: Step) {
    await this.page.getByRole("radiogroup", { name: "Steps" }).getByRole("radio", { name }).click();
    await expect(this.page.getByRole("radio", { name })).toBeChecked();
  }

  /** Saves the open project. */
  async save() {
    await this.page.getByRole("main").getByRole("button", { name: "Save", exact: true }).click();
    await expect(this.page.getByRole("main").getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  }

  async createProject(name: string, customer = "") {
    await this.page.getByRole("button", { name: "New project" }).first().click();
    const dialog = this.page.getByRole("dialog", { name: "New project" });
    await dialog.getByRole("textbox", { name: "Name" }).fill(name);
    if (customer) await dialog.getByRole("textbox", { name: "Customer" }).fill(customer);
    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(dialog).toBeHidden();
  }

  /** Clicks an item of the Export menu and returns the download. */
  async exportItem(item: RegExp | string): Promise<Download> {
    await this.page.getByRole("button", { name: "Export", exact: true }).click();
    const downloading = this.page.waitForEvent("download");
    await this.page.getByRole("menuitem", { name: item }).click();
    // Closed, so that the next export opens it again rather than catching it closing.
    await expect(this.page.getByRole("menu")).toHaveCount(0);
    return downloading;
  }

  /** Opens the command palette: its top bar button over a project, else ⌘K / Ctrl+K. */
  async palette() {
    const button = this.page.getByRole("button", { name: "Search and commands" });
    if (await button.isVisible()) await button.click();
    else await this.page.keyboard.press("ControlOrMeta+k");
    const dialog = this.page.getByRole("dialog", { name: "Search and commands" });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  /** Runs a command palette entry by typing its name and pressing Enter. */
  async command(text: string) {
    const dialog = await this.palette();
    await dialog.getByRole("combobox").fill(text);
    const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await dialog.getByRole("option", { name: new RegExp(`^${escaped}(\\s|…|$)`) }).first().click();
    await expect(dialog).toBeHidden();
  }

  async storage(key: string): Promise<unknown> {
    return this.page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
  }
}

export async function downloadText(d: Download): Promise<string> {
  const path = await d.path();
  return readFile(path, "utf8");
}

export async function downloadBytes(d: Download): Promise<Buffer> {
  return readFile(await d.path());
}

export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    // Messages stay until the app takes them away itself: without a graphics card, the 4 s they last can be over
    // before the next click. No test waits for one to go by itself. Only their timer is held (Sonner's, which calls
    // onAutoClose): the app's other timers run as they are.
    await page.addInitScript(() => {
      const native = window.setTimeout.bind(window);
      window.setTimeout = ((run: TimerHandler, ms?: number, ...args: unknown[]) =>
        native(run, typeof run === "function" && run.toString().includes("onAutoClose") ? 10 * 60_000 : ms, ...args)) as typeof window.setTimeout;
    });
    // Fail on uncaught errors in the page: a crash behind a still-rendered screen.
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await use(new App(page));
    expect(errors, "uncaught errors in the page").toEqual([]);
  },
});

export { expect };
