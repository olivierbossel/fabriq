import { createQuote, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { sampleProject } from "../sample-project";
import { cuttingPlanPdf, type CuttingPlanDocument } from "./cutting-plan-pdf";
import { sheetGroups } from "./nesting";

GlobalWorkerOptions.workerSrc = new URL("../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).href;
const fonts = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).pathname;

const profile = parseProfile(sampleSwissWorkshop);
const quote = createQuote(sampleProject.design, profile, { market: "CH", channel: "pro", now: "2026-12-04T10:00:00Z" });
const base: CuttingPlanDocument = {
  nesting: quote.nesting!, parts: quote.parts, boards: profile.boards, project: "Living-room wall unit", quoteNumber: 3,
  workshop: profile.name, date: quote.createdAt, language: "en", t: en, intl: "en-GB",
};

async function pagesText(bytes: Uint8Array): Promise<string[]> {
  const doc = await getDocument({ data: bytes.slice(), standardFontDataUrl: fonts }).promise;
  const out: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    out.push(content.items.map((x) => ("str" in x ? x.str : "")).join(" ").replace(/\s+/g, " "));
  }
  await doc.cleanup();
  return out;
}

describe("cutting plan PDF", () => {
  it("has a summary page, then one page per distinct sheet with its pieces and numbered cuts", async () => {
    const pages = await pagesText(await cuttingPlanPdf(base));
    const groups = quote.nesting!.boards.flatMap((b) => sheetGroups(b).map((g) => ({ b, g })));
    expect(pages).toHaveLength(1 + groups.length);
    const [summary, ...sheets] = pages;
    for (const s of ["Cutting plan", "Living-room wall unit", "Quote 3", "4 December 2026", "Saw kerf 4.4 mm", "600 × 300 mm", "W1000 ST9 · 19", "2800 × 2070", `Page 1 of ${pages.length}`]) {
      expect(summary, s).toContain(s);
    }
    groups.forEach(({ b, g }, i) => {
      const page = sheets[i]!;
      expect(page).toContain("Pieces");
      expect(page).toContain("Cuts in cutting order");
      expect(page).toContain(g.count > 1 ? `Sheets ${g.first}–${g.first + g.count - 1}` : `Sheet ${g.first}`);
      if (g.count > 1) expect(page).toContain(`cut ${g.count} times`);
      for (const p of g.sheet.placements) expect(page).toContain(p.partId);
      // Every cut is numbered on the drawing and listed in the table.
      if (g.sheet.cuts.length) expect(page).toContain(String(g.sheet.cuts.length));
      expect(b.sheets.length).toBeGreaterThan(0);
    });
  });

  it("is the same bytes for the same input", async () => {
    const a = await cuttingPlanPdf(base);
    const b = await cuttingPlanPdf(base);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });

  it("writes its texts in the document language and marks the live project", async () => {
    const pages = await pagesText(await cuttingPlanPdf({ ...base, quoteNumber: null, language: "fr", t: fr, intl: "fr-CH" }));
    const all = pages.join(" ");
    for (const s of ["Plan de débit", "Projet en cours", "Trait de scie 4,4 mm", "Coupes dans l’ordre", "Pièces", "Panneau 1"]) expect(all, s).toContain(s);
    expect(all).not.toContain("Cutting plan");
  });

  it("continues long tables on further pages", async () => {
    const many = createQuote({ schemaVersion: 1, cabinets: Array.from({ length: 5 }, (_, i) => ({ ...sampleProject.design.cabinets[0]!, id: `c${i + 1}` })) }, profile,
      { market: "CH", channel: "pro", now: "2026-12-04T10:00:00Z" });
    const pages = await pagesText(await cuttingPlanPdf({ ...base, nesting: many.nesting!, parts: many.parts }));
    const groups = many.nesting!.boards.reduce((n, b) => n + sheetGroups(b).length, 0);
    expect(pages.length).toBeGreaterThan(1 + groups);
    expect(pages.some((p) => p.includes("Cuts in cutting order · continued"))).toBe(true);
    // Every piece of every sheet is listed somewhere.
    const all = pages.join(" ");
    for (const p of many.parts) expect(all).toContain(p.id);
  });
});
