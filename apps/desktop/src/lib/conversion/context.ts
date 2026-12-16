import { createContext, useContext, useEffect, useRef } from "react";
import type { ConversionState } from "./session";

/** The meuble a conversion was reopened from (Rework with AI, Replace drawing…): Validate offers to update it. */
export interface ConversionOrigin {
  projectId: string;
  projectName: string;
  meubleId: string;
  meubleName: string;
}

export interface ConversionStart {
  file: File;
  origin?: ConversionOrigin | undefined;
  /** The versions of a record (Rework with AI): no new reading. */
  restored?: ConversionState | undefined;
  /** The PDF page read. */
  page?: number | undefined;
}

export interface ConversionApi {
  /** Opens the workspace on a drawing (asks first when a conversion with versions is open). */
  start: (s: ConversionStart) => void;
  /** Chooses a drawing file, then starts (Convert a drawing…, Replace drawing…). */
  choose: (origin?: ConversionOrigin) => void;
  /** Whether the workspace is open. */
  open: boolean;
  /**
   * The open project's screen registers how to write its last change at once: validating into that project writes
   * it first, so the change is never lost nor written over the new meuble.
   */
  setFlush: (flush: (() => Promise<void>) | null) => void;
  /** The Scene step takes the drawings dropped on the window (the room's sketch) while it is shown. */
  setRoomDrop: (drop: RoomDrop | null) => void;
}

/** What takes a drawing dropped on the Scene step; "busy": nothing does (a plan is being edited, a render runs). */
export type RoomDrop = ((file: File) => void) | "busy";

export const ConversionContext = createContext<ConversionApi | null>(null);

export function useConversion(): ConversionApi {
  const c = useContext(ConversionContext);
  if (!c) throw new Error("useConversion outside <ConversionProvider>");
  return c;
}

/** Registers the open project's flush for as long as the calling screen is mounted. */
export function useConversionFlush(flush: () => Promise<void>) {
  const c = useContext(ConversionContext);
  useEffect(() => {
    if (!c) return;
    c.setFlush(flush);
    return () => c.setFlush(null);
  }, [c, flush]);
}

/** Takes the drawings dropped on the window for as long as the calling screen is mounted with a `drop`. */
export function useRoomDrop(drop: RoomDrop | null) {
  const c = useContext(ConversionContext);
  const latest = useRef(drop);
  latest.current = drop;
  const kind = drop === null ? null : drop === "busy" ? "busy" : "take";
  const set = c?.setRoomDrop;
  useEffect(() => {
    if (!set || kind === null) return;
    set(kind === "busy" ? "busy" : (file) => { if (typeof latest.current === "function") latest.current(file); });
    return () => set(null);
  }, [set, kind]);
}
