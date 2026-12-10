import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { pathText, problemText } from "./labels";

describe("intake problem texts", () => {
  it("names the place of a problem", () => {
    expect(pathText(en, "cabinets.0.columns.1.sections.0.door")).toBe("Cabinet 1 › Column 2 › section 1 from the bottom › Door");
    expect(pathText(en, "")).toBe("");
  });

  it("translates engine issue codes and intake codes", () => {
    expect(problemText(en, { path: "cabinets.0.columns.0.sections.0.door", code: "door_required", message: "" })).toMatch(/Choose a door type$/);
    expect(problemText(en, { path: "", code: "not_json", message: "" })).toBe("The answer was not a design (not JSON)");
    expect(problemText(fr, { path: "cabinets.0.columns", code: "dimensions_overflow", message: "", params: { axis: "width", available: 1724 } }))
      .toBe("Caisson 1 › Colonnes · Les largeurs données dépassent les 1724\u00a0mm disponibles");
  });
});
