import { tokenProblems } from "./intake-rules";
import { withGenericPanels, type PanelNames } from "./generic-panels";
import { kindBase, panelToAdd } from "./thicknesses";
import {
  PROFILE_REFERENCE_KEYS, dimensionStandard, renameEdgingBand, type ThicknessKind, type EdgeChoice, type EdgeSide, type PartRole, profileReferences, validateProfile, type DimensionSystem,
  type Board, type AnyDesignInput, type CompanyProfileInput, type EdgeBand, type Hardware, type InputIssue, type Machine, type Market, type ProjectDesignInput,
} from "@timbr/engine";

/**
 * Pure edits of a company profile, as the profile editor makes them. Every function returns a new profile and never
 * changes its input. The profile may be invalid while it is edited (a number field holding NaN, an empty code).
 */

export type Profile = CompanyProfileInput;
export type MachineInput = Profile["machines"][number];
export type BoardInput = Profile["boards"][number];
export type EdgeBandInput = Profile["edgeBands"][number];
export type HardwareInput = Profile["hardware"][number];
export type MarketInput = Profile["pricing"]["markets"][number];
export type ConstructionInput = Profile["construction"];

/** The lists of items with a code; markets live under pricing and are keyed by `code`. */
export type ItemList = "machines" | "boards" | "edgeBands" | "hardware";
type ItemOf<L extends ItemList> = Profile[L][number];

/** A patch: a key set to `undefined` is removed (an optional value becomes unset). */
export type Patch<T> = { [K in keyof T]?: T[K] | undefined };

function patched<T extends object>(value: T, patch: Patch<T>): T {
  const next = { ...value } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  return next as T;
}

/** `base` when free, else `base-2`, `base-3`… (a board code such as `W1000-19` keeps its own suffix). */
export function freeCode(used: Iterable<string>, base: string): string {
  const taken = new Set(used);
  const root = base.trim() || "item";
  if (!taken.has(root)) return root;
  let n = 2;
  while (taken.has(`${root}-${n}`)) n++;
  return `${root}-${n}`;
}

const REF_KIND = { boards: "board", edgeBands: "edgeBand", hardware: "hardware" } as const;

/** New items, filled with plausible values the user then adjusts. */
export const templates = {
  machines: (code: string): Machine => ({ id: code, name: "", kind: "other", hourlyRate: 0, perPartMin: 0, perMeterMin: 0, perOperationMin: 0 }),
  boards: (code: string): Board => ({
    id: code, name: "", kind: "chipboard", thickness: 19, sheetLength: 2800, sheetWidth: 2070, sheetTrim: 10, sheetPrice: 0,
    wasteFactor: 0.15, chargeFullSheets: false, grain: false, densityKgM3: 650,
  }),
  edgeBands: (code: string): EdgeBand => ({ id: code, name: "", thickness: 1, pricePerMeter: 0 }),
  hardware: (code: string): Hardware => ({ id: code, name: "", kind: "other", unitPrice: 0, mountMin: 0 }),
};

const BASE_CODE: Record<ItemList, string> = { machines: "machine", boards: "board", edgeBands: "edge", hardware: "hardware" };

export function addItem<L extends ItemList>(p: Profile, list: L): Profile {
  const code = freeCode(p[list].map((x) => x.id), `${BASE_CODE[list]}-${p[list].length + 1}`);
  return { ...p, [list]: [...p[list], templates[list](code)] };
}

/** A copy right after the original, with the next free code. */
export function duplicateItem<L extends ItemList>(p: Profile, list: L, index: number): Profile {
  const items = p[list] as ItemOf<L>[];
  const item = items[index];
  if (!item) return p;
  const copy = { ...structuredClone(item), id: freeCode(items.map((x) => x.id), item.id) };
  const next = [...items];
  next.splice(index + 1, 0, copy);
  return { ...p, [list]: next };
}

/** Construction settings that use the item at `index` (they block its removal). */
export function itemReferences(p: Profile, list: ItemList, index: number): string[] {
  const item = p[list][index];
  if (!item || list === "machines") return [];
  return profileReferences(p, REF_KIND[list], item.id);
}

/** Removes the item unless the construction standards use it; returns the profile unchanged then. */
export function removeItem(p: Profile, list: ItemList, index: number): Profile {
  if (!p[list][index] || itemReferences(p, list, index).length) return p;
  return { ...p, [list]: p[list].filter((_, i) => i !== index) };
}

/**
 * Changes fields of an item. A new code is carried into the construction settings that used the old one, so renaming
 * a board keeps the carcass on it.
 */
export function updateItem<L extends ItemList>(p: Profile, list: L, index: number, patch: Patch<ItemOf<L>>): Profile {
  const items = p[list] as ItemOf<L>[];
  const item = items[index];
  if (!item) return p;
  const next = patched(item, patch);
  let construction = p.construction;
  // Only an unambiguous rename moves the references: while the old or the new code is shared with another item, the
  // references stay where they are (a code typed through another item's code must not capture that item's references).
  const shared = (code: string) => items.some((x, i) => i !== index && x.id === code);
  if (list !== "machines" && "id" in patch && patch.id !== undefined && patch.id !== item.id && !shared(item.id) && !shared(patch.id)) {
    const c = { ...construction } as Record<string, unknown>;
    for (const key of PROFILE_REFERENCE_KEYS[REF_KIND[list as keyof typeof REF_KIND]]) {
      // Nested keys (`fittings.rail`) live in a group of their own.
      const [head, sub] = key.split(".") as [string, string | undefined];
      if (sub === undefined) {
        if (c[head] === item.id) c[head] = patch.id;
      } else {
        const group = c[head] as Record<string, unknown> | undefined;
        if (group?.[sub] === item.id) c[head] = { ...group, [sub]: patch.id };
      }
    }
    construction = c as ConstructionInput;
    if (list === "edgeBands") construction = renameEdgingBand(construction, item.id, patch.id);
  }
  return { ...p, [list]: items.map((x, i) => (i === index ? next : x)), construction };
}

/* Construction ---------------------------------------------------------------------------------- */

/** Sets (or, with undefined, removes) the size grid the workshop builds to. Changes nothing else. */
export function setDimensionSystem(p: Profile, system: DimensionSystem | undefined): Profile {
  return patched(p, { dimensionSystem: system });
}

/** Takes the base (kind and height) and the door gap of a dimension system into the construction standards. */
export function applyDimensionSystem(p: Profile, system: DimensionSystem): Profile {
  const s = dimensionStandard(system);
  return updateConstruction(updateGroup(p, "base", { type: s.base.kind, height: s.base.height }), { doorGap: s.joints.door });
}

export function updateConstruction(p: Profile, patch: Patch<ConstructionInput>): Profile {
  return { ...p, construction: patched(p.construction, patch) };
}

/**
 * Sets the band on one edge of a kind of piece (`construction.edging`), or with undefined gives the edge back to the
 * built-in rule. A kind left with no edge of its own, and a table left empty, are removed.
 */
export function setEdgingRule(p: Profile, role: PartRole, side: EdgeSide, choice: EdgeChoice | undefined): Profile {
  const rules = { ...p.construction.edging };
  const rule = patched({ ...rules[role] }, { [side]: choice });
  if (Object.keys(rule).length) rules[role] = rule;
  else delete rules[role];
  return updateConstruction(p, { edging: Object.keys(rules).length ? rules : undefined });
}

/**
 * Sets the thickness of a kind of piece (`construction.thicknesses`), or with undefined gives it back its board's. A
 * thickness the profile has no board of that panel for adds the generic panel (named in `names`). A table left empty is
 * removed.
 */
export function setThickness(p: Profile, kind: ThicknessKind, mm: number | undefined, names: PanelNames): Profile {
  const add = panelToAdd(p, kindBase(p, kind), mm);
  const withPanel = add ? withGenericPanels(p, names, new Set([add])) : p;
  const next = { ...p.construction.thicknesses };
  if (mm === undefined) delete next[kind];
  else next[kind] = mm;
  return updateConstruction(withPanel, { thicknesses: Object.keys(next).length ? next : undefined });
}

/** Gives a kind of piece back its built-in edges. */
export function resetEdgingRule(p: Profile, role: PartRole): Profile {
  const rules = { ...p.construction.edging };
  delete rules[role];
  return updateConstruction(p, { edging: Object.keys(rules).length ? rules : undefined });
}

/** Changes a field of a nested group of the construction standards (back, base, adjustable shelves, drawers). */
export function updateGroup<G extends "back" | "base" | "adjustableShelf" | "drawer" | "fittings" | "corners">(p: Profile, group: G, patch: Patch<NonNullable<ConstructionInput[G]>>): Profile {
  const next = patched((p.construction[group] ?? {}) as object, patch as object);
  return updateConstruction(p, { [group]: group === "fittings" && Object.keys(next).length === 0 ? undefined : next } as Patch<ConstructionInput>);
}

type HingeRow = ConstructionInput["hingeTable"][number];

export function updateHingeRow(p: Profile, index: number, patch: Patch<HingeRow>): Profile {
  return updateConstruction(p, { hingeTable: p.construction.hingeTable.map((r, i) => (i === index ? patched(r, patch) : r)) });
}

/** A new row 400 mm above the tallest, with one hinge more. */
export function addHingeRow(p: Profile): Profile {
  const rows = p.construction.hingeTable;
  const last = rows[rows.length - 1];
  const row = last ? { maxDoorHeight: (Number(last.maxDoorHeight) || 0) + 400, count: (Number(last.count) || 0) + 1 } : { maxDoorHeight: 900, count: 2 };
  return updateConstruction(p, { hingeTable: [...rows, row] });
}

export function removeHingeRow(p: Profile, index: number): Profile {
  return updateConstruction(p, { hingeTable: p.construction.hingeTable.filter((_, i) => i !== index) });
}

/* Pricing --------------------------------------------------------------------------------------- */

export function updatePricing(p: Profile, patch: Patch<Omit<Profile["pricing"], "channels" | "markets">>): Profile {
  return { ...p, pricing: patched(p.pricing, patch as Patch<Profile["pricing"]>) };
}

export type NestingSettings = NonNullable<Profile["nesting"]>;

/** Board material mode, offcut size and credit (sheet optimisation). */
export function updateNesting(p: Profile, patch: Patch<NestingSettings>): Profile {
  return { ...p, nesting: patched(p.nesting ?? {}, patch) };
}

export type MachiningInput = NonNullable<Profile["machining"]>;
export type MachiningGroup = "shelfPins" | "hinges" | "connectors" | "screwHoles" | "handles" | "dxfLayers";

/** One group of the machining settings (created on the first value, like the other optional groups). */
export function updateMachining<G extends MachiningGroup>(p: Profile, group: G, patch: Patch<NonNullable<MachiningInput[G]>>): Profile {
  const m = p.machining ?? {};
  return { ...p, machining: { ...m, [group]: patched((m[group] ?? {}) as NonNullable<MachiningInput[G]>, patch) } };
}

/** The machining settings outside the groups (front fixing inset, groove clearance). */
export function updateMachiningRoot(p: Profile, patch: Patch<Pick<MachiningInput, "frontFixingInset" | "grooveClearance">>): Profile {
  return { ...p, machining: patched(p.machining ?? {}, patch) };
}

/**
 * A list of distances typed as text ("37, 165, 261"; spaces, semicolons or commas between them, a decimal comma is
 * not allowed between numbers): undefined when empty, NaN in place of what is not a number (so the field shows it).
 */
export function parseDistances(text: string): number[] | undefined {
  const items = text.split(/[;,\s]+/).map((x) => x.trim()).filter(Boolean);
  if (items.length === 0) return undefined;
  return items.map((x) => (/^\d+(\.\d+)?$/.test(x) ? Number(x) : Number.NaN));
}

export type ContactInput = NonNullable<Profile["contact"]>;
export type PaymentInput = NonNullable<Profile["payment"]>;
export type DocumentsInput = NonNullable<Profile["documents"]>;
export type ConditionLanguage = keyof NonNullable<DocumentsInput["conditions"]>;

/** Workshop contact, payment and document settings: optional groups, created on the first value. */
export function updateContact(p: Profile, patch: Patch<ContactInput>): Profile {
  return { ...p, contact: patched(p.contact ?? {}, patch) };
}

export function updatePayment(p: Profile, patch: Patch<PaymentInput>): Profile {
  return { ...p, payment: patched(p.payment ?? {}, patch) };
}

export function updateDocuments(p: Profile, patch: Patch<Omit<DocumentsInput, "conditions">>): Profile {
  return { ...p, documents: patched(p.documents ?? {}, patch as Patch<DocumentsInput>) };
}

/** The conditions text of one document language; an empty text is removed. */
export function setConditions(p: Profile, language: ConditionLanguage, text: string): Profile {
  const documents = p.documents ?? {};
  return { ...p, documents: { ...documents, conditions: patched(documents.conditions ?? {}, { [language]: text.trim() === "" ? undefined : text }) } };
}

/** Channels keep their order; a rename onto another channel's name is refused (returns the profile unchanged). */
export function renameChannel(p: Profile, from: string, to: string): Profile {
  if (from === to || to in p.pricing.channels) return p;
  const channels = Object.fromEntries(Object.entries(p.pricing.channels).map(([k, v]) => [k === from ? to : k, v]));
  return { ...p, pricing: { ...p.pricing, channels } };
}

export function setChannel(p: Profile, name: string, coefficient: number): Profile {
  return { ...p, pricing: { ...p.pricing, channels: { ...p.pricing.channels, [name]: coefficient } } };
}

export function addChannel(p: Profile): Profile {
  const name = freeCode(Object.keys(p.pricing.channels), "channel");
  return setChannel(p, name, 1);
}

export function removeChannel(p: Profile, name: string): Profile {
  const { [name]: _, ...channels } = p.pricing.channels;
  return { ...p, pricing: { ...p.pricing, channels } };
}

export function updateMarket(p: Profile, index: number, patch: Patch<MarketInput>): Profile {
  return { ...p, pricing: { ...p.pricing, markets: p.pricing.markets.map((m, i) => (i === index ? patched(m, patch) : m)) } };
}

export function addMarket(p: Profile): Profile {
  const code = freeCode(p.pricing.markets.map((m) => m.code), "XX");
  const market: Market = { code, name: "", currency: p.pricing.costCurrency, fxFromCost: 1, vatRate: 0, rounding: 0.01 };
  return { ...p, pricing: { ...p.pricing, markets: [...p.pricing.markets, market] } };
}

export function duplicateMarket(p: Profile, index: number): Profile {
  const m = p.pricing.markets[index];
  if (!m) return p;
  const markets = [...p.pricing.markets];
  markets.splice(index + 1, 0, { ...m, code: freeCode(markets.map((x) => x.code), m.code) });
  return { ...p, pricing: { ...p.pricing, markets } };
}

/** The last market cannot go: the schema needs one. */
export function removeMarket(p: Profile, index: number): Profile {
  if (p.pricing.markets.length <= 1) return p;
  return { ...p, pricing: { ...p.pricing, markets: p.pricing.markets.filter((_, i) => i !== index) } };
}

/* Problems -------------------------------------------------------------------------------------- */

const blank = (v: unknown) => typeof v !== "string" || v.trim() === "";

/**
 * The engine's problems with the profile, plus what the editor also requires: every code, name and currency filled in
 * (the schema accepts empty strings, but an empty code cannot be chosen or traced).
 */
export function profileProblems(p: Profile): InputIssue[] {
  const issues = validateProfile(p);
  const has = new Set(issues.map((i) => i.path));
  const need = (path: string, v: unknown) => {
    if (blank(v) && !has.has(path)) issues.push({ path, message: "required", code: "required" });
  };
  need("id", p.id);
  need("name", p.name);
  for (const list of ["machines", "boards", "edgeBands", "hardware"] as const) {
    (p[list] ?? []).forEach((x, i) => {
      need(`${list}.${i}.id`, x.id);
      need(`${list}.${i}.name`, x.name);
    });
  }
  need("pricing.costCurrency", p.pricing?.costCurrency);
  (p.pricing?.markets ?? []).forEach((m, i) => {
    need(`pricing.markets.${i}.code`, m.code);
    need(`pricing.markets.${i}.currency`, m.currency);
  });
  Object.keys(p.pricing?.channels ?? {}).forEach((k) => need(`pricing.channels.${k}`, k));
  // Values and the rules' references to them (the engine does not know the built-in values).
  for (const i of tokenProblems(p)) if (!has.has(i.path)) issues.push(i);
  return issues;
}

/** The problem at exactly this path, if any. */
export const issueAt = (issues: readonly InputIssue[], path: string) => issues.find((i) => i.path === path);

/** Problems at or under a path prefix (`boards.2`, `construction`). */
export const issuesUnder = (issues: readonly InputIssue[], prefix: string) =>
  issues.filter((i) => i.path === prefix || i.path.startsWith(`${prefix}.`));

/* Projects that choose a board ------------------------------------------------------------------ */

/** Names of the projects whose design chooses `boardId` anywhere (any material, any level; older designs too). */
export function projectsUsingBoard(projects: ReadonlyArray<{ name: string; design: AnyDesignInput | ProjectDesignInput }>, boardId: string): string[] {
  // Every `boardId` (v2 materials) and the v1 cabinet fields name a board.
  const uses = (v: unknown): boolean => {
    if (Array.isArray(v)) return v.some(uses);
    if (!v || typeof v !== "object") return false;
    return Object.entries(v).some(([k, x]) => ((k === "boardId" || k === "carcassBoardId" || k === "frontBoardId") && x === boardId) || uses(x));
  };
  return projects.filter((p) => uses("meubles" in p.design ? p.design.meubles : p.design.cabinets)).map((p) => p.name);
}
