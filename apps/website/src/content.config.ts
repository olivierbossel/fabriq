import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const lang = z.enum(["en", "fr", "de", "it"]);

/** One file per version and language: content/changelog/<version>.<lang>.md. */
const changelog = defineCollection({
  loader: glob({ base: "./src/content/changelog", pattern: "*.md" }),
  schema: z.object({ version: z.string(), lang, date: z.coerce.date() }),
});

/** One file per document and language: content/legal/<doc>.<lang>.md. Publisher details: src/lib/company.ts. */
const legal = defineCollection({
  loader: glob({ base: "./src/content/legal", pattern: "*.md" }),
  schema: z.object({ doc: z.enum(["notice", "privacy", "terms", "licence", "third-party"]), lang, title: z.string(), updated: z.coerce.date() }),
});

export const collections = { changelog, legal };
