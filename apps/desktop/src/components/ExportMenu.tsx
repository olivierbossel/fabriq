import type { CompanyProfile, NestingResult } from "@timbr/engine";
import { Box, Download, Drill, FileSpreadsheet, FileText, LayoutPanelLeft, Layers, Shapes } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n, type Locale, type Messages } from "../i18n";
import type { CadFormat } from "../lib/cad/export";
import { MACHINE_FORMATS, type MachineFormat, type MachiningSource } from "../lib/machining/programs";
import { cutListSheets, loadCsvFormat, slug, toCsv, toXlsx, type CutListQuote } from "../lib/cutlist";
import { platform, type ExportFile } from "../lib/platform";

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

/**
 * The Export menu of the project screen's top bar: the cut list as CSV or Excel and the furniture as STEP, DXF per
 * panel or glTF, the machining programs (woodWOP MPR, bSolid CIX, DXF layers), from the quote shown (the live engine result or a stored snapshot), its cutting plan as PDF, and the
 * screen's PDF entry given as `pdf`.
 */
export function ExportMenu({ project, quote, quoteNumber, profiles, layoutProfile, pdf, disabled, cuttingPlan, cuttingPlanReason }: {
  project: string;
  quote: CutListQuote;
  /** The stored quote's number; null for the live project. */
  quoteNumber: number | null;
  /** Where names not found in the quote's cost lines come from, in order. */
  profiles: ReadonlyArray<CompanyProfile | null | undefined>;
  /** The profile the parts were derived with (a stored quote: the version it was priced with): the CAD layout's standards, board colours and grain. */
  layoutProfile: CompanyProfile;
  pdf?: ReactNode;
  /** Why the cut list cannot be exported now (an invalid design shows the last valid result). */
  disabled?: string | null;
  /** The quote's cutting plan and the date to print (a stored quote: its creation); null while there is none. */
  cuttingPlan?: { nesting: NestingResult; date: string } | null;
  /** Why there is no cutting plan to export now (being computed, stored before optimisation). */
  cuttingPlanReason?: string | null;
}) {
  const { t, locale, intl } = useI18n();
  const e = t.exports;

  const csv = async () => {
    const [cut] = cutListSheets(quote, t, profiles);
    const name = exportName(t, project, quoteNumber, e.file.cutList, "csv");
    await saveDocument(t, { name, type: "text/csv;charset=utf-8", filter: { name: "CSV", extension: "csv" }, bytes: new TextEncoder().encode(toCsv(cut!, loadCsvFormat())) });
  };
  const xlsx = async () => {
    const name = exportName(t, project, quoteNumber, e.file.cutList, "xlsx");
    try {
      const bytes = await toXlsx(cutListSheets(quote, t, profiles));
      await saveDocument(t, { name, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", filter: { name: "Excel", extension: "xlsx" }, bytes });
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };

  const cad = async (format: CadFormat) => {
    try {
      const { cadFile } = await import("../lib/cad/export");
      const what = format === "dxf" ? e.file.panels : e.file.model;
      const fileName = (extension: string) => exportName(t, project, quoteNumber, what, extension);
      await saveDocument(t, await cadFile(format, { t, project, quote, profile: layoutProfile, fileName }));
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };

  const machining = async (format: MachineFormat) => {
    try {
      const { machiningFile } = await import("../lib/machining");
      const fileName = (extension: string) => exportName(t, project, quoteNumber, t.machining.file[format], extension);
      const src: MachiningSource = { project, quote, profile: layoutProfile, roleName: (r) => t.role[r] };
      await saveDocument(t, await machiningFile(format, { t, src, fileName }));
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };
  /** The profile's machines that take each format, named beside it. */
  const machinesFor = (format: MachineFormat) => layoutProfile.machines.filter((m) => m.exportFormat === format).map((m) => m.name);

  const planPdf = async () => {
    if (!cuttingPlan) return;
    try {
      const { cuttingPlanPdf } = await import("../lib/cutting-plan-pdf");
      const bytes = await cuttingPlanPdf({
        nesting: cuttingPlan.nesting, parts: quote.parts, boards: layoutProfile.boards, project, quoteNumber,
        workshop: layoutProfile.name, date: cuttingPlan.date, language: locale as Locale, t, intl,
      });
      await saveDocument(t, { name: exportName(t, project, quoteNumber, t.cutPlan.file, "pdf"), type: "application/pdf", filter: { name: "PDF", extension: "pdf" }, bytes });
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={e.menu} className="shrink-0 text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground">
              <Download />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{e.menu}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuItem disabled={!!disabled} onSelect={() => void csv()}><FileText />{e.cutListCsv}</DropdownMenuItem>
        <DropdownMenuItem disabled={!!disabled} onSelect={() => void xlsx()}><FileSpreadsheet />{e.cutListXlsx}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!!disabled} onSelect={() => void cad("step")}><Box />{e.model3d}</DropdownMenuItem>
        <DropdownMenuItem disabled={!!disabled} onSelect={() => void cad("dxf")}><Layers />{e.panelsDxf}</DropdownMenuItem>
        <DropdownMenuItem disabled={!!disabled} onSelect={() => void cad("glb")}><Shapes />{e.modelGltf}</DropdownMenuItem>
        <p className="max-w-64 px-2 py-1 text-2xs text-muted-foreground">{disabled ?? e.cadHint}</p>
        <DropdownMenuSeparator />
        {MACHINE_FORMATS.map((format) => {
          const names = machinesFor(format);
          return (
            <DropdownMenuItem key={format} disabled={!!disabled} onSelect={() => void machining(format)}>
              <Drill />
              <span className="flex min-w-0 flex-col">
                <span>{t.machining.menu[format]}</span>
                {names.length > 0 && <span className="truncate text-2xs text-muted-foreground">{t.machining.menu.usedBy(names.join(", "))}</span>}
              </span>
            </DropdownMenuItem>
          );
        })}
        <p className="max-w-64 px-2 py-1 text-2xs text-muted-foreground">{disabled ?? t.machining.menu.note}</p>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!!disabled || !cuttingPlan} onSelect={() => void planPdf()}><LayoutPanelLeft />{t.cutPlan.menu}</DropdownMenuItem>
        {!disabled && !cuttingPlan && cuttingPlanReason && <p className="max-w-64 px-2 py-1 text-2xs text-muted-foreground">{cuttingPlanReason}</p>}
        {pdf && (
          <>
            <DropdownMenuSeparator />
            {pdf}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
