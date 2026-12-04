import type { IntakeProblem } from "@timbr/ai";
import type { EngineMessage, InputIssue } from "@timbr/engine";
import type { Messages } from "../i18n";

/** UI text for an engine message. The engine returns codes and parameters only; the words live in the i18n dictionaries. */
export function messageText(t: Messages, m: EngineMessage): string {
  return t.message[m.code](m.params);
}

/** UI text for a validation issue of the design, from its code and parameters. */
export function issueText(t: Messages, i: InputIssue): string {
  const e = t.editor.issue;
  const p = i.params ?? {};
  switch (i.code) {
    case "invalid_type":
      return p.expected === "int" ? e.integer : p.expected === "string" ? e.text : e.number;
    case "too_small":
      if (p.origin === "string" || p.origin === "array") return e.text;
      return p.minimum === 0 && p.inclusive === false ? e.positive : e.min(Number(p.minimum));
    case "too_big":
      return e.max(Number(p.maximum));
    case "door_required":
      return e.door_required;
    case "drawers_required":
      return e.drawers_required;
    case "duplicate_id":
      return e.duplicate_id;
    case "unknown_board":
      return e.unknown_board(String(p.boardId));
    case "unsupported_version":
      return e.unsupported_version(String(p.version));
    default:
      return e.other;
  }
}

/** "Cabinet 1 › Column 2 › Section 1 · Door": where a problem is, in the interface language. */
export function pathText(t: Messages, path: string): string {
  const parts = path.split(".");
  const out: string[] = [];
  const fields: Record<string, string> = {
    width: t.editor.width, height: t.editor.height, depth: t.editor.depth, door: t.editor.door, drawers: t.editor.drawers,
    shelves: t.editor.shelves, kind: t.editor.kind, id: t.editor.reference, name: t.editor.name,
    carcassBoardId: t.editor.carcassBoard, frontBoardId: t.editor.frontBoard, columns: t.editor.columns,
  };
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i]!;
    const n = Number(parts[i + 1]);
    if (key === "cabinets" && Number.isInteger(n)) { out.push(`${t.editor.cabinet} ${n + 1}`); i++; }
    else if (key === "columns" && Number.isInteger(n)) { out.push(t.editor.column(n + 1)); i++; }
    else if (key === "sections" && Number.isInteger(n)) { out.push(t.intake.sectionN(n + 1)); i++; }
    else if (key === "sections") out.push(t.intake.sectionsWord);
    else if (fields[key]) out.push(fields[key]);
  }
  return out.join(" › ");
}

/** A rejected answer's problem in the interface language. */
export function problemText(t: Messages, p: IntakeProblem): string {
  const where = pathText(t, p.path);
  const what = p.code === "not_json" ? t.intake.problem.not_json
    : p.code === "missing" ? t.intake.problem.missing
    : p.code === "dimensions_overflow" ? t.intake.problem.overflow(p.params?.axis === "width", Number(p.params?.available))
    : issueText(t, { path: p.path, message: p.message, code: p.code, ...(p.params ? { params: p.params } : {}) });
  return where ? `${where} · ${what}` : what;
}
