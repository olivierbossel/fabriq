import { Bot, Building2, ChevronsLeft, ChevronsRight, FolderClosed, Library, Plus, Settings } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { useNav } from "../../lib/nav";
import { isSampleProfile } from "../../lib/profile-context";
import type { ProfileVersionSummary } from "../../lib/profiles";
import { useProjects } from "../../lib/projects-context";
import type { SectionId } from "../../sections";
import { BrandMark } from "../Chip";

const ICONS: Record<SectionId, typeof Bot> = { projects: FolderClosed, library: Library, profile: Building2, models: Bot, settings: Settings };

/**
 * The left sidebar panel: brand, sections with the stored projects nested under Projects, Settings and the profile in
 * use at the bottom. Collapses to icons (DESIGN.md: Sidebar).
 */
export function AppSidebar({ profile }: { profile: ProfileVersionSummary | undefined }) {
  const { t } = useI18n();
  const nav = useNav();
  const { projects } = useProjects();
  const { state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";
  const openId = nav.section === "projects" && nav.projectsView.kind !== "list" ? nav.projectsView.id : null;

  const item = (id: SectionId, onClick?: () => void) => {
    const Icon = ICONS[id];
    const active = nav.section === id && (id !== "projects" || nav.projectsView.kind === "list");
    return (
      <SidebarMenuButton isActive={active} aria-current={active ? "page" : undefined} tooltip={t.nav[id]}
        onClick={onClick ?? (() => nav.go(id))}>
        <Icon />
        <span>{t.nav[id]}</span>
      </SidebarMenuButton>
    );
  };

  const toggle = (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={toggleSidebar} aria-label={t.shell.toggleSidebar} aria-expanded={!collapsed}
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-hidden hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring">
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{t.shell.toggleSidebar}</TooltipContent>
    </Tooltip>
  );

  return (
    <Sidebar variant="floating" collapsible="icon" role="navigation" aria-label={t.nav.label}>
      <SidebarHeader className={cn("gap-2 px-3 pt-3.5 pb-2", collapsed && "items-center px-2")}>
        <div className={cn("flex h-8 items-center gap-2.5", collapsed && "justify-center")}>
          <BrandMark stacked={collapsed} />
          {!collapsed && <span className="text-[15px] font-bold tracking-tight">timbr</span>}
          {!collapsed && <span className="flex-1" />}
          {!collapsed && toggle}
        </div>
        {collapsed && toggle}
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
                            onClick={() => nav.openProjects({ kind: "project", id: p.id })}>
                            <span className="min-w-0 flex-1 truncate text-left" title={p.name}>{p.name}</span>
                            {p.quoteCount > 0 && (
                              <span className="ml-auto shrink-0 rounded-full bg-muted px-1.5 text-2xs leading-4 font-medium text-muted-foreground tabular-nums"
                                title={t.shell.quoteCount(p.quoteCount)}>
                                {p.quoteCount}<span className="sr-only"> · {t.shell.quoteCount(p.quoteCount)}</span>
                              </span>
                            )}
                          </button>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    );
                  })}
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton asChild>
                      <button type="button" className="w-full text-muted-foreground" onClick={nav.openNewProject}>
                        <Plus />
                        <span>{t.shell.newProject}</span>
                      </button>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              </SidebarMenuItem>
              <SidebarMenuItem>{item("library", () => nav.openLibrary({ kind: "list" }))}</SidebarMenuItem>
              <SidebarMenuItem>{item("profile")}</SidebarMenuItem>
              <SidebarMenuItem>{item("models")}</SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-2 p-2 pb-3">
        <SidebarMenu>
          <SidebarMenuItem>{item("settings")}</SidebarMenuItem>
        </SidebarMenu>
        {!collapsed && profile && (
          <div className="border-t pt-1">
            <button type="button" onClick={() => nav.go("profile")} title={profile.name}
              className="grid w-full rounded-md px-2 py-1 text-left text-2xs leading-4 text-muted-foreground outline-hidden hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring">
              <span className="truncate">{profile.name.replace(/\s*\(.*\)$/, "")} · {t.rail.profileVersion(profile.version)}</span>
              {isSampleProfile(profile.profileId) && <span>{t.rail.sampleData}</span>}
            </button>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
