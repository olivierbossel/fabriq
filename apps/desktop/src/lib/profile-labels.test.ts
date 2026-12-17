import { diffProfiles, sampleSwissWorkshop, validateProfile } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { percent } from "./format";
import { updateItem, updateMarket } from "./profile-edit";
import { changePathText, changeRows, changeValueText, fieldUnit, issuePath, profileIssueText } from "./profile-labels";

const p = sampleSwissWorkshop;

describe("profile labels", () => {
  it("names change paths with codes", () => {
    expect(changePathText(en, ["boards", "W1000-19", "sheetPrice"])).toBe("Boards › W1000-19 › Sheet price");
    expect(changePathText(en, ["pricing", "markets", "CH", "vatRate"])).toBe("Markets › CH › VAT");
    expect(changePathText(en, ["machining", "hinges", "cupDepth"])).toBe("Machining › Hinges › Cup depth");
    expect(changePathText(fr, ["hardware", "slide-300", "mountHoles"])).toBe("Quincaillerie › slide-300 › Trous de vis du rail");
    expect(changePathText(en, ["pricing", "channels", "pro"])).toBe("Pricing › Sales channels › pro");
    expect(changePathText(en, ["construction", "hingeTable", "1", "count"])).toBe("Construction › Hinge table › Row 2 › Hinges");
    expect(changePathText(en, ["construction", "back", "type"])).toBe("Construction › Back › Type");
    expect(changePathText(en, ["name"])).toBe("Workshop › Workshop name");
  });

  it("maps a problem's positions to codes", () => {
    expect(issuePath(p, "boards.1.sheetPrice")).toEqual(["boards", "H1145-19", "sheetPrice"]);
    expect(issuePath(p, "pricing.markets.0.code")).toEqual(["pricing", "markets", "CH", "code"]);
    expect(issuePath(p, "construction.carcassBoardId")).toEqual(["construction", "carcassBoardId"]);
  });

  it("formats values with units in the interface language", () => {
    expect(changeValueText(en, "en-GB", ["pricing", "markets", "CH", "vatRate"], 0.081, "CHF")).toBe(percent(0.081, "en-GB"));
    expect(changeValueText(fr, "fr-CH", ["boards", "x", "sheetPrice"], 82.5, "CHF")).toBe("82,5 CHF/panneau");
    expect(changeValueText(en, "en-GB", ["boards", "x", "grain"], true, "CHF")).toBe("Yes");
    expect(changeValueText(en, "en-GB", ["machines", "x", "kind"], "panel_saw", "CHF")).toBe("Panel saw");
    expect(changeValueText(en, "en-GB", ["pricing", "channels", "pro"], 1.8, "CHF")).toBe("1.8 ×");
    expect(changeValueText(en, "en-GB", ["machines", "saw", "maxRecuts"], 0, "CHF")).toBe("No recut");
    expect(changeValueText(en, "en-GB", ["machines", "saw", "maxRecuts"], "unlimited", "CHF")).toBe("No limit");
    expect(changeValueText(en, "en-GB", ["machines", "saw", "cutPriority"], "simple", "CHF")).toBe("Simpler sawing");
    expect(fieldUnit(en, "hourlyRate", "EUR")).toBe("EUR/h");
  });

  it("translates profile problems from their codes", () => {
    const bad = updateItem(p, "boards", 0, { sheetPrice: -1, color: "white" });
    const issues = validateProfile(bad);
    expect(issues.map((i) => profileIssueText(en, i))).toEqual(["Use a colour like #a1b2c3", "At least 0"]);
    expect(issues.map((i) => profileIssueText(fr, i))).toEqual([fr.profileEditor.issue.invalid_format, fr.editor.issue.min(0)]);
    const wrong = { ...p, construction: { ...p.construction, hingeId: "pin-5" } };
    expect(profileIssueText(en, validateProfile(wrong)[0]!)).toBe("pin-5 is a shelf pin");
  });

  it("lists changes as rows", () => {
    const rows = changeRows(en, "en-GB", diffProfiles(p, updateMarket(p, 0, { vatRate: 0.085 })), "CHF");
    expect(rows).toEqual([{ what: "Markets › CH › VAT", kind: "changed", before: percent(0.081, "en-GB"), after: percent(0.085, "en-GB") }]);
  });
});

describe("workshop details labels", () => {
  it("names contact, payment and document paths and problems", () => {
    expect(changePathText(en, ["contact", "town"])).toBe("Workshop › Contact › Town");
    expect(changePathText(en, ["documents", "conditions", "fr"])).toBe("Workshop › Documents › Conditions › FR");
    expect(profileIssueText(en, { path: "payment.iban", message: "", code: "invalid_iban" })).toBe("Not a valid IBAN: check the digits");
    expect(profileIssueText(en, { path: "contact.country", message: "", code: "invalid_format" })).toBe("Use a two-letter country code, such as CH");
    expect(fieldUnit(en, "quoteValidityDays", "CHF")).toBe("days");
  });
});
