import type { BoardNesting, CuttingPriority, MaxRecuts } from "@timbr/engine";
import type { Messages } from "../i18n";

/** The recut limits and priorities offered, in the Profile and in the cutting plan. */
export const RECUT_LIMITS: readonly MaxRecuts[] = [0, 1, 2, 3, "unlimited"];
export const PRIORITIES: readonly CuttingPriority[] = ["waste", "simple"];

/** A recut limit in words; the engine's input says null for none. */
export const limitText = (t: Messages, limit: MaxRecuts | null) => (limit === "unlimited" || limit === null ? t.cutting.noLimit : t.cutting.recuts(limit));

/** How much sawing a board's plan takes: its cuts and, when there are some, its recuts. */
export const sawingText = (t: Messages, b: Pick<BoardNesting, "cuts" | "recuts">) => [t.cutting.cuts(b.cuts), ...(b.recuts ? [t.cutting.recuts(b.recuts)] : [])].join(" · ");

/** Sheets the recut limit costs. */
export const limitCost = (b: Pick<BoardNesting, "sheets" | "sheetsWithoutLimit">) => Math.max(0, b.sheets.length - b.sheetsWithoutLimit);
