import type { Messages } from "../../i18n";
import type { ExportFile } from "../platform";
import type { MachiningFileLabels } from "./labels";
import type { MachineFormat, MachiningSource } from "./programs";

/** The texts of the machine files in the interface language. */
export function machiningLabels(t: Messages): MachiningFileLabels {
  return { ...t.machining.files, purpose: t.machining.purpose };
}

/**
 * The machining programs of a quote (live or stored) in one format, zipped. The writers are loaded on demand so they
 * stay out of the start-up bundle.
 */
export async function machiningFile(format: MachineFormat, input: { t: Messages; src: MachiningSource; fileName: (extension: string) => string; now?: Date }): Promise<ExportFile> {
  const { machiningZip } = await import("./export");
  const bytes = machiningZip(format, input.src, machiningLabels(input.t), input.now ?? new Date());
  return { name: input.fileName("zip"), type: "application/zip", filter: { name: "ZIP", extension: "zip" }, bytes };
}
