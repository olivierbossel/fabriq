import { Bot, Download, File, FolderOpen, Layers2, Monitor, Moon, Network, Sun, Target } from "lucide-react";
import { useMemo } from "react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { useI18n } from "../../i18n";
import { PRICING_UI } from "../../lib/features";
import { fileName } from "../../lib/project-files";
import { useNav } from "../../lib/nav";
import { useProjects } from "../../lib/projects-context";
import { keyText, useShortcutStore, type ActiveShortcut, type ShortcutGroup } from "../../lib/shortcuts";
import type { ThemePreference } from "../../lib/theme";
import { useTheme } from "../../theme";
import { useUpdates } from "../../lib/updates/context";
import { offeredVersion } from "../../lib/updates/updater";

const THEME_ICONS: Record<ThemePreference, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

/** Palette headings: the shortcut groups folded into Steps, View, Tools, File and Go to. */
type Heading = "steps" | "view" | "tools" | "file" | "goTo";
const HEADING: Record<ShortcutGroup, Heading> = {
  steps: "steps", view: "view", general: "view", selection: "tools", add: "tools", edit: "tools", tools: "tools", render: "tools", file: "file", goTo: "goTo",
};
const HEADINGS: readonly Heading[] = ["steps", "view", "tools", "file", "goTo"];

/**
 * ⌘K / Ctrl+K: every command the screen offers (each shortcut active now, with its key, and the commands without one),
 * the projects (always), the overlay tabs, the recent files and the theme.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const nav = useNav();
  const store = useShortcutStore();
  const { projects, recent } = useProjects();
  const theme = useTheme();
  const updates = useUpdates();
  const update = offeredVersion(updates.state);
  // Projects first on the Projects tab and the welcome canvas, after the commands elsewhere.
  const onList = nav.overlay === "projects" || !nav.project;
  // Read when the palette opens: the commands of the screen behind it.
  const commands = useMemo(() => (open ? store.active().filter((s) => !s.noPalette) : []), [open, store]);
  const run = (f: () => void) => () => {
    onOpenChange(false);
    // After the palette has let go of the focus, so a command that opens a menu or a dialog keeps it.
    setTimeout(f, 0);
  };
  const runShortcut = (s: ActiveShortcut) => run(() => void store.run(s.id));
  const headingName: Record<Heading, string> = {
    steps: t.keys.groups.steps, view: t.keys.groups.view, tools: t.keys.groups.tools, file: t.keys.groups.file, goTo: t.keys.groups.goTo,
  };

  const projectGroup = projects && projects.length > 0 && (
    <CommandGroup heading={t.palette.projects}>
      {projects.map((p) => (
        <CommandItem key={p.id} value={`project ${p.id} ${p.name} ${p.customer}`} onSelect={run(() => nav.openProject({ id: p.id }))}>
          <FolderOpen />
          <span className="truncate">{p.name}</span>
          <span className="truncate text-xs text-muted-foreground">{p.customer}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  );

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={t.palette.title} description={t.palette.placeholder}>
      <CommandInput placeholder={t.palette.placeholder} />
      <CommandList>
        <CommandEmpty>{t.palette.empty}</CommandEmpty>
        {onList && projectGroup}
        {HEADINGS.map((h) => {
          const items = commands.filter((s) => HEADING[s.group] === h);
          const extra = h === "goTo" ? (
            <>
              <CommandItem value={`goto ${t.settings.title} ${t.settings.page.workspace}`} onSelect={run(() => nav.openSettings("workspace"))}>
                <Layers2 />
                {t.settings.title} › {t.settings.page.workspace}
              </CommandItem>
              <CommandItem value={`goto ${t.settings.title} ${t.settings.page.shares}`} onSelect={run(() => nav.openSettings("shares"))}>
                <Network />
                {t.settings.title} › {t.settings.page.shares}
              </CommandItem>
              <CommandItem value={`goto ${t.settings.title} ${t.settings.page.models}`} onSelect={run(() => nav.openSettings("models"))}>
                <Bot />
                {t.settings.title} › {t.settings.page.models}
              </CommandItem>
              {updates.available && (
                <CommandItem value={`goto ${t.updates.check} ${t.updates.install}`} onSelect={run(() => {
                  if (update) return updates.install();
                  nav.openSettings("about"); // where the answer shows
                  updates.check();
                })}>
                  <Download />
                  {update ? `${t.updates.available(update)} › ${t.updates.install}` : t.updates.check}
                </CommandItem>
              )}
              {PRICING_UI && (
                <CommandItem value={`goto ${t.nav.library} ${t.calibration.title}`} onSelect={run(() => nav.openLibrary({ kind: "calibration" }))}>
                  <Target />
                  {t.nav.library} › {t.calibration.title}
                </CommandItem>
              )}
            </>
          ) : null;
          if (!items.length && !extra) return null;
          return (
            <CommandGroup key={h} heading={headingName[h]}>
              {items.map((s) => (
                <CommandItem key={s.id} value={`${h} ${s.id} ${s.label}`} onSelect={runShortcut(s)}>
                  <span className="min-w-0 flex-1 truncate">{s.label}</span>
                  {keyText(s.keys) && <CommandShortcut>{keyText(s.keys)}</CommandShortcut>}
                </CommandItem>
              ))}
              {extra}
            </CommandGroup>
          );
        })}
        {!onList && projectGroup}
        {recent.some((r) => !r.missing) && (
          <CommandGroup heading={t.files.palette.recent}>
            {recent.filter((r) => !r.missing).map((r) => (
              <CommandItem key={r.path} value={`recent ${r.path}`} onSelect={run(() => nav.openFileAt(r.path))}>
                <File />
                <span className="truncate">{fileName(r.path)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading={t.palette.theme}>
          {(["light", "dark", "system"] as const).map((p) => {
            const Icon = THEME_ICONS[p];
            return (
              <CommandItem key={p} value={`theme ${t.palette.theme} ${t.theme[p]}`} onSelect={run(() => theme.setPreference(p))}>
                <Icon />
                {t.palette.theme} · {t.theme[p]}
                {theme.preference === p && <CommandShortcut>✓</CommandShortcut>}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
