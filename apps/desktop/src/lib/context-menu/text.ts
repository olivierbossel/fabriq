import { ClipboardPaste, Copy, Scissors, TextSelect } from "lucide-react";
import { readClipboardText } from "../clipboard";
import type { Messages } from "../../i18n";
import type { MenuSpec } from "./types";

type Field = HTMLInputElement | HTMLTextAreaElement;

const NOT_TEXT = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "color", "file", "image", "hidden"]);

/** The text field an element is, or is in. */
export function fieldOf(el: Element): Field | null {
  const f = el.closest("input,textarea");
  if (!f) return null;
  return f.tagName === "INPUT" && NOT_TEXT.has((f as HTMLInputElement).type) ? null : (f as Field);
}

/** Cut, Copy, Paste and Select all for a text field. Edits are typed into it, so that undo and the form see them. */
export function fieldMenu(field: Field, t: Messages): MenuSpec | null {
  if (field.disabled) return null;
  const m = t.cm.text;
  // A field of another type than text (a number) tells no selection: everything is then the selection.
  const start = field.selectionStart ?? 0;
  const end = field.selectionEnd ?? field.value.length;
  const some = end > start;
  const secret = field.type === "password";
  const back = () => {
    field.focus();
    try {
      field.setSelectionRange(start, end);
    } catch {
      field.select();
    }
  };
  const act = (f: () => void) => () => {
    back();
    f();
  };
  return {
    label: m.label,
    items: [
      !secret && { id: "cut", label: m.cut, icon: Scissors, keys: "mod+x", disabled: !some || field.readOnly, run: act(() => document.execCommand("cut")) },
      !secret && { id: "copy", label: m.copy, icon: Copy, keys: "mod+c", disabled: !some, run: act(() => document.execCommand("copy")) },
      { id: "paste", label: m.paste, icon: ClipboardPaste, keys: "mod+v", disabled: field.readOnly, run: async () => {
        const text = await readClipboardText();
        back();
        if (text) document.execCommand("insertText", false, field.tagName === "INPUT" ? text.replace(/[\r\n]+/g, " ") : text);
      } },
      "-",
      { id: "all", label: m.all, icon: TextSelect, keys: "mod+a", disabled: !field.value, run: () => {
        field.focus();
        field.select();
      } },
    ],
  };
}

/** Copy, for text selected elsewhere than in a field. */
export function selectionMenu(target: Element, t: Messages): MenuSpec | null {
  const s = window.getSelection();
  if (!s || s.isCollapsed || !s.toString().trim() || !s.containsNode(target, true)) return null;
  const range = s.getRangeAt(0).cloneRange();
  return {
    label: t.cm.text.selected,
    items: [{ id: "copy", label: t.cm.text.copy, icon: Copy, keys: "mod+c", run: () => {
      s.removeAllRanges();
      s.addRange(range);
      document.execCommand("copy");
    } }],
  };
}
