import { CircleCheck, HardDrive, LoaderCircle, Network, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoTip } from "../../components/InfoTip";
import { workspaceStatus } from "../../components/workspace/status";
import { useI18n } from "../../i18n";
import { foldersApi } from "../../lib/folders/api";
import { useNav } from "../../lib/nav";
import { useWorkspace } from "../../lib/workspace/context";

/** Settings › Workspace: its name, the share and folder it is kept in, and the password of its keys. */
export function WorkspacePage() {
  const { t } = useI18n();
  const x = t.workspace.page;
  const nav = useNav();
  const { state, show } = useWorkspace();
  const { workspace: w, folder: f, phase, error } = state;
  if (!foldersApi.available || !w) return <p className="text-muted-foreground">{x.desktopOnly}</p>;
  const { text, hint, attention } = workspaceStatus(t, state);
  const names = f?.kind === "smb" ? [f.share, ...f.path.split("/").filter(Boolean)].join(" › ") : f?.path;
  const row = (label: string, value: ReactNode, actions: ReactNode) => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0">
      <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="grid min-w-48 flex-1 gap-0.5">{value}</dd>
      <dd className="flex flex-wrap gap-1">{actions}</dd>
    </div>
  );
  return (
    <div className="max-w-3xl">
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-1">{t.workspace.title}<InfoTip label={t.localModels.info}>{t.workspace.start.hint}</InfoTip></CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border-soft">
            {row(t.workspace.new.name, <span className="truncate font-medium">{w.name}</span>,
              <Button variant="ghost" size="sm" onClick={() => show("rename")}>{t.workspace.rename}</Button>)}
            {row(x.folder, (
              <>
                {f ? (
                  <span className="flex min-w-0 items-center gap-2">
                    {f.kind === "smb" ? <Network aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /> : <HardDrive aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 truncate font-medium" data-tip-cut={names}>{names}</span>
                  </span>
                ) : null}
                {f?.kind === "smb" && <span className="truncate text-xs text-muted-foreground">{f.server} · {f.username || t.folders.shares.guest}</span>}
                <span role="status" className={f ? "flex items-center gap-1.5 text-xs text-muted-foreground" : "flex items-center gap-1.5 font-medium"}>
                  {f && (attention ? <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
                    : phase === "saving" ? <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
                    : <CircleCheck aria-hidden="true" className="size-3.5 shrink-0" />)}
                  {text}
                </span>
                {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : !w.folder && <span className="text-xs text-muted-foreground">{x.none}</span>}
              </>
            ), (
              <>
                {f?.kind === "smb" && phase === "offline" && <Button variant="ghost" size="sm" onClick={() => nav.openSettings("shares")}>{t.settings.page.shares}</Button>}
                <Button variant="outline" size="sm" disabled={!!state.progress} onClick={() => show("place")}>{f && error !== "not_found" ? t.workspace.move : x.choose}</Button>
              </>
            ))}
            {f && row(x.keys, <span>{state.locked ? x.locked : state.protected ? x.protected : x.unprotected}</span>,
              <Button variant="ghost" size="sm" onClick={() => show("password")}>{t.workspace.password}</Button>)}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
