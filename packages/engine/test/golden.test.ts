import { describe, expect, it } from "vitest";
import { deriveParts, sampleSwissWorkshop, type DesignInput } from "../src/index.ts";

/** Reference cabinets against the sample profile. Review diffs of the golden files by hand. */
const references: Record<string, DesignInput> = {
  bookcase: { schemaVersion: 1, cabinets: [{ id: "bookcase", width: 1600, height: 2000, depth: 400, columns: [
    { sections: [{ kind: "open", shelves: 4 }] },
    { sections: [{ kind: "open", shelves: 4 }] },
  ] }] },
  wardrobe: { schemaVersion: 1, cabinets: [{ id: "wardrobe", width: 2000, height: 2300, depth: 600, columns: [
    { sections: [{ kind: "door", door: "double", shelves: 3 }] },
    { sections: [{ kind: "drawers", drawers: 2, height: 400 }, { kind: "door", door: "double", shelves: 2 }] },
  ] }] },
  chest: { schemaVersion: 1, cabinets: [{ id: "chest", width: 900, height: 900, depth: 500, columns: [
    { sections: [{ kind: "drawers", drawers: 4 }] },
  ] }] },
};

describe("golden reference cabinets", () => {
  for (const [name, design] of Object.entries(references)) {
    it(name, async () => {
      const r = deriveParts(design, sampleSwissWorkshop);
      await expect(JSON.stringify(r, null, 2) + "\n").toMatchFileSnapshot(`golden/${name}.json`);
    });
  }
});
