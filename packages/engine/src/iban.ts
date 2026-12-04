/**
 * Bank account numbers and payment references used on Swiss QR-bills: IBAN (ISO 13616) with its modulo 97 check,
 * QR-IBAN detection, the QR reference's modulo 10 recursive check digit and the ISO 11649 creditor reference.
 * Pure functions; no I/O.
 */

/** IBAN length per country, for the countries a Swiss or neighbouring workshop is likely to bank in. */
const IBAN_LENGTH: Record<string, number> = {
  AT: 20, BE: 16, CH: 21, CZ: 24, DE: 22, DK: 18, ES: 24, FI: 18, FR: 27, GB: 22, HR: 21, HU: 28, IE: 22, IT: 27,
  LI: 21, LU: 20, MC: 27, NL: 18, NO: 15, PL: 28, PT: 25, SE: 24, SI: 19, SK: 24, SM: 27,
};

/** Upper case, spaces removed: `ch93 0076 2011…` → `CH9300762011…`. */
export function normalizeIban(iban: string): string {
  return iban.replace(/\s+/g, "").toUpperCase();
}

/** Remainder modulo 97 of an alphanumeric string where letters count as 10 (A) to 35 (Z). */
function mod97(s: string): number {
  let r = 0;
  for (const ch of s) {
    const v = ch >= "A" && ch <= "Z" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) r = (r * 10 + Number(d)) % 97;
  }
  return r;
}

/** True when `iban` (spaces and case ignored) has a country code, the country's length when known and a valid check. */
export function isValidIban(iban: string): boolean {
  const s = normalizeIban(iban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const len = IBAN_LENGTH[s.slice(0, 2)];
  if (len !== undefined && s.length !== len) return false;
  return mod97(s.slice(4) + s.slice(0, 4)) === 1;
}

/** The IBAN in groups of four, as printed on a QR-bill: `CH44 3199 9123 0008 8901 2`. */
export function formatIban(iban: string): string {
  return normalizeIban(iban).replace(/(.{4})(?=.)/g, "$1 ");
}

/** A Swiss or Liechtenstein IBAN whose institution id (QR-IID) is 30000–31999: payments to it need a QR reference. */
export function isQrIban(iban: string): boolean {
  const s = normalizeIban(iban);
  if (!isValidIban(s) || !/^(CH|LI)/.test(s)) return false;
  const iid = Number(s.slice(4, 9));
  return iid >= 30000 && iid <= 31999;
}

const MOD10_TABLE = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5] as const;

/** Modulo 10 recursive check digit of a string of digits (Swiss QR reference, former ESR reference). */
export function mod10Recursive(digits: string): number {
  if (!/^\d*$/.test(digits)) throw new Error("mod10Recursive: digits only");
  let carry = 0;
  for (const d of digits) carry = MOD10_TABLE[(carry + Number(d)) % 10]!;
  return (10 - carry) % 10;
}

/** A 27-digit QR reference from up to 26 digits: zero-padded on the left, then the check digit. */
export function qrReference(digits: string): string {
  const d = digits.replace(/\s+/g, "");
  if (!/^\d{1,26}$/.test(d)) throw new Error("qrReference: 1 to 26 digits");
  const base = d.padStart(26, "0");
  return base + String(mod10Recursive(base));
}

/** True for a 27-digit QR reference with a valid check digit (spaces ignored). */
export function isValidQrReference(ref: string): boolean {
  const d = ref.replace(/\s+/g, "");
  return /^\d{27}$/.test(d) && mod10Recursive(d.slice(0, 26)) === Number(d[26]);
}

/** An ISO 11649 creditor reference (`RF18539007547034`) from 1 to 21 letters and digits. */
export function creditorReference(reference: string): string {
  const r = reference.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z0-9]{1,21}$/.test(r)) throw new Error("creditorReference: 1 to 21 letters and digits");
  const check = 98 - mod97(`${r}RF00`);
  return `RF${String(check).padStart(2, "0")}${r}`;
}

/** True for a creditor reference with valid check digits (spaces and case ignored). */
export function isValidCreditorReference(ref: string): boolean {
  const r = ref.replace(/\s+/g, "").toUpperCase();
  return /^RF\d{2}[A-Z0-9]{1,21}$/.test(r) && mod97(r.slice(4) + r.slice(0, 4)) === 1;
}
