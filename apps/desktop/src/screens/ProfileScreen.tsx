import { diffProfiles } from "@timbr/engine";
import {
  Building2, Coins, Cog, Download, Drill, GitCompareArrows, Globe, History, Layers, Lock, RectangleHorizontal, Ruler, ScrollText, Upload, Variable, Wrench, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { EditingContext, type ProfileEditing } from "../components/profile/editing";
import { ChangesView, VersionsView } from "../components/profile/history";
import { ImpactPanel } from "../components/profile/ImpactPanel";
import {
  BoardsSection, ConstructionSection, EdgeBandsSection, HardwareSection, MachinesSection, MachiningSection, MarketsSection, PricingSection, WorkshopSection,
} from "../components/profile/sections";
import { RulesSection } from "../components/profile/RulesSection";
import { ValuesSection } from "../components/profile/ValuesSection";
import { IconButton, Screen, TopBar } from "../components/shell/TopBar";
import { useMediaQuery } from "../hooks/use-media-query";
import { InfoTip } from "../components/InfoTip";
import { useI18n, type Messages } from "../i18n";
import { platform } from "../lib/platform";
import { isSampleProfile, useProfile } from "../lib/profile-context";
import { profileProblems, type Profile } from "../lib/profile-edit";
import { changePathText, issuePath, profileIssueText } from "../lib/profile-labels";
import { MACHINING_UI, PRICING_UI, PROFILE_ADMIN_UI } from "../lib/features";
import { useSession } from "../lib/session";
import { exportName, type ProfileDraft, type ProfileVersion, type ProfileVersionSummary } from "../lib/profiles";

type SectionKey = keyof Messages["profileEditor"]["section"];

const SECTIONS: Array<{ key: SectionKey; icon: typeof Cog }> = [
  { key: "workshop", icon: Building2 },
  { key: "machines", icon: Cog },
  { key: "boards", icon: Layers },
  { key: "edgeBands", icon: RectangleHorizontal },
  { key: "hardware", icon: Wrench },
  { key: "construction", icon: Ruler },
  { key: "rules", icon: ScrollText },
  { key: "values", icon: Variable },
  { key: "machining", icon: Drill },
  { key: "pricing", icon: Coins },
  { key: "markets", icon: Globe },
  { key: "changes", icon: GitCompareArrows },
  { key: "versions", icon: History },
];

/** Sections that only matter for pricing, hidden while pricing is out of the interface. */
const PRICING_SECTIONS: ReadonlySet<SectionKey> = new Set(["pricing", "markets"]);
/** Sections hidden while the workshop tries the app (see `PROFILE_ADMIN_UI`). */
const ADMIN_SECTIONS: ReadonlySet<SectionKey> = new Set(["workshop", "changes", "versions"]);
const VISIBLE_SECTIONS = SECTIONS.filter((s) => (PRICING_UI || !PRICING_SECTIONS.has(s.key))
  && (PROFILE_ADMIN_UI || !ADMIN_SECTIONS.has(s.key)) && (MACHINING_UI || s.key !== "machining"));
const FIRST_SECTION = VISIBLE_SECTIONS[0]!.key;
/** A section shown in the list: a hidden one's problems go to the first section, so none is out of sight. */
const visibleSection = (key: SectionKey): SectionKey => (VISIBLE_SECTIONS.some((s) => s.key === key) ? key : FIRST_SECTION);

/** The section a problem's path belongs to. */
function sectionOf(path: string): SectionKey {
  const head = path.split(".")[0] ?? "";
  if (head === "pricing") return path.startsWith("pricing.markets") ? "markets" : "pricing";
  if (head === "nesting") return "pricing";
  if (head === "intakeRules") return "rules";
  if (head === "intakeTokens" || head === "intakeTokenGroups") return "values";
  if (head === "machines" || head === "boards" || head === "edgeBands" || head === "hardware" || head === "construction" || head === "machining") return head;
  return "workshop";
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const SAVE_DELAY = 400;

/**
 * The company profile editor: a draft over the published version, saved as it is edited and published as a new,
 * immutable version; past versions read-only with their changes; the draft's effect on a project; import and export.
 */
export function ProfileScreen() {
  const { t, intl } = useI18n();
  const pe = t.profileEditor;
  const { published, profile: publishedProfile, reload } = useProfile();
  const pub = published!;
  const [draft, setDraft] = useState<ProfileDraft | null | undefined>(undefined);
  const [versions, setVersions] = useState<ProfileVersionSummary[]>([]);
  const session = useSession();
  const [section, setSection] = useState<SectionKey>(() => {
    const saved = session.current().profileSection;
    return visibleSection(saved);
  });
  useEffect(() => session.update({ profileSection: section }), [session, section]);
  const [viewing, setViewing] = useState<{ version: ProfileVersion; previous: ProfileVersion | null } | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | { error: string }>("idle");
  const [importState, setImportState] = useState<{ name: string; profile?: Profile; problems?: string[] } | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 1536px)");
  const fileInput = useRef<HTMLInputElement>(null);

  const loadVersions = useCallback(async () => setVersions(await platform.profiles.versions()), []);
  useEffect(() => {
    void platform.profiles.getDraft().then(setDraft, () => setDraft(null));
    void loadVersions();
  }, [loadVersions]);

  /* Draft: edited in memory, saved shortly after the last change, flushed when leaving. */
  const draftRef = useRef<ProfileDraft | null>(null);
  draftRef.current = draft ?? null;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<ProfileDraft | null>(null);
  const save = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const d = pending.current;
    pending.current = null;
    if (!d) return;
    setSaving("saving");
    try {
      await platform.profiles.saveDraft(d.profile, d.basedOn);
      setSaving("idle");
    } catch (e) {
      setSaving({ error: message(e) });
    }
  }, []);
  useEffect(() => () => void save(), [save]);

  const edit = useCallback((f: (p: Profile) => Profile) => {
    const base = draftRef.current;
    const from = base?.profile ?? pub.profile;
    const next = f(from);
    if (next === from) return;
    const d: ProfileDraft = { basedOn: base?.basedOn ?? pub.version, updatedAt: new Date().toISOString(), profile: next };
    draftRef.current = d;
    setDraft(d);
    pending.current = d;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_DELAY);
  }, [pub, save]);

  const shown: Profile = viewing?.version.profile ?? draft?.profile ?? pub.profile;
  const readOnly = viewing !== null;
  const issues = useMemo(() => profileProblems(shown), [shown]);
  const changes = useMemo(() => (draft ? diffProfiles(pub.profile, draft.profile) : []), [draft, pub]);
  const draftIssues = viewing ? (draft ? profileProblems(draft.profile) : []) : issues;
  const editing = useMemo<ProfileEditing>(() => ({
    profile: shown, issues, edit, readOnly, currency: shown.pricing?.costCurrency || pub.profile.pricing.costCurrency,
  }), [shown, issues, edit, readOnly, pub]);

  const counts = useMemo(() => {
    const c: Partial<Record<SectionKey, number>> = {};
    for (const i of issues) {
      const s = visibleSection(sectionOf(i.path));
      c[s] = (c[s] ?? 0) + 1;
    }
    return c;
  }, [issues]);
  const sizes: Partial<Record<SectionKey, number>> = {
    machines: shown.machines.length, boards: shown.boards.length, edgeBands: shown.edgeBands.length, hardware: shown.hardware.length,
    markets: shown.pricing.markets.length, versions: versions.length, rules: (shown as { intakeRules?: unknown[] }).intakeRules?.length ?? 0,
    // Changed and own values; a built-in value that only moved to a group is not counted.
    values: ((shown as { intakeTokens?: Array<{ value?: unknown }> }).intakeTokens ?? []).filter((x) => x.value !== undefined).length,
  };

  /* Actions --------------------------------------------------------------------------------------- */

  const publishBlocked = !draft ? pe.noDraft : draftIssues.length ? pe.cannotPublishProblems(draftIssues.length) : changes.length === 0 ? pe.cannotPublishSame : null;
  const nextVersion = (versions[0]?.version ?? pub.version) + 1;

  const publish = async (note: string) => {
    if (!draft) return;
    try {
      await save();
      const v = await platform.profiles.publish(draft.profile, note);
      setDraft(null);
      setViewing(null);
      setPublishOpen(false);
      await Promise.all([reload(), loadVersions()]);
      toast.success(pe.published(v.version));
    } catch (e) {
      toast.error(pe.publishError(message(e)));
    }
  };

  const discard = async () => {
    if (timer.current) clearTimeout(timer.current);
    pending.current = null;
    try {
      await platform.profiles.discardDraft();
      setDraft(null);
      setSaving("idle");
    } catch (e) {
      setSaving({ error: message(e) });
    }
  };

  const openVersion = async (version: number) => {
    if (version === viewing?.version.version) return;
    const [v, previous] = await Promise.all([platform.profiles.getVersion(version), version > 1 ? platform.profiles.getVersion(version - 1) : Promise.resolve(null)]);
    if (v) setViewing({ version: v, previous });
  };

  const doExport = async () => {
    const name = exportName(shown, viewing ? viewing.version.version : draft ? "draft" : pub.version);
    try {
      const path = await platform.saveFile(name, `${JSON.stringify(shown, null, 2)}\n`, "application/json");
      if (path) toast.success(pe.exported(path), { action: { label: pe.showInFolder, onClick: () => void platform.revealFile(path) } });
      else toast.success(pe.downloaded(name));
    } catch (e) {
      toast.error(pe.exportError(message(e)));
    }
  };

  const onFile = async (file: File) => {
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      setImportState({ name: file.name, problems: [pe.notJson] });
      return;
    }
    const candidate = data as Profile;
    const problems = typeof data === "object" && data !== null && !Array.isArray(data) ? profileProblems(candidate) : [{ path: "", message: "", code: "invalid_type" }];
    if (problems.length) {
      setImportState({
        name: file.name,
        problems: problems.map((i) => {
          const where = i.path ? changePathText(t, issuePath(candidate, i.path)) : "";
          return where ? `${where} · ${profileIssueText(t, i)}` : profileIssueText(t, i);
        }),
      });
      return;
    }
    if (draft) setImportState({ name: file.name, profile: { ...candidate, version: pub.version } });
    else applyImport(file.name, { ...candidate, version: pub.version });
  };

  const applyImport = (name: string, profile: Profile) => {
    setViewing(null);
    edit(() => profile);
    setImportState(null);
    toast.success(pe.imported(name));
  };

  /* Top bar --------------------------------------------------------------------------------------- */

  const status = viewing ? (
    <Badge variant="outline" className="shrink-0 gap-1 text-muted-foreground"><Lock />{pe.status.viewing(viewing.version.version)}</Badge>
  ) : draft ? (
    <Badge variant="outline" className={cn("shrink-0", draftIssues.length ? "border-foreground/40 font-semibold" : "text-muted-foreground")}
      title={typeof saving === "object" ? pe.status.saveError(saving.error) : pe.basedOn(draft.basedOn)}>
      {draftIssues.length ? pe.status.problems(draftIssues.length) : pe.status.draft(changes.length, draft.basedOn)}
      {saving === "saving" && <span className="sr-only"> · {pe.status.saving}</span>}
    </Badge>
  ) : (
    <Badge variant="count" className="shrink-0 px-2.5 py-0.5 text-xs">{pe.status.published(pub.version)}</Badge>
  );

  const top = (
    <TopBar crumbs={[{ label: t.profile.title }]} status={status}>
      {typeof saving === "object" && <span className="hidden max-w-64 truncate text-xs font-medium lg:block" role="alert" title={saving.error}>{pe.status.saveError(saving.error)}</span>}
      <IconButton label={pe.importFile} onClick={() => fileInput.current?.click()}><Upload /></IconButton>
      <IconButton label={pe.exportFile} onClick={() => void doExport()}><Download /></IconButton>
      {viewing ? (
        <Button variant="outline" className="shrink-0" onClick={() => setViewing(null)}>
          <X /><span className="hidden min-[1100px]:inline">{pe.versions.close}</span><span className="min-[1100px]:hidden">{pe.versions.closeShort}</span>
        </Button>
      ) : (
        <>
          {draft && <Button variant="ghost" className="shrink-0" onClick={() => setDiscardOpen(true)}>{pe.discard}</Button>}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button className={cn("shrink-0", publishBlocked && "cursor-not-allowed opacity-50")} aria-disabled={publishBlocked ? true : undefined}
                onClick={() => !publishBlocked && setPublishOpen(true)}>{pe.publish}</Button>
            </TooltipTrigger>
            {publishBlocked && <TooltipContent>{publishBlocked}</TooltipContent>}
          </Tooltip>
        </>
      )}
      <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" tabIndex={-1} aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void onFile(f);
        }} />
    </TopBar>
  );

  if (draft === undefined || !publishedProfile) return <Screen top={top}><span /></Screen>;

  /* Sections -------------------------------------------------------------------------------------- */

  const dateTime = (iso: string) => new Date(iso).toLocaleString(intl, { dateStyle: "medium", timeStyle: "short" });
  const workshopInfo = (
    <div className="grid gap-1.5 rounded-xl bg-muted/60 px-5 py-4 text-xs text-muted-foreground">
      <p>
        <span className="font-semibold text-foreground">v{viewing?.version.version ?? pub.version}</span>
        {" · "}{pe.publishedOn(dateTime(viewing?.version.publishedAt ?? pub.publishedAt))}
        {(viewing?.version.note ?? pub.note) && <> · {viewing?.version.note ?? pub.note}</>}
      </p>
      {draft && !viewing && <p>{pe.basedOn(draft.basedOn)} · {pe.status.draft(changes.length, draft.basedOn)}</p>}
      {isSampleProfile(shown.id) && <p>{pe.sample}</p>}
    </div>
  );

  const body: Record<SectionKey, () => ReactNode> = {
    workshop: () => <WorkshopSection info={workshopInfo} />,
    machines: () => <MachinesSection />,
    boards: () => <BoardsSection />,
    edgeBands: () => <EdgeBandsSection />,
    hardware: () => <HardwareSection />,
    construction: () => <ConstructionSection />,
    rules: () => <RulesSection />,
    values: () => <ValuesSection />,
    machining: () => <MachiningSection />,
    pricing: () => <PricingSection />,
    markets: () => <MarketsSection />,
    changes: () => viewing ? (
      <ChangesView before={viewing.previous?.profile ?? null} after={viewing.version.profile} empty={pe.changes.noneVersion}
        title={viewing.previous ? pe.changes.from(viewing.previous.version) : pe.changes.first} />
    ) : (
      <ChangesView before={pub.profile} after={draft?.profile ?? pub.profile} empty={pe.changes.none} title={pe.changes.draftFrom(pub.version)} />
    ),
    versions: () => <VersionsView versions={versions} current={pub.version} opened={viewing?.version.version ?? null} onOpen={(v) => void openVersion(v)} />,
  };

  const impact = PRICING_UI && !viewing && (
    <ImpactPanel published={publishedProfile} draft={draft?.profile ?? null} draftValid={draftIssues.length === 0} compact={!wide} />
  );

  return (
    <Screen top={top}>
      <div className="flex min-h-0 flex-1 gap-3">
        <aside className="panel flex w-60 shrink-0 flex-col overflow-auto" aria-label={pe.sections}>
          <nav className="grid gap-0.5 p-3">
            {VISIBLE_SECTIONS.map(({ key, icon: Icon }) => {
              const problems = key === "changes" || key === "versions" ? 0 : counts[key] ?? 0;
              const badge = key === "changes" ? (viewing ? undefined : changes.length || undefined) : sizes[key];
              const active = section === key;
              return (
                <button key={key} type="button" onClick={() => setSection(key)} aria-current={active ? "page" : undefined}
                  className={cn("flex h-10 items-center gap-2.5 rounded-md px-3 text-left outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
                  <Icon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{pe.section[key]}</span>
                  {problems > 0 ? (
                    <span className="shrink-0 rounded-full border border-foreground/40 px-1.5 text-2xs leading-5 font-semibold text-foreground" title={pe.problemsTitle(problems)}>
                      {problems}<span className="sr-only"> · {pe.problemsTitle(problems)}</span>
                    </span>
                  ) : badge !== undefined ? <Badge variant="count">{badge}</Badge> : null}
                </button>
              );
            })}
          </nav>
          {!wide && impact}
        </aside>

        <section className="panel @container/section flex min-w-0 flex-1 flex-col overflow-hidden" aria-labelledby="profile-section-h">
          <header className="flex items-center gap-2 border-b border-border-soft px-6 py-5 xl:px-8">
            <h2 id="profile-section-h" className="text-base font-semibold">{pe.section[section]}</h2>
            <InfoTip label={pe.section[section]}>{pe.intro[section]}</InfoTip>
          </header>
          {viewing && (
            <div className="flex items-center gap-2 border-b border-border-soft bg-muted/50 px-6 py-2.5 text-xs xl:px-8" role="status">
              <Lock className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">
                {pe.versions.viewing(viewing.version.version, dateTime(viewing.version.publishedAt))}{viewing.version.note && ` · ${viewing.version.note}`}
              </span>
            </div>
          )}
          {importState?.problems && (
            <div className="grid gap-1 border-b px-6 py-4 xl:px-8" role="alert">
              <div className="flex items-center gap-2">
                <p className="flex-1 font-semibold">{pe.importRefused(importState.name)}</p>
                <Button variant="ghost" size="xs" onClick={() => setImportState(null)}>{pe.dismiss}</Button>
              </div>
              <ul className="grid max-h-40 gap-0.5 overflow-auto text-xs font-medium">
                {importState.problems.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-auto px-6 py-6 xl:px-8">
            <EditingContext.Provider value={editing}>
              <fieldset disabled={readOnly} className="min-w-0">
                <legend className="sr-only">{pe.section[section]}</legend>
                {body[section]()}
              </fieldset>
            </EditingContext.Provider>
          </div>
        </section>

        {wide && impact && <aside className="flex w-[clamp(260px,22vw,340px)] shrink-0 flex-col">{impact}</aside>}
      </div>

      <PublishDialog open={publishOpen} onOpenChange={setPublishOpen} version={nextVersion} changes={changes.length} onPublish={publish} />

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pe.discardTitle}</AlertDialogTitle>
            <AlertDialogDescription>{pe.discardHint(pub.version)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{pe.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void discard()}>{pe.discard}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!importState?.profile} onOpenChange={(o) => !o && setImportState(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pe.importTitle}</AlertDialogTitle>
            <AlertDialogDescription>{pe.importHint(importState?.name ?? "")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{pe.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => importState?.profile && applyImport(importState.name, importState.profile)}>{pe.replace}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Screen>
  );
}

function PublishDialog({ open, onOpenChange, version, changes, onPublish }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  version: number;
  changes: number;
  onPublish: (note: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setNote("");
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" closeLabel={t.shell.close}>
        <form className="grid gap-4" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await onPublish(note);
          } finally {
            setBusy(false);
          }
        }}>
          <DialogHeader>
            <DialogTitle>{pe.publishTitle(version)}</DialogTitle>
            <DialogDescription>{pe.publishHint(version)} {pe.publishChanges(changes)}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1">
            <Label htmlFor="publish-note">{pe.note}</Label>
            <Textarea id="publish-note" value={note} placeholder={pe.notePlaceholder} rows={3} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{pe.cancel}</Button>
            <Button type="submit" disabled={busy}>{pe.publish}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

