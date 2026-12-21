import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGS } from "@/i18n";
import { COMPANY, fillCompany } from "@/lib/company";
import { renderMarkdown } from "@/lib/markdown";

const dir = (name: string) => new URL(`../src/content/${name}/`, import.meta.url);
const files = (name: string) => readdirSync(dir(name)).filter((f) => f.endsWith(".md"));
const read = (name: string, file: string) => readFileSync(new URL(file, dir(name)), "utf8");

describe.each(["legal", "changelog"])("%s", (collection) => {
  const all = files(collection);
  const docs = [...new Set(all.map((f) => f.replace(/\.(en|fr|de|it)\.md$/, "")))];
  it.each(docs)("%s exists in every language", (doc) => {
    expect(LANGS.filter((l) => !all.includes(`${doc}.${l}.md`))).toEqual([]);
  });
  it.each(all)("%s declares its own language and says Fabriq", (file) => {
    const text = read(collection, file);
    expect(text).toMatch(new RegExp(`^lang: ${file.split(".").at(-2)}$`, "m"));
    expect(text).not.toMatch(/timbr/i);
  });
});

describe("legal documents", () => {
  const legal = files("legal");
  it.each(legal)("%s only uses known publisher fields", (file) => {
    const tokens = [...read("legal", file).matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    expect(tokens.filter((t) => !(t! in COMPANY))).toEqual([]);
  });
  it("fills in the publisher and drops the source comments", () => {
    expect(fillCompany("{company}, {unknown}")).toBe("Fabriq Ltd, {unknown}");
    const html = renderMarkdown("<!-- review -->\n## Publisher\n\n{company}\n{email}");
    expect(html).not.toContain("review");
    expect(html).toContain("Fabriq Ltd<br>");
  });
});
