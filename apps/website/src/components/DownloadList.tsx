import { useEffect, useState } from "react";
import { Download, ExternalLink, Laptop, Monitor, Terminal } from "lucide-react";
import { bySystem, detectOs, fetchLatest, megabytes, RELEASES_PAGE, type Kind, type Os, type Release } from "@/lib/assets";
import { cn } from "@/lib/utils";

export interface DownloadLabels {
  latest: string; // "Version {v}"
  published: string; // "published {d}"
  recommended: string;
  loading: string;
  none: string;
  failed: string;
  allFiles: string;
  size: string; // "{mb} MB"
  systems: Record<Os, { name: string; note: string }>;
  files: Record<Kind, string>;
}

interface Props {
  /** The latest release when the site was built: shown at once, then replaced by what GitHub says now. */
  initial: Release | null;
  labels: DownloadLabels;
  /** Formats an ISO date in the page's language. */
  intl: string;
}

const ICONS: Record<Os, typeof Laptop> = { mac: Laptop, windows: Monitor, linux: Terminal };

type State = { status: "ready"; release: Release | null } | { status: "failed"; release: Release | null };

export default function DownloadList({ initial, labels, intl }: Props) {
  const [os, setOs] = useState<Os | null>(null);
  const [state, setState] = useState<State>({ status: "ready", release: initial });
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    setOs(detectOs(navigator as Navigator & { userAgentData?: { platform?: string } }));
    let live = true;
    fetchLatest()
      .then((release) => live && setState({ status: "ready", release }))
      .catch(() => live && setState((s) => ({ status: "failed", release: s.release })))
      .finally(() => live && setChecking(false));
    return () => { live = false; };
  }, []);

  const { release } = state;
  const date = release?.published ? new Date(release.published).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric" }) : null;

  return (
    <div className="grid gap-10" aria-busy={checking}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted-foreground" role="status">
        {release ? (
          <>
            <strong className="text-base font-semibold text-foreground tabular">{labels.latest.replace("{v}", release.version)}</strong>
            {date && <span>{labels.published.replace("{d}", date)}</span>}
          </>
        ) : checking ? labels.loading
          : state.status === "failed" ? <span className="text-destructive">{labels.failed}</span>
          : labels.none}
      </p>

      <div className="grid gap-6 lg:grid-cols-3">
        {bySystem(release?.installers ?? [], os).map(({ os: system, installers }) => {
          const Icon = ICONS[system];
          const mine = system === os;
          return (
            <section key={system} id={system} aria-labelledby={`${system}-title`}
              className={cn("relative scroll-mt-28 rounded-xl border bg-card p-6 shadow-plate",
                mine ? "border-primary ring-1 ring-primary" : "border-border")}>
              <div className="flex items-center gap-3">
                <Icon aria-hidden="true" className="size-5 text-primary-ink" />
                <h2 id={`${system}-title`} className="text-lg font-bold">{labels.systems[system].name}</h2>
                {mine && <span className="ml-auto rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary-ink">{labels.recommended}</span>}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{labels.systems[system].note}</p>
              {installers.length > 0 && (
                <ul className="mt-5 grid gap-2">
                  {installers.map((file, i) => (
                    <li key={file.kind}>
                      <a href={file.url}
                        className={cn("group flex items-center gap-3 rounded-md border px-3.5 py-2.5 text-sm font-medium transition-colors",
                          i === 0 && mine ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                            : "border-input bg-card hover:border-primary hover:bg-accent")}>
                        <Download aria-hidden="true" className="size-4 shrink-0" />
                        <span className="flex-1">{labels.files[file.kind]}</span>
                        <span className={cn("tabular text-xs", i === 0 && mine ? "text-primary-foreground/80" : "text-muted-foreground")}>
                          {labels.size.replace("{mb}", megabytes(file.size))}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <a href={release?.page ?? RELEASES_PAGE} className="inline-flex items-center gap-1.5 justify-self-start text-sm font-medium text-primary-ink underline-offset-4 hover:underline">
        {labels.allFiles}
        <ExternalLink aria-hidden="true" className="size-3.5" />
      </a>
    </div>
  );
}
