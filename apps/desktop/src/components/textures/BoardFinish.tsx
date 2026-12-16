import type { Finish } from "@timbr/engine";
import { useState } from "react";
import { useI18n } from "../../i18n";
import { withTexture } from "../../lib/textures/decor";
import { NumberField } from "../Field";
import { InfoTip } from "../InfoTip";
import { TextureButton, TexturePickerDialog } from "./TexturePicker";
import { TintField } from "./TintField";

/** Drops unset keys; no finish at all when nothing is left. */
export function cleanFinish(f: Finish): Finish | undefined {
  const out = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) as Finish;
  return Object.keys(out).length ? out : undefined;
}

/**
 * A profile board's finish (Profile › Boards): its texture (picker with Import…), roughness and tint. The board
 * colour stays for 2D, cut lists and as the fallback.
 */
export function BoardFinish({ boardName, boardColor, value, onChange, readOnly }: {
  boardName: string;
  boardColor: string | undefined;
  value: Finish | undefined;
  onChange: (f: Finish | undefined) => void;
  readOnly?: boolean;
}) {
  const { t } = useI18n();
  const x = t.textures;
  const [open, setOpen] = useState(false);
  const f = value ?? {};
  const set = (patch: Partial<Finish>) => onChange(cleanFinish({ ...f, ...patch }));
  return (
    <div className="grid gap-2.5">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">{x.finish.label}<InfoTip label={x.finish.label}>{x.finish.textureHint}</InfoTip></h3>
      <div className="grid gap-x-4 gap-y-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(10.5rem, 100%), 1fr))" }}>
        <div className="grid min-w-0 content-start gap-1.5 [grid-column:span_2]">
          <span className="text-xs font-medium text-muted-foreground">{x.finish.texture}</span>
          <TextureButton textureId={f.textureId} boardColor={boardColor} onOpen={() => setOpen(true)} disabled={readOnly} />
        </div>
        <NumberField label={x.field.roughness} decimals={2} value={f.roughness} placeholder="—"
          onChange={(v) => set({ roughness: v === undefined ? undefined : Math.min(1, Math.max(0, v)) })} />
        <TintField label={x.field.tint} hint={x.field.tintHint} value={f.tint} readOnly={readOnly} clearLabel={x.finish.reset} onChange={(v) => set({ tint: v })} />
      </div>
      {open && (
        <TexturePickerDialog title={boardName} boardColor={boardColor} target={boardName} current={f.textureId} onClose={() => setOpen(false)}
          onPick={(id) => onChange(withTexture(f, id))} />
      )}
    </div>
  );
}
