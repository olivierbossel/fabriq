import type { Messages } from "../../i18n";
import type { ExportFile } from "../platform";
import type { DxfLabels } from "./dxf";
import type { CadQuote, CadSource } from "./model";

/** The CAD formats of the Export menu. */
export type CadFormat = "step" | "dxf" | "glb";

/** Text written in the DXF drawings, in the interface language. */
export function cadLabels(t: Messages): DxfLabels {
  return t.exports.cad.dxf;
}

/**
 * Builds a CAD file of a quote's furniture in the interface language. The writers are loaded on demand so they stay
 * out of the start-up bundle. `name` is the file name without extension; `now` goes into the STEP header and the zip.
 */
export async function cadFile(format: CadFormat, input: { t: Messages; project: string; quote: CadQuote; profile: CadSource["profile"]; name: string; now?: Date }): Promise<ExportFile> {
  const { t } = input;
  const now = input.now ?? new Date();
  const src: CadSource = { project: input.project, quote: input.quote, profile: input.profile, roleName: (r) => t.role[r] };
  if (format === "step") {
    const { toStep } = await import("./step");
    const name = `${input.name}.step`;
    return { name, type: "model/step", filter: { name: "STEP", extension: "step" }, bytes: new TextEncoder().encode(toStep(src, { timestamp: now, fileName: name })) };
  }
  if (format === "dxf") {
    const { toDxfZip } = await import("./dxf");
    return { name: `${input.name}.zip`, type: "application/zip", filter: { name: "ZIP", extension: "zip" }, bytes: toDxfZip(src, { labels: cadLabels(t), timestamp: now }) };
  }
  const { toGlb } = await import("./gltf");
  return { name: `${input.name}.glb`, type: "model/gltf-binary", filter: { name: "glTF", extension: "glb" }, bytes: toGlb(src) };
}
