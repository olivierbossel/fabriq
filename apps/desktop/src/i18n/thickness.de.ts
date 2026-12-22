import type { thicknessEn } from "./thickness.en";

export const thicknessDe: typeof thicknessEn = {
  title: "Stärken",
  hint: "Die Stärke jeder Teileart. Eine andere Stärke als die der Platte nimmt dieselbe Platte in dieser Stärke und fügt die generische Platte hinzu, wenn das Profil keine hat.",
  kinds: { side: "Seiten", top: "Deckel", bottom: "Boden", upright: "Mittelwände", divider: "Trennwände", shelf: "Tablare", back: "Rückwand" },
  board: (mm) => `Der Platte · ${mm} mm`,
  workshop: (mm) => `Werkstatt · ${mm} mm`,
  mm: (mm) => `${mm} mm`,
  adds: (mm, panel) => `${mm} mm · fügt ${panel} hinzu`,
  cabinetHint: "Der Teile dieses Möbels, statt jener der Werkstatt.",
  history: (kind) => `Stärke · ${kind}`,
};
