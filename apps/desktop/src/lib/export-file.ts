import { toast } from "sonner";
import type { Messages } from "../i18n";
import { slug } from "./cutlist";
import { platform, type ExportFile } from "./platform";

/** Saves a document and says so: "Show in folder" on the desktop, a download notice in the browser; nothing when cancelled. */
export async function saveDocument(t: Messages, file: ExportFile): Promise<boolean> {
  try {
    const path = await platform.saveAs(file);
    if (path === null) return false;
    if (path === "downloaded") toast.success(t.exports.downloaded(file.name));
    else toast.success(t.exports.saved(path.split(/[\\/]/).pop() ?? file.name), { description: path, action: { label: t.exports.showInFolder, onClick: () => void platform.revealFile(path) } });
    return true;
  } catch (e) {
    toast.error(t.exports.error(e instanceof Error ? e.message : String(e)));
    return false;
  }
}

/** `wall-unit-cut-list.csv`, `wall-unit-quote-2-cut-list.xlsx`: project, quote when stored, then what it is. */
export function exportName(t: Messages, project: string, quoteNumber: number | null, what: string, extension: string) {
  return `${[slug(project), quoteNumber === null ? null : `${t.exports.file.quote}-${quoteNumber}`, what].filter(Boolean).join("-")}.${extension}`;
}
