import { createQuote, parseProfile, sampleSwissWorkshop, type Quote } from "@timbr/engine";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { de } from "../i18n/de";
import { en } from "../i18n/en";
import { sampleProject } from "../sample-project";
import { documentNumber, documentQrBill, quotePdf, type QuoteDocument } from "./quote-pdf";

GlobalWorkerOptions.workerSrc = new URL("../../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url).href;
const fonts = new URL("../../node_modules/pdfjs-dist/standard_fonts/", import.meta.url).pathname;

const profile = parseProfile(sampleSwissWorkshop);
const quote: Quote = createQuote(sampleProject.design, profile, { market: "CH", channel: "b2c", now: "2026-12-04T10:00:00Z" });
const base: QuoteDocument = {
  quote, quoteId: "3f9a2c0d1e2b4c5d6e7f8091a2b3c4d5", number: 2, projectId: "3f9a2c77aa", project: { name: "Living-room wall unit", customer: "Famille Rochat" },
  workshop: profile, priced: profile, language: "en", t: en, intl: "en-GB", qrBill: true,
};

/** Text of every page, as pdf.js reads it. */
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

describe("quote PDF", () => {
  it("shows the letterhead, the quote and the customer prices, not the internal figures", async () => {
    const { bytes, qr } = await quotePdf(base);
    expect(qr.ok).toBe(true);
    const [page1, ...rest] = await pagesText(bytes);
    expect(rest).toEqual([]);
    for (const s of ["Atelier Demo", "Rue de l'Atelier 12", "1003 Lausanne", "CHE-123.456.789", "Famille Rochat", "Quote 3F9A2C-2", "4 December 2026", "3 January 2027",
      "Cabinet 1 · Wall unit", "2400 × 2000 × 420 mm", "Bardolino oak", "VAT 8.1 %", "Total incl. VAT", "Conditions"]) {
      expect(page1, s).toContain(s);
    }
    const p = quote.price!;
    expect(page1.replace(/[’']/g, "")).toContain(p.gross.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ""));
    expect(page1).not.toContain("b2c");
    expect(page1).not.toContain("2.1");
    expect(page1.replace(/[’']/g, "")).not.toContain(quote.totalCost.toFixed(2));
    // QR-bill
    for (const s of ["Receipt", "Payment part", "Account / Payable to", "CH44 3199 9123 0008 8901 2", "Payable by (name/address)", "Acceptance point", "Quote 3F9A2C-2"]) {
      expect(page1, s).toContain(s);
    }
  });

  it("writes every text in the document language", async () => {
    const { bytes } = await quotePdf({ ...base, language: "de", t: de, intl: "de-CH" });
    const [page1] = await pagesText(bytes);
    for (const s of ["Offerte 3F9A2C-2", "Zahlteil", "Empfangsschein", "Konto / Zahlbar an", "Annahmestelle", "MWST 8.1 %", "4. Dezember 2026", "Masse werden vor Ort"]) {
      expect(page1, s).toContain(s);
    }
  });

  it("leaves the QR-bill out when the user or the data says so", async () => {
    const off = await pagesText((await quotePdf({ ...base, qrBill: false })).bytes);
    expect(off.join(" ")).not.toContain("Payment part");
    const noIban = parseProfile({ ...sampleSwissWorkshop, payment: {} });
    const r = await quotePdf({ ...base, workshop: noIban });
    expect(r.qr).toEqual({ ok: false, problems: ["no_iban"] });
    expect((await pagesText(r.bytes)).join(" ")).not.toContain("Payment part");
  });

  it("puts the QR-bill on a page of its own when the last page is full", async () => {
    const many = createQuote({ schemaVersion: 1, cabinets: Array.from({ length: 6 }, (_, i) => ({ ...sampleProject.design.cabinets[0]!, id: `c${i + 1}` })) }, profile,
      { market: "CH", channel: "pro", now: "2026-12-04T10:00:00Z" });
    const pages = await pagesText((await quotePdf({ ...base, quote: many })).bytes);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages[pages.length - 1]).toContain("Payment part");
    expect(pages[0]).toContain(`Page 1 of ${pages.length}`);
  });

  it("numbers documents from the project and the quote", () => {
    expect(documentNumber("3f9a2c77aa", 12)).toBe("3F9A2C-12");
    expect(documentQrBill(base).ok).toBe(true);
  });
});
