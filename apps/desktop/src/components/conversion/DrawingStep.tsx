import type { CompanyProfile, DesignInput } from "@timbr/engine";
import { Crosshair, FileImage, FileUp, PencilRuler, Replace, Sparkles } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useConversion, type ConversionOrigin } from "../../lib/conversion/context";
import { editedSince, keptVersion, sessionFromRecord, toCheck, type ConversionRecord } from "../../lib/conversion/record";
import { evaluate } from "../../lib/evaluate";
import { pathText } from "../../lib/labels";
import type { ProjectAsset } from "../../lib/projects";
import type { FlatView } from "../../lib/session";
import { ariaKeys, KEYMAP, useShortcuts } from "../../lib/shortcuts";
import { flatCaption, FlatSection } from "../FlatSection";
import { FurnitureElevation } from "../FurnitureElevation";
import { InfoTip } from "../InfoTip";
import { Screen } from "../shell/TopBar";
import { TipWithKeys } from "../shell/Keys";
import { SourceView } from "../SourceView";
import { ViewSwitch } from "../ViewSwitch";
import { railHeading } from "./parts";

/**
 * The project's Drawing step (DESIGN.md: Drawing step): the selected meuble's drawing beside the front view of the whole
 * furniture as converted, and the record of its conversion — versions with their feedback, the version kept, the values still to check and what was
 * edited since. Rework with AI (R) reopens the conversion; Replace drawing… converts another file into the meuble.
 * A meuble without a drawing shows a short hint: drawings are dropped anywhere or chosen with ⇧⌘O.
 */
export function DrawingStep({ origin, design, profile, source, record, readAsset, top, refused, flush, onOpenDesign }: {
  origin: ConversionOrigin;
  design: DesignInput;
  profile: CompanyProfile;
  source: ProjectAsset | null;
  /** The meuble's conversion record (null: none, or one this version does not read). */
  record: ConversionRecord | null;
  readAsset: (sha256: string) => Promise<Uint8Array>;
  top: (bar: { actions?: ReactNode }) => ReactNode;
  /** True when the project cannot be changed now (someone else has it open); says so. */
  refused: () => boolean;
  /** Writes the project's last change before the workspace reads the meuble. */
  flush: () => Promise<void>;
  onOpenDesign: () => void;
}) {
  const { t, intl } = useI18n();
  const tc = t.conversion;
  const ts = tc.step;
  const conversion = useConversion();

  const rework = async () => {
    if (!source || refused()) return;
    await flush();
    const bytes = await readAsset(source.sha256);
    const file = new File([bytes as BlobPart], source.name, { type: source.mediaType });
    conversion.start({ file, origin, restored: record ? sessionFromRecord(record, design, Date.now()) : undefined, page: record?.page });
  };
  const replace = () => void (refused() || conversion.choose(origin));

  useShortcuts("step", source ? [
    { id: "rework", keys: KEYMAP.drawing.read, label: tc.keys.rework, group: "tools", run: () => void rework() },
    { id: "replaceDrawing", keys: KEYMAP.drawing.replace, label: ts.replace, group: "file", run: replace },
  ] : null, t.keys.steps.drawing);

  const build = useMemo(() => evaluate(design, profile, false).build, [design, profile]);
  // Each cabinet's place in the drawing (from the reading kept), for the cabinets the meuble still has: pointing at one
  // in the drawing or in the front view lights it in the other.
  const [litCabinet, setLitCabinet] = useState<string | null>(null);
  const [view, setView] = useState<FlatView>("front");
  const caption = build ? flatCaption(t, view, build, null, ts.frontView) : ts.frontView;
  const boxes = useMemo(() => {
    const all = record ? keptVersion(record).boxes : undefined;
    if (!all) return undefined;
    const ids = new Set(design.cabinets.map((c) => c.id));
    const kept = Object.fromEntries(Object.entries(all).filter(([id]) => ids.has(id)));
    return Object.keys(kept).length ? kept : undefined;
  }, [record, design]);
  // The step's actions head its record column (not the top bar, which is the same for every step).
  const actions = source && (
    <div role="group" aria-label={ts.actions} className="grid gap-2">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button className="w-full" onClick={() => void rework()} aria-keyshortcuts={ariaKeys(KEYMAP.drawing.read)}>
            <Sparkles />{ts.reworkAi}
          </Button>
        </TooltipTrigger>
        <TooltipContent><TipWithKeys label={ts.reworkAiHint} keys={KEYMAP.drawing.read} /></TooltipContent>
      </Tooltip>
      <div className="grid grid-cols-2 gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" className="min-w-0" onClick={replace} aria-keyshortcuts={ariaKeys(KEYMAP.drawing.replace)}>
              <Replace /><span className="truncate">{ts.replace}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={ts.replaceHint} keys={KEYMAP.drawing.replace} /></TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" className="min-w-0" onClick={onOpenDesign} aria-keyshortcuts={ariaKeys(KEYMAP.project.design)}>
              <PencilRuler /><span className="truncate">{ts.openDesign}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent><TipWithKeys label={ts.openDesign} keys={KEYMAP.project.design} /></TooltipContent>
        </Tooltip>
      </div>
    </div>
  );

  if (!source) {
    return (
      <Screen top={top({})} full>
        <section aria-label={t.project.drawing} className="canvas-grid flex min-h-0 flex-1 items-center justify-center p-6">
          <div className="grid max-w-sm justify-items-center gap-3 text-center">
            <FileImage aria-hidden="true" className="size-7 text-muted-foreground" />
            <h2 className="text-base font-semibold">{ts.noDrawing(origin.meubleName)}</h2>
            <p className="text-muted-foreground">{ts.noDrawingHint}</p>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" onClick={replace} aria-keyshortcuts={ariaKeys(KEYMAP.global.convert)}><FileUp />{ts.choose}</Button>
              </TooltipTrigger>
              <TooltipContent><TipWithKeys label={tc.convertHint} keys={KEYMAP.global.convert} /></TooltipContent>
            </Tooltip>
          </div>
        </section>
      </Screen>
    );
  }

  const date = (ms: number) => new Intl.DateTimeFormat(intl, { dateStyle: "medium", timeStyle: "short" }).format(ms);
  const kept = record?.versions.find((v) => v.n === record.kept);
  const checks = record ? toCheck(record, design) : [];
  const since = record ? editedSince(record, design) : [];
  const fmt = (v: unknown) => (typeof v === "number" ? new Intl.NumberFormat(intl, { maximumFractionDigits: 1 }).format(v) : v === undefined ? "–" : typeof v === "object" ? "…" : String(v));

  return (
    <Screen top={top({})} full>
      <div className="flex min-h-0 min-w-0 flex-1 bg-card">
        <section aria-label={t.files.source.tab} className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <SourceView asset={source} read={readAsset} page={record?.page} boxes={boxes} lit={litCabinet} onHoverBox={setLitCabinet} />
        </section>
        {/* The whole furniture as converted, beside the drawing it was read from. */}
        <section aria-label={caption} className="canvas-grid relative min-h-0 min-w-0 flex-1 border-l">
          {build && (
            <div className="absolute inset-x-3 top-14 bottom-8">
              {view === "front" ? (
                <FurnitureElevation cabinets={build.cabinets} doorGap={profile.construction.doorGap} boards={profile.boards}
                  highlight={(src) => src === litCabinet} onHoverCabinet={boxes ? setLitCabinet : undefined} />
              ) : (
                <FlatSection build={build} view={view} boards={profile.boards} highlight={(src) => src === litCabinet} onHoverCabinet={boxes ? setLitCabinet : undefined} />
              )}
            </div>
          )}
          {build && <ViewSwitch value={view} onChange={setView} className="floating absolute top-3 left-3" />}
          <p className="absolute bottom-2 left-4 text-2xs text-muted-foreground">{caption}</p>
        </section>
        <aside aria-label={ts.record} className="flex min-h-0 w-[clamp(260px,22vw,340px)] shrink-0 flex-col overflow-auto border-l">

          <section className="grid min-w-0 grid-cols-1 gap-6 px-6 py-5">
            {actions}
            <header className="grid gap-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">{ts.record}</h2>
                {kept && <Badge variant="outline" className="text-muted-foreground">{ts.keptVersion(kept.n)}</Badge>}
              </div>
              {record && kept ? (
                <p className="truncate text-xs text-muted-foreground">{ts.convertedOn(kept.model ?? record.versions.find((v) => v.model)?.model ?? "—", date(kept.at))}</p>
              ) : (
                <p className="text-xs text-muted-foreground">{ts.noRecord}</p>
              )}
            </header>

            {record && (
              <ol aria-label={tc.versions} className="relative grid min-w-0 grid-cols-1 gap-3 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-border-soft">
                {record.versions.map((v) => {
                  const from = record.versions.find((x) => x.n === v.basedOn);
                  const isKept = v.n === record.kept;
                  return (
                    <li key={v.n} className="relative grid min-w-0 gap-1 pl-6">
                      <span aria-hidden="true" className={cn("absolute top-1.5 left-0 size-[11px] rounded-full border-2 bg-card", isKept ? "border-primary bg-primary" : "border-faint")} />
                      <span className="flex items-baseline gap-2">
                        <span className={cn("text-sm font-semibold tabular-nums", isKept && "text-primary-ink")}>v{v.n}</span>
                        <span className="text-xs text-muted-foreground">{v.by === "edit" ? tc.by.edit : v.basedOn === null ? tc.by.read : tc.by.rework}</span>
                        {from && <span className="ml-auto text-2xs text-muted-foreground tabular-nums">{tc.changes(changeCount(from.design, v.design))}</span>}
                      </span>
                      {v.feedback && <span className="text-sm text-foreground">{v.feedback}</span>}
                      {v.pointed && v.pointed.length > 0 && (
                        <span className="flex min-w-0 flex-wrap gap-1">
                          {v.pointed.map((p) => <Badge key={p.path} variant="outline" className="max-w-full truncate font-normal"><Crosshair className="shrink-0" /><span className="truncate">{p.label}</span></Badge>)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {record && (
              <div className="grid gap-1.5">
                <div className="flex items-center gap-2">
                  <h3 className={railHeading}>{ts.toCheck}</h3>
                  <InfoTip label={ts.toCheck}>{tc.design.toCheckHint}</InfoTip>
                </div>
                {checks.length ? (
                  <ul className="grid gap-1">
                    {checks.map((p) => <li key={p}><span className="inline-block rounded-sm border border-dashed border-faint px-1.5 text-sm">{pathText(t, p) || p}</span></li>)}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">{ts.noneToCheck}</p>}
              </div>
            )}

            {record && (
              <div className="grid gap-1.5">
                <h3 className={railHeading}>{since.length ? ts.editedSince(since.length) : ts.notEdited}</h3>
                {since.length > 0 && (
                  <ul className="grid gap-1 text-sm">
                    {since.slice(0, 12).map((c) => (
                      <li key={c.path + c.kind} className="grid">
                        <span className="truncate text-xs text-muted-foreground">{pathText(t, c.path) || c.path}</span>
                        <span className="tabular-nums">{c.kind === "added" ? tc.added : c.kind === "removed" ? tc.removed : `${fmt(c.before)} → ${fmt(c.after)}`}</span>
                      </li>
                    ))}
                    {since.length > 12 && <li className="text-xs text-muted-foreground">{t.intake.more(since.length - 12)}</li>}
                  </ul>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>
    </Screen>
  );
}

function changeCount(a: DesignInput, b: DesignInput): number {
  return editedSince({ schema: 1, source: "", fileName: "", kept: 1, versions: [{ n: 1, by: "ai", basedOn: null, design: a, notes: [], uncertain: [], locked: [], at: 0 }] }, b).length;
}
