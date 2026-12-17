import type { CuttingPriority, InputIssue, MaxRecuts, ProfileChange } from "@timbr/engine";
import type { Messages } from "../i18n";
import { limitText } from "./cutting";
import { percent } from "./format";
import { issueText } from "./labels";
import type { Profile } from "./profile-edit";

/** Fields stored as a fraction and edited in percent. */
export const PERCENT_FIELDS = new Set(["wasteFactor", "vatRate", "offcutCredit"]);
const MM_FIELDS = new Set([
  "maxPartLength", "maxPartWidth", "minPartLength", "minPartWidth", "thickness", "sheetLength", "sheetWidth", "sheetTrim", "slideLength",
  "grooveDepth", "insetFromRear", "height", "doorGap", "widthClearance", "frontSetback", "holePitch", "maxShelfSpan", "maxDoorWidth",
  "maxDoorHeight", "minFrontHeight", "boxWidthDeduction", "boxHeightDeduction", "rearClearance", "innerSpacer", "kerf", "minOffcutLength", "minOffcutWidth",
  "mountHeight", "holeSpacing", "bottomOffset", "diameter", "depth", "frontDistance", "rearDistance", "rowMargin", "cupDiameter", "cupDepth",
  "cupEdgeDistance", "endDistance", "plateHoleSpacing", "plateFrontDistance", "edgeDistance", "camDiameter", "camDepth", "camDistance",
  "boltDiameter", "boltDepth", "edgeBoreDiameter", "edgeBoreDepth", "dowelSpacing", "dowelDiameter", "dowelFaceDepth", "dowelEdgeDepth",
  "frontFixingInset", "grooveClearance", "mountHoles",
]);
const MIN_FIELDS = new Set(["perPartMin", "perMeterMin", "perOperationMin", "mountMin"]);

/** The unit shown in a number field and after a compared value (`mm`, `CHF/h`, `%`…); empty for plain numbers. */
export function fieldUnit(t: Messages, key: string, currency: string): string {
  const u = t.profileEditor.unit;
  if (MM_FIELDS.has(key)) return t.editor.mm;
  if (MIN_FIELDS.has(key)) return u.min;
  if (PERCENT_FIELDS.has(key)) return "%";
  switch (key) {
    case "hourlyRate": return u.perHour(currency);
    case "sheetPrice": return u.perSheet(currency);
    case "pricePerMeter": return u.perMetre(currency);
    case "unitPrice": case "perOrderFixed": case "perCabinetFixed": return currency;
    case "densityKgM3": return u.density;
    case "quoteValidityDays": return u.days;
    case "coefficient": case "channel": return u.times;
    default: return "";
  }
}

/** A profile problem in the interface language, from its code and parameters. */
export function profileIssueText(t: Messages, i: InputIssue): string {
  const e = t.profileEditor.issue;
  const p = i.params ?? {};
  switch (i.code) {
    case "required": return e.required;
    case "invalid_format": return i.path.endsWith("country") ? e.invalid_country : e.invalid_format;
    case "invalid_iban": return e.invalid_iban;
    case "invalid_value": return e.invalid_value;
    case "duplicate_id": return e.duplicate_id;
    case "duplicate_market": return e.duplicate_market;
    case "unknown_board": return e.unknown_board(String(p.boardId));
    case "unknown_edge_band": return e.unknown_edge_band(String(p.edgeId));
    case "unknown_hardware": return e.unknown_hardware(String(p.hardwareId));
    case "wrong_hardware_kind": return e.wrong_hardware_kind(String(p.hardwareId), t.profileEditor.hardwareKind[String(p.kind)] ?? String(p.kind));
    case "foot_required": return e.foot_required;
    case "hinge_table_empty": return e.hinge_table_empty;
    case "unknown_token": return e.unknown_token(String(p.keys));
    case "token_number": return e.token_number;
    case "too_small":
      if (p.origin === "array") return e.atLeastOne;
      return issueText(t, i);
    default: return issueText(t, i);
  }
}

const SECTION_OF: Record<string, keyof Messages["profileEditor"]["section"]> = {
  machines: "machines", boards: "boards", edgeBands: "edgeBands", hardware: "hardware", construction: "construction", machining: "machining", intakeRules: "rules", intakePacks: "rules", intakeRuleGroups: "rules", intakeTokens: "values", intakeTokenGroups: "values",
};

/** "Boards › W1000-19 › Sheet price": where a change or a problem is, with item codes rather than positions. */
export function changePathText(t: Messages, path: readonly string[]): string {
  const pe = t.profileEditor;
  const field = (k: string) => pe.field[k] ?? k;
  const [head, ...rest] = path;
  if (head === undefined) return pe.section.workshop;
  if (head === "id" || head === "name") return `${pe.section.workshop} › ${head === "name" ? pe.field.workshopName : pe.field.id}`;
  const out: string[] = [];
  if (head === "contact" || head === "payment" || head === "documents") {
    // "Workshop › Documents › Conditions › FR"
    out.push(pe.section.workshop, field(head));
    rest.forEach((k, i) => out.push(i > 0 && rest[i - 1] === "conditions" ? k.toUpperCase() : field(k)));
    return out.join(" › ");
  }
  if (head === "nesting") {
    // "Pricing › Sheet optimisation › Offcut credit"
    return [pe.section.pricing, field("nesting"), ...rest.map(field)].join(" › ");
  }
  if (head === "pricing") {
    const [sub, key, f] = rest;
    if (sub === "markets") {
      out.push(pe.section.markets);
      if (key !== undefined) out.push(key);
      if (f !== undefined) out.push(field(f));
    } else {
      out.push(pe.section.pricing);
      if (sub !== undefined) out.push(field(sub));
      if (key !== undefined) out.push(key);
    }
    return out.join(" › ");
  }
  const section = SECTION_OF[head];
  out.push(section ? pe.section[section] : head);
  if (head === "construction" || head === "machining") {
    for (let i = 0; i < rest.length; i++) {
      const k = rest[i]!;
      if (k === "hingeTable" && rest[i + 1] !== undefined) {
        out.push(field(k), pe.row(Number(rest[i + 1]) + 1));
        i++;
      } else out.push(field(k));
    }
  } else {
    const [code, f] = rest;
    if (code !== undefined) out.push(code);
    if (f !== undefined) out.push(field(f));
  }
  return out.join(" › ");
}

/** A problem's dotted path (`boards.2.sheetPrice`) as a change path with the item's code in place of its position. */
export function issuePath(profile: Profile, dotted: string): string[] {
  const parts = dotted.split(".").filter((x) => x !== "");
  const [head, idx, ...rest] = parts;
  const list = head === "machines" || head === "boards" || head === "edgeBands" || head === "hardware" ? profile[head]
    : head === "intakeRules" ? (profile as { intakeRules?: Array<{ id: string }> }).intakeRules ?? null
    : head === "intakePacks" ? (profile as { intakePacks?: Array<{ id: string }> }).intakePacks ?? null
    : head === "intakeRuleGroups" ? (profile as { intakeRuleGroups?: Array<{ id: string }> }).intakeRuleGroups ?? null
    : head === "intakeTokenGroups" ? (profile as { intakeTokenGroups?: Array<{ id: string }> }).intakeTokenGroups ?? null : null;
  if (head === "intakeTokens" && idx !== undefined) {
    const tok = (profile as { intakeTokens?: Array<{ key: string }> }).intakeTokens?.[Number(idx)];
    return [head, tok?.key || `#${Number(idx) + 1}`, ...rest];
  }
  if (list && idx !== undefined) {
    const item = list[Number(idx)];
    return [head!, item?.id || `#${Number(idx) + 1}`, ...rest];
  }
  if (head === "pricing" && idx === "markets" && rest[0] !== undefined) {
    const m = profile.pricing?.markets?.[Number(rest[0])];
    return ["pricing", "markets", m?.code || `#${Number(rest[0]) + 1}`, ...rest.slice(1)];
  }
  return parts;
}

/** A compared value in the interface language: numbers with their unit, ratios in percent, yes/no, kinds by name. */
export function changeValueText(t: Messages, intl: string, path: readonly string[], value: unknown, currency: string): string {
  const pe = t.profileEditor;
  const key = path[path.length - 1] ?? "";
  if (value === undefined || value === null) return "—";
  if (typeof value === "boolean") return value ? pe.yes : pe.no;
  if (key === "maxRecuts") return limitText(t, value as MaxRecuts);
  if (key === "cutPriority") return t.cutting.priorities[value as CuttingPriority] ?? String(value);
  if (typeof value === "number") {
    if (Number.isNaN(value)) return "—";
    if (PERCENT_FIELDS.has(key)) return percent(value, intl);
    const unit = path[0] === "pricing" && path[1] === "channels" ? pe.unit.times : fieldUnit(t, key, currency);
    const n = new Intl.NumberFormat(intl, { maximumFractionDigits: 4 }).format(value);
    return unit ? `${n} ${unit}` : n;
  }
  if (typeof value === "string") {
    if (key === "kind") return pe.machineKind[value] ?? pe.boardKind[value] ?? pe.hardwareKind[value] ?? value;
    if (key === "mode" && path[0] === "nesting") return pe.materialMode[value] ?? value;
    if (key === "reference") return pe.referenceKind[value] ?? value;
    if (key === "type") return (path.includes("back") ? pe.backType[value] : pe.baseType[value]) ?? value;
    return value;
  }
  if (typeof value === "object" && value !== null && "name" in value && typeof (value as { name: unknown }).name === "string") {
    return (value as { name: string }).name;
  }
  return "";
}

/** Changes grouped for display: what, before, after. */
export function changeRows(t: Messages, intl: string, changes: readonly ProfileChange[], currency: string) {
  return changes.map((c) => ({
    what: changePathText(t, c.path),
    kind: c.kind,
    before: c.kind === "added" ? "" : changeValueText(t, intl, c.path, c.before, currency),
    after: c.kind === "removed" ? "" : changeValueText(t, intl, c.path, c.after, currency),
  }));
}
