import { ENGINE_VERSION, sampleSwissWorkshop } from "@timbr/engine";
import { useState } from "react";
import { LOCALES, useI18n, type Locale } from "./i18n";
import { Chip } from "./components/Chip";
import { Facts, Placeholder } from "./screens/Placeholder";
import { AiModelsScreen } from "./screens/AiModelsScreen";
import { ProjectsSection, type ProjectsView } from "./screens/ProjectsSection";
import { SECTIONS, type SectionId } from "./sections";

const profile = sampleSwissWorkshop;
const APP_VERSION = "0.1.0";

export default function App() {
  const [section, setSection] = useState<SectionId>("projects");
  const [projectsView, setProjectsView] = useState<ProjectsView>({ kind: "list" });
  const { t, locale, setLocale } = useI18n();

  return (
    <div className="grid h-full min-h-0 grid-cols-[208px_minmax(0,1fr)]">
      <aside className="rail flex flex-col gap-1 bg-rail px-3.5 py-5 text-rail-text">
        <div className="mx-2 mb-5 flex items-center gap-2.5 text-[15px] font-bold text-rail-ink">
          <span className="flex" aria-hidden="true">
            <Chip color="#f3f1ea" className="rounded-r-none border-r-0" />
            <Chip color="#b8895a" className="rounded-none border-x-0" />
            <Chip color="#8a6a4c" className="rounded-l-none border-l-0" />
          </span>
          timbr
        </div>
        <nav aria-label={t.nav.label} className="flex flex-col gap-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={section === s.id ? "page" : undefined}
              onClick={() => {
                // Choosing Projects again from inside a project goes back to the list.
                if (s.id === "projects" && section === "projects") setProjectsView({ kind: "list" });
                setSection(s.id);
              }}
              className={`rounded-md px-2.5 py-2 text-left transition-colors ${
                section === s.id ? "bg-rail-raised font-semibold text-rail-ink" : "hover:bg-rail-hover hover:text-rail-ink"
              }`}
            >
              {t.nav[s.id]}
            </button>
          ))}
        </nav>
        <p className="mt-auto px-2.5 text-2xs text-rail-muted">
          {profile.name.replace(/\s*\(.*\)$/, "")} · {t.rail.profileVersion(profile.version)}
          <br />
          {t.rail.sampleData}
        </p>
      </aside>

      {section === "projects" && <ProjectsSection view={projectsView} onView={setProjectsView} profileInput={profile} onOpenModels={() => setSection("models")} />}

      {section === "profile" && (
        <Placeholder
          title={t.profile.title}
          aside={
            <div className="grid gap-5">
            <section className="rounded-lg border border-line bg-sheet px-5 py-4">
              <h2 className="text-xs font-semibold text-ink-muted">{t.profile.boards}</h2>
              <ul className="mt-3 grid gap-2.5">
                {profile.boards.map((b) => (
                  <li key={b.id} className="flex items-center gap-3">
                    <Chip color={b.color} size="sample" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{b.supplierRef ?? b.id} · {b.thickness} mm</span>
                      <span className="block truncate text-xs text-ink-muted">{b.name}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
            <Facts title={t.profile.inUse} rows={[
              [t.profile.workshop, profile.name],
              [t.profile.version, `v${profile.version}`],
              [t.profile.machines, profile.machines.length],
              [t.profile.boards, profile.boards.length],
              [t.profile.hardware, profile.hardware.length],
              [t.profile.markets, profile.pricing.markets.map((m) => m.code).join(", ")],
            ]} />
            </div>
          }
        >
          <p>{t.profile.intro}</p>
          <p className="text-ink-muted">{t.profile.meanwhile}</p>
        </Placeholder>
      )}

      {section === "models" && <AiModelsScreen />}

      {section === "settings" && (
        <Placeholder
          title={t.settings.title}
          aside={
            <div className="grid gap-5">
              <section className="rounded-lg border border-line bg-sheet px-5 py-4">
                <label htmlFor="ui-language" className="text-xs font-semibold text-ink-muted">{t.settings.language}</label>
                <select id="ui-language" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}
                  className="mt-2 block rounded-md border border-line bg-sheet py-1 pr-6 pl-2 text-sm font-medium text-ink hover:border-ink-faint">
                  {LOCALES.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>)}
                </select>
                <p className="mt-2 text-xs text-ink-muted">{t.settings.languageHint}</p>
              </section>
              <Facts title={t.settings.about} rows={[[t.settings.application, `timbr ${APP_VERSION}`], [t.settings.engine, t.project.engine(ENGINE_VERSION)]]} />
            </div>
          }
        >
          <p>{t.settings.intro}</p>
          <p className="text-ink-muted">{t.settings.traceBefore}<span className="font-medium text-ink">{t.project.engine(ENGINE_VERSION)}</span>{t.settings.traceAfter}</p>
        </Placeholder>
      )}
    </div>
  );
}
