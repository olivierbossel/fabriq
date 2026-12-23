import { createBuild, parseProfile, sampleSwissWorkshop, setPieceFinish } from "@timbr/engine";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { sampleDesign } from "../sample-project";
import { cuttingPlanPdf, type CuttingPlanDocument } from "./cutting-plan-pdf";
import { sheetGroups } from "./nesting";
import { sheetFill } from "./textures/flat";
import { loadTiles } from "./textures/pdf-fill";
import { readFileSync } from "node:fs";

GlobalWorkerOptions.workerSrc = new URL("../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).href;
const fonts = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).pathname;

const profile = parseProfile(sampleSwissWorkshop);
const build = createBuild(sampleDesign, profile);
const base: CuttingPlanDocument = {
  build: { parts: build.parts, nesting: build.nesting! }, boards: profile.boards, project: "Living-room wall unit",
  workshop: profile.name, date: "2026-12-04T10:00:00.000Z", language: "en", t: en, intl: "en-GB",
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
  it("names the shape of a kerf-bent part, cut after nesting its blank", async () => {
    const console_ = { schemaVersion: 2 as const, cabinets: [{ id: "c1", width: 1000, height: 800, depth: 350, base: { kind: "none" as const }, back: { kind: "none" as const }, corners: { topLeft: { radius: 120, method: "kerf" as const }, topRight: { radius: 120, method: "kerf" as const } }, columns: [{ id: "col0", root: { id: "sec0" } }] }] };
    const b = createBuild(console_, profile);
    const bytes = await cuttingPlanPdf({ ...base, build: { parts: b.parts, nesting: b.nesting! } });
    expect((await pagesText(bytes)).join(" ")).toMatch(/× 350\.?0? · 2 bends/);
  });


  it("has a summary page, then one page per distinct sheet with its pieces and numbered cuts", async () => {
    const pages = await pagesText(await cuttingPlanPdf(base));
    const groups = build.nesting!.boards.flatMap((b) => sheetGroups(b).map((g) => ({ b, g })));
    expect(pages).toHaveLength(1 + groups.length);
    const [summary, ...sheets] = pages;
    for (const s of ["Cutting plan", "Living-room wall unit", "Current design", "4 December 2026", "Saw kerf 4.4 mm", "600 × 300 mm", "W1000 ST9 · 19", "2800 × 2070", `Page 1 of ${pages.length}`]) {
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

  it("says how the sheets are cut, and what the recut limit costs", async () => {
    const first = async (over: Partial<(typeof build.nesting & object)["boards"][number]> = {}) => {
      const nesting = { ...build.nesting!, boards: build.nesting!.boards.map((b, i) => (i === 0 ? { ...b, ...over } : b)) };
      return (await pagesText(await cuttingPlanPdf({ ...base, build: { parts: build.parts, nesting } })))[0]!;
    };
    expect(await first()).toContain("Recut limit: 1 recut · priority: Less waste");
    expect(await first({ sheetsWithoutLimit: build.nesting!.boards[0]!.sheets.length })).not.toContain("because of the recut limit");
    expect(await first({ cuts: 987, sheetsWithoutLimit: build.nesting!.boards[0]!.sheets.length - 1 })).toMatch(/ 987 .*\+1 sheet because of the recut limit/);
  });

  it("is the same bytes for the same input", async () => {
    const a = await cuttingPlanPdf(base);
    const b = await cuttingPlanPdf(base);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });

  it("writes its texts in the document language and marks the live project", async () => {
    const pages = await pagesText(await cuttingPlanPdf({ ...base, language: "fr", t: fr, intl: "fr-CH" }));
    const all = pages.join(" ");
    for (const s of ["Plan de débit", "Projet en cours", "Trait de scie 4,4 mm", "Coupes dans l’ordre", "Pièces", "Panneau 1"]) expect(all, s).toContain(s);
    expect(all).not.toContain("Cutting plan");
  });

  it("continues long tables on further pages", async () => {
    const many = createBuild({ schemaVersion: 2, cabinets: Array.from({ length: 5 }, (_, i) => ({ ...sampleDesign.cabinets[0]!, id: `c${i + 1}` })) }, profile);
    const pages = await pagesText(await cuttingPlanPdf({ ...base, build: { parts: many.parts, nesting: many.nesting! } }));
    const groups = many.nesting!.boards.reduce((n, b) => n + sheetGroups(b).length, 0);
    expect(pages.length).toBeGreaterThan(1 + groups);
    expect(pages.some((p) => p.includes("Cuts in cutting order · continued"))).toBe(true);
    // Every piece of every sheet is listed somewhere.
    const all = pages.join(" ");
    for (const p of many.parts) expect(all).toContain(p.id);
  });

  it("gives each texture of a board its own line and sheets, named with it", async () => {
    const design = setPieceFinish(sampleDesign, [{ source: `${sampleDesign.cabinets[0]!.id}/sideL`, role: "side" }], { textureId: "oak" });
    const oak = createBuild(design, profile);
    const pages = await pagesText(await cuttingPlanPdf({ ...base, build: { parts: oak.parts, nesting: oak.nesting! }, decor: () => "Oak veneer" }));
    const id = oak.parts.find((p) => p.decor)!.id;
    expect(pages[0]).toContain("Premium white · Oak veneer");
    const own = pages.slice(1).filter((p) => p.includes("Premium white · Oak veneer"));
    expect(own).toHaveLength(1);
    expect(own[0]).toContain(id);
    expect(own[0]).toContain("1 piece");
  });

  it("with textures: each image embedded once, as a pattern at real size turned along the sheet, lines where there is none", async () => {
    const design = setPieceFinish(sampleDesign, [{ source: `${sampleDesign.cabinets[0]!.id}/sideL`, role: "side" }], { textureId: "oak" });
    const oak = createBuild(design, profile);
    const of = (b: { boardId: string; decor?: string | undefined }) => sheetFill(profile.boards.find((x) => x.id === b.boardId), b.decor, () => null);
    const jpeg = new Uint8Array(readFileSync(new URL("../../public/scene/textures/oak_diff.jpg", import.meta.url)));
    const asked: string[] = [];
    const tile = await loadTiles(oak.nesting!.boards.map(of), async (t) => { asked.push(t.id); return { jpeg }; });
    expect(asked).toEqual(["oak"]);
    const doc = { ...base, build: { parts: oak.parts, nesting: oak.nesting! }, decor: () => "Oak veneer" };
    const bytes = await cuttingPlanPdf({ ...doc, textures: { of, tile } });
    const raw = Buffer.from(bytes).toString("latin1");
    expect(raw.match(/\/Subtype \/Image/g)).toHaveLength(1);
    expect(raw.match(/\/PatternType 1/g)!.length).toBeGreaterThanOrEqual(2); // the image, and the lines of the oak board
    // The scan's grain is upright: on the sheet, whose length lies flat, it is turned a quarter.
    expect(raw).toMatch(/\/Matrix \[ 0 -[\d.]+ [\d.]+ 0 /);
    expect(Buffer.from(await cuttingPlanPdf({ ...doc, textures: { of, tile } })).equals(Buffer.from(bytes))).toBe(true);
    expect((await pagesText(bytes)).join(" ")).toContain("P01");

    // An image that cannot be read: no pattern of it, and the plan is written all the same.
    const without = Buffer.from(await cuttingPlanPdf({ ...doc, textures: { of, tile: () => null } })).toString("latin1");
    expect(without).not.toContain("/Subtype /Image");
    // Off: no patterns at all.
    expect(Buffer.from(await cuttingPlanPdf(doc)).toString("latin1")).not.toContain("/PatternType");
  });
});
