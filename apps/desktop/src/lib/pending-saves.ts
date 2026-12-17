import { useEffect, useRef } from "react";

/**
 * What a restart by the app itself (an update) must wait for. Every screen that saves shortly after a change registers
 * how to write that change now; a screen whose work cannot be written says why instead, and the restart is put off.
 */
export type SaveBlock = "failed" | "invalid" | "conversion" | "render";
type PendingSave = () => Promise<SaveBlock | null>;

const sources = new Set<PendingSave>();

export function addPendingSave(save: PendingSave): () => void {
  sources.add(save);
  return () => void sources.delete(save);
}

/** Writes everything still waiting; null when nothing would be lost, else the first reason found. */
export async function flushPendingSaves(): Promise<SaveBlock | null> {
  let block: SaveBlock | null = null;
  for (const save of [...sources]) {
    const result = await save().catch((): SaveBlock => "failed"); // the others are still written
    block ??= result;
  }
  return block;
}

/** Writes the field being edited, which gets the focus back, then everything waiting. */
export async function settleEdits(): Promise<SaveBlock | null> {
  const field = document.activeElement;
  if (field instanceof HTMLElement && field.matches("input, textarea")) {
    field.blur();
    await new Promise((r) => setTimeout(r, 50)); // its change reaches the screen's state
    if (field.isConnected) field.focus();
  }
  return flushPendingSaves();
}

/** Registers a screen's save for as long as it is mounted. */
export function usePendingSave(save: PendingSave) {
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => addPendingSave(() => latest.current()), []);
}
