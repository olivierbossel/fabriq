import type { LucideIcon } from "lucide-react";
import type { Keys } from "../shortcuts/registry";

/** One line of a right-click menu. With `children` it opens a submenu. */
export interface MenuItem {
  id: string;
  label: string;
  icon?: LucideIcon | undefined;
  /** The key that does the same, shown at the right. */
  keys?: Keys | undefined;
  run?: (() => unknown) | undefined;
  /** Why it is impossible now: the line is greyed and says it. */
  reason?: string | undefined;
  /** Greyed without a reason (nothing to undo). */
  disabled?: boolean | undefined;
  /** The choice in force among its neighbours. */
  checked?: boolean | undefined;
  children?: MenuEntry[] | undefined;
}

/** A line, a separator (`"-"`), or nothing (an action left out because it makes no sense here). */
export type MenuEntry = MenuItem | "-" | null | false | undefined;

export interface MenuSpec {
  /** What the menu is about ("Left side", "Niche"), its title and accessible name. */
  label: string;
  items: MenuEntry[];
}

/** Where a right click landed. `keyboard`: asked with ⇧F10 or the Menu key, for what is selected or focused. */
export interface MenuAsk {
  target: Element;
  x: number;
  y: number;
  keyboard: boolean;
}

/** The lines to draw: empty ones gone, no empty submenu, no separator at an end or next to another. */
export function tidy(entries: readonly MenuEntry[]): Array<MenuItem | "-"> {
  const out: Array<MenuItem | "-"> = [];
  for (const e of entries) {
    if (!e) continue;
    if (e === "-") {
      if (out.length && out[out.length - 1] !== "-") out.push(e);
      continue;
    }
    if (e.children) {
      const children = tidy(e.children);
      if (children.length || e.reason) out.push({ ...e, children });
    } else out.push(e);
  }
  if (out[out.length - 1] === "-") out.pop();
  return out;
}

/** A submenu's only useful when it has lines; the same entries grouped under one line. */
export const sub = (id: string, label: string, children: MenuEntry[], more: Partial<MenuItem> = {}): MenuItem => ({ id, label, children, ...more });
