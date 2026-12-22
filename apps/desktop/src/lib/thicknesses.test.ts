import { sampleSwissWorkshop } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { kindBase, panelToAdd, thicknessChoices } from "./thicknesses";

const p = sampleSwissWorkshop;

describe("thickness choices", () => {
  it("start from the carcass board, or the back board for the back", () => {
    expect(kindBase(p, "side")?.id).toBe(p.construction.carcassBoardId);
    expect(kindBase(p, "shelf")?.id).toBe(p.construction.carcassBoardId);
    expect(kindBase(p, "back")?.id).toBe(p.construction.backBoardId);
    expect(kindBase(p, "divider", "H1145-19")?.id).toBe("H1145-19");
    expect(kindBase({ ...p, construction: { ...p.construction, carcassBoardId: "nope" } }, "top")).toBeUndefined();
  });

  it("offer the panel's thicknesses, saying which ones add a generic panel", () => {
    const list = thicknessChoices(p, kindBase(p, "side"));
    expect(list.map((c) => c.mm)).toEqual([8, 10, 16, 18, 19, 22, 25]);
    expect(list.find((c) => c.mm === 16)).toEqual({ mm: 16 });
    expect(list.find((c) => c.mm === 22)).toEqual({ mm: 22, adds: "MEL-22" });
    expect(panelToAdd(p, kindBase(p, "side"), 19)).toBeUndefined();
    expect(panelToAdd(p, kindBase(p, "side"), undefined)).toBeUndefined();
    expect(thicknessChoices(p, undefined)).toEqual([]);
  });
});
