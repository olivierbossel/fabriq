/// <reference lib="webworker" />
import { nestParts, type NestingInput } from "@timbr/engine";

/** Computes cutting plans off the interface thread: one request at a time, answered with its key. */
self.onmessage = (e: MessageEvent<{ key: string; input: NestingInput }>) => {
  const { key, input } = e.data;
  try {
    self.postMessage({ key, result: nestParts(input) });
  } catch (err) {
    self.postMessage({ key, error: err instanceof Error ? err.message : String(err) });
  }
};
