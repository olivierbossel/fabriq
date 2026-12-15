import type { Messages } from "../../i18n";
import type { ExportFile } from "../platform";
import type { CadBuild, CadSource } from "./model";

/**
 * Builds the CAD file (STEP, one loose solid per piece: the one 3D format the workshops asked for) of a build's furniture in the interface language. The writer is loaded on demand so it stays out
 * of the start-up bundle. `fileName` gives the file name for an extension; `now` goes into the STEP header.
 */
export async function cadFile(input: { t: Messages; project: string; build: CadBuild; profile: CadSource["profile"]; fileName: (extension: string) => string; now?: Date }): Promise<ExportFile> {
  const { t } = input;
  const now = input.now ?? new Date();
  const src: CadSource = { project: input.project, build: input.build, profile: input.profile, roleName: (r) => t.role[r] };
  const { toStep } = await import("./step");
  const name = input.fileName("step");
  return { name, type: "model/step", filter: { name: "STEP", extension: "step" }, bytes: new TextEncoder().encode(toStep(src, { timestamp: now, fileName: name })) };
}
