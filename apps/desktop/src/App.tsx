import { ENGINE_VERSION, sampleSwissWorkshop } from "@craft/engine";
import { useState } from "react";
import { Chip } from "./components/Chip";
import { sampleProject } from "./sample-project";
import { Facts, Placeholder } from "./screens/Placeholder";
import { ProjectScreen } from "./screens/ProjectScreen";
import { SECTIONS, type SectionId } from "./sections";

const profile = sampleSwissWorkshop;
const APP_VERSION = "0.1.0";

export default function App() {
  const [section, setSection] = useState<SectionId>("projects");

  return (
    <div className="grid h-full min-h-0 grid-cols-[208px_minmax(0,1fr)]">
      <aside className="rail flex flex-col gap-1 bg-rail px-3.5 py-5 text-rail-text">
        <div className="mx-2 mb-5 flex items-center gap-2.5 text-[15px] font-bold text-rail-ink">
          <span className="flex" aria-hidden="true">
            <Chip color="#f3f1ea" className="rounded-r-none border-r-0" />
            <Chip color="#b8895a" className="rounded-none border-x-0" />
            <Chip color="#8a6a4c" className="rounded-l-none border-l-0" />
          </span>
          Craft
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={section === s.id ? "page" : undefined}
              onClick={() => setSection(s.id)}
              className={`rounded-md px-2.5 py-2 text-left transition-colors ${
                section === s.id ? "bg-rail-raised font-semibold text-rail-ink" : "hover:bg-rail-hover hover:text-rail-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <p className="mt-auto px-2.5 text-2xs text-rail-muted">
          {profile.name.replace(/\s*\(.*\)$/, "")} · profile v{profile.version}
          <br />
          sample data, uncalibrated
        </p>
      </aside>

      {section === "projects" && <ProjectScreen project={sampleProject} profileInput={profile} />}

      {section === "profile" && (
        <Placeholder
          title="Company profile"
          aside={
            <div className="grid gap-5">
            <section className="rounded-lg border border-line bg-sheet px-5 py-4">
              <h2 className="text-xs font-semibold text-ink-muted">Boards</h2>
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
            <Facts title="Profile in use" rows={[
              ["Workshop", profile.name],
              ["Version", `v${profile.version}`],
              ["Machines", profile.machines.length],
              ["Boards", profile.boards.length],
              ["Hardware items", profile.hardware.length],
              ["Markets", profile.pricing.markets.map((m) => m.code).join(", ")],
            ]} />
            </div>
          }
        >
          <p>Your machines and hourly rates, boards and sheet prices, edge bands, hardware, construction standards and sales coefficients will be edited here. Every quote records the profile version it was priced with.</p>
          <p className="text-ink-muted">Until then, quotes use the sample Swiss workshop profile. Its numbers are placeholders, not prices to send to a customer.</p>
        </Placeholder>
      )}

      {section === "models" && (
        <Placeholder
          title="AI models"
          aside={<Facts title="Status" rows={[["Configured models", "None"], ["Drawing intake", "Not available yet"]]} />}
        >
          <p>Reading a scanned drawing into a cabinet design will use an AI model that you choose here: a cloud service with your own key, or a model running locally on this computer.</p>
          <p className="text-ink-muted">The model only proposes a design. The engine checks it and computes every part and price.</p>
        </Placeholder>
      )}

      {section === "settings" && (
        <Placeholder
          title="Settings"
          aside={<Facts title="About" rows={[["Application", `Craft ${APP_VERSION}`], ["Calculation engine", `engine ${ENGINE_VERSION}`]]} />}
        >
          <p>Language, units and data location will be set here.</p>
          <p className="text-ink-muted">Every quote stores the engine version that computed it, so a result can always be traced back to <span className="font-medium text-ink">engine {ENGINE_VERSION}</span>.</p>
        </Placeholder>
      )}
    </div>
  );
}
