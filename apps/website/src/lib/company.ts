/**
 * The publisher of Fabriq, as it appears in the legal pages ({company}, {address}… in src/content/legal/*.md).
 * The blanks in brackets must be filled in before the site is published.
 */
export const COMPANY = {
  company: "Fabriq Ltd",
  address: "[STREET AND NUMBER], [POSTCODE] [TOWN], [COUNTRY]",
  register: "[COMMERCIAL REGISTER AND COMPANY NUMBER, e.g. CHE-123.456.789]",
  vat: "[VAT NUMBER, if any]",
  representative: "[NAME OF THE PERSON RESPONSIBLE]",
  email: "[CONTACT EMAIL]",
  privacyEmail: "[PRIVACY CONTACT EMAIL]",
  court: "[TOWN OF THE COMPETENT COURT]",
  law: "Swiss",
} as const;

/** Replaces {key} by the company's details in a text. */
export function fillCompany(text: string): string {
  return text.replace(/\{(\w+)\}/g, (all, key: string) => (key in COMPANY ? COMPANY[key as keyof typeof COMPANY] : all));
}
