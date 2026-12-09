import type { BorePurpose, GroovePurpose } from "@timbr/engine";

/** Text written into the machine files and the README, in the interface language (made ASCII in MPR and CIX). */
export interface MachiningFileLabels {
  purpose: Record<BorePurpose | `groove_${GroovePurpose}` | "cutout" | "skirting", string>;
  board: string;
  qty: string;
  cabinet: string;
  /** "Second face: the part turned over about its length". */
  face2: string;
  /** "Not validated on a machine: check before production". */
  warning: string;
  readme: {
    title: (project: string) => string;
    intro: string[];
    frame: string[];
    files: string;
    noMachining: string;
    /** "P01a Side, board W1000-19, qty 1: c1/sideL". */
    line: (file: string, title: string, board: string, qty: number, sources: string) => string;
  };
}
