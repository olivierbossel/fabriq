import { createContext, useContext, useEffect, useId, useRef } from "react";
import type { MenuAsk, MenuSpec } from "../../lib/context-menu/types";

export type MenuBuilder = (ask: MenuAsk) => MenuSpec | null;
export interface OpenMenu { spec: MenuSpec; x: number; y: number; n: number }

/** Where a menu can be drawn: the window, and each dialog or popover (a menu outside an open one would close it). */
export interface MenuHostEntry {
  element: () => Element | null;
  show: (menu: OpenMenu) => void;
}

export interface MenuRegistry {
  areas: Map<string, () => MenuBuilder>;
  fallbacks: Array<() => MenuBuilder>;
  hosts: Set<MenuHostEntry>;
  /** Opens a menu at a point of the window, for what `target` is in. */
  open: (spec: MenuSpec, at: { x: number; y: number }, target: Element) => void;
}

export const MenuContext = createContext<MenuRegistry | null>(null);

/**
 * Gives an element a right-click menu: spread what it returns on the element. `build` is asked at each right click in
 * it (the nearest element with a menu answers first) and returns null when there is nothing to offer there.
 */
export function useMenuArea(build: MenuBuilder): { "data-menu-area": string } {
  const menus = useContext(MenuContext);
  const id = useId();
  const latest = useRef(build);
  latest.current = build;
  useEffect(() => {
    menus?.areas.set(id, () => latest.current);
    return () => void menus?.areas.delete(id);
  }, [menus, id]);
  return { "data-menu-area": id };
}

/** The menu ⇧F10 opens when the focused element has none: the selection of the step shown. */
export function useMenuFallback(build: MenuBuilder | null) {
  const menus = useContext(MenuContext);
  const latest = useRef(build);
  latest.current = build;
  const on = build !== null;
  useEffect(() => {
    if (!menus || !on) return;
    const get = () => latest.current ?? (() => null);
    menus.fallbacks.push(get);
    return () => void menus.fallbacks.splice(menus.fallbacks.indexOf(get), 1);
  }, [menus, on]);
}
