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
