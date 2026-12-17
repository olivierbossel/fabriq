import type { CabinetSide } from "@timbr/engine";
import { Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useI18n } from "../../i18n";
import { addCabinet, addChoice, SIDES } from "../../lib/editor/add-cabinet";
import { cabinetSelection } from "../../lib/editor/selection";
import { cn } from "@/lib/utils";
import { useEditor } from "./context";

/** Distance from the cabinet's outline to the middle of a button, px. */
const OUT = 18;
const MENU_SIDE = { left: "left", right: "right", above: "top", below: "bottom" } as const;

/**
 * The four "+" buttons around the selected cabinet (DESIGN.md: Adding a cabinet), each with the kinds that can go on
 * that side; a side where nothing can go is greyed out and says why. `box` is the cabinet's outline in the drawing, px.
 */
export function AddCabinetButtons({ cabinetId, box, open, onOpen, at: placed = {}, hideRefused = false }: {
  cabinetId: string;
  box: { left: number; top: number; right: number; bottom: number };
  /** The side whose menu is open (also opened from the palette). */
  open: CabinetSide | null;
  onOpen: (side: CabinetSide | null) => void;
  /** Where some buttons go instead (past the dimensions of the whole drawing), px. */
  at?: Partial<Record<CabinetSide, [number, number]>>;
  /** Leaves out the sides where nothing can go (the whole drawing shows what is there). */
  hideRefused?: boolean;
}) {
  const { t } = useI18n();
  const api = useEditor();
  const [cx, cy] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
  const at: Record<CabinetSide, [number, number]> = {
    left: [box.left - OUT, cy], right: [box.right + OUT, cy], above: [cx, box.top - OUT], below: [cx, box.bottom + OUT], ...placed,
  };
  return (
    <>
      {SIDES.map((side) => {
        const { kinds, reason } = addChoice(t, api.design, api.build, api.profile, cabinetId, side);
        const label = t.cm.addOn[side];
        if (reason && hideRefused) return null;
        return (
          <DropdownMenu key={side} open={open === side && !reason} onOpenChange={(o) => onOpen(o && !reason ? side : null)}>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button type="button" size="icon-xs" variant="outline" aria-label={label} aria-disabled={reason ? true : undefined} aria-description={reason} data-add-side={side}
                    className={cn("absolute z-10 -translate-1/2 rounded-full bg-card shadow-float transition-colors", reason && "cursor-not-allowed opacity-45")}
                    style={{ left: at[side][0], top: at[side][1] }}
                    onClick={(e) => e.stopPropagation()}>
                    <Plus />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>{reason ? `${label} · ${reason}` : label}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent side={MENU_SIDE[side]} align="center" aria-label={label} onClick={(e) => e.stopPropagation()}>
              {kinds.map(({ kind, label: name }) => (
                <DropdownMenuItem key={kind} onSelect={() => {
                  const r = addCabinet(t, api.design, api.build, api.profile, cabinetId, side, kind, api.hasGlass);
                  if (r) api.apply(r.design, cabinetSelection(r.cabinetId));
                }}>{name}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
    </>
  );
}

/** The buttons around a cabinet of the whole unit's drawing, placed over its outline there (`[data-cabinet]`). */
export function WholeAddButtons({ cabinetId, watch }: { cabinetId: string; watch: readonly unknown[] }) {
  const api = useEditor();
  const floorCabinet = !(api.design.cabinets.find((c) => c.id === cabinetId)?.placement?.z ?? 0);
  const here = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ left: number; top: number; right: number; bottom: number; plusLeft: number; plusBelow: number } | null>(null);
  useLayoutEffect(() => {
    const frame = here.current?.parentElement;
    if (!frame) return;
    const measure = () => {
      const hit = frame.querySelector(`[data-cabinet="${CSS.escape(cabinetId)}"]`);
      if (!hit) return setBox(null);
      const [r, f] = [hit.getBoundingClientRect(), frame.getBoundingClientRect()];
      const svg = hit.closest("svg");
      const plus = (k: string) => Number(svg?.getAttribute(`data-plus-${k}`) ?? NaN) + (svg ? svg.getBoundingClientRect()[k === "left" ? "left" : "top"] - f[k === "left" ? "left" : "top"] : 0);
      setBox((b) => {
        const next = { left: r.left - f.left, top: r.top - f.top, right: r.right - f.left, bottom: r.bottom - f.top, plusLeft: plus("left"), plusBelow: plus("below") };
        return b && (["left", "top", "right", "bottom", "plusLeft", "plusBelow"] as const).every((k) => Math.abs(b[k] - next[k]) < 0.5) ? b : next;
      });
    };
    measure();
    // The drawing lays its cabinets out once it knows its own size, and again on each change.
    const ro = new ResizeObserver(measure);
    ro.observe(frame);
    const mo = new MutationObserver(measure);
    mo.observe(frame, { subtree: true, childList: true, attributes: true, attributeFilter: ["x", "y", "width", "height", "transform", "viewBox"] });
    frame.addEventListener("scroll", measure, true);
    return () => {
      ro.disconnect();
      mo.disconnect();
      frame.removeEventListener("scroll", measure, true);
    };
  }, [cabinetId, ...watch]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <span ref={here} hidden />
      {box && (
        // Past the dimensions: below a cabinet on the floor, and left of the first one.
        <AddCabinetButtons cabinetId={cabinetId} box={box} open={api.addSide} onOpen={api.setAddSide} hideRefused
          at={{
            ...(floorCabinet ? { below: [(box.left + box.right) / 2, box.plusBelow] as [number, number] } : {}),
            ...(box.left - OUT - 14 < box.plusLeft + 34 ? { left: [Math.min(box.left - OUT, box.plusLeft), (box.top + box.bottom) / 2] as [number, number] } : {}),
          }} />
      )}
    </>
  );
}
