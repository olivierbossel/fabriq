import { describe, expect, it } from "vitest";
import {
  creditorReference, formatIban, isQrIban, isValidCreditorReference, isValidIban, isValidQrReference, mod10Recursive, normalizeIban, qrReference,
} from "../src/index.ts";

describe("IBAN", () => {
  it("accepts known-good IBANs, with spaces and lower case", () => {
    for (const iban of ["CH9300762011623852957", "CH44 3199 9123 0008 8901 2", "ch58 0079 1123 0008 8901 2", "DE89370400440532013000", "FR1420041010050500013M02606", "LI21 0881 0000 2324 013A A"]) {
      expect(isValidIban(iban), iban).toBe(true);
    }
  });

  it("rejects a wrong check, a wrong length for the country and garbage", () => {
    expect(isValidIban("CH9300762011623852958")).toBe(false);
    expect(isValidIban("CH930076201162385295")).toBe(false);
    expect(isValidIban("CH93-0076")).toBe(false);
    expect(isValidIban("")).toBe(false);
  });

  it("normalises and groups by four", () => {
    expect(normalizeIban(" ch44 3199 9123 0008 8901 2 ")).toBe("CH4431999123000889012");
    expect(formatIban("CH4431999123000889012")).toBe("CH44 3199 9123 0008 8901 2");
  });

  it("tells a QR-IBAN (IID 30000–31999) from an ordinary IBAN", () => {
    expect(isQrIban("CH44 3199 9123 0008 8901 2")).toBe(true);
    expect(isQrIban("CH9300762011623852957")).toBe(false);
    expect(isQrIban("DE89370400440532013000")).toBe(false);
  });
});

describe("QR reference", () => {
  it("computes the modulo 10 recursive check digit (SIX example)", () => {
    expect(mod10Recursive("21000000000313947143000901")).toBe(7);
    expect(qrReference("21000000000313947143000901")).toBe("210000000003139471430009017");
    expect(isValidQrReference("21 00000 00003 13947 14300 09017")).toBe(true);
    expect(isValidQrReference("210000000003139471430009018")).toBe(false);
  });

  it("pads short numbers to 26 digits before the check digit", () => {
    const ref = qrReference("1234");
    expect(ref).toHaveLength(27);
    expect(ref.startsWith("0000000000000000000000")).toBe(true);
    expect(isValidQrReference(ref)).toBe(true);
    expect(() => qrReference("12a")).toThrow();
  });
});

describe("creditor reference (ISO 11649)", () => {
  it("computes the RF check digits", () => {
    expect(creditorReference("539007547034")).toBe("RF18539007547034");
    expect(isValidCreditorReference("RF18 5390 0754 7034")).toBe(true);
    expect(isValidCreditorReference("RF19539007547034")).toBe(false);
  });

  it("accepts letters and rejects long or empty references", () => {
    expect(isValidCreditorReference(creditorReference("Q3F9A2C2"))).toBe(true);
    expect(() => creditorReference("")).toThrow();
    expect(() => creditorReference("A".repeat(22))).toThrow();
  });
});
