import { describe, expect, it } from "vitest";
import {
  createBuild, deriveParts, downgradeDesign, hardwareFor, hardwareOf, machineParts, migrateDesign, parseDesign, parseProfile, STANDARD_HARDWARE,
  type DesignInput, type DesignV1Input,
} from "../src/index.ts";
import { sampleSwissWorkshop } from "../src/samples/swiss-workshop.ts";

const profile = parseProfile(sampleSwissWorkshop);
const v2 = (d: DesignV1Input): DesignInput => migrateDesign(d) as DesignInput;

/** A door unit (one door), a wide door unit and a drawer unit, all 720 high. */
const base: DesignV1Input = {
  schemaVersion: 1,
  cabinets: [
    { id: "d", width: 500, height: 720, depth: 560, columns: [{ sections: [{ kind: "door", door: "left", shelves: 1 }] }] },
    { id: "w", width: 700, height: 720, depth: 560, columns: [{ sections: [{ kind: "door", door: "right", shelves: 1 }] }] },
    { id: "k", width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "drawers", drawers: 2 }] }] },
  ],
};
const lines = (d: DesignInput, cabinetId: string) => deriveParts(d, profile).hardware.filter((h) => h.cabinetId === cabinetId);
const hinges = (d: DesignInput, cabinetId: string) => lines(d, cabinetId).filter((h) => h.kind === "hinge");
const cups = (d: DesignInput, cabinetId: string) => machineParts(deriveParts(d, profile), profile).programs
  .filter((p) => p.cabinetId === cabinetId).flatMap((p) => p.operations).filter((o) => "purpose" in o && o.purpose === "hinge_cup").length;

/** The design with `patch` applied to the front of cabinet `id`'s first section. */
function withFront(d: DesignInput, id: string, patch: Record<string, unknown>): DesignInput {
  return {
    ...d,
    cabinets: d.cabinets.map((c) => c.id !== id ? c : {
      ...c, columns: c.columns.map((col) => ({ ...col, root: { ...col.root, front: { ...col.root.front!, ...patch } } })),
    }),
  };
}

describe("standard hardware catalog", () => {
  it("offers Blum, Hettich and Grass hinges, runners in every length, and is looked up after the workshop's items", () => {
    const brands = new Set(STANDARD_HARDWARE.filter((h) => h.kind === "hinge").map((h) => h.brand));
    expect([...brands].sort()).toEqual(["Blum", "Grass", "Hettich"]);
    expect(STANDARD_HARDWARE.filter((h) => h.series === "MOVENTO").map((h) => h.slideLength)).toEqual([270, 300, 350, 400, 450, 500, 550, 600]);
    expect(new Set(STANDARD_HARDWARE.map((h) => h.id)).size).toBe(STANDARD_HARDWARE.length);
    expect(hardwareOf(profile, "hinge-110")?.name).toBe(profile.hardware.find((h) => h.id === "hinge-110")!.name);
    expect(hardwareOf(profile, "std:blum-cliptop-110-bm")?.softClose).toBe(true);
    const own = { ...profile, hardware: [...profile.hardware, { ...hardwareOf(profile, "std:blum-cliptop-110-bm")!, unitPrice: 4.2 }] };
    expect(hardwareOf(own, "std:blum-cliptop-110-bm")?.unitPrice).toBe(4.2);
    // Choices for a role: the workshop's first.
    const forHinge = hardwareFor(profile, "hinge");
    expect(forHinge[0]!.id.startsWith("std:")).toBe(false);
    expect(forHinge.some((h) => h.id === "std:hettich-sensys-165-silent")).toBe(true);
    expect(hardwareFor(profile, "liftUp").every((h) => h.kind === "other")).toBe(true);
  });
});

describe("hinges", () => {
  it("count by height, one more on a door wider than 600, drilled as counted", () => {
    const d = v2(base);
    expect(hinges(d, "d")[0]!.quantity).toBe(2);
    expect(hinges(d, "w")[0]!.quantity).toBe(3);
    expect(cups(d, "w")).toBe(3);
  });

  it("take a door's own count and model, and say when the count is under the rule", () => {
    const d = withFront(v2(base), "w", { hinges: { count: 2, hardwareId: "std:grass-tiomos-110" } });
    const [line] = hinges(d, "w");
    expect(line).toMatchObject({ hardwareId: "std:grass-tiomos-110", quantity: 2, role: "hinge" });
    expect(line!.pieces).toEqual([{ source: "w/col0/sec0", quantity: 2, rule: 3 }]);
    expect(cups(d, "w")).toBe(2);
    expect(deriveParts(d, profile).messages.some((m) => m.code === "hinge_count_below_rule" && m.cabinetId === "w")).toBe(true);
  });

  it("follow the model chosen for the furniture, then for a cabinet, then for a door", () => {
    let d: DesignInput = { ...v2(base), defaults: { hardware: { hinge: "std:blum-cliptop-110-bm" } } };
    expect(hinges(d, "d")[0]!.hardwareId).toBe("std:blum-cliptop-110-bm");
    d = { ...d, cabinets: d.cabinets.map((c) => (c.id === "d" ? { ...c, hardware: { hinge: "std:hettich-sensys-110" } } : c)) };
    expect(hinges(d, "d")[0]!.hardwareId).toBe("std:hettich-sensys-110");
    expect(hinges(d, "w")[0]!.hardwareId).toBe("std:blum-cliptop-110-bm");
    d = withFront(d, "d", { hinges: { hardwareId: "std:grass-tiomos-110" } });
    expect(hinges(d, "d")[0]!.hardwareId).toBe("std:grass-tiomos-110");
    // A wide-opening door takes the wide hinge role.
    const wide = withFront({ ...v2(base), defaults: { hardware: { wideHinge: "std:hettich-sensys-165-silent" } } }, "d", { opening: "wide" });
    expect(hinges(wide, "d")[0]!.hardwareId).toBe("std:hettich-sensys-165-silent");
  });

  it("refuses an unknown model or one of the wrong kind", () => {
    const d = withFront(v2(base), "d", { hinges: { hardwareId: "std:blum-movento-400" } });
    expect(() => deriveParts(d, profile)).toThrow(/expected hinge/);
    expect(() => deriveParts({ ...v2(base), defaults: { hardware: { hinge: "nope" } } }, profile)).toThrow(/unknown hardware/);
  });
});

describe("runners", () => {
  it("take the longest of the chosen series that fits the depth", () => {
    const d = v2(base);
    const drawers = (x: DesignInput) => x.cabinets.map((c) => c.id !== "k" ? c : {
      ...c, columns: c.columns.map((col) => ({ ...col, root: { ...col.root, elements: col.root.elements!.map((e) => (e.type === "drawers" ? { ...e, slide: { hardwareId: "std:hettich-actro-300" } } : e)) } })),
    });
    const slide = lines({ ...d, cabinets: drawers(d) }, "k").find((h) => h.kind === "slide")!;
    expect(slide.hardwareId).toBe("std:hettich-actro-500");
    expect(slide).toMatchObject({ quantity: 2, role: "slide" });
  });
});

describe("feet and wall hangers", () => {
  it("hangs a raised unit with two hangers, not one standing on another, and takes the design's counts", () => {
    const d = v2({
      schemaVersion: 1,
      cabinets: [
        { id: "b", width: 600, height: 720, depth: 560, columns: [{ sections: [{ kind: "door", door: "left" }] }] },
        { id: "on", width: 600, height: 400, depth: 560, placement: { x: 0, z: 720 }, columns: [{ sections: [{ kind: "open" }] }] },
        { id: "wall", width: 600, height: 700, depth: 320, placement: { x: 600, z: 1500 }, columns: [{ sections: [{ kind: "door", door: "left" }] }] },
      ],
    });
    const hangers = (x: DesignInput, id: string) => lines(x, id).find((h) => h.role === "wallHanger")?.quantity;
    expect(hangers(d, "wall")).toBe(2);
    expect(hangers(d, "on")).toBeUndefined();
    const more = { ...d, cabinets: d.cabinets.map((c) => (c.id === "wall" ? { ...c, hangers: { count: 3 } } : c)) };
    expect(hangers(more, "wall")).toBe(3);
    expect(lines(more, "wall").find((h) => h.role === "wallHanger")!.pieces).toEqual([{ source: "wall", quantity: 3, rule: 2 }]);
  });

  it("puts 4 feet under a one-column unit on feet, or the design's count", () => {
    const d = v2({ schemaVersion: 1, cabinets: [{ id: "f", width: 600, height: 720, depth: 560, base: { kind: "feet", height: 100 }, columns: [{ sections: [{ kind: "open" }] }] }] });
    expect(lines(d, "f").find((h) => h.kind === "foot")!.quantity).toBe(4);
    const six = { ...d, cabinets: d.cabinets.map((c) => ({ ...c, feet: { count: 6 } })) };
    expect(lines(six, "f").find((h) => h.kind === "foot")!.quantity).toBe(6);
  });
});

describe("design versions", () => {
  it("keep the choices through parsing, and do not downgrade them to the intake's shape", () => {
    const d = withFront({ ...v2(base), defaults: { hardware: { hinge: "std:blum-cliptop-110" } } }, "d", { hinges: { count: 3 } });
    expect(parseDesign(d)).toEqual(d);
    expect(downgradeDesign(d)).toBeNull();
    expect(downgradeDesign(v2(base))).not.toBeNull();
    expect(createBuild(d, sampleSwissWorkshop, { nesting: false }).messages.filter((m) => m.level === "blocking")).toEqual([]);
  });
});
