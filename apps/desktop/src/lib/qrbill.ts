import { creditorReference, isQrIban, isValidIban, normalizeIban, qrReference, type CompanyProfile, type Price } from "@timbr/engine";

/**
 * Swiss QR-bill data for a quote (Swiss Implementation Guidelines QR-bill, data structure version 0200): when a bill can
 * be printed and why not, the references, the payload of the QR code and the texts as printed on the bill.
 */

export interface QrAddress {
  name: string;
  street: string;
  buildingNumber: string;
  postalCode: string;
  town: string;
  /** ISO 3166-1 alpha-2. */
  country: string;
}

export interface QrBillData {
  /** IBAN or QR-IBAN, without spaces. */
  account: string;
  creditor: QrAddress;
  /** Null: the payer fills in the amount. */
  amount: number | null;
  currency: "CHF" | "EUR";
  reference: { type: "QRR" | "SCOR" | "NON"; value: string };
  /** Unstructured message, for example the quote number. */
  message: string;
}

/** Why a quote gets no QR-bill. */
export type QrBillProblem =
  | "disabled" | "no_price" | "currency" | "no_iban" | "invalid_iban" | "foreign_iban"
  | "no_name" | "no_street" | "no_postal_code" | "no_town" | "no_country";

export type QrBillResult = { ok: true; data: QrBillData } | { ok: false; problems: QrBillProblem[] };

/** What the bill needs to know about the quote. */
export interface QrBillQuote {
  price: Pick<Price, "gross" | "currency"> | null;
  /** Stored quote id: the QR reference is derived from it. */
  quoteId: string;
  /** Quote number within its project. */
  number: number;
  /** Document number printed on the quote, for example `3F9A2C-2`. */
  documentNumber: string;
  message: string;
}

/**
 * Characters the QR-bill accepts (version 2.3 of the guidelines: Latin, Latin-1 supplement, Latin Extended-A, Ș ș Ț ț
 * and €); others become a full stop. Line breaks and tabs become spaces, runs of spaces one space.
 */
export function qrText(s: string | undefined, max: number): string {
  const out = [...(s ?? "").replace(/[\r\n\t]+/g, " ")]
    .map((ch) => {
      const c = ch.codePointAt(0)!;
      const ok = (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0x17f) || (c >= 0x218 && c <= 0x21b) || c === 0x20ac;
      return ok ? (c === 0xa0 ? " " : ch) : ".";
    })
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
  return [...out].slice(0, max).join("").trim();
}

/** 26 digits from the quote id and number: a stable QR reference base for one stored quote. */
export function referenceDigits(quoteId: string, number: number): string {
  let h = 0n;
  for (const ch of quoteId) h = (h * 131n + BigInt(ch.codePointAt(0)!)) % 10n ** 20n;
  return h.toString().padStart(20, "0") + String(number % 1_000_000).padStart(6, "0");
}

/** The bill for a quote from the workshop's profile, or the reasons there is none. */
export function qrBillFor(profile: Pick<CompanyProfile, "name" | "contact" | "payment" | "documents">, q: QrBillQuote): QrBillResult {
  const problems: QrBillProblem[] = [];
  if (!profile.documents.qrBill) problems.push("disabled");
  if (!q.price) problems.push("no_price");
  else if (q.price.currency !== "CHF" && q.price.currency !== "EUR") problems.push("currency");
  const iban = profile.payment.iban ? normalizeIban(profile.payment.iban) : "";
  if (!iban) problems.push("no_iban");
  else if (!isValidIban(iban)) problems.push("invalid_iban");
  else if (!/^(CH|LI)/.test(iban)) problems.push("foreign_iban");
  const c = profile.contact;
  if (!profile.name.trim()) problems.push("no_name");
  if (!c.street?.trim()) problems.push("no_street");
  if (!c.postalCode?.trim()) problems.push("no_postal_code");
  if (!c.town?.trim()) problems.push("no_town");
  if (!c.country?.trim()) problems.push("no_country");
  if (problems.length) return { ok: false, problems };

  const reference: QrBillData["reference"] = isQrIban(iban)
    ? { type: "QRR", value: qrReference(referenceDigits(q.quoteId, q.number)) }
    : profile.payment.reference === "creditor"
      ? { type: "SCOR", value: creditorReference(q.documentNumber.replace(/[^A-Za-z0-9]/g, "").slice(0, 21) || String(q.number)) }
      : { type: "NON", value: "" };
  return {
    ok: true,
    data: {
      account: iban,
      creditor: {
        name: qrText(profile.name, 70),
        street: qrText(c.street, 70),
        buildingNumber: qrText(c.buildingNumber, 16),
        postalCode: qrText(c.postalCode, 16),
        town: qrText(c.town, 35),
        country: c.country!.toUpperCase(),
      },
      amount: q.price!.gross,
      currency: q.price!.currency as "CHF" | "EUR",
      reference,
      message: qrText(q.message, 140),
    },
  };
}

/** Amount as in the QR code: two decimals, a point, no grouping. */
export const qrAmount = (v: number) => v.toFixed(2);

/** The QR code's text: version 0200, coding 1, structured addresses, no debtor, fields separated by LF. */
export function qrPayload(d: QrBillData): string {
  const a = d.creditor;
  const empty7 = ["", "", "", "", "", "", ""];
  return [
    "SPC", "0200", "1",
    d.account,
    "S", a.name, a.street, a.buildingNumber, a.postalCode, a.town, a.country,
    ...empty7, // ultimate creditor (reserved)
    d.amount === null ? "" : qrAmount(d.amount), d.currency,
    ...empty7, // ultimate debtor: blank, the payer fills it in
    d.reference.type, d.reference.value,
    d.message,
    "EPD",
  ].join("\n");
}

/* As printed on the bill -------------------------------------------------------------------------- */

/** `1 949.75`: a space between thousands and a point before the decimals, as the style guide asks. */
export function billAmount(v: number): string {
  const [int, dec] = v.toFixed(2).split(".");
  return `${int!.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}.${dec}`;
}

/** QR references in blocks of five from the right, creditor references in blocks of four. */
export function billReference(r: QrBillData["reference"]): string {
  if (r.type === "QRR") return r.value.replace(/(\d)(?=(\d{5})+$)/g, "$1 ");
  if (r.type === "SCOR") return r.value.replace(/(.{4})(?=.)/g, "$1 ");
  return "";
}

/** Address lines: name, street and number, postal code and town (with the country code outside Switzerland). */
export function billAddress(a: QrAddress): string[] {
  const street = [a.street, a.buildingNumber].filter(Boolean).join(" ");
  const town = `${a.country === "CH" ? "" : `${a.country}-`}${a.postalCode} ${a.town}`;
  return [a.name, street, town].filter((l) => l.trim() !== "");
}
