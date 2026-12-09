import { describe, expect, it } from "vitest";
import { diffProfiles, EngineInputError, parseProfile, profileReferences, sampleSwissWorkshop, validateProfile } from "../src/index.ts";
import { profileWith } from "./helpers.ts";

const issuesOf = (mutate: Parameters<typeof profileWith>[0]) => validateProfile(profileWith(mutate));

describe("validateProfile", () => {
  it("accepts the sample", () => {
    expect(validateProfile(sampleSwissWorkshop)).toEqual([]);
  });

  it("returns zod issues with codes and paths", () => {
    const issues = issuesOf((p) => { p.boards[1]!.sheetPrice = -1; });
    expect(issues).toEqual([expect.objectContaining({ path: "boards.1.sheetPrice", code: "too_small", params: expect.objectContaining({ minimum: 0 }) })]);
  });

  it("codes unknown references with the missing code", () => {
    expect(issuesOf((p) => { p.construction.carcassBoardId = "B-404"; })).toEqual([
      { path: "construction.carcassBoardId", message: "unknown board B-404", code: "unknown_board", params: { boardId: "B-404" } },
    ]);
    expect(issuesOf((p) => { p.construction.frontEdgeId = "E-404"; })[0]).toMatchObject({ code: "unknown_edge_band", params: { edgeId: "E-404" } });
    expect(issuesOf((p) => { p.construction.hingeId = "H-404"; })[0]).toMatchObject({ code: "unknown_hardware", params: { hardwareId: "H-404" } });
    expect(issuesOf((p) => { p.construction.hingeId = "pin-5"; })[0]).toMatchObject({
      path: "construction.hingeId", code: "wrong_hardware_kind", params: { hardwareId: "pin-5", kind: "shelf_pin", expected: "hinge" },
    });
    expect(issuesOf((p) => { p.construction.base = { type: "feet", height: 100 }; delete p.construction.footId; })[0]).toMatchObject({ path: "construction.footId", code: "foot_required" });
    expect(issuesOf((p) => { p.construction.hingeTable = []; })[0]).toMatchObject({ path: "construction.hingeTable", code: "hinge_table_empty" });
  });

  it("rejects duplicate codes in every list and duplicate markets", () => {
    const issues = issuesOf((p) => {
      p.boards.push({ ...p.boards[0]! });
      p.machines.push({ ...p.machines[2]! });
      p.pricing.markets.push({ ...p.pricing.markets[0]! });
    });
    expect(issues).toEqual([
      expect.objectContaining({ path: "machines.4.id", code: "duplicate_id", params: { id: "cnc" } }),
      expect.objectContaining({ path: "boards.5.id", code: "duplicate_id", params: { id: "W1000-19" } }),
      expect.objectContaining({ path: "pricing.markets.3.code", code: "duplicate_market", params: { code: "CH" } }),
    ]);
    expect(() => parseProfile(profileWith((p) => { p.edgeBands.push({ ...p.edgeBands[0]! }); }))).toThrow(EngineInputError);
  });
});

describe("diffProfiles", () => {
  it("finds nothing between equal profiles, ignoring the version and omitted defaults", () => {
    const b = profileWith((p) => { p.version = 7; p.boards[0]!.sheetTrim = 10; });
    expect(diffProfiles(sampleSwissWorkshop, b)).toEqual([]);
  });

  it("lists a changed price by board code", () => {
    const b = profileWith((p) => { p.boards[0]!.sheetPrice = 82; });
    expect(diffProfiles(sampleSwissWorkshop, b)).toEqual([{ path: ["boards", "W1000-19", "sheetPrice"], kind: "changed", before: 78, after: 82 }]);
  });

  it("matches boards by code, not position", () => {
    const b = profileWith((p) => { p.boards.reverse(); });
    expect(diffProfiles(sampleSwissWorkshop, b)).toEqual([]);
  });

  it("lists added and removed items", () => {
    const b = profileWith((p) => {
      p.boards.push({ ...p.boards[1]!, id: "OAK-19" });
      p.edgeBands = p.edgeBands.slice(0, 1);
      p.construction.frontEdgeId = "ABS-W1000-1";
    });
    const d = diffProfiles(sampleSwissWorkshop, b);
    expect(d).toContainEqual(expect.objectContaining({ path: ["boards", "OAK-19"], kind: "added" }));
    expect(d).toContainEqual(expect.objectContaining({ path: ["edgeBands", "ABS-W1000-2"], kind: "removed" }));
    expect(d).toContainEqual({ path: ["construction", "frontEdgeId"], kind: "changed", before: "ABS-W1000-2", after: "ABS-W1000-1" });
  });

  it("compares markets by code, channels by name, hinge rows by position and optional fields", () => {
    const b = profileWith((p) => {
      p.pricing.markets[0]!.vatRate = 0.085;
      p.pricing.channels = { b2c: 2.1, trade: 1.6 };
      p.construction.hingeTable[1]!.count = 4;
      delete p.boards[0]!.color;
    });
    expect(diffProfiles(sampleSwissWorkshop, b)).toEqual([
      { path: ["boards", "W1000-19", "color"], kind: "removed", before: "#f3f1ea" },
      { path: ["construction", "hingeTable", "1", "count"], kind: "changed", before: 3, after: 4 },
      { path: ["pricing", "channels", "pro"], kind: "removed", before: 1.8 },
      { path: ["pricing", "channels", "trade"], kind: "added", after: 1.6 },
      { path: ["pricing", "markets", "CH", "vatRate"], kind: "changed", before: 0.081, after: 0.085 },
    ]);
  });

  it("still compares invalid drafts", () => {
    const b = profileWith((p) => { (p.boards[0] as { sheetPrice: unknown }).sheetPrice = null; });
    expect(diffProfiles(sampleSwissWorkshop, b)).toEqual([{ path: ["boards", "W1000-19", "sheetPrice"], kind: "changed", before: 78, after: null }]);
  });
});

describe("profileReferences", () => {
  it("lists the construction settings that use an item", () => {
    expect(profileReferences(sampleSwissWorkshop, "board", "W1000-19")).toEqual(["construction.carcassBoardId", "construction.frontBoardId"]);
    expect(profileReferences(sampleSwissWorkshop, "board", "H1145-19")).toEqual([]);
    expect(profileReferences(sampleSwissWorkshop, "edgeBand", "ABS-W1000-2")).toEqual(["construction.frontEdgeId"]);
    expect(profileReferences(sampleSwissWorkshop, "hardware", "handle-160")).toEqual(["construction.handleId"]);
    expect(profileReferences(sampleSwissWorkshop, "hardware", "slide-300")).toEqual([]);
  });
});

describe("workshop contact, payment and documents", () => {
  const old = () => {
    const p = JSON.parse(JSON.stringify(sampleSwissWorkshop)) as Record<string, unknown>;
    delete p.contact;
    delete p.payment;
    delete p.documents;
    return p;
  };

  it("keeps a profile from before these settings valid, with defaults", () => {
    expect(validateProfile(old())).toEqual([]);
    const p = parseProfile(old() as never);
    expect(p.documents.quoteValidityDays).toBe(30);
    expect(p.documents.qrBill).toBe(true);
    expect(p.payment.reference).toBe("creditor");
    expect(p.contact).toEqual({});
  });

  it("reports an IBAN with a wrong check digit", () => {
    const p = old();
    p.payment = { iban: "CH93 0076 2011 6238 5295 8" };
    expect(validateProfile(p)).toEqual([expect.objectContaining({ path: "payment.iban", code: "invalid_iban" })]);
  });

  it("reports a country that is not a two-letter code", () => {
    const p = old();
    p.contact = { country: "Suisse" };
    expect(validateProfile(p)).toEqual([expect.objectContaining({ path: "contact.country", code: "invalid_format" })]);
  });

  it("does not list filled-in defaults as changes, and lists a changed town", () => {
    expect(diffProfiles(old(), { ...old(), documents: { quoteValidityDays: 30 } })).toEqual([]);
    const b = JSON.parse(JSON.stringify(sampleSwissWorkshop));
    b.contact.town = "Renens";
    expect(diffProfiles(sampleSwissWorkshop, b)).toEqual([{ path: ["contact", "town"], kind: "changed", before: "Lausanne", after: "Renens" }]);
  });
});
