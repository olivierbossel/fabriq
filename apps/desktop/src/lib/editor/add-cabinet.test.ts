import { createBuild, parseProfile, placeBeside, sampleSwissWorkshop, type Design } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { en } from "../../i18n/en";
import { sampleDesign } from "../../sample-project";
import { addCabinet, addChoice, SIDES } from "./add-cabinet";

const profile = parseProfile(sampleSwissWorkshop);
const design = sampleDesign as Design;
const id = design.cabinets[0]!.id;
const build = (d: Design) => createBuild(d, profile);

describe("the cabinets that can be added around one", () => {
  it("are those the place takes, named, on each of the four sides", () => {
    const b = build(design);
    const kinds = (side: (typeof SIDES)[number]) => addChoice(en, design, b, profile, id, side).kinds.map((k) => k.label);
    expect(kinds("left")).toEqual(["Wardrobe", "Bookcase", "TV unit", "Desk", "Sideboard", "Empty cabinet"]);
    expect(kinds("above")).toEqual(["With doors", "With a lift-up door", "Open"]);
    expect(kinds("below")).toEqual(["With doors", "With drawers", "Open"]);
  });
  it("say why where nothing can go, like the place does", () => {
    const r = addCabinet(en, design, build(design), profile, id, "above", "doors", true)!;
    const b = build(r.design);
    for (const side of SIDES) {
      const place = placeBeside(r.design, b.cabinets, profile, r.cabinetId, side);
      expect(addChoice(en, r.design, b, profile, r.cabinetId, side).reason).toBe("refused" in place ? en.cm.refused[place.refused] : undefined);
    }
    expect(addChoice(en, r.design, b, profile, r.cabinetId, "below").reason).toBe(en.cm.refused.taken);
  });
  it("adds one and names the new one; a box below is a lower unit", () => {
    const r = addCabinet(en, design, build(design), profile, id, "below", "drawers", true)!;
    expect(r.design.cabinets.find((c) => c.id === r.cabinetId)?.name).toBe("Lower unit");
    expect(addCabinet(en, design, build(design), profile, id, "below", "wardrobe", true)).toBeNull();
  });
});
