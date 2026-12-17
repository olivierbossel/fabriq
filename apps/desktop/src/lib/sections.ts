import {
  Bot, Building2, Cog, Coins, Drill, Globe, Info, Layers, Layers2, Network, RectangleHorizontal, Ruler, ScrollText, SlidersHorizontal, Variable, Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Messages } from "../i18n";
import { MACHINING_UI, PRICING_UI, PROFILE_ADMIN_UI } from "./features";
import type { ProfileSectionKey, SettingsTab } from "./session";

/** The Company profile's sections and the Settings pages, as their screens and the command palette list them. */
export interface SectionEntry<K extends string> { key: K; icon: LucideIcon }

const ALL_PROFILE_SECTIONS: ReadonlyArray<SectionEntry<ProfileSectionKey>> = [
  { key: "workshop", icon: Building2 },
  { key: "machines", icon: Cog },
  { key: "boards", icon: Layers },
  { key: "edgeBands", icon: RectangleHorizontal },
  { key: "hardware", icon: Wrench },
  { key: "construction", icon: Ruler },
  { key: "rules", icon: ScrollText },
  { key: "values", icon: Variable },
  { key: "machining", icon: Drill },
  { key: "pricing", icon: Coins },
  { key: "markets", icon: Globe },
];

/** Sections that only matter for pricing, hidden while pricing is out of the interface. */
const PRICING_SECTIONS: ReadonlySet<ProfileSectionKey> = new Set(["pricing", "markets"]);
/** Sections hidden while the workshop tries the app (see `PROFILE_ADMIN_UI`). */
const ADMIN_SECTIONS: ReadonlySet<ProfileSectionKey> = new Set(["workshop"]);
export const SHOWN_PROFILE_SECTIONS = ALL_PROFILE_SECTIONS.filter((s) => (PRICING_UI || !PRICING_SECTIONS.has(s.key))
  && (PROFILE_ADMIN_UI || !ADMIN_SECTIONS.has(s.key)) && (MACHINING_UI || s.key !== "machining"));
/** A section shown in the list: the first one in place of a hidden one, so nothing is out of sight. */
export const shownProfileSection = (key: ProfileSectionKey): ProfileSectionKey =>
  (SHOWN_PROFILE_SECTIONS.some((s) => s.key === key) ? key : SHOWN_PROFILE_SECTIONS[0]!.key);

/** The section a path of the profile belongs to. */
export function sectionOf(path: string): keyof Messages["profileEditor"]["section"] {
  const head = path.split(".")[0] ?? "";
  if (head === "pricing") return path.startsWith("pricing.markets") ? "markets" : "pricing";
  if (head === "nesting") return "pricing";
  if (head === "intakeRules" || head === "intakePacks") return "rules";
  if (head === "intakeTokens" || head === "intakeTokenGroups") return "values";
  if (head === "machines" || head === "boards" || head === "edgeBands" || head === "hardware" || head === "construction" || head === "machining") return head;
  return "workshop";
}

export const SETTINGS_PAGES: ReadonlyArray<SectionEntry<SettingsTab>> = [
  { key: "general", icon: SlidersHorizontal },
  { key: "workspace", icon: Layers2 },
  { key: "shares", icon: Network },
  { key: "models", icon: Bot },
  { key: "about", icon: Info },
];

/** A section or page as a command: "Company profile › Values". */
export interface SectionCommand {
  icon: LucideIcon;
  label: string;
  value: string;
  /** What the palette searches: the names, and what the page holds. */
  keywords: string[];
  target: { screen: "profile"; key: ProfileSectionKey } | { screen: "settings"; key: SettingsTab };
}

/** Every section of the Company profile, then every page of the Settings. */
export function sectionCommands(t: Messages): SectionCommand[] {
  const command = (icon: LucideIcon, screen: string, name: string, target: SectionCommand["target"], more: string[] = []): SectionCommand =>
    ({ icon, label: `${screen} › ${name}`, value: `${screen} ${name}`, keywords: [`${screen} ${name}`, ...more], target });
  return [
    ...SHOWN_PROFILE_SECTIONS.map(({ key, icon }) => command(icon, t.profile.title, t.profileEditor.section[key], { screen: "profile", key })),
    ...SETTINGS_PAGES.map(({ key, icon }) => command(icon, t.settings.title, t.settings.page[key], { screen: "settings", key },
      // The General page is also found by what it holds.
      key === "general" ? [t.settings.language, t.exports.csv.title, t.textures.browser.settingsTitle] : [])),
  ];
}
