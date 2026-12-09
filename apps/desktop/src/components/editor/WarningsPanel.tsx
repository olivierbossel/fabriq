import type { Build, Design, EngineMessage } from "@timbr/engine";
import { TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { selectionOfPath, type Selection } from "../../lib/editor/selection";
import { messageText } from "../../lib/labels";

const RANK = { blocking: 0, warning: 1, info: 2 } as const;

/** The selection an engine message points at: its design path, else the part it names. */
export function selectionOfMessage(design: Design, build: Build, m: EngineMessage): Selection | null {
  if (m.path) {
    const s = selectionOfPath(design, m.path);
    if (s) return s;
  }
  const part = m.partId ? build.parts.find((p) => p.id === m.partId) : undefined;
  return part?.sources[0] ? selectionOfPath(design, part.sources[0]) : null;
}

/**
 * The checks over the 3D view: a button with the count (amber or brick by the worst level) that opens a panel with one
 * row per message, worst first, updated after every change. Clicking a row selects what it is about.
 */
export function WarningsPanel({ design, build, onSelect }: { design: Design; build: Build; onSelect: (s: Selection) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const list = [...build.messages].sort((a, b) => RANK[a.level] - RANK[b.level]);
  const attention = list.filter((m) => m.level !== "info");
  const worst = attention[0]?.level;
  const label = t.ed.warnings.open(attention.length);
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="outline" size="sm" aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className={cn("floating absolute top-3 left-3 h-9 gap-1.5 border px-2.5", worst === "blocking" ? "text-block-foreground" : worst === "warning" ? "text-warn-foreground" : "text-muted-foreground")}>
            <TriangleAlert />
            <Badge variant={worst === "blocking" ? "block" : worst === "warning" ? "warn" : "count"} className="min-w-5 px-1.5 text-2xs leading-5 tabular-nums">{attention.length}</Badge>
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t.ed.warnings.title}</TooltipContent>
      </Tooltip>
      {open && (
        <section aria-label={t.ed.warnings.title}
          className="floating absolute top-14 left-3 z-10 flex max-h-[min(22rem,calc(100%-8rem))] w-[min(26rem,calc(100%-1.5rem))] flex-col overflow-hidden">
          <header className="flex items-center gap-2 border-b border-border-soft py-1.5 pr-1.5 pl-4">
            <h3 className="flex-1 text-sm font-semibold">{t.ed.warnings.title}</h3>
            <Badge variant="count">{list.length}</Badge>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t.ed.warnings.close} onClick={() => setOpen(false)}><X /></Button>
          </header>
          {list.length === 0 ? <p className="px-4 py-3 text-muted-foreground">{t.ed.warnings.none}</p> : (
            <ul className="grid min-h-0 gap-0.5 overflow-auto p-1.5">
              {list.map((m, i) => {
                const target = selectionOfMessage(design, build, m);
                return (
                  <li key={i}>
                    <button type="button" disabled={!target} onClick={() => target && onSelect(target)}
                      className="grid w-full gap-1 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent disabled:cursor-default disabled:hover:bg-transparent">
                      <span className="flex items-center gap-2">
                        <Badge variant={m.level === "blocking" ? "block" : m.level === "warning" ? "warn" : "count"} className="px-2 py-0 text-2xs leading-5">
                          {m.level === "info" ? t.inspector.info : t.flag[m.code]}
                        </Badge>
                      </span>
                      <span className={cn("text-sm", m.level === "info" ? "text-muted-foreground" : "text-foreground")}>{messageText(t, m)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
