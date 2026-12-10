import { isBuiltinTexture, isLibraryTextureId } from "@timbr/engine";
import { FLOORS, type FloorKind, type SceneSettings, type SurfaceTexture } from "@timbr/project-file";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "../../i18n";
import { FLOOR_SPECS, textureUrl } from "../../lib/scene/presets";
import { ariaKeys, type Keys } from "../../lib/shortcuts";
import { textureThumb, useTextureList } from "../../lib/textures/service";
import { NumberField, Segmented } from "../Field";
import { InfoTip } from "../InfoTip";
import { TipWithKeys } from "../shell/Keys";
import { TexturePickerDialog } from "../textures/TexturePicker";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Which room surface a picker edits. */
export type Surface = "floor" | "walls";

type Room = SceneSettings["room"];
const FLOOR_PREFIX = "floor:";

/** A texture's name: a built-in veneer, a library texture (or "missing"), else null. */
function useTextureName(id: string | undefined): { name: string | null; thumb: string | null; missing: boolean } {
  const { t } = useI18n();
  const list = useTextureList();
  if (!id) return { name: null, thumb: null, missing: false };
  if (isBuiltinTexture(id)) return { name: t.textures.finish[id], thumb: textureThumb(id), missing: false };
  const found = list?.find((s) => s.texture.id === id);
  if (found) return { name: found.texture.name, thumb: found.thumbnail, missing: false };
  return { name: t.textures.finish.missing, thumb: null, missing: list !== undefined || !isLibraryTextureId(id) };
}

/**
 * A room surface as a field (Render › Room): its thumbnail and name, opening its picker. The floor shows its texture or
 * its built-in floor; the walls their texture or "Painted" in the wall colour.
 */
export function SurfaceButton({ surface, room, keys, onOpen, disabled }: {
  surface: Surface;
  room: Room;
  keys: Keys;
  onOpen: () => void;
  disabled?: boolean | undefined;
}) {
  const { t, intl } = useI18n();
  const r = t.present.room;
  const tex = surface === "floor" ? room.floorTexture : room.wallTexture;
  const named = useTextureName(tex?.textureId);
  const builtin = surface === "floor" ? { name: r.floors[room.floor], thumb: textureUrl(FLOOR_SPECS[room.floor].set, "diff") } : { name: r.painted, thumb: null };
  const name = tex ? named.name! : builtin.name;
  const thumb = tex ? named.thumb : builtin.thumb;
  // A missing texture falls back to the built-in floor or the paint: say both.
  const fallback = tex && named.missing ? builtin.name : null;
  const extra = tex && !named.missing && (tex.rotation === 90 || tex.scale !== 1)
    ? [tex.rotation === 90 ? "90°" : null, tex.scale !== 1 ? `${new Intl.NumberFormat(intl, { maximumFractionDigits: 0 }).format(tex.scale * 100)} %` : null].filter(Boolean).join(" · ")
    : null;
  const label = surface === "floor" ? r.chooseFloor : r.chooseWalls;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={onOpen} disabled={disabled} aria-label={`${label}: ${name}`} aria-keyshortcuts={ariaKeys(keys)}
          className="flex h-9 w-full min-w-0 items-center gap-2.5 rounded-md border bg-card px-2.5 text-left transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60">
          <span className="block h-5 w-[30px] shrink-0 rounded-chip border border-chip-border bg-muted bg-cover bg-center" aria-hidden="true"
            style={thumb ? { backgroundImage: `url("${thumb}")` } : { backgroundColor: room.wallColor }} />
          <span className={cn("min-w-0 flex-1 truncate text-sm", fallback && "text-muted-foreground")}>{fallback ? `${name} · ${fallback}` : name}</span>
          {extra && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{extra}</span>}
        </button>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}

/**
 * The picker of a room surface: the texture dialog with the built-in floors first (floor) or "Painted" (walls), and the
 * texture's quarter turn and scale beside the preview. Applying sets the surface in the scene.
 */
export function SurfacePickerDialog({ surface, room, onClose, onChange }: {
  surface: Surface;
  room: Room;
  onClose: () => void;
  onChange: (patch: Partial<Room>) => void;
}) {
  const { t, intl } = useI18n();
  const r = t.present.room;
  const tex = surface === "floor" ? room.floorTexture : room.wallTexture;
  const [rotation, setRotation] = useState<0 | 90>(tex?.rotation ?? 0);
  const [scale, setScale] = useState(tex?.scale ?? 1);
  const floors = FLOORS.map((f: FloorKind) => ({ id: `${FLOOR_PREFIX}${f}`, name: r.floors[f], thumb: textureUrl(FLOOR_SPECS[f].set, "diff") }));
  const current = tex?.textureId ?? (surface === "floor" ? `${FLOOR_PREFIX}${room.floor}` : undefined);
  const textureOf = (id: string): SurfaceTexture => ({ textureId: id, rotation, scale });

  const pick = (id: string | undefined) => {
    if (surface === "floor") {
      if (!id) return;
      if (id.startsWith(FLOOR_PREFIX)) onChange({ floor: id.slice(FLOOR_PREFIX.length) as FloorKind, floorTexture: null });
      else onChange({ floorTexture: textureOf(id) });
    } else onChange({ wallTexture: id ? textureOf(id) : null });
  };
  const fmt = (v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 0, useGrouping: false }).format(v);

  return (
    <TexturePickerDialog title={surface === "floor" ? r.floor : r.walls} target={surface === "floor" ? r.floor : r.walls} current={current}
      boardColor={room.wallColor} onClose={onClose} onPick={pick}
      allowNone={surface === "walls"} noneLabel={surface === "walls" ? r.painted : undefined}
      extra={surface === "floor" ? { label: r.builtinFloors, options: floors } : undefined}
      aside={(
        <div className="grid gap-3">
          <div className="flex items-center gap-1">
            <span className="text-xs font-medium text-muted-foreground">{r.placement}</span>
            <InfoTip label={r.placement}>{r.placementHint}</InfoTip>
          </div>
          <Segmented label={r.turn} value={String(rotation) as "0" | "90"} onChange={(v) => setRotation(v === "90" ? 90 : 0)}
            options={[{ value: "0", label: "0°" }, { value: "90", label: "90°" }]} />
          <NumberField label={r.scale} unit="%" integer value={Math.round(scale * 100)} placeholder={fmt(100)}
            onChange={(v) => v !== undefined && v >= 10 && v <= 1000 && setScale(v / 100)} />
        </div>
      )} />
  );
}
