import { copyCabinet, copyNiche, isCabinetBoard, pasteCabinet, pasteNiche, unitSource, type Build, type Clip, type CompanyProfile, type Design, type PieceRef } from "@timbr/engine";
import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { useI18n } from "../../i18n";
import { clip } from "../../lib/context-menu/clip";
import { designMenu, type DesignHit } from "../../lib/context-menu/design";
import { hitInCabinet, hitOfPiece, hitOfSelection, hitOfSource } from "../../lib/context-menu/design-hit";
import type { MenuAsk, MenuSpec } from "../../lib/context-menu/types";
import { grainTarget } from "../../lib/editor/grain";
import { pieceTexture, takesTexture } from "../../lib/editor/piece-texture";
import { cabinetSelection, selectionMatcher, type Selection } from "../../lib/editor/selection";
import { isTyping } from "../../lib/shortcuts/registry";
import { useMenuArea, useMenuFallback } from "../context-menu/context";
import { useCommands } from "../context-menu/useCommands";
import type { MenuPiece } from "../Preview3D";
import { OPEN_HANDLES_EVENT } from "./HandleField";
import { selectionTitle } from "./SidePanel";

interface Options {
  design: Design;
  profile: CompanyProfile;
  build: Build;
  selection: Selection;
  trim: string | null;
  picked: PieceRef | null;
  whole: boolean;
  hasGlass: boolean;
  apply: (next: Design, select?: Selection) => void;
  /** Selects what was right-clicked, without changing the view. */
  select: (s: Selection, piece: PieceRef | null) => void;
  selectTrim: (id: string | null, piece?: PieceRef | null) => void;
  removeTrim: (id: string) => void;
  showCabinet: (id: string | null) => void;
  showPart: ((id: string) => void) | null;
  groupTexture: (pieces: readonly PieceRef[]) => void;
  openEdges: (pieces: readonly PieceRef[]) => void;
  openPanel: (id: string) => void;
}

/**
 * The right-click menus of the 2D and 3D views of Design, and ⌘C / ⌘V: what was clicked is selected, then offered its
 * actions (`lib/context-menu/design.ts`). Spread `area2d` and `area3d` on the views and give the 3D one `onMenuPiece`.
 */
export function useDesignMenu(given: Options) {
  const { t } = useI18n();
  const commands = useCommands();
  const latest = useRef(given);
  latest.current = given;
  const in3d = useRef<MenuPiece | null>(null);

  const menuOf = (hit: DesignHit): MenuSpec => {
    const o = latest.current;
    const { design, build, profile } = o;
    const piece = hit.kind === "niche" ? hit.board : hit.kind === "trim" || hit.kind === "piece" ? hit.piece : undefined;
    // Everything below acts on the selection, like the keys do.
    flushSync(() => {
      if (hit.kind === "cabinet") o.select(cabinetSelection(hit.cabinetId), null);
      else if (hit.kind === "niche") o.select({ kind: "compartment", ref: hit.opening.ref }, null);
      else if (hit.kind === "trim") o.selectTrim(hit.id, hit.piece ?? null);
      else if (hit.kind === "piece") o.select(hit.selection, hit.piece ?? null);
    });
    const matches = hit.kind === "trim" ? (s: string) => s === unitSource(hit.id) : hit.kind === "piece" && hit.selection.kind !== "cabinet" ? selectionMatcher(design, hit.selection) : null;
    const target = grainTarget(build, profile, piece ?? null, matches);
    const command = commands();
    return designMenu({
      t, design, profile, build, whole: o.whole, hasGlass: o.hasGlass, clip: clip.get(),
      command: (id) => {
        const c = command(id);
        // The back of a niche is picked only for its own actions: the niche stays what is selected.
        if (!c || hit.kind !== "niche" || !hit.board || !["turnGrain", "pieceTexture", "remove"].includes(id)) return c;
        return { ...c, run: () => {
          const sel: Selection = cabinetSelection(hit.opening.ref.cabinetId);
          flushSync(() => latest.current.select(sel, hit.board!));
          c.run?.();
        } };
      },
      titleOf: (s) => selectionTitle(t, design, s),
      target, texture: target && takesTexture(target.line, profile) ? pieceTexture(design, profile, target.line, target.pieces) : null,
      apply: (next, select) => latest.current.apply(next, select),
      selectTrim: (id) => latest.current.selectTrim(id),
      removeTrim: o.removeTrim, showCabinet: o.showCabinet, showPart: o.showPart, groupTexture: o.groupTexture, openEdges: o.openEdges, openPanel: o.openPanel,
      openHandles: () => window.dispatchEvent(new Event(OPEN_HANDLES_EVENT)),
      copied,
    }, hit);
  };

  const copied = (c: Clip, what: string) => {
    clip.set(c);
    toast(t.cm.copied(what));
  };

  const selected = (): DesignHit => {
    const { design, build, selection, trim, picked } = latest.current;
    return trim ? hitOfSource(design, build, unitSource(trim)) : hitOfSelection(design, build, selection, picked && isCabinetBoard(picked.source) ? picked : undefined);
  };

  const in2d = (a: MenuAsk): DesignHit => {
    if (a.keyboard) return selected();
    const { design, build } = latest.current;
    for (const el of document.elementsFromPoint(a.x, a.y)) {
      const on = el.closest("[data-source],[data-opening],[data-cabinet],[data-plan]");
      if (!on || !a.target.closest("[data-menu-area]")?.contains(on)) continue;
      const source = on.getAttribute("data-source");
      if (source) return hitOfSource(design, build, source);
      // From the side or above there is no niche to work out from the place clicked.
      const plan = on.getAttribute("data-plan");
      if (plan) return hitOfSource(design, build, plan);
      const box = on.getBoundingClientRect();
      const [u, v] = [(a.x - box.left) / box.width, (box.bottom - a.y) / box.height];
      const path = on.getAttribute("data-opening");
      if (path) {
        const hit = hitOfSource(design, build, path);
        return hit.kind === "niche" ? { ...hit, u: u * hit.opening.w, at: v * hit.opening.h } : hit;
      }
      const id = on.getAttribute("data-cabinet")!;
      const c = build.cabinets.find((x) => x.id === id);
      if (c) return hitInCabinet(build, id, u * c.width, v * c.height, (6 * c.height) / box.height);
    }
    return { kind: "empty" };
  };

  const area2d = useMenuArea((a) => menuOf(in2d(a)));
  const area3d = useMenuArea((a) => {
    const at = in3d.current;
    in3d.current = null;
    // The controls over the view have nothing to offer.
    if (!a.keyboard && a.target.tagName !== "CANVAS") return null;
    const { design, build } = latest.current;
    return menuOf(a.keyboard ? selected() : at ? (at.piece ? hitOfPiece(design, build, at.piece, at.at) : hitOfSource(design, build, at.source)) : { kind: "empty" });
  });
  useMenuFallback((a) => menuOf(a.keyboard ? selected() : { kind: "empty" }));

  // ⌘C and ⌘V are the system's Edit menu: the page hears of them as copy and paste events.
  const onClipboard = useRef<(e: ClipboardEvent) => void>(() => undefined);
  onClipboard.current = (e) => {
    const text = window.getSelection();
    if (isTyping(document.activeElement as HTMLElement | null) || (text && !text.isCollapsed) || document.querySelector("[role=dialog][data-state=open],[role=alertdialog][data-state=open]")) return;
    const { design, build, profile, selection, trim, apply } = latest.current;
    const held = clip.get();
    const ref = selection.ref;
    const inNiche = ref.nodeId !== undefined;
    if (e.type === "beforecopy" || e.type === "beforepaste") {
      // Tells WebKit that Copy and Paste are possible here, which it otherwise greys without selected text.
      if (e.type === "beforecopy" || held) e.preventDefault();
      return;
    }
    if (e.type === "copy") {
      if (trim) return;
      const nodeRef = { cabinetId: ref.cabinetId, columnId: ref.columnId, nodeId: ref.nodeId };
      const c = inNiche ? copyNiche(design, nodeRef as Required<typeof nodeRef>, profile) : copyCabinet(design, ref.cabinetId);
      if (!c) return;
      const what = inNiche ? t.ed.kinds.compartment : selectionTitle(t, design, cabinetSelection(ref.cabinetId));
      e.preventDefault();
      e.clipboardData?.setData("text/plain", what);
      copied(c, what);
      return;
    }
    if (!held) return;
    e.preventDefault();
    if (held.kind === "niche") {
      if (!inNiche) return void toast(t.keys.noNiche);
      const at = { cabinetId: ref.cabinetId, columnId: ref.columnId!, nodeId: ref.nodeId! };
      const next = pasteNiche(design, at, held, profile);
      if (next === design) toast(t.cm.noRoom);
      else apply(next, { kind: "compartment", ref: at });
      return;
    }
    const r = pasteCabinet(design, build.cabinets, profile, ref.cabinetId, held);
    if (r.refused) toast(t.cm.refused[r.refused]);
    else if (r.ref) apply(r.design, cabinetSelection(r.ref.cabinetId));
  };
  useEffect(() => {
    const on = (e: Event) => onClipboard.current(e as ClipboardEvent);
    const events = ["beforecopy", "beforepaste", "copy", "paste"];
    for (const k of events) document.addEventListener(k, on);
    return () => {
      for (const k of events) document.removeEventListener(k, on);
    };
  }, []);

  return { area2d, area3d: { ...area3d, onContextMenuCapture: () => void (in3d.current = null) }, onMenuPiece: (hit: MenuPiece) => void (in3d.current = hit) };
}
