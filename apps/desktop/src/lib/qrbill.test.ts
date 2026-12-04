import { isValidCreditorReference, isValidQrReference, parseProfile, sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { billAddress, billAmount, billReference, qrBillFor, qrPayload, qrText, referenceDigits, type QrBillData } from "./qrbill";

/** Example of the Swiss Implementation Guidelines (QR-IBAN, QR reference), with the debtor left blank. */
const six: QrBillData = {
  account: "CH4431999123000889012",
  creditor: { name: "Robert Schneider AG", street: "Rue du Lac", buildingNumber: "1268", postalCode: "2501", town: "Biel", country: "CH" },
  amount: 1949.75,
  currency: "CHF",
  reference: { type: "QRR", value: "210000000003139471430009017" },
  message: "Order dated 18.06.2020",
};

const quote = { price: { gross: 1750, currency: "CHF" }, quoteId: "3f9a2c0d1e2b4c5d6e7f8091a2b3c4d5", number: 2, documentNumber: "3F9A2C-2", message: "Quote 3F9A2C-2" };

describe("QR-bill payload", () => {
  it("matches the guidelines' example field by field (version 0200, S addresses, no debtor)", () => {
    expect(qrPayload(six)).toBe([
      "SPC", "0200", "1", "CH4431999123000889012",
      "S", "Robert Schneider AG", "Rue du Lac", "1268", "2501", "Biel", "CH",
      "", "", "", "", "", "", "",
      "1949.75", "CHF",
      "", "", "", "", "", "", "",
      "QRR", "210000000003139471430009017",
      "Order dated 18.06.2020",
      "EPD",
    ].join("\n"));
    expect(qrPayload(six).split("\n")).toHaveLength(31);
  });

  it("leaves the amount empty when it is open, and writes two decimals otherwise", () => {
    expect(qrPayload({ ...six, amount: null }).split("\n")[18]).toBe("");
    expect(qrPayload({ ...six, amount: 50 }).split("\n")[18]).toBe("50.00");
  });

  it("keeps the permitted characters and the maximum lengths", () => {
    expect(qrText("Müller & Söhne\nŞ ✓ €", 70)).toBe("Müller & Söhne Ş . €");
    expect(qrText("x".repeat(80), 70)).toHaveLength(70);
  });
});

describe("QR-bill for a quote", () => {
  const profile = parseProfile(sampleSwissWorkshop);

  it("uses a QR reference with a QR-IBAN", () => {
    const r = qrBillFor(profile, quote);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.reference.type).toBe("QRR");
    expect(isValidQrReference(r.data.reference.value)).toBe(true);
    expect(r.data.reference.value.slice(20, 26)).toBe("000002");
    expect(r.data.amount).toBe(1750);
    expect(r.data.creditor).toMatchObject({ street: "Rue de l'Atelier", buildingNumber: "12", postalCode: "1003", town: "Lausanne", country: "CH" });
    expect(referenceDigits(quote.quoteId, 2)).toBe(referenceDigits(quote.quoteId, 2));
  });

  it("uses a creditor reference, or none, with an ordinary IBAN", () => {
    const p = parseProfile({ ...sampleSwissWorkshop, payment: { iban: "CH93 0076 2011 6238 5295 7" } });
    const r = qrBillFor(p, quote);
    expect(r.ok && r.data.reference.type).toBe("SCOR");
    expect(r.ok && isValidCreditorReference(r.data.reference.value) && r.data.reference.value.endsWith("3F9A2C2")).toBe(true);
    const none = qrBillFor(parseProfile({ ...sampleSwissWorkshop, payment: { iban: "CH9300762011623852957", reference: "none" } }), quote);
    expect(none.ok && none.data.reference).toEqual({ type: "NON", value: "" });
  });

  it("lists what is missing instead of making a wrong bill", () => {
    const p = parseProfile({ ...sampleSwissWorkshop, contact: { street: "Rue" }, payment: {} });
    const r = qrBillFor(p, { ...quote, price: { gross: 10, currency: "GBP" } });
    expect(r).toEqual({ ok: false, problems: ["currency", "no_iban", "no_postal_code", "no_town", "no_country"] });
    const foreign = qrBillFor(parseProfile({ ...sampleSwissWorkshop, payment: { iban: "DE89370400440532013000" } }), quote);
    expect(foreign).toEqual({ ok: false, problems: ["foreign_iban"] });
    const off = qrBillFor(parseProfile({ ...sampleSwissWorkshop, documents: { qrBill: false } }), { ...quote, price: null });
    expect(off.ok ? [] : off.problems).toEqual(["disabled", "no_price"]);
  });

  it("accepts EUR", () => {
    expect(qrBillFor(profile, { ...quote, price: { gross: 99.5, currency: "EUR" } }).ok).toBe(true);
  });
});

describe("as printed", () => {
  it("groups amounts, references and addresses as the style guide shows", () => {
    expect(billAmount(1949.75)).toBe("1 949.75");
    expect(billAmount(1234567)).toBe("1 234 567.00");
    expect(billReference(six.reference)).toBe("21 00000 00003 13947 14300 09017");
    expect(billReference({ type: "SCOR", value: "RF18539007547034" })).toBe("RF18 5390 0754 7034");
    expect(billAddress(six.creditor)).toEqual(["Robert Schneider AG", "Rue du Lac 1268", "2501 Biel"]);
    expect(billAddress({ ...six.creditor, country: "LI", postalCode: "9490", town: "Vaduz" })[2]).toBe("LI-9490 Vaduz");
  });
});
