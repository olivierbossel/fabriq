import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "../../i18n";
import { openLink } from "../../lib/open-link";
import { DOWNLOAD_PAGE } from "../../lib/updates/api";
import { useUpdates } from "../../lib/updates/context";
import { offeredVersion, type UpdateState } from "../../lib/updates/updater";
import { APP_VERSION } from "../../lib/version";

/** Settings › About: whether timbr is up to date, and the button that checks or installs. */
export function UpdatesCard() {
  const { t } = useI18n();
  const u = t.updates;
  const { available, state, check, install } = useUpdates();
  if (!available) return null;
  const offered = offeredVersion(state);
  const busy = state.kind === "checking" || state.kind === "downloading" || state.kind === "installing";
  const text = (s: UpdateState): string => {
    switch (s.kind) {
      case "idle": return u.version(APP_VERSION);
      case "checking": return u.checking;
      case "current": return u.current(APP_VERSION);
      case "available": return u.available(s.version);
      case "downloading": return u.downloading(s.version, s.percent);
      case "installing": return u.installing(s.version);
      case "blocked": return u.block[s.block];
      case "error": return s.version ? `${u.installFailed(s.version)}. ${u.error[s.code]}` : u.error[s.code];
    }
  };
  return (
    <Card>
      <CardHeader className="border-b"><CardTitle>{u.title}</CardTitle></CardHeader>
      <CardContent className="grid justify-items-start gap-3">
        <p role="status">{text(state)}</p>
        {state.kind === "downloading" && <Progress value={state.percent ?? 0} aria-label={u.title} />}
        <div className="flex flex-wrap gap-2">
          {offered
            ? <Button onClick={install}>{u.install}</Button>
            : <Button variant="outline" disabled={busy} onClick={check}>{u.check}</Button>}
          {state.kind === "error" && <Button variant="ghost" onClick={() => void openLink(DOWNLOAD_PAGE)}>{u.downloadPage}</Button>}
        </div>
      </CardContent>
    </Card>
  );
}
