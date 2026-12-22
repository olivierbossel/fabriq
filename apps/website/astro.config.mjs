import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

/** The site's public address: set SITE_URL in Cloudflare Pages once the domain is chosen. */
const site = process.env.SITE_URL ?? "https://fabriq.pages.dev";

export default defineConfig({
  site,
  output: "static",
  // The end-to-end tests build into a folder of their own, with fake analytics settings (e2e/playwright.config.ts).
  outDir: process.env.SITE_OUT_DIR ?? "./dist",
  trailingSlash: "always",
  i18n: {
    locales: ["en", "fr", "de", "it"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    react(),
    sitemap({ i18n: { defaultLocale: "en", locales: { en: "en", fr: "fr", de: "de", it: "it" } } }),
  ],
  vite: { plugins: [tailwindcss()] },
});
