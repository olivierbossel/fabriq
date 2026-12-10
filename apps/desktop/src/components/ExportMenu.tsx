import { isLibraryTextureId, type Build, type CompanyProfile } from "@timbr/engine";
import type { RenderRecord } from "@timbr/project-file";
import { Box, Download, Drill, FileImage, FileSpreadsheet, FileText, LayoutPanelLeft, Layers, Shapes } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n, type Locale } from "../i18n";
import type { CadFormat } from "../lib/cad/export";
import type { CadTextures } from "../lib/cad/model";
import { loadTexture, peekTexture, type FinishOf } from "../lib/textures/service";
import { MACHINE_FORMATS, type MachineFormat, type MachiningSource } from "../lib/machining/programs";
import { cutListSheets, loadCsvFormat, toCsv, toXlsx } from "../lib/cutlist";
import { exportName, saveDocument } from "../lib/export-file";
import { ariaKeys, KEYMAP, useShortcuts } from "../lib/shortcuts";
import { TipWithKeys } from "./shell/Keys";

/**
 * The Export menu of the project screen's top bar: the cut list as CSV or Excel, the furniture as STEP, DXF per panel
 * or glTF, the machining programs (woodWOP MPR, bSolid CIX, DXF layers) and the cutting plan as PDF, all from the
 * engine's build of the design shown, and the client sheet with the project's renders.
 */
export function ExportMenu({ project, build, profile, finishOf, disabled, planReason, sheet, meubles }: {
  project: string;
  build: Build;
  /** The profile the parts were derived with: names, the CAD layout's standards, board colours and grain. */
  profile: CompanyProfile;
  /** The finish of each part: library textures go into the glTF export and the client sheet. */
  finishOf?: FinishOf | undefined;
  /** Why nothing can be exported now (an invalid design shows the last valid result). */
  disabled?: string | null;
  /** Why there is no cutting plan to export now (being computed). */
  planReason?: string | null;
  /** What the client sheet needs beyond the build: the customer, the renders and how to read their images. */
  sheet: { name?: string | undefined; customer: string; renders: readonly RenderRecord[]; thumbnail: string | null; readAsset: (sha256: string) => Promise<Uint8Array> };
  /** A project of several meubles: each meuble's build, one client sheet section each (built when the sheet is made). */
  meubles?: (() => { name: string; build: Build }[]) | undefined;
}) {
  const { t, locale, intl } = useI18n();
  const e = t.exports;
  const plan = build.nesting ?? null;

  const csv = async () => {
    const [cut] = cutListSheets(build, t, profile);
    const name = exportName(project, e.file.cutList, "csv");
    await saveDocument(t, { name, type: "text/csv;charset=utf-8", filter: { name: "CSV", extension: "csv" }, bytes: new TextEncoder().encode(toCsv(cut!, loadCsvFormat())) });
  };
  const xlsx = async () => {
    const name = exportName(project, e.file.cutList, "xlsx");
    try {
      const bytes = await toXlsx(cutListSheets(build, t, profile));
      await saveDocument(t, { name, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", filter: { name: "Excel", extension: "xlsx" }, bytes });
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };

  const cad = async (format: CadFormat) => {
    try {
      const { cadFile } = await import("../lib/cad/export");
      const what = format === "dxf" ? e.file.panels : e.file.model;
      const fileName = (extension: string) => exportName(project, what, extension);
      let textures: CadTextures | undefined;
      if (format === "glb" && finishOf) {
        const { prepareGlbTextures } = await import("../lib/cad/glb-textures");
        textures = await prepareGlbTextures(build.layout?.parts ?? [], finishOf);
      }
      await saveDocument(t, await cadFile(format, { t, project, build, profile, fileName, textures }));
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };

  const machining = async (format: MachineFormat) => {
    try {
      const { machiningFile } = await import("../lib/machining");
      const fileName = (extension: string) => exportName(project, t.machining.file[format], extension);
      const src: MachiningSource = { project, build, profile, roleName: (r) => t.role[r] };
      await saveDocument(t, await machiningFile(format, { t, src, fileName }));
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };
  /** The profile's machines that take each format, named beside it. */
  const machinesFor = (format: MachineFormat) => profile.machines.filter((m) => m.exportFormat === format).map((m) => m.name);

  const planPdf = async () => {
    if (!plan) return;
    try {
      const { cuttingPlanPdf } = await import("../lib/cutting-plan-pdf");
      const bytes = await cuttingPlanPdf({
        build: { parts: build.parts, nesting: plan }, boards: profile.boards, project,
        workshop: profile.name, date: new Date().toISOString(), language: locale as Locale, t, intl,
      });
      await saveDocument(t, { name: exportName(project, t.cutPlan.file, "pdf"), type: "application/pdf", filter: { name: "PDF", extension: "pdf" }, bytes });
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };

  const s = t.present.sheet;
  const clientSheet = async () => {
    try {
      const { clientSheetPdf, sheetDecors, sheetRenders } = await import("../lib/client-sheet-pdf");
      const chosen = sheetRenders(sheet.renders, sheet.thumbnail);
      const renders = await Promise.all(chosen.map(async (r) => ({ bytes: await sheet.readAsset(r.sha256), mediaType: r.mediaType, width: r.width, height: r.height })));
      const sections = meubles?.();
      const parts = sections ? sections.flatMap((m) => m.build.layout?.parts ?? []) : build.layout?.parts ?? [];
      if (finishOf) await Promise.all([...new Set(parts.map((p) => finishOf(p)?.textureId).filter((x): x is string => !!x && isLibraryTextureId(x)))].map(loadTexture));
      const decors = finishOf ? sheetDecors(parts, finishOf, (id) => peekTexture(id)?.texture, (id) => profile.boards.find((b) => b.id === id)?.name ?? id) : [];
      const bytes = await clientSheetPdf({
        project: { name: sheet.name ?? project, customer: sheet.customer }, workshop: profile, build, renders, decors,
        ...(sections && sections.length > 1 ? { meubles: sections } : {}),
        date: new Date().toISOString(), language: locale as Locale, t, intl,
      });
      await saveDocument(t, { name: exportName(sheet.name ?? project, s.file, "pdf"), type: "application/pdf", filter: { name: "PDF", extension: "pdf" }, bytes });
    } catch (err) {
      toast.error(e.error(err instanceof Error ? err.message : String(err)));
    }
  };
  const sheetCount = Math.min(3, sheet.renders.length);
  // ⌘E opens the menu; its items then take the arrows and Enter.
  const [open, setOpen] = useState(false);
  useShortcuts("screen", [
    { id: "export", keys: KEYMAP.project.export, label: e.menu, group: "file", run: () => setOpen(true) },
  ], t.keys.screens.project);

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={e.menu} aria-keyshortcuts={ariaKeys(KEYMAP.project.export)} className="shrink-0 text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground">
              <Download />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent><TipWithKeys label={e.menu} keys={KEYMAP.project.export} /></TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuItem disabled={!!disabled} onSelect={() => void clientSheet()}>
          <FileImage />
          <span className="flex min-w-0 flex-col">
            <span>{s.menu}</span>
            <span className="truncate text-2xs text-muted-foreground">{sheetCount ? s.renders(sheetCount) : s.noRenders}</span>
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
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
        <DropdownMenuItem disabled={!!disabled || !plan} onSelect={() => void planPdf()}><LayoutPanelLeft />{t.cutPlan.menu}</DropdownMenuItem>
        {!disabled && !plan && planReason && <p className="max-w-64 px-2 py-1 text-2xs text-muted-foreground">{planReason}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
