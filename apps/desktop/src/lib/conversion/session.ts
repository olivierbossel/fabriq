import type { DrawingBoxes, IntakeProblem, IntakeProgress, KeptConflict, KeptValue, ReworkPart, RuleSuggestion } from "@timbr/ai";
import { diffDesigns, valueAtPath, type DesignInput } from "@timbr/engine";

/**
 * A drawing conversion (DESIGN.md: Conversion workspace): the drawing's numbered versions, from the model's first
 * reading, rework rounds and hand edits, with the feedback being written and the reading in progress. Pure: the
 * workspace holds it with `useReducer`, the record (`record.ts`) is made from it.
 */

/** A part the person pointed at: version 2 path of the version's design and a short description. */
export type PointedPart = ReworkPart;

/**
 * A workshop rule the model proposed in a rework round (DESIGN.md: Drawing rules), and what the person did with it.
 * `text` empty: no new rule, only `conflict`, a rule that led to the corrected mistake.
 */
export interface RuleCard {
  text: string;
  /** Id of the rule the new one replaces. */
  replaces?: string;
  /** Id of a rule that went against the correction. */
  conflict?: string;
  state: "pending" | "kept" | "dismissed";
}

export interface Version {
  /** 1, 2, … in order of creation. */
  n: number;
  /** The model's reading or rework, or the person's edits. */
  by: "ai" | "edit";
  /** The version this one was made from (null for the first reading). */
  basedOn: number | null;
  /** What was asked for this version: the feedback of a round, or the instructions given before the first reading. */
  feedback?: string;
  pointed?: PointedPart[];
  design: DesignInput;
  /** The model's notes (empty for edits). */
  notes: string[];
  /** Paths the model was unsure of, not yet confirmed. */
  uncertain: string[];
  /** Values set by hand in this version or an earlier one it comes from: kept in rework rounds. */
  locked: KeptValue[];
  /** Kept values the model tried to change in this round. */
  conflicts?: KeptConflict[];
  /** Where each cabinet is drawn in the drawing, by cabinet id (thousandths of the image); edits keep their base's. */
  boxes?: DrawingBoxes;
  model?: string;
  ms?: number;
  at: number;
  /** Ids of the workshop rules the model says it followed. */
  rulesApplied?: string[];
  /** A rule the model proposed from this round's correction. */
  suggestion?: RuleCard;
}

export type Stage =
  | { kind: "idle" }
  | { kind: "reading"; started: number; progress: IntakeProgress | null; rework: boolean }
  | { kind: "failed"; rework: boolean; error?: string; problems?: IntakeProblem[] };

export interface ConversionState {
  versions: Version[];
  /** The version shown (null before the first reading). */
  current: number | null;
  /** Compare the shown version with the one it was made from. */
  compare: boolean;
  pointMode: boolean;
  draft: { feedback: string; pointed: PointedPart[] };
  stage: Stage;
}

export type ConversionAction =
  | { type: "reading"; started: number; rework: boolean }
  | { type: "progress"; progress: IntakeProgress }
  | { type: "failed"; error?: string; problems?: IntakeProblem[] }
  | { type: "cancelled" }
  | {
    type: "read"; design: DesignInput; notes: string[]; uncertain: string[]; conflicts?: KeptConflict[]; boxes?: DrawingBoxes; model?: string; ms?: number; at: number;
    rulesApplied?: string[]; rule?: RuleSuggestion; ruleConflict?: string;
  }
  | { type: "suggestion"; n: number; state: RuleCard["state"]; text?: string }
  | { type: "edit"; design: DesignInput; at: number }
  | { type: "open"; n: number }
  | { type: "step"; by: -1 | 1 }
  | { type: "compare"; on?: boolean }
  | { type: "pointMode"; on?: boolean }
  | { type: "point"; part: PointedPart }
  | { type: "unpoint"; path: string }
  | { type: "feedback"; text: string }
  | { type: "confirm"; path: string }
  | { type: "restore"; versions: Version[]; current: number };

export const initialConversion: ConversionState = {
  versions: [],
  current: null,
  compare: false,
  pointMode: false,
  draft: { feedback: "", pointed: [] },
  stage: { kind: "idle" },
};

export function versionOf(s: ConversionState, n: number | null): Version | null {
  return n === null ? null : (s.versions.find((v) => v.n === n) ?? null);
}

export const currentVersion = (s: ConversionState) => versionOf(s, s.current);

/** The version the shown one is compared with: the one it was made from. */
export function compareBase(s: ConversionState): Version | null {
  const v = currentVersion(s);
  return v ? versionOf(s, v.basedOn) : null;
}

const nextNumber = (s: ConversionState) => s.versions.reduce((m, v) => Math.max(m, v.n), 0) + 1;

/** The versions that led to version `n`, oldest first, `n` included. */
function lineage(s: ConversionState, n: number | null): Version[] {
  const out: Version[] = [];
  for (let v = versionOf(s, n); v && !out.includes(v); v = versionOf(s, v.basedOn)) out.unshift(v);
  return out;
}

/** The instructions given before the first reading that version `n` comes from. */
export function firstInstructions(s: ConversionState, n: number | null = s.current): string | undefined {
  const first = lineage(s, n)[0];
  return first?.basedOn === null ? first.feedback : undefined;
}

/** The feedback of the rounds that led to version `n`, oldest first (without the first reading's instructions). */
export function earlierFeedback(s: ConversionState, n: number | null = s.current): string[] {
  return lineage(s, n).flatMap((v) => (v.basedOn !== null && v.feedback ? [v.feedback] : []));
}

const primitive = (v: unknown) => v === null || typeof v !== "object";

/** Locks of `base` still in `design`, plus the leaf values changed by hand from `base.design` to `design`. */
export function lockedAfterEdit(base: Pick<Version, "design" | "locked">, design: DesignInput): KeptValue[] {
  const out = new Map<string, unknown>();
  for (const k of base.locked) if (valueAtPath(design, k.path) !== undefined) out.set(k.path, valueAtPath(design, k.path));
  for (const c of diffDesigns(base.design, design)) {
    if (c.kind !== "removed" && primitive(c.after)) out.set(c.path, c.after);
  }
  return [...out].map(([path, value]) => ({ path, value }));
}

function changedPaths(a: DesignInput, b: DesignInput): Set<string> {
  return new Set(diffDesigns(a, b).map((c) => c.path));
}

export function conversionReducer(s: ConversionState, a: ConversionAction): ConversionState {
  switch (a.type) {
    case "reading":
      return { ...s, stage: { kind: "reading", started: a.started, progress: null, rework: a.rework } };
    case "progress":
      return s.stage.kind === "reading" ? { ...s, stage: { ...s.stage, progress: a.progress } } : s;
    case "failed":
      return { ...s, stage: { kind: "failed", rework: s.stage.kind === "reading" && s.stage.rework, error: a.error, problems: a.problems } };
    case "cancelled":
      return { ...s, stage: { kind: "idle" } };
    case "read": {
      const base = currentVersion(s);
      const rework = s.stage.kind === "reading" && s.stage.rework && base !== null;
      const n = nextNumber(s);
      const v: Version = {
        n, by: "ai", basedOn: rework ? base.n : null, design: a.design, notes: a.notes, uncertain: a.uncertain, at: a.at,
        locked: rework ? base.locked.filter((k) => valueAtPath(a.design, k.path) !== undefined) : [],
      };
      if (s.draft.feedback.trim()) v.feedback = s.draft.feedback.trim();
      if (rework && s.draft.pointed.length) v.pointed = s.draft.pointed;
      if (a.conflicts?.length) v.conflicts = a.conflicts;
      if (a.boxes) v.boxes = a.boxes;
      if (a.model) v.model = a.model;
      if (a.ms !== undefined) v.ms = a.ms;
      if (a.rulesApplied?.length) v.rulesApplied = a.rulesApplied;
      if (rework && (a.rule || a.ruleConflict)) {
        v.suggestion = { text: a.rule?.text ?? "", state: "pending", ...(a.rule?.replaces ? { replaces: a.rule.replaces } : {}), ...(a.ruleConflict ? { conflict: a.ruleConflict } : {}) };
      }
      return {
        ...s, versions: [...s.versions, v], current: n, stage: { kind: "idle" },
        draft: { feedback: "", pointed: [] }, pointMode: rework ? false : s.pointMode,
      };
    }
    case "edit": {
      const cur = currentVersion(s);
      if (!cur) return s;
      // Further edits of the newest edit version update it; otherwise the edits start a new version.
      const newest = cur.n === nextNumber(s) - 1;
      if (cur.by === "edit" && newest) {
        const touched = changedPaths(cur.design, a.design);
        const v: Version = {
          ...cur, design: a.design, at: a.at,
          locked: lockedAfterEdit({ design: cur.design, locked: cur.locked }, a.design),
          uncertain: cur.uncertain.filter((p) => !touched.has(p) && valueAtPath(a.design, p) !== undefined),
        };
        return { ...s, versions: s.versions.map((x) => (x.n === cur.n ? v : x)) };
      }
      const touched = changedPaths(cur.design, a.design);
      const n = nextNumber(s);
      const v: Version = {
        n, by: "edit", basedOn: cur.n, design: a.design, notes: [], at: a.at,
        uncertain: cur.uncertain.filter((p) => !touched.has(p) && valueAtPath(a.design, p) !== undefined),
        locked: lockedAfterEdit(cur, a.design),
        ...(cur.boxes ? { boxes: cur.boxes } : {}),
      };
      return { ...s, versions: [...s.versions, v], current: n };
    }
    case "open":
      return versionOf(s, a.n) ? { ...s, current: a.n, draft: { ...s.draft, pointed: [] } } : s;
    case "step": {
      const ns = s.versions.map((v) => v.n).sort((x, y) => x - y);
      const i = s.current === null ? -1 : ns.indexOf(s.current);
      const next = ns[i + a.by];
      return next === undefined ? s : { ...s, current: next, draft: { ...s.draft, pointed: [] } };
    }
    case "compare":
      return { ...s, compare: a.on ?? !s.compare };
    case "pointMode":
      return { ...s, pointMode: a.on ?? !s.pointMode };
    case "point": {
      const has = s.draft.pointed.some((p) => p.path === a.part.path);
      const pointed = has ? s.draft.pointed.filter((p) => p.path !== a.part.path) : [...s.draft.pointed, a.part];
      return { ...s, draft: { ...s.draft, pointed } };
    }
    case "unpoint":
      return { ...s, draft: { ...s.draft, pointed: s.draft.pointed.filter((p) => p.path !== a.path) } };
    case "feedback":
      return { ...s, draft: { ...s.draft, feedback: a.text } };
    case "confirm": {
      const cur = currentVersion(s);
      if (!cur) return s;
      return { ...s, versions: s.versions.map((v) => (v.n === cur.n ? { ...v, uncertain: v.uncertain.filter((p) => p !== a.path) } : v)) };
    }
    case "suggestion":
      return {
        ...s,
        versions: s.versions.map((v) => (v.n === a.n && v.suggestion
          ? { ...v, suggestion: { ...v.suggestion, state: a.state, ...(a.text !== undefined ? { text: a.text.trim() } : {}) } }
          : v)),
      };
    case "restore":
      return { ...initialConversion, versions: a.versions, current: a.current };
  }
}

/** Whether feedback can be sent now. */
export function canSend(s: ConversionState): boolean {
  return s.stage.kind !== "reading" && currentVersion(s) !== null && s.draft.feedback.trim() !== "";
}

/** Rule suggestions still waiting for the person's decision, newest last. */
export function pendingSuggestions(s: ConversionState): Array<{ n: number; card: RuleCard }> {
  return s.versions.filter((v) => v.suggestion?.state === "pending").map((v) => ({ n: v.n, card: v.suggestion! }));
}
