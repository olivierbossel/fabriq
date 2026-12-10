import type { Messages } from "../../i18n";
import type { ExportFile } from "../platform";
import type { DxfLabels } from "./dxf";
import type { CadBuild, CadSource, CadTextures } from "./model";

/** The CAD formats of the Export menu. */
export type CadFormat = "step" | "dxf" | "glb";

/** Text written in the DXF drawings, in the interface language. */
export function cadLabels(t: Messages): DxfLabels {
  return { ...t.exports.cad.dxf, sides: t.parts.side, cut: t.exports.cut };
}

/**
 * Builds a CAD file of a build's furniture in the interface language. The writers are loaded on demand so they stay
 * out of the start-up bundle. `fileName` gives the file name for an extension; `now` goes into the STEP header and the zip.
 */
export async function cadFile(format: CadFormat, input: { t: Messages; project: string; build: CadBuild; profile: CadSource["profile"]; fileName: (extension: string) => string; now?: Date; textures?: CadTextures | undefined }): Promise<ExportFile> {
  const { t } = input;
  const now = input.now ?? new Date();
  const src: CadSource = { project: input.project, build: input.build, profile: input.profile, roleName: (r) => t.role[r], textures: format === "glb" ? input.textures : undefined };
  if (format === "step") {
    const { toStep } = await import("./step");
    const name = input.fileName("step");
    return { name, type: "model/step", filter: { name: "STEP", extension: "step" }, bytes: new TextEncoder().encode(toStep(src, { timestamp: now, fileName: name })) };
  }
  if (format === "dxf") {
    const { toDxfZip } = await import("./dxf");
    return { name: input.fileName("zip"), type: "application/zip", filter: { name: "ZIP", extension: "zip" }, bytes: toDxfZip(src, { labels: cadLabels(t), timestamp: now }) };
  }
  const { toGlb } = await import("./gltf");
  return { name: input.fileName("glb"), type: "model/gltf-binary", filter: { name: "glTF", extension: "glb" }, bytes: toGlb(src) };
}
