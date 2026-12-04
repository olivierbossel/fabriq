import type { ReactNode } from "react";

/** Section whose features are not built yet: says what will live here and what applies meanwhile. */
export function Placeholder({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <main className="min-h-0 overflow-auto px-8 py-7">
      <h1 className="text-[17px] leading-tight font-semibold">{title}</h1>
      <div className="mt-5 grid max-w-4xl items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="rounded-lg border border-line bg-sheet px-5 py-4 leading-relaxed [&_p+p]:mt-2.5">{children}</div>
        {aside}
      </div>
    </main>
  );
}

export function Facts({ title, rows }: { title: string; rows: Array<[string, ReactNode]> }) {
  return (
    <section className="rounded-lg border border-line bg-sheet px-5 py-4">
      <h2 className="text-xs font-semibold text-ink-muted">{title}</h2>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
