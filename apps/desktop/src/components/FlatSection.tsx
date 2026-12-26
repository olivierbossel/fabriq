import type { Board, Build } from "@timbr/engine";
import { useMemo } from "react";
import { useI18n, type Messages } from "../i18n";
import type { SceneFitting } from "../lib/editor/scene-fittings";
import { firstFloorCabinet, sideSection, topPlan, type SectionPlace } from "../lib/section-geometry";
import type { FlatView } from "../lib/session";
import type { FlatFillOf } from "../lib/textures/flat";
import { SectionView } from "./SectionView";

type Shown = Pick<Build, "cabinets" | "layout">;

/** A cabinet as the lists number it: "2 · Sink unit". */
export function numberedCabinet(t: Messages, cabinets: Shown["cabinets"], id: string): string {
  const i = cabinets.findIndex((c) => c.id === id);
  return t.editor.cabinetOption(i + 1, cabinets[i]?.name || id);
}

/** What the drawing shows, for its caption; `front` for the front view. */
export function flatCaption(t: Messages, view: FlatView, build: Shown, cabinetId: string | null, front: string): string {
  if (view === "front") return front;
  return view === "top" ? t.views2d.plan : t.views2d.section(numberedCabinet(t, build.cabinets, cabinetId ?? firstFloorCabinet(build)));
}

/** The furniture from the side or from above, to look at (Build, drawing conversion). `cabinetId`: this cabinet; else the whole furniture, cut through its first floor cabinet. */
export function FlatSection({ build, view, cabinetId = null, cutId, place, boards, fittings, ...rest }: {
  build: Shown;
  view: Exclude<FlatView, "front">;
  cabinetId?: string | null;
  /** The cabinet the section of the whole furniture goes through. */
  cutId?: string | undefined;
  place?: SectionPlace;
  boards: readonly Board[];
  fittings?: readonly SceneFitting[] | undefined;
  highlight?: (source: string) => boolean;
  litCabinet?: string | null;
  onHoverSource?: ((source: string | null) => void) | undefined;
  onHoverCabinet?: ((cabinetId: string | null) => void) | undefined;
  onPick?: ((source: string) => void) | undefined;
  fillOf?: FlatFillOf | null;
}) {
  const { t } = useI18n();
  const cut = cabinetId ?? cutId ?? firstFloorCabinet(build);
  const { columnId, nodeId } = place ?? {};
  const geometry = useMemo(() => (view === "side"
    ? sideSection(build, cut, { place: { columnId, nodeId }, alone: cabinetId !== null, ...(fittings ? { fittings } : {}) })
    : topPlan(build, cabinetId === null ? {} : { cabinetId })), [build, view, cut, cabinetId, columnId, nodeId, fittings]);
  return geometry && <SectionView geometry={geometry} boards={boards} nameOf={(id) => numberedCabinet(t, build.cabinets, id)} {...rest} />;
}
