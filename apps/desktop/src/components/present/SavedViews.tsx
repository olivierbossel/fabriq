import type { SceneCamera, SceneView } from "@timbr/project-file";
import { BookmarkPlus, Ellipsis, Pencil, RefreshCw, Trash2, View } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { isView, renameView, saveView, updateView } from "../../lib/scene/views";
import type { MenuItem } from "../../lib/context-menu/types";
import { useMenuArea } from "../context-menu/context";
import { InfoTip } from "../InfoTip";

/** The cameras kept under a name, in the Camera tab: a click goes to one; a new one is named at once. */
export function SavedViews({ views, camera, disabled, onChange, onGo }: {
  views: readonly SceneView[];
  camera: SceneCamera;
  disabled: boolean;
  onChange: (views: SceneView[]) => void;
  onGo: (view: SceneView) => void;
}) {
  const { t } = useI18n();
  const v = t.views;
  const [naming, setNaming] = useState<string | null>(null);
  const rows = (x: SceneView): MenuItem[] => [
    { id: "rename", label: v.rename, icon: Pencil, run: () => setNaming(x.id) },
    { id: "update", label: v.update, icon: RefreshCw, disabled: isView(x, camera), run: () => onChange(updateView(views, x.id, camera)) },
    { id: "remove", label: v.remove, icon: Trash2, run: () => onChange(views.filter((o) => o.id !== x.id)) },
  ];
  const area = useMenuArea((ask) => {
    const x = disabled ? undefined : views.find((o) => o.id === ask.target.closest("[data-view]")?.getAttribute("data-view"));
    return x ? { label: x.name, items: [{ id: "go", label: t.cm.lists.open, icon: View, run: () => onGo(x) }, "-", ...rows(x)] } : null;
  });
  return (
    <section {...area} aria-label={v.title} className="grid gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <h3 className="min-w-0 truncate text-sm font-semibold">{v.title}</h3>
        <InfoTip label={v.title}>{v.hint}</InfoTip>
      </div>
      {views.length === 0 ? <p className="text-sm text-muted-foreground">{v.none}</p> : (
        <ul aria-label={v.title} className="-mx-2 grid gap-0.5">
          {views.map((x) => {
            const current = isView(x, camera);
            return (
              <li key={x.id} data-view={x.id} className={cn("flex min-w-0 items-center gap-1 rounded-md pr-1", current && "bg-primary-soft")}>
                {naming === x.id ? (
                  <Input autoFocus defaultValue={x.name} maxLength={80} aria-label={v.name} className="h-9 min-w-0 flex-1" onFocus={(e) => e.currentTarget.select()}
                    onBlur={(e) => {
                      onChange(renameView(views, x.id, e.currentTarget.value));
                      setNaming(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key !== "Escape") return;
                      e.stopPropagation();
                      e.currentTarget.value = x.name;
                      e.currentTarget.blur();
                    }} />
                ) : (
                  <button type="button" disabled={disabled} aria-label={v.go(x.name)} aria-current={current ? "true" : undefined} onClick={() => onGo(x)}
                    className={cn("h-9 min-w-0 flex-1 truncate rounded-md px-2 text-left text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring", current ? "font-medium text-primary-ink" : "text-foreground hover:bg-accent")}>{x.name}</button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" disabled={disabled} aria-label={v.more(x.name)}><Ellipsis /></Button></DropdownMenuTrigger>
                  {/* The name's field takes the focus, not the menu's button. */}
                  <DropdownMenuContent align="end" onCloseAutoFocus={(e) => naming && e.preventDefault()}>
                    {rows(x).map((r) => <DropdownMenuItem key={r.id} disabled={r.disabled} onSelect={() => void r.run?.()}>{r.label}</DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}
      <Button type="button" variant="outline" size="sm" className="justify-self-start" disabled={disabled} onClick={() => {
        const made = saveView(views, camera, v.defaultName);
        onChange(made.views);
        setNaming(made.id);
      }}><BookmarkPlus />{v.save}</Button>
    </section>
  );
}
