import {
  Building2, Coins, Cog, Download, Drill, Globe, Layers, RectangleHorizontal, Ruler, ScrollText, Upload, Variable, Wrench,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { EditingContext, type ProfileEditing } from "../components/profile/editing";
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
import { usePendingSave } from "../lib/pending-saves";
import { isSampleProfile, useProfile } from "../lib/profile-context";
import { profileProblems, type Profile } from "../lib/profile-edit";
import { changePathText, issuePath, profileIssueText } from "../lib/profile-labels";
import { MACHINING_UI, PRICING_UI, PROFILE_ADMIN_UI } from "../lib/features";
import { useSession } from "../lib/session";
import { applyProfile, exportName } from "../lib/profiles";
import { profileGeneration } from "../lib/sharing/events";
import { ProfileMenu, ProfileShareActions, ProfileStatus } from "../components/sharing/ProfileMenu";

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
];

/** Sections that only matter for pricing, hidden while pricing is out of the interface. */
const PRICING_SECTIONS: ReadonlySet<SectionKey> = new Set(["pricing", "markets"]);
/** Sections hidden while the workshop tries the app (see `PROFILE_ADMIN_UI`). */
const ADMIN_SECTIONS: ReadonlySet<SectionKey> = new Set(["workshop"]);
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
/** Edits are saved shortly after the last change, and put in use after a pause when they have no problem. */
const SAVE_DELAY = 400;
const APPLY_DELAY = 1500;

/**
 * The company profile editor: one profile, edited in place. Edits are saved as they are made and put in use after a
 * short pause (or when leaving) when they have no problem; with problems, the app keeps the profile in use and the
 * edits wait here to be fixed. Import replaces the profile; export saves it as JSON.
 */
export function ProfileScreen() {
  const { t } = useI18n();
  const pe = t.profileEditor;
  const { published, profile: publishedProfile, reload } = useProfile();
  const pub = published!;
  /** Edits not yet in use (null: none); undefined until read from the store. */
  const [edited, setEdited] = useState<Profile | null | undefined>(undefined);
  const session = useSession();
  const [section, setSection] = useState<SectionKey>(() => {
    const saved = session.current().profileSection;
    return visibleSection(saved);
  });
  useEffect(() => session.update({ profileSection: section }), [session, section]);
  const [saving, setSaving] = useState<"idle" | "saving" | { error: string }>("idle");
  const [importState, setImportState] = useState<{ name: string; profile?: Profile; problems?: string[] } | null>(null);
  const wide = useMediaQuery("(min-width: 1536px)");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void platform.profiles.getDraft().then((d) => setEdited(d?.profile ?? null), () => setEdited(null));
  }, []);

  /* Edits: kept in memory, saved shortly after the last change, put in use after a pause, flushed when leaving. */
  const [generation] = useState(profileGeneration);
  const editedRef = useRef<Profile | null>(null);
  editedRef.current = edited ?? null;
  const pubRef = useRef(pub);
  pubRef.current = pub;
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const applyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Profile | null>(null);
  const writing = useRef<Promise<void>>(undefined);
  const save = useCallback(async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const p = pending.current;
    pending.current = null;
    // Another profile was put in use: these edits are not for it.
    if (!p || profileGeneration() !== generation) return;
    setSaving("saving");
    const write = (async () => {
      try {
        await platform.profiles.saveDraft(p, pubRef.current.version);
        setSaving("idle");
      } catch (e) {
        pending.current ??= p; // the next save tries again
        setSaving({ error: message(e) });
      }
    })();
    writing.current = write;
    await write;
  }, [generation]);
  // Before a restart the edits are kept as a draft, which the next launch puts in use.
  usePendingSave(async () => {
    await writing.current;
    await save();
    return pending.current ? "failed" : null;
  });
  const apply = useCallback(async (leaving = false) => {
    if (applyTimer.current) clearTimeout(applyTimer.current);
    applyTimer.current = null;
    await save();
    const p = editedRef.current;
    if (!p || profileGeneration() !== generation || profileProblems(p).length) return;
    try {
      await applyProfile(platform.profiles, p);
      await reload();
      // Edits made while it was being put in use stay, and are put in use in turn.
      if (!leaving && editedRef.current === p) setEdited(null);
    } catch (e) {
      setSaving({ error: message(e) });
    }
  }, [save, reload, generation]);
  useEffect(() => () => void apply(true), [apply]);

  const edit = useCallback((f: (p: Profile) => Profile) => {
    const from = editedRef.current ?? pubRef.current.profile;
    const next = f(from);
    if (next === from) return;
    editedRef.current = next;
    setEdited(next);
    pending.current = next;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), SAVE_DELAY);
    if (applyTimer.current) clearTimeout(applyTimer.current);
    applyTimer.current = setTimeout(() => void apply(), APPLY_DELAY);
  }, [save, apply]);

  const shown: Profile = edited ?? pub.profile;
  const issues = useMemo(() => profileProblems(shown), [shown]);
  const editing = useMemo<ProfileEditing>(() => ({
    profile: shown, issues, edit, readOnly: false, currency: shown.pricing?.costCurrency || pub.profile.pricing.costCurrency,
  }), [shown, issues, edit, pub]);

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
    markets: shown.pricing.markets.length, rules: (shown as { intakeRules?: unknown[] }).intakeRules?.length ?? 0,
    // Changed and own values; a built-in value that only moved to a group is not counted.
    values: ((shown as { intakeTokens?: Array<{ value?: unknown }> }).intakeTokens ?? []).filter((x) => x.value !== undefined).length,
  };

  /* Import and export ----------------------------------------------------------------------------- */

  const doExport = async () => {
    const name = exportName(shown);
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
    // The whole profile is replaced: asked first.
    setImportState({ name: file.name, profile: { ...candidate, version: pub.version } });
  };

  const applyImport = (name: string, profile: Profile) => {
    edit(() => profile);
    setImportState(null);
    void apply();
    toast.success(pe.imported(name));
  };

  /* Top bar --------------------------------------------------------------------------------------- */

  // Which profile, then what there is to say: edits with problems first, else the state of sharing.
  const problems = edited && issues.length > 0 && (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="shrink-0 border-foreground/40 font-semibold" tabIndex={0}>{pe.status.problems(issues.length)}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{pe.status.problemsHint}</TooltipContent>
    </Tooltip>
  );

  const top = (
    <TopBar crumbs={[{ label: t.profile.title }]} status={<div className="flex min-w-0 items-center gap-2"><ProfileMenu />{problems || <ProfileStatus />}</div>}>
      {typeof saving === "object" && <span className="hidden max-w-64 truncate text-xs font-medium lg:block" role="alert" title={saving.error}>{pe.status.saveError(saving.error)}</span>}
      {saving === "saving" && <span className="sr-only" role="status">{pe.status.saving}</span>}
      <ProfileShareActions />
      <IconButton label={pe.importFile} onClick={() => fileInput.current?.click()}><Upload /></IconButton>
      <IconButton label={pe.exportFile} onClick={() => void doExport()}><Download /></IconButton>
      <input ref={fileInput} type="file" accept=".json,application/json" className="hidden" tabIndex={-1} aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void onFile(f);
        }} />
    </TopBar>
  );

  if (edited === undefined || !publishedProfile) return <Screen top={top}><span /></Screen>;

  /* Sections -------------------------------------------------------------------------------------- */

  const workshopInfo = isSampleProfile(shown.id) ? (
    <div className="grid gap-1.5 rounded-xl bg-muted/60 px-5 py-4 text-xs text-muted-foreground"><p>{pe.sample}</p></div>
  ) : null;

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
  };

  const impact = PRICING_UI && (
    <ImpactPanel published={publishedProfile} draft={edited} draftValid={issues.length === 0} compact={!wide} />
  );

  return (
    <Screen top={top}>
      <div className="flex min-h-0 flex-1 gap-3">
        <aside className="panel flex w-60 shrink-0 flex-col overflow-auto" aria-label={pe.sections}>
          <nav className="grid gap-0.5 p-3">
            {VISIBLE_SECTIONS.map(({ key, icon: Icon }) => {
              const problems = counts[key] ?? 0;
              const badge = sizes[key];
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
              <fieldset className="min-w-0">
                <legend className="sr-only">{pe.section[section]}</legend>
                {body[section]()}
              </fieldset>
            </EditingContext.Provider>
          </div>
        </section>

        {wide && impact && <aside className="flex w-[clamp(260px,22vw,340px)] shrink-0 flex-col">{impact}</aside>}
      </div>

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
