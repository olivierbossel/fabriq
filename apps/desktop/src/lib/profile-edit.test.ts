import { parseProfile, sampleSwissWorkshop, validateProfile, type DesignV1Input } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import {
  applyDimensionSystem, setDimensionSystem, addChannel, addHingeRow, addItem, addMarket, duplicateItem, duplicateMarket, freeCode, itemReferences, profileProblems, projectsUsingBoard,
  removeChannel, removeItem, removeMarket, renameChannel, setChannel, setConditions, updateConstruction, updateContact, updateDocuments, updateGroup, updateItem,
  updateMarket, updatePayment, type Profile,
  parseDistances, updateMachining, updateMachiningRoot, resetEdgingRule, setEdgingRule, setThickness,
} from "./profile-edit";

const p = sampleSwissWorkshop;

describe("profile edits", () => {
  it("finds free codes", () => {
    expect(freeCode(["a"], "b")).toBe("b");
    expect(freeCode(["W1000-19"], "W1000-19")).toBe("W1000-19-2");
    expect(freeCode(["board-2", "board-2-2"], "board-2")).toBe("board-2-3");
  });

  it("adds and duplicates items with free codes, without changing the input", () => {
    const added = addItem(p, "boards");
    expect(added.boards).toHaveLength(6);
    expect(added.boards[5]!.id).toBe("board-6");
    const dup = duplicateItem(p, "hardware", 0);
    expect(dup.hardware[1]).toMatchObject({ id: "hinge-110-2", name: p.hardware[0]!.name, unitPrice: 4.8 });
    expect(p.hardware[1]!.id).toBe("pin-5");
    expect(validateProfile(dup)).toEqual([]);
  });

  it("refuses to remove an item the construction standards use", () => {
    expect(itemReferences(p, "boards", 0)).toEqual(["construction.carcassBoardId", "construction.frontBoardId"]);
    expect(removeItem(p, "boards", 0)).toBe(p);
    const r = removeItem(p, "boards", 1);
    expect(r.boards.map((b) => b.id)).toEqual(["W1000-19", "W1000-16", "HDF-3", "GLASS-6"]);
    expect(itemReferences(p, "boards", 4)).toEqual(["construction.glassBoardId"]);
    expect(itemReferences(p, "machines", 0)).toEqual([]);
  });

  it("carries a new code into the construction standards", () => {
    const r = updateItem(p, "boards", 0, { id: "WHITE-19" });
    expect(r.construction.carcassBoardId).toBe("WHITE-19");
    expect(r.construction.frontBoardId).toBe("WHITE-19");
    expect(validateProfile(r)).toEqual([]);
    const h = updateItem(p, "hardware", 4, { id: "bar-160" });
    expect(h.construction.handleId).toBe("bar-160");
  });

  it("does not move references through another item's code", () => {
    // Typing W1000-16 into the first board's code passes through the code of the drawer box board.
    const typed = updateItem(p, "boards", 0, { id: "W1000-16" });
    expect(typed.construction.carcassBoardId).toBe("W1000-19");
    const on = updateItem(typed, "boards", 0, { id: "W1000-165" });
    expect(on.construction.drawerBoxBoardId).toBe("W1000-16");
  });

  it("unsets optional fields with undefined", () => {
    const r = updateItem(p, "boards", 0, { color: undefined, sheetPrice: 80 });
    expect("color" in r.boards[0]!).toBe(false);
    expect(r.boards[0]!.sheetPrice).toBe(80);
  });

  it("edits nested construction groups", () => {
    const r = updateGroup(p, "back", { type: "none" });
    expect(r.construction.back).toEqual({ type: "none", grooveDepth: 8, insetFromRear: 10 });
    const rows = addHingeRow(p).construction.hingeTable;
    expect(rows[rows.length - 1]).toEqual({ maxDoorHeight: 2800, count: 6 });
  });

  it("renames, sets, adds and removes channels in order", () => {
    expect(Object.keys(renameChannel(p, "b2c", "retail").pricing.channels)).toEqual(["retail", "pro"]);
    expect(renameChannel(p, "b2c", "pro")).toBe(p);
    expect(setChannel(p, "pro", 1.7).pricing.channels.pro).toBe(1.7);
    expect(addChannel(p).pricing.channels.channel).toBe(1);
    expect(Object.keys(removeChannel(p, "b2c").pricing.channels)).toEqual(["pro"]);
  });

  it("edits markets and keeps at least one", () => {
    expect(updateMarket(p, 0, { vatRate: 0.085 }).pricing.markets[0]!.vatRate).toBe(0.085);
    const markets = addMarket(p).pricing.markets;
    expect(markets[markets.length - 1]).toMatchObject({ code: "XX", currency: "CHF" });
    expect(duplicateMarket(p, 0).pricing.markets[1]!.code).toBe("CH-2");
    const one = { ...p, pricing: { ...p.pricing, markets: p.pricing.markets.slice(0, 1) } };
    expect(removeMarket(one, 0)).toBe(one);
  });
});

describe("profileProblems", () => {
  it("is empty for the sample", () => {
    expect(profileProblems(p)).toEqual([]);
  });

  it("adds empty codes and names to the engine's problems", () => {
    const r = profileProblems(updateItem(addItem(p, "boards"), "boards", 0, { sheetPrice: Number.NaN }));
    expect(r.map((i) => [i.path, i.code])).toEqual([
      ["boards.0.sheetPrice", "invalid_type"],
      ["boards.5.name", "required"],
    ]);
  });
});

describe("projectsUsingBoard", () => {
  it("names the projects whose cabinets choose the board", () => {
    const design = (front?: string): DesignV1Input => ({
      schemaVersion: 1,
      cabinets: [{ id: "c1", width: 600, height: 720, depth: 560, ...(front ? { frontBoardId: front } : {}), columns: [{ sections: [{ kind: "open", shelves: 0 }] }] }],
    });
    expect(projectsUsingBoard([{ name: "Kitchen", design: design("H1145-19") }, { name: "Hall", design: design() }], "H1145-19")).toEqual(["Kitchen"]);
  });
});

describe("workshop contact, payment and documents", () => {
  const bare = (): Profile => {
    const p = JSON.parse(JSON.stringify(sampleSwissWorkshop)) as Profile;
    delete p.contact;
    delete p.payment;
    delete p.documents;
    return p;
  };

  it("creates the groups on the first value and removes emptied values", () => {
    let p = updateContact(bare(), { town: "Sion" });
    expect(p.contact).toEqual({ town: "Sion" });
    p = updateContact(p, { town: undefined });
    expect(p.contact).toEqual({});
    p = updatePayment(p, { iban: "CH93 0076 2011 6238 5295 7" });
    expect(p.payment).toEqual({ iban: "CH93 0076 2011 6238 5295 7" });
    p = updateDocuments(p, { quoteValidityDays: 60 });
    expect(p.documents).toEqual({ quoteValidityDays: 60 });
  });

  it("sets and clears the conditions of one language", () => {
    let p = setConditions(bare(), "de", "Zahlbar innert 30 Tagen.");
    p = setConditions(p, "fr", "Payable à 30 jours.");
    expect(p.documents?.conditions).toEqual({ de: "Zahlbar innert 30 Tagen.", fr: "Payable à 30 jours." });
    p = setConditions(p, "de", "  ");
    expect(p.documents?.conditions).toEqual({ fr: "Payable à 30 jours." });
  });

  it("edits the machining settings, creating the groups of an older profile on the first value", () => {
    const old: Profile = { ...p, machining: undefined };
    const edited = updateMachiningRoot(updateMachining(old, "hinges", { cupDepth: 12 }), { grooveClearance: 0.5 });
    expect(edited.machining).toEqual({ hinges: { cupDepth: 12 }, grooveClearance: 0.5 });
    expect(parseProfile(edited).machining.hinges).toMatchObject({ cupDepth: 12, cupDiameter: 35 });
    expect(updateMachining(p, "dxfLayers", { bore: "D{d}" }).machining?.dxfLayers?.bore).toBe("D{d}");
    expect(old.machining).toBeUndefined();
  });

  it("reads lists of distances", () => {
    expect(parseDistances("37, 165; 261  300.5")).toEqual([37, 165, 261, 300.5]);
    expect(parseDistances("  ")).toBeUndefined();
    expect(parseDistances("37, x")).toEqual([37, Number.NaN]);
  });
});

describe("dimension system", () => {
  it("sets and removes the grid without changing the construction", () => {
    const p = setDimensionSystem(sampleSwissWorkshop, "sms");
    expect(p.dimensionSystem).toBe("sms");
    expect(p.construction).toBe(sampleSwissWorkshop.construction);
    expect("dimensionSystem" in setDimensionSystem(p, undefined)).toBe(false);
  });

  it("applies the system's base and door gap on request", () => {
    const sms = applyDimensionSystem(sampleSwissWorkshop, "sms");
    expect(sms.construction.base).toMatchObject({ type: "plinth", height: 110 });
    expect(sms.construction.doorGap).toBe(4);
    expect(applyDimensionSystem(sampleSwissWorkshop, "euro").construction.base).toMatchObject({ type: "feet", height: 100 });
  });
});

describe("edging rules", () => {
  const band = p.edgeBands[1]!.id;
  it("sets an edge, removes a kind and the table when they are back to the built-in rules", () => {
    const a = setEdgingRule(p, "adjustable_shelf", "length2", "carcass");
    expect(a.construction.edging).toEqual({ adjustable_shelf: { length2: "carcass" } });
    const b = setEdgingRule(a, "door", "width1", { band });
    expect(b.construction.edging).toEqual({ adjustable_shelf: { length2: "carcass" }, door: { width1: { band } } });
    expect(setEdgingRule(b, "door", "width1", undefined).construction.edging).toEqual({ adjustable_shelf: { length2: "carcass" } });
    expect(resetEdgingRule(a, "adjustable_shelf").construction.edging).toBeUndefined();
    expect(p.construction.edging).toBeUndefined();
    expect(validateProfile(b)).toEqual([]);
  });

  it("sets the thickness of a kind of piece, adding the generic panel it needs", () => {
    const names = { melamine: "White melamine", mdf: "MDF", plywood: "Plywood", hdf: "Hardboard", compact: "Compact" };
    const a = setThickness(p, "upright", 16, names);
    expect(a.construction.thicknesses).toEqual({ upright: 16 });
    // W1000-16 is the same panel: nothing to add.
    expect(a.boards).toBe(p.boards);
    const b = setThickness(a, "top", 22, names);
    expect(b.construction.thicknesses).toEqual({ upright: 16, top: 22 });
    expect(b.boards.find((x) => x.id === "MEL-22")).toMatchObject({ name: "White melamine", thickness: 22, generic: "melamine" });
    expect(setThickness(setThickness(b, "top", undefined, names), "upright", undefined, names).construction.thicknesses).toBeUndefined();
    expect(p.construction.thicknesses).toBeUndefined();
    expect(validateProfile(b)).toEqual([]);
  });

  it("keeps a band used by a rule, and carries its new code", () => {
    const own = setEdgingRule(updateConstruction(p, { frontEdgeId: p.edgeBands[0]!.id }), "door", "length1", { band });
    expect(itemReferences(own, "edgeBands", 1)).toEqual(["construction.edging.door.length1"]);
    expect(removeItem(own, "edgeBands", 1)).toBe(own);
    const renamed = updateItem(own, "edgeBands", 1, { id: "PVC-2" });
    expect(renamed.construction.edging).toEqual({ door: { length1: { band: "PVC-2" } } });
  });
});
