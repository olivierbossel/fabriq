import type { EngineMessage } from "@timbr/engine";
import type { Messages } from "../i18n";

/** UI text for an engine message. The engine returns codes and parameters only; the words live in the i18n dictionaries. */
export function messageText(t: Messages, m: EngineMessage): string {
  return t.message[m.code](m.params);
}
