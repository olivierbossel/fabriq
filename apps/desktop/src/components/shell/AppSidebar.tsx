import { Bot, Building2, FolderClosed, Library, Plus, Settings } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useTitleBarInset } from "../../hooks/use-title-bar-inset";
import { useI18n } from "../../i18n";
import { useNav } from "../../lib/nav";
import { isSampleProfile } from "../../lib/profile-context";
import type { ProfileVersionSummary } from "../../lib/profiles";
import { useProjects } from "../../lib/projects-context";
import type { SectionId } from "../../sections";
import { BrandMark } from "../Chip";

const ICONS: Record<SectionId, typeof Bot> = { projects: FolderClosed, library: Library, profile: Building2, settings: Settings };

/**
 * The sidebar: brand, sections with the stored projects nested under Projects, Settings and the profile in use at the
 * bottom. Hidden by default; it slides over the work from the left (⌘B, the top bar's button) and closes on any choice,
 * Esc or a click outside (DESIGN.md: Sidebar).
 */
export function AppSidebar({ profile, open, onOpenChange }: {
  profile: ProfileVersionSummary | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const nav = useNav();
  const { projects } = useProjects();
  const inset = useTitleBarInset();
  const openId = nav.section === "projects" && nav.projectsView.kind !== "list" ? nav.projectsView.id : null;
  const done = (go: () => void) => () => {
    onOpenChange(false);
    go();
  };

  const item = (id: SectionId, onClick?: () => void) => {
    const Icon = ICONS[id];
    const active = nav.section === id && (id !== "projects" || nav.projectsView.kind === "list");
    return (
      <SidebarMenuButton isActive={active} aria-current={active ? "page" : undefined}
        onClick={done(onClick ?? (() => nav.go(id)))}>
        <Icon />
        <span>{t.nav[id]}</span>
      </SidebarMenuButton>
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" showCloseButton={false} aria-describedby={undefined}
        className="w-72 gap-0 border-r-0 bg-sidebar p-0 text-sidebar-foreground sm:max-w-72">
        <SheetTitle className="sr-only">{t.nav.label}</SheetTitle>
        <SheetDescription className="sr-only">{t.shell.toggleSidebar}</SheetDescription>
        <SidebarProvider open className="min-h-0 flex-1 flex-col">
          <nav aria-label={t.nav.label} className="flex min-h-0 flex-1 flex-col">
            {/* Level with the top bar; in the macOS window it leaves room for the window buttons. */}
            <SidebarHeader data-tauri-drag-region className={cn("h-14 shrink-0 flex-row items-center py-0 pr-3 short:h-12", inset ? "pl-[84px]" : "pl-5")}>
              <div className="flex items-center gap-2.5">
                <BrandMark />
                <span className="text-base font-bold tracking-tight">timbr</span>
              </div>
            </SidebarHeader>

            <SidebarContent>
              <SidebarGroup className="pt-1">
                <SidebarMenu>
                  <SidebarMenuItem>
                    {item("projects", () => nav.openProjects({ kind: "list" }))}
                    <SidebarMenuSub className="mr-0 border-scale pr-0">
                      {projects?.map((p) => {
                        const active = openId === p.id;
                        return (
                          <SidebarMenuSubItem key={p.id}>
                            <SidebarMenuSubButton asChild isActive={active}>
                              <button type="button" className="w-full" aria-current={active ? "page" : undefined}
                                onClick={done(() => nav.openProjects({ kind: "project", id: p.id }))}>
                                <span className="min-w-0 flex-1 truncate text-left" title={p.name}>{p.name}</span>
                              </button>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild>
                          <button type="button" className="w-full text-muted-foreground" onClick={done(nav.openNewProject)}>
                            <Plus />
                            <span>{t.shell.newProject}</span>
                          </button>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </SidebarMenuItem>
                  <SidebarMenuItem>{item("library", () => nav.openLibrary({ kind: "list" }))}</SidebarMenuItem>
                  <SidebarMenuItem>{item("profile")}</SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="gap-2 p-2 pb-3">
              <SidebarMenu>
                <SidebarMenuItem>{item("settings")}</SidebarMenuItem>
              </SidebarMenu>
              {profile && (
                <div className="border-t pt-1">
                  <button type="button" onClick={done(() => nav.go("profile"))} title={profile.name}
                    className="grid w-full rounded-md px-2 py-1 text-left text-2xs leading-4 text-muted-foreground outline-hidden hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                    <span className="truncate">{profile.name.replace(/\s*\(.*\)$/, "")} · {t.rail.profileVersion(profile.version)}</span>
                    {isSampleProfile(profile.profileId) && <span>{t.rail.sampleData}</span>}
                  </button>
                </div>
              )}
            </SidebarFooter>
          </nav>
        </SidebarProvider>
      </SheetContent>
    </Sheet>
  );
}
