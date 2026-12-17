/**
 * Edit › Undo and Redo of the macOS menu (chosen, or ⌘Z that nothing in the page took). They press the app's own keys,
 * so the same rules apply (the step shown, a dialog open, a field with text not applied yet); what is left is the text
 * of the field with the focus.
 */
export function menuUndo(action: "undo" | "redo", doc: Document = document): void {
  const press = new KeyboardEvent("keydown", { key: "z", code: "KeyZ", metaKey: true, shiftKey: action === "redo", bubbles: true, cancelable: true });
  if ((doc.activeElement ?? doc.body).dispatchEvent(press)) doc.execCommand(action);
}
