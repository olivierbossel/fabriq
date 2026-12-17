import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuPortal, DropdownMenuSeparator, DropdownMenuShortcut,
  DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "../../i18n";
import { pressTracker } from "../../lib/context-menu/press";
import { fieldMenu, fieldOf, selectionMenu } from "../../lib/context-menu/text";
import { tidy, type MenuAsk, type MenuItem, type MenuSpec } from "../../lib/context-menu/types";
import { KEYMAP, keyText, useShortcuts } from "../../lib/shortcuts";
import { isMacPlatform } from "../../lib/shortcuts/store";
import { MenuContext, type MenuHostEntry, type MenuRegistry, type OpenMenu } from "./context";

/**
 * The app's right-click menus (DESIGN.md: Right-click menus). The system's own menu never shows; elements that have
 * something to offer say what with `useMenuArea`, and text fields get Cut, Copy and Paste.
 */
export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const latest = useRef(t);
  latest.current = t;
  const menus = useMemo<MenuRegistry>(() => {
    const areas: MenuRegistry["areas"] = new Map();
    const hosts: MenuRegistry["hosts"] = new Set();
    let n = 0;
    return {
      areas, hosts, fallbacks: [],
      open: (spec, at, target) => {
        // The innermost dialog or popover the target is in; the window's own host holds everything.
        let best: { host: MenuHostEntry; el: Element } | null = null;
        for (const host of hosts) {
          const el = host.element();
          if (el?.contains(target) && (!best || best.el.contains(el))) best = { host, el };
        }
        best?.host.show({ spec, x: at.x, y: at.y, n: ++n });
      },
    };
  }, []);

  const ask = useMemo(() => {
    const find = (a: MenuAsk): MenuSpec | null => {
      const field = fieldOf(a.target);
      if (field) return fieldMenu(field, latest.current);
      for (let el = a.target.closest("[data-menu-area]"); el; el = el.parentElement?.closest("[data-menu-area]") ?? null) {
        const spec = menus.areas.get(el.getAttribute("data-menu-area")!)?.()(a);
        if (spec && tidy(spec.items).length) return spec;
      }
      if (!a.keyboard) return selectionMenu(a.target, latest.current);
      // Nothing for the focused element: the selection of the step, unless a dialog covers it.
      const dialog = document.querySelector("[role=dialog][data-state=open],[role=alertdialog][data-state=open]");
      const last = menus.fallbacks[menus.fallbacks.length - 1];
      return dialog && !dialog.contains(a.target) ? null : last?.()(a) ?? null;
    };
    return (target: Element, at: { x: number; y: number } | null) => {
      const box = target.getBoundingClientRect();
      const whole = target === document.body || target === document.documentElement;
      const place = at ?? (whole ? { x: box.width / 2, y: window.innerHeight / 3 } : { x: box.left + Math.min(24, box.width / 2), y: Math.min(box.bottom, window.innerHeight - 8) });
      const spec = find({ target, ...place, keyboard: at === null });
      if (!spec) return false;
      menus.open(spec, place, target);
      return true;
    };
  }, [menus]);

  useEffect(() => {
    const press = pressTracker(isMacPlatform());
    const inMenu = (e: Event) => e.target instanceof Element && !!e.target.closest("[data-context-menu]");
    const onMenu = (e: MouseEvent) => {
      e.preventDefault();
      const target = e.target;
      if (!(target instanceof Element) || inMenu(e)) return;
      press.asked((at) => {
        // Windows sends one after ⇧F10 too, whose menu is open already.
        if (!at && document.querySelector("[data-context-menu][data-state=open]")) return;
        ask(at ? target : document.activeElement ?? target, at);
      });
    };
    const on = { capture: true, passive: true } as const;
    window.addEventListener("contextmenu", onMenu);
    window.addEventListener("pointerdown", press.down, on);
    window.addEventListener("pointermove", press.move, on);
    window.addEventListener("pointerup", press.up, on);
    window.addEventListener("pointercancel", press.cancel, on);
    return () => {
      window.removeEventListener("contextmenu", onMenu);
      window.removeEventListener("pointerdown", press.down, on);
      window.removeEventListener("pointermove", press.move, on);
      window.removeEventListener("pointerup", press.up, on);
      window.removeEventListener("pointercancel", press.cancel, on);
    };
  }, [ask]);

  return (
    <MenuContext.Provider value={menus}>
      <MenuKey open={() => ask(document.activeElement ?? document.body, null)} />
      {children}
      <ContextMenuHost root />
    </MenuContext.Provider>
  );
}

function MenuKey({ open }: { open: () => boolean }) {
  const { t } = useI18n();
  useShortcuts("global", [{ id: "contextMenu", keys: KEYMAP.global.contextMenu, label: t.cm.open, group: "general", inDialog: true, noPalette: true, run: open }]);
  return null;
}

/**
 * Draws the menus asked for in the dialog or popover it is put in (each has one), or in the window. Inside their own
 * React tree, a click in the menu does not count as a click outside them.
 */
export function ContextMenuHost({ root = false }: { root?: boolean }) {
  const menus = useContext(MenuContext);
  const mark = useRef<HTMLSpanElement>(null);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!menus) return;
    const host: MenuHostEntry = {
      element: () => (root ? document.documentElement : mark.current?.parentElement ?? null),
      show: (m) => {
        setMenu(m);
        setOpen(true);
      },
    };
    menus.hosts.add(host);
    return () => void menus.hosts.delete(host);
  }, [menus, root]);
  return (
    <>
      <span ref={mark} hidden />
      {menu && <Menu key={menu.n} menu={menu} open={open} onOpenChange={setOpen} />}
    </>
  );
}

function Menu({ menu, open, onOpenChange }: { menu: OpenMenu; open: boolean; onOpenChange: (open: boolean) => void }) {
  const before = useRef(document.activeElement);
  const entries = tidy(menu.spec.items);
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden="true" tabIndex={-1} className="pointer-events-none fixed size-0" style={{ left: menu.x, top: menu.y }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent data-context-menu align="start" sideOffset={2} aria-label={menu.spec.label} className="max-w-80 min-w-52"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          // Back to where the focus was, unless it is somewhere already: a field or dialog of the action, the next menu.
          const now = document.activeElement;
          if ((!now || now === document.body) && before.current instanceof HTMLElement) before.current.focus({ preventScroll: true });
        }}>
        <DropdownMenuLabel className="truncate py-1.5">{menu.spec.label}</DropdownMenuLabel>
        <Lines entries={entries} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Lines({ entries }: { entries: ReadonlyArray<MenuItem | "-"> }) {
  return entries.map((e, i) => {
    if (e === "-") return <DropdownMenuSeparator key={`-${i}`} />;
    const Icon = e.icon;
    const off = e.disabled || e.reason !== undefined;
    const body = (
      <>
        {Icon && <Icon />}
        <span className="grid min-w-0 flex-1">
          <span className="truncate">{e.label}</span>
          {e.reason && <span className="text-2xs text-muted-foreground">{e.reason}</span>}
        </span>
        {e.keys && keyText(e.keys) && <DropdownMenuShortcut className="pl-4">{keyText(e.keys)}</DropdownMenuShortcut>}
      </>
    );
    if (e.children && !off) {
      return (
        <DropdownMenuSub key={e.id}>
          <DropdownMenuSubTrigger>{body}</DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent data-context-menu aria-label={e.label} className="max-h-(--radix-dropdown-menu-content-available-height) max-w-80 min-w-44 overflow-y-auto">
              <Lines entries={e.children as Array<MenuItem | "-">} />
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
      );
    }
    if (e.checked !== undefined) return <DropdownMenuCheckboxItem key={e.id} checked={e.checked} disabled={off} onSelect={() => void e.run?.()}>{body}</DropdownMenuCheckboxItem>;
    return <DropdownMenuItem key={e.id} disabled={off} onSelect={() => void e.run?.()}>{body}</DropdownMenuItem>;
  });
}
