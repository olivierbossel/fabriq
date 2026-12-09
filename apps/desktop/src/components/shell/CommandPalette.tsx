import { Bot, Building2, FolderClosed, FolderOpen, Library, Monitor, Moon, Plus, Settings, Sun, Target } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { useI18n } from "../../i18n";
import { PRICING_UI } from "../../lib/features";
import { useNav } from "../../lib/nav";
import { useProjects } from "../../lib/projects-context";
import type { ThemePreference } from "../../lib/theme";
import { SECTIONS, type SectionId } from "../../sections";
import { useTheme } from "../../theme";

const SECTION_ICONS: Record<SectionId, typeof Bot> = { projects: FolderClosed, library: Library, profile: Building2, settings: Settings };
const THEME_ICONS: Record<ThemePreference, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

/** ⌘K / Ctrl+K: open a project, go to a section, create a project, change the theme. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useI18n();
  const nav = useNav();
  const { projects } = useProjects();
  const theme = useTheme();
  const run = (f: () => void) => () => {
    onOpenChange(false);
    f();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={t.palette.title} description={t.palette.placeholder}>
      <CommandInput placeholder={t.palette.placeholder} />
      <CommandList>
        <CommandEmpty>{t.palette.empty}</CommandEmpty>
        {projects && projects.length > 0 && (
          <CommandGroup heading={t.palette.projects}>
            {projects.map((p) => (
              <CommandItem key={p.id} value={`project ${p.id} ${p.name} ${p.customer}`} onSelect={run(() => nav.openProjects({ kind: "project", id: p.id }))}>
                <FolderOpen />
                <span className="truncate">{p.name}</span>
                <span className="truncate text-xs text-muted-foreground">{p.customer}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        <CommandGroup heading={t.palette.goTo}>
          {SECTIONS.map((s) => {
            const Icon = SECTION_ICONS[s.id];
            return (
              <CommandItem key={s.id} value={`section ${t.nav[s.id]}`}
                onSelect={run(() => (s.id === "projects" ? nav.openProjects({ kind: "list" }) : s.id === "library" ? nav.openLibrary({ kind: "list" }) : nav.go(s.id)))}>
                <Icon />
                {t.nav[s.id]}
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandGroup heading={t.palette.actions}>
          <CommandItem value={`action ${t.palette.newProject}`} onSelect={run(nav.openNewProject)}>
            <Plus />
            {t.palette.newProject}
          </CommandItem>
          <CommandItem value={`action ${t.settings.title} ${t.settings.page.models}`} onSelect={run(() => nav.openSettings("models"))}>
            <Bot />
            {t.settings.title} › {t.settings.page.models}
          </CommandItem>
          {PRICING_UI && (
            <CommandItem value={`action ${t.nav.library} ${t.calibration.title}`} onSelect={run(() => nav.openLibrary({ kind: "calibration" }))}>
              <Target />
              {t.nav.library} › {t.calibration.title}
            </CommandItem>
          )}
        </CommandGroup>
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
