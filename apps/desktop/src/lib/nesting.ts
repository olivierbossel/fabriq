import { nestParts, type BoardNesting, type NestedSheet, type NestingInput, type NestingResolver, type NestingResult } from "@timbr/engine";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Cutting plans for the interface, computed off the main thread (DESIGN: add-nesting). Screens evaluate quotes with
 * `resolve`, which answers from a cache by key or asks for the plan and answers null meanwhile; when a plan arrives,
 * every screen using `useNesting` re-evaluates. One plan is computed at a time, the most recently asked first; old
 * requests beyond a few are dropped.
 */

type Listener = () => void;

const CACHE_SIZE = 40;
const WANTED_SIZE = 4;

export interface NestingService {
  get(key: string): NestingResult | undefined;
  request(input: NestingInput, key: string): void;
  subscribe(l: Listener): () => void;
}

/** A service with its own worker factory (tests pass none: plans are then computed on a timer). */
export function createNestingService(makeWorker: (() => Worker) | null): NestingService {
  const cache = new Map<string, NestingResult>();
  /** Asked for and not computed yet, oldest first. */
  const wanted = new Map<string, NestingInput>();
  const listeners = new Set<Listener>();
  let busy: string | null = null;
  let worker: Worker | null = null;
  let scheduled = false;

  const store = (key: string, result: NestingResult) => {
    cache.delete(key);
    cache.set(key, result);
    while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
    for (const l of listeners) l();
  };
  const done = (key: string) => {
    busy = null;
    wanted.delete(key);
    pump();
  };

  const start = (): Worker | null => {
    if (worker || !makeWorker) return worker;
    try {
      worker = makeWorker();
      worker.onmessage = (e: MessageEvent<{ key: string; result?: NestingResult; error?: string }>) => {
        if (e.data.result) store(e.data.key, e.data.result);
        else console.error("cutting plan failed", e.data.error);
        done(e.data.key);
      };
      worker.onerror = (e) => {
        console.error("cutting plan worker failed", e.message);
        worker?.terminate();
        worker = null;
        makeWorker = null; // compute on the main thread from now on
        // The request in progress stays wanted: computed again on the main thread.
        busy = null;
        pump();
      };
    } catch {
      makeWorker = null;
    }
    return worker;
  };

  function pump() {
    if (busy || wanted.size === 0) return;
    const entries = [...wanted.entries()];
    const [key, input] = entries[entries.length - 1]!;
    busy = key;
    const w = start();
    if (w) {
      w.postMessage({ key, input });
    } else {
      setTimeout(() => {
        try {
          store(key, nestParts(input));
        } finally {
          done(key);
        }
      }, 0);
    }
  }

  return {
    get: (key) => cache.get(key),
    request(input, key) {
      if (cache.has(key) || busy === key) return;
      wanted.delete(key);
      wanted.set(key, input);
      while (wanted.size > WANTED_SIZE) wanted.delete(wanted.keys().next().value!);
      // Never start work while React renders: after the current task.
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(() => {
          scheduled = false;
          pump();
        });
      }
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

const service = createNestingService(
  typeof Worker === "undefined" ? null : () => new Worker(new URL("./nesting.worker.ts", import.meta.url), { type: "module" }),
);

/**
 * The resolver to evaluate quotes with, and a version that changes whenever a plan arrives (a dependency of the
 * memo that evaluates).
 */
export function useNesting(s: NestingService = service): { resolve: NestingResolver; version: number } {
  const [version, setVersion] = useState(0);
  useEffect(() => s.subscribe(() => setVersion((v) => v + 1)), [s]);
  const resolve = useCallback<NestingResolver>((input, key) => {
    const hit = s.get(key);
    if (hit) return hit;
    s.request(input, key);
    return null;
  }, [s]);
  return { resolve, version };
}

/**
 * The quote to show amounts from: while the cutting plan of `quote` is computed and the profile prices material from
 * it, the last quote that had its plan (shown dimmed by the caller, `pending`), so totals do not jump to the area
 * estimate and back.
 */
export function useSettledQuote<Q extends { nesting?: unknown }>(quote: Q | null, optimised: boolean): { shown: Q | null; pending: boolean } {
  const last = useRef<Q | null>(null);
  const pending = !!quote && quote.nesting === null;
  if (quote && !pending) last.current = quote;
  return { shown: pending && optimised && last.current ? last.current : quote, pending };
}

/* Presentation helpers ---------------------------------------------------------------------------- */

/** Consecutive sheets with the same layout, drawn and printed once with their count. */
export interface SheetGroup {
  sheet: NestedSheet;
  /** 1-based number of the first sheet of the group. */
  first: number;
  count: number;
}

const layoutOf = (s: NestedSheet) => JSON.stringify(s.placements.map((p) => [p.partId, p.x, p.y, p.length, p.width]));

export function sheetGroups(board: Pick<BoardNesting, "sheets">): SheetGroup[] {
  const out: SheetGroup[] = [];
  let prev: string | null = null;
  board.sheets.forEach((sheet, i) => {
    const sig = layoutOf(sheet);
    const last = out[out.length - 1];
    if (last && sig === prev) last.count++;
    else out.push({ sheet, first: i + 1, count: 1 });
    prev = sig;
  });
  return out;
}

/** Average usage of a board's sheets (part area ÷ sheet area over all sheets). */
export function boardUsage(b: Pick<BoardNesting, "sheets" | "sheetLength" | "sheetWidth" | "partArea">): number {
  const sheetM2 = (b.sheetLength * b.sheetWidth) / 1e6;
  return b.sheets.length ? b.partArea / (b.sheets.length * sheetM2) : 0;
}
