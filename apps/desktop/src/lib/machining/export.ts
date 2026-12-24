import { zipSync } from "fflate";
import { cutRect, machiningOf } from "@timbr/engine";
import { cp1252, machiningDxf } from "./dxf";
import { toCix } from "./cix";
import type { MachiningFileLabels } from "./labels";
import { toMpr } from "./mpr";
import { programFiles, type MachineFormat, type MachiningSource, type ProgramFile } from "./programs";

export interface MachineFile {
  name: string;
  text: string;
  bytes: Uint8Array;
}

const EXT: Record<MachineFormat, string> = { mpr: "mpr", cix: "cix", dxf: "dxf" };

/** The machine files of a derivation in one format, in parts-list order. */
export function machineFiles(format: MachineFormat, src: MachiningSource, labels: MachiningFileLabels): { files: MachineFile[]; programs: ProgramFile[] } {
  const programs = programFiles(src, format !== "dxf");
  const layers = machiningOf(src.profile).dxfLayers;
  const files = programs.map((f): MachineFile => {
    const name = `${f.base}.${EXT[format]}`;
    if (format === "dxf") {
      const p = f.program;
      const line = src.build.parts.find((l) => l.id === p.partId);
      const text = machiningDxf({
        length: p.length, width: p.width, operations: f.operations,
        ...(line?.rounded || line?.cornerCuts ? { outline: cutRect(0, 0, p.length, p.width, line.cornerCuts ?? {}, line.rounded) } : {}),
        texts: [f.title, `${labels.board} ${p.boardId}, ${p.length} x ${p.width} x ${p.thickness} mm, ${labels.qty} ${p.quantity}`, labels.warning],
      }, layers);
      return { name, text, bytes: cp1252(text) };
    }
    const text = format === "mpr" ? toMpr(f, labels, src.project) : toCix(f, labels);
    return { name, text, bytes: new TextEncoder().encode(text) };
  });
  return { files, programs };
}

/** README of the zip: what the files are, their frame, the warning, and which file is which part. */
export function readme(src: MachiningSource, programs: ProgramFile[], format: MachineFormat, labels: MachiningFileLabels): string {
  const r = labels.readme;
  const lines = [r.title(src.project), "", ...r.intro, "", ...r.frame, "", r.files];
  for (const f of programs) {
    const p = f.program;
    lines.push(r.line(`${f.base}.${EXT[format]}`, f.title + (f.face === 2 ? ` (${labels.face2})` : ""), p.boardId, p.quantity, p.sources.join(", ")));
  }
  const without = src.build.parts.filter((l) => !programs.some((f) => f.program.partId === l.id));
  if (without.length) lines.push("", `${r.noMachining} ${without.map((l) => `${l.id} ${src.roleName(l.role)}`).join(", ")}`);
  return lines.join("\r\n") + "\r\n";
}

/** Every file of one format and the README in one zip; `timestamp` is the entries' time, for reproducible archives. */
export function machiningZip(format: MachineFormat, src: MachiningSource, labels: MachiningFileLabels, timestamp: Date): Uint8Array {
  const { files, programs } = machineFiles(format, src, labels);
  const entries: Record<string, [Uint8Array, { mtime: Date }]> = {};
  for (const f of files) entries[f.name] = [f.bytes, { mtime: timestamp }];
  entries["README.txt"] = [new TextEncoder().encode(readme(src, programs, format, labels)), { mtime: timestamp }];
  return zipSync(entries, { level: 6 });
}

