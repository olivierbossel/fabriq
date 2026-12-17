import type { RoomPlan } from "@timbr/project-file";
import { CornerDownRight, CopyPlus, FlipHorizontal2, Plus, RotateCw, Trash2, Undo2, Redo2 } from "lucide-react";
import type { Messages } from "../../i18n";
import { addInner, addObstacle, addOpening, duplicatePiece, turnPiece, type Piece } from "../scene/plan-pieces";
import { addSpot, type PlanUnit } from "../scene/plan-scene";
import { changePiece, splitWall, wallLine, type Pt } from "../scene/room-plan";
import { KEYMAP } from "../shortcuts";
import { sub, type MenuEntry, type MenuItem, type MenuSpec } from "./types";

/** The right-click menus of the room plan (DESIGN.md: Right-click menus): what is added goes where one clicked. Pure. */

export interface PlanMenuContext {
  t: Messages;
  plan: RoomPlan;
  /** Units without a place on the plan. */
  unplaced: readonly PlanUnit[];
  name: (p: Piece) => string;
  canUndo: boolean;
  canRedo: boolean;
  /** The changed plan, and the piece to choose. */
  onChange: (made: { plan: RoomPlan; id: string | null }) => void;
  onUndo: () => void;
  onRedo: () => void;
  onRemove: (id: string) => void;
}

export function planMenu(c: PlanMenuContext, piece: Piece | null, at: Pt | null): MenuSpec {
  const { t, plan } = c;
  const r = t.roomPlan;
  const m = t.cm.plan;
  const keys = KEYMAP.roomPlan;
  const wall = piece && (piece.kind === "wall" || piece.kind === "inner") ? piece : null;
  const made = (id: string, label: string, make: () => { plan: RoomPlan; id: string }): MenuItem => ({ id, label, run: () => c.onChange(make()) });
  const openings = (["window", "door", "opening"] as const).map((k) => made(`add.${k}`, r.kinds[k], () => addOpening(plan, k, wall?.id ?? null, at)));
  // What stands against a wall goes against the one clicked, if it is one of the room's.
  const on = wall?.kind === "wall" ? wall.id : null;
  const built = (kinds: ReadonlyArray<"pillar" | "beam" | "radiator" | "chimney" | "slope">) => kinds.map((k) => made(`add.${k}`, r.kinds[k], () => addObstacle(plan, k, on, at)));
  const inner = made("add.inner", r.kinds.inner, () => addInner(plan, on, at));

  if (!piece) {
    return {
      label: r.title,
      items: [
        sub("add", r.add, [
          ...openings, "-", inner, ...built(["pillar", "beam", "radiator", "chimney", "slope"]), "-",
          ...(c.unplaced.length ? c.unplaced.map((u) => made(`add.${u.id}`, u.name, () => addSpot(plan, u, at))) : [made("add.spot", r.kinds.spot, () => addSpot(plan, null, at))]),
        ], { icon: Plus }),
        "-",
        { id: "undo", label: r.undo, icon: Undo2, keys: keys.undo, disabled: !c.canUndo, run: c.onUndo },
        { id: "redo", label: r.redo, icon: Redo2, keys: keys.redo, disabled: !c.canRedo, run: c.onRedo },
      ],
    };
  }

  const opening = plan.openings.find((o) => o.id === piece.id);
  const turns = piece.kind === "spot" || piece.kind === "pillar" || piece.kind === "beam" || piece.kind === "radiator" || piece.kind === "chimney";
  const unit = plan.spots.find((s) => s.id === piece.id)?.meuble;
  const single = piece.kind === "wall" || piece.kind === "slope" || !!unit;
  const copy = single ? null : duplicatePiece(plan, piece.id);
  const w = wallLine(plan, piece.id);
  const items: MenuEntry[] = [
    wall && sub("add", r.add, [...openings, ...(on ? ["-" as const, ...built(["radiator", "chimney", "slope"]), inner] : [])], { icon: Plus }),
    on !== null && w && {
      id: "corner", label: m.corner, icon: CornerDownRight, run: () => {
        const s = splitWall(plan, on, at ? (at[0] - w.a[0]) * w.dir[0] + (at[1] - w.a[1]) * w.dir[1] : undefined);
        if (s) c.onChange(s);
      },
    },
    turns && { id: "turn", label: r.turn, icon: RotateCw, keys: keys.turn, run: () => c.onChange({ plan: turnPiece(plan, piece.id), id: piece.id }) },
    piece.kind === "door" && { id: "hinge", label: m.hinge, icon: FlipHorizontal2, keys: keys.turn, run: () => c.onChange({ plan: turnPiece(plan, piece.id), id: piece.id }) },
    piece.kind === "door" && opening && { id: "swing", label: opening.swing === "in" ? m.outwards : m.inwards, run: () => c.onChange({ plan: changePiece(plan, piece.id, { swing: opening.swing === "in" ? "out" : "in" }), id: piece.id }) },
    !single && { id: "duplicate", label: m.duplicate, icon: CopyPlus, ...(copy ? { run: () => c.onChange(copy) } : { reason: t.cm.noRoom }) },
    "-",
    { id: "remove", label: r.remove, icon: Trash2, keys: keys.remove, ...(piece.kind === "wall" && plan.walls.length <= 3 ? { reason: m.threeWalls } : { run: () => c.onRemove(piece.id) }) },
  ];
  return { label: c.name(piece), items };
}
