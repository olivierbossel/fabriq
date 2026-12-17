import { packRules } from "@timbr/ai";
import { Download, Upload } from "lucide-react";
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
import { adoptPacks, packTexts } from "../lib/rule-packs";
import { PRICING_UI } from "../lib/features";
import { useNav } from "../lib/nav";
import { sectionOf, SHOWN_PROFILE_SECTIONS, shownProfileSection } from "../lib/sections";
import { applyProfile, exportName } from "../lib/profiles";
import { labelOf, profileChanges, typingKey } from "../lib/history-labels";
import { madeOf, profileHistory, useStepHistory, type Made } from "../lib/history-store";
import { same, type Value } from "../lib/step-history";
import { HistoryControls } from "../components/shell/HistoryControls";
import { profileGeneration } from "../lib/workspace/events";

type SectionKey = keyof Messages["profileEditor"]["section"];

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
  const { t, intl } = useI18n();
  const pe = t.profileEditor;
  const { published, profile: publishedProfile, reload } = useProfile();
  const pub = published!;
  /** Edits not yet in use (null: none); undefined until read from the store. */
  const [edited, setEdited] = useState<Profile | null | undefined>(undefined);
  const { profileSection: section, openProfile: setSection } = useNav();
  const [saving, setSaving] = useState<"idle" | "saving" | { error: string }>("idle");
  const [importState, setImportState] = useState<{ name: string; profile?: Profile; problems?: string[] } | null>(null);
  const wide = useMediaQuery("(min-width: 1536px)");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void platform.profiles.getDraft().then((d) => setEdited(d ? adoptPacks(d.profile) : null), () => setEdited(null));
  }, []);

  /* Edits: kept in memory, saved shortly after the last change, put in use after a pause, flushed when leaving. */
  const [generation] = useState(profileGeneration);
  const book = profileHistory(generation);
  const view = useStepHistory(book, "profile");
  const setSectionRef = useRef(setSection);
  setSectionRef.current = setSection;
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
      const stored = await applyProfile(platform.profiles, p) ?? await platform.profiles.current();
      if (stored && editedRef.current === p) book.left.set("profile", stored.profile);
      await reload();
      // Edits made while it was being put in use stay, and are put in use in turn.
      if (!leaving && editedRef.current === p) setEdited(null);
    } catch (e) {
      setSaving({ error: message(e) });
    }
  }, [save, reload, generation, book]);
  useEffect(() => () => void apply(true), [apply]);

  const put = useCallback((next: Profile) => {
    editedRef.current = next;
    book.left.set("profile", next);
    setEdited(next);
    pending.current = next;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), SAVE_DELAY);
    if (applyTimer.current) clearTimeout(applyTimer.current);
    applyTimer.current = setTimeout(() => void apply(), APPLY_DELAY);
  }, [book, save, apply]);
  /** Puts values of the history back, with the version in use, and shows the section they belong to. */
  const travel = useCallback((move: () => Value[]) => {
    const before = editedRef.current ?? pubRef.current.profile;
    const last = move().pop();
    if (!last) return;
    const next = { ...(last.value as Profile), version: before.version };
    const changed = profileChanges(before, next)[0];
    put(next);
    if (changed) setSectionRef.current(shownProfileSection(sectionOf(changed.path.join("."))));
  }, [put]);
  const edit = useCallback((f: (p: Profile) => Profile, note?: "import"): Made | null => {
    const from = editedRef.current ?? pubRef.current.profile;
    const next = f(from);
    if (next === from) return null;
    put(next);
    const changes = profileChanges(from, next);
    if (!changes.length) return null;
    const id = book.record("profile", [{ path: ["profile"], before: from, after: next }], note ? { note } : { key: typingKey(changes) });
    return id === null ? null : madeOf(book, id, () => travel(() => book.undoOne(id)));
  }, [book, put, travel]);

  // What changed the profile from elsewhere (a rule kept from a drawing) is one more change of its history.
  useEffect(() => {
    if (edited === undefined) return;
    const now = edited ?? pub.profile;
    const left = book.left.get("profile") as Profile | undefined;
    if (left && same({ ...left, version: 0 }, { ...now, version: 0 })) return;
    if (left) book.record("profile", [{ path: ["profile"], before: left, after: now }]);
    book.left.set("profile", now);
  }, [edited, pub, book]);

  const shown: Profile = edited ?? pub.profile;
  const issues = useMemo(() => profileProblems(shown), [shown]);
  const editing = useMemo<ProfileEditing>(() => ({
    profile: shown, issues, edit, readOnly: false, currency: shown.pricing?.costCurrency || pub.profile.pricing.costCurrency,
  }), [shown, issues, edit, pub]);

  const counts = useMemo(() => {
    const c: Partial<Record<SectionKey, number>> = {};
    for (const i of issues) {
      const s = shownProfileSection(sectionOf(i.path));
      c[s] = (c[s] ?? 0) + 1;
    }
    return c;
  }, [issues]);
  const sizes: Partial<Record<SectionKey, number>> = {
    machines: shown.machines.length, boards: shown.boards.length, edgeBands: shown.edgeBands.length, hardware: shown.hardware.length,
    markets: shown.pricing.markets.length, rules: ((shown as { intakeRules?: unknown[] }).intakeRules?.length ?? 0) + packRules(shown as never, packTexts(t)).length,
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
    setImportState({ name: file.name, profile: adoptPacks({ ...candidate, version: pub.version }) });
  };

  const applyImport = (name: string, profile: Profile) => {
    edit(() => profile, "import");
    setImportState(null);
    void apply();
    toast.success(pe.imported(name));
  };

  /* Top bar --------------------------------------------------------------------------------------- */

  const problems = edited && issues.length > 0 && (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="outline" className="shrink-0 border-foreground/40 font-semibold" tabIndex={0}>{pe.status.problems(issues.length)}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{pe.status.problemsHint}</TooltipContent>
    </Tooltip>
  );

  const top = (
    <TopBar crumbs={[{ label: t.profile.title }]} status={problems || undefined}>
      {typeof saving === "object" && <span className="hidden max-w-64 truncate text-xs font-medium lg:block" role="alert" data-tip={saving.error}>{pe.status.saveError(saving.error)}</span>}
      {saving === "saving" && <span className="sr-only" role="status">{pe.status.saving}</span>}
      <HistoryControls profile view={view} disabled={edited === undefined} scope="screen" context={t.profile.title}
        labelOf={(e) => labelOf({ t, intl, unitName: (id) => id }, e)}
        onUndo={() => travel(() => book.undo("profile"))} onRedo={() => travel(() => book.redo("profile"))} onGo={(id) => travel(() => book.goTo("profile", id))} />
      <IconButton label={pe.importFile} onClick={() => fileInput.current?.click()}><Download /></IconButton>
      <IconButton label={pe.exportFile} onClick={() => void doExport()}><Upload /></IconButton>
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
            {SHOWN_PROFILE_SECTIONS.map(({ key, icon: Icon }) => {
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
                    <span className="shrink-0 rounded-full border border-foreground/40 px-1.5 text-2xs leading-5 font-semibold text-foreground" data-tip={pe.problemsTitle(problems)}>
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
