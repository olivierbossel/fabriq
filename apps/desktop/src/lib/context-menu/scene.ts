import { Armchair, Aperture, BookmarkPlus, Brush, DoorOpen, Eye, EyeOff, Flower2, Frame, Images, Map as MapIcon, MoveUp, PencilRuler, Plus, RotateCcw, RotateCw, Square, Trash2 } from "lucide-react";
import type { Messages } from "../../i18n";
import type { PropKind } from "../scene/presets";
import { sub, type MenuEntry, type MenuItem, type MenuSpec } from "./types";

/** The right-click menus of Scene and Render (DESIGN.md: Right-click menus): a unit, an object, the empty room. Pure. */

export type SceneHit = { kind: "unit"; id: string } | { kind: "object"; id: string } | { kind: "empty" };

export interface SceneMenuContext {
  t: Messages;
  mode: "scene" | "render";
  /** A key's command as a line, by its id; null when it is not there now. */
  command: (id: string) => MenuItem | null;
  units: ReadonlyArray<{ id: string; name: string; visible: boolean; /** Null: it has none. */ fronts: "open" | "closed" | null }>;
  objects: ReadonlyArray<{ id: string; name: string; visible: boolean; kind: string }>;
  /** What can be added, in the order shown. */
  kinds: ReadonlyArray<{ kind: PropKind; name: string }>;
  views: ReadonlyArray<{ id: string; name: string }>;
  /** A render is under way: nothing moves. */
  busy: boolean;
  onFronts: (id: string, open: boolean) => void;
  onAdd: (kind: PropKind) => void;
  onShowUnit: (id: string) => void;
  onShowObject: (id: string) => void;
  onEdit: (id: string) => void;
  onSaveView: () => void;
}

export function sceneMenu(c: SceneMenuContext, hit: SceneHit): MenuSpec {
  const { t } = c;
  const m = t.cm.scene;
  const cmd = (id: string, more: Partial<MenuItem> = {}): MenuEntry => {
    const line = c.command(id);
    return line && { ...line, ...more };
  };
  const stop = c.busy && cmd("stop", { icon: Square });
  const name = c.mode === "scene" ? t.keys.steps.scene : t.keys.steps.render;
  // A render keeps the scene as it was when it started.
  if (c.busy) return { label: name, items: [stop] };
  if (hit.kind === "unit") {
    const unit = c.units.find((u) => u.id === hit.id);
    const shown = unit?.visible ?? false;
    return {
      label: unit?.name ?? t.cm.unit,
      items: [
        shown && unit?.fronts && { id: "fronts", label: unit.fronts === "open" ? m.closeFronts : m.openFronts, icon: DoorOpen, run: () => c.onFronts(hit.id, unit.fronts === "closed") },
        shown && cmd("meuble.turn", { icon: RotateCw }), shown && cmd("meuble.turnBack", { icon: RotateCcw }),
        shown && cmd("meuble.wall", { icon: MoveUp }), shown && cmd("meuble.focus", { icon: Frame }),
        "-",
        { id: "edit", label: m.edit, icon: PencilRuler, run: () => c.onEdit(hit.id) },
        cmd("meuble.toggle", shown ? { icon: EyeOff, label: m.hide } : { icon: Eye, label: m.show }),
      ],
    };
  }
  if (hit.kind === "object") {
    const object = c.objects.find((o) => o.id === hit.id);
    // A mirror hangs where its wall is.
    const turns = object?.kind !== "mirror";
    return {
      label: object?.name ?? t.objects.tab,
      items: [
        turns && cmd("object.turn", { icon: RotateCw }), turns && cmd("object.turnBack", { icon: RotateCcw }),
        "-",
        cmd("object.toggle", object?.visible === false ? { icon: Eye, label: m.show } : { icon: EyeOff, label: m.hide }),
        cmd("object.remove", { icon: Trash2 }),
      ],
    };
  }
  const hidden: MenuEntry[] = [
    ...c.units.filter((u) => !u.visible).map((u): MenuItem => ({ id: `show.${u.id}`, label: u.name, run: () => c.onShowUnit(u.id) })),
    "-",
    ...c.objects.filter((o) => !o.visible).map((o): MenuItem => ({ id: `show.${o.id}`, label: o.name, run: () => c.onShowObject(o.id) })),
  ];
  const save: MenuItem = { id: "view.save", label: t.views.save, icon: BookmarkPlus, run: c.onSaveView };
  if (c.mode === "scene") {
    return {
      label: name,
      items: [
        sub("add", t.objects.add, c.kinds.map((k) => ({ id: `add.${k.kind}`, label: k.name, run: () => c.onAdd(k.kind) })), { icon: Plus }),
        sub("show", m.showAgain, hidden, { icon: Eye }),
        cmd("decor", { icon: Flower2 }),
        "-",
        cmd("room.plan", { icon: MapIcon }), cmd("room.floor", { icon: Brush }), cmd("room.walls", { icon: Brush }),
        "-",
        save, cmd("step.render", { icon: Aperture }),
      ],
    };
  }
  return {
    label: name,
    items: [
      cmd("render", { icon: Aperture }), cmd("render.all", { icon: Images }),
      "-",
      save, sub("views", t.views.title, c.views.map((v) => cmd(`view.${v.id}`, { label: v.name }))),
      "-",
      cmd("decor", { icon: Flower2 }), cmd("step.scene", { icon: Armchair }),
    ],
  };
}
