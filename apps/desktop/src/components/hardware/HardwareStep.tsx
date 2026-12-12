import { HARDWARE_ROLES, hardwareOf, lookup, refOfPath, roleDefault, type Build, type CompanyProfile, type Design, type HardwareLine, type HardwareRole } from "@timbr/engine";
import { ChevronRight, Minus, Pencil, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useI18n, type Messages } from "../../i18n";
import { COUNTED_ROLES, leavesAt, sourceMatches, withPieceCount, withRoleModel } from "../../lib/hardware-edit";
import { ariaKeys, KEYMAP, useShortcuts } from "../../lib/shortcuts";
import { FurnitureElevation } from "../FurnitureElevation";
import { TipWithKeys } from "../shell/Keys";
import { HardwarePicker, modelName } from "./HardwarePicker";

type GroupKey = HardwareRole | "handle" | "other";
const ORDER: readonly GroupKey[] = [...HARDWARE_ROLES, "handle", "other"];
/** Highest count a piece takes (the design's limits). */
const MAX: Partial<Record<HardwareRole, number>> = { hinge: 8, wideHinge: 8, glassHinge: 8, foot: 24, wallHanger: 8 };

interface Piece { cabinetId: string; source: string; quantity: number; rule?: number; hardwareId: string; label: string }
interface Group { key: GroupKey; quantity: number; ids: string[]; pieces: Piece[] }

const pickable = (k: GroupKey): k is HardwareRole => k !== "handle" && k !== "other";

/** The groups of the list: one per role, in the order of roles, with their pieces labelled by cabinet. */
function groupsOf(t: Messages, lines: HardwareLine[], design: Design, cabinets: Build["cabinets"]): Group[] {
  const byKey = new Map<GroupKey, Group>();
  const cabName = (id: string) => {
    const i = cabinets.findIndex((c) => c.id === id);
    return cabinets[i]?.name ?? `${t.editor.cabinet} ${i + 1}`;
  };
  for (const l of lines) {
    const key: GroupKey = l.role && (HARDWARE_ROLES as readonly string[]).includes(l.role) ? (l.role as HardwareRole) : l.kind === "handle" ? "handle" : "other";
    const g = byKey.get(key) ?? { key, quantity: 0, ids: [], pieces: [] };
    byKey.set(key, g);
    g.quantity += l.quantity;
    if (!g.ids.includes(l.hardwareId)) g.ids.push(l.hardwareId);
    const pieces: Array<{ source: string; quantity: number; rule?: number }> = l.pieces ?? l.sources.map((source) => ({ source, quantity: l.quantity / l.sources.length }));
    for (const p of pieces) {
      const known = g.pieces.find((x) => x.source === p.source);
      if (known) known.quantity += p.quantity;
      else g.pieces.push({ cabinetId: l.cabinetId, source: p.source, quantity: p.quantity, ...(p.rule !== undefined ? { rule: p.rule } : {}), hardwareId: l.hardwareId, label: "" });
    }
  }
  // Labels: the cabinet, then the kind of piece and its number in that cabinet.
  for (const g of byKey.values()) {
    const seen = new Map<string, number>();
    for (const p of g.pieces) {
      const cab = cabName(p.cabinetId);
      const ref = refOfPath(design, p.source);
      let kind: keyof Messages["hw"]["piece"] = "other";
      if (!ref || (ref.columnId === undefined)) kind = "cabinet";
      else if (/\/drawer\d+$/.test(p.source) || g.key === "slide") kind = "drawer";
      else if (g.key === "shelfPin") kind = "shelves";
      else if (ref.nodeId !== undefined) {
        const f = lookup(design, ref).hit?.node.front;
        kind = f?.kind === "lift_up" || f?.kind === "drop_down" ? "flap" : f ? "door" : "other";
      }
      const n = (seen.get(`${p.cabinetId}|${kind}`) ?? 0) + 1;
      seen.set(`${p.cabinetId}|${kind}`, n);
      p.label = kind === "cabinet" ? t.hw.piece.cabinet(cab) : t.hw.piece[kind](cab, n);
    }
  }
  return ORDER.filter((k) => byKey.has(k)).map((k) => byKey.get(k)!);
}

/** How the count of a role is worked out, for its tooltip. */
function ruleText(t: Messages, profile: CompanyProfile, key: GroupKey): string {
  const r = t.hw.rules;
  const fig = (v: number) => String(v);
  switch (key) {
    case "hinge": case "wideHinge": case "glassHinge": {
      const c = profile.construction;
      const rows = c.hingeTable.map((row) => r.row(row.count, fig(row.maxDoorHeight))).join(", ");
      const extra = c.hingeWidthExtra && c.hingeWidthExtra.add > 0 ? r.extra(c.hingeWidthExtra.add, fig(c.hingeWidthExtra.over)) : "";
      return r.hinge(rows, extra);
    }
    case "slide": return r.slide;
    case "shelfPin": return r.shelfPin;
    case "connector": return r.connector;
    case "foot": return r.foot(4);
    case "wallHanger": return r.wallHanger(2);
    default: return r.one;
  }
}

/** A row of the list: a group, or one of its pieces. */
type Row = { group: number; piece?: number };

/**
 * The Hardware step: the furniture's front view on the left, its fittings on the right grouped by role (hinges,
 * runners, lift systems, feet…). Each group shows its total and its model, chosen from the workshop's catalog and the
 * standard ranges; opened, its pieces with their counts, changed one at a time and back to the rule.
 */
export function HardwareStep({ build, design, profile, doorGap, onChange }: {
  build: Build;
  design: Design;
  profile: CompanyProfile;
  doorGap: number;
  onChange: (next: Design) => void;
}) {
  const { t } = useI18n();
  const h = t.hw;
  const k = KEYMAP.hardware;
  const groups = useMemo(() => groupsOf(t, build.hardware, design, build.cabinets), [t, build.hardware, design, build.cabinets]);
  const [open, setOpen] = useState<ReadonlySet<GroupKey>>(new Set());
  const [active, setActive] = useState<Row>({ group: 0 });
  const [picking, setPicking] = useState<HardwareRole | null>(null);
  const [hoveredRow, setHoveredRow] = useState<Row | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);

  const rows: Row[] = useMemo(() => groups.flatMap((g, gi) => [{ group: gi }, ...(open.has(g.key) ? g.pieces.map((_, pi) => ({ group: gi, piece: pi })) : [])]), [groups, open]);
  const at = Math.max(0, rows.findIndex((r) => r.group === active.group && r.piece === active.piece));
  const row = rows[at];
  const group = row ? groups[row.group] : undefined;
  const piece = row && group && row.piece !== undefined ? group.pieces[row.piece] : undefined;

  const listRef = useRef<HTMLDivElement>(null);
  // Opening the step puts the focus on the list, so its keys work at once (the step tabs keep the arrows for themselves).
  useEffect(() => listRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [at]);

  // Hovering a row lights up its pieces; hovering a front lights up the rows that hold it.
  const lit = hoveredRow ?? null;
  const litSources = lit ? (lit.piece !== undefined ? [groups[lit.group]?.pieces[lit.piece]?.source] : groups[lit.group]?.pieces.map((p) => p.source) ?? []).filter((s): s is string => !!s) : [];
  const highlight = (drawn: string) => litSources.some((s) => sourceMatches(s, drawn));
  const rowLit = (p: Piece) => hoveredSource !== null && (sourceMatches(p.source, hoveredSource) || hoveredSource === p.cabinetId);

  const toggle = (key: GroupKey, on?: boolean) => setOpen((s) => {
    const next = new Set(s);
    if (on ?? !next.has(key)) next.add(key);
    else next.delete(key);
    return next;
  });
  const perLeaf = (g: Group, p: Piece) => (COUNTED_ROLES.has(g.key as HardwareRole) && /hinge/i.test(g.key) ? p.quantity / leavesAt(design, p.source) : p.quantity);
  const setCount = (g: Group, p: Piece, count: number | undefined) => {
    if (!pickable(g.key)) return;
    const next = withPieceCount(design, g.key, p.source, count);
    if (next) onChange(next);
  };
  const step = (g: Group, p: Piece, by: number) => {
    if (!pickable(g.key) || !COUNTED_ROLES.has(g.key)) return false;
    const n = perLeaf(g, p) + by;
    if (n < 1 || n > (MAX[g.key] ?? 8)) return false;
    setCount(g, p, n);
    return true;
  };
  const pick = (role: HardwareRole, id: string | undefined, cabinetId: string | undefined) => onChange(withRoleModel(design, role, id, cabinetId));

  const move = (by: number) => {
    const next = rows[Math.min(rows.length - 1, Math.max(0, at + by))];
    if (next) setActive(next);
  };
  useShortcuts("step", picking ? null : [
    { id: "hardware.previous", keys: k.previous, label: h.keys.previous, group: "selection", run: () => move(-1) },
    { id: "hardware.next", keys: k.next, label: h.keys.next, group: "selection", run: () => move(1) },
    { id: "hardware.open", keys: k.open, label: h.keys.open, group: "view", when: () => !!group && row?.piece === undefined && !open.has(group.key), run: () => group && toggle(group.key, true) },
    { id: "hardware.close", keys: k.close, label: h.keys.close, group: "view", when: () => !!group && open.has(group.key), run: () => {
      if (!group) return;
      toggle(group.key, false);
      if (row) setActive({ group: row.group });
    } },
    { id: "hardware.pick", keys: k.pick, label: h.keys.pick, group: "edit", when: () => !!group && pickable(group.key), run: () => group && pickable(group.key) && setPicking(group.key) },
    { id: "hardware.more", keys: k.more, label: h.keys.more, group: "edit", when: () => !!piece && COUNTED_ROLES.has(group!.key as HardwareRole), run: () => (group && piece ? step(group, piece, 1) : false) },
    { id: "hardware.less", keys: k.less, label: h.keys.less, group: "edit", when: () => !!piece && COUNTED_ROLES.has(group!.key as HardwareRole), run: () => (group && piece ? step(group, piece, -1) : false) },
    { id: "hardware.reset", keys: k.reset, label: h.keys.reset, group: "edit", inFields: false, when: () => !!piece && piece.rule !== undefined && piece.rule !== piece.quantity, run: () => group && piece && setCount(group, piece, undefined) },
  ], t.keys.steps.hardware);

  const cabinetsOf = (g: Group) => [...new Set(g.pieces.map((p) => p.cabinetId))].map((id) => {
    const i = build.cabinets.findIndex((c) => c.id === id);
    return { id, name: build.cabinets[i]?.name ?? `${t.editor.cabinet} ${i + 1}` };
  });
  const currentOf = (role: HardwareRole) => design.defaults?.hardware?.[role] ?? roleDefault(profile.construction, role);
  const modelOf = (g: Group) => {
    if (g.ids.length > 1 && g.key !== "slide") return h.picker.several;
    if (g.key === "slide") {
      const names = [...new Set(g.ids.map((id) => modelName(t, profile, "slide", id) ?? hardwareOf(profile, id)?.name ?? id))];
      return names.length > 1 ? h.picker.several : names[0];
    }
    const id = g.ids[0];
    return (pickable(g.key) ? modelName(t, profile, g.key, id) : undefined) ?? hardwareOf(profile, id)?.name ?? id;
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(26rem,38rem)]">
      <div className="canvas-grid relative min-h-0 min-w-0">
        <div className="absolute inset-4">
          <FurnitureElevation cabinets={build.cabinets} doorGap={doorGap} boards={profile.boards} highlight={highlight} onHoverSource={setHoveredSource} />
        </div>
      </div>
      <section aria-label={h.list} className="flex min-h-0 flex-col border-l bg-card">
        <header className="flex items-baseline gap-2 border-b px-4 py-3">
          <h2 className="text-base font-semibold">{h.title}</h2>
          <span className="text-sm text-muted-foreground">{h.pieces(groups.reduce((n, g) => n + g.quantity, 0))}</span>
        </header>
        {groups.length === 0 ? (
          <div className="grid flex-1 place-content-center gap-1 p-8 text-center">
            <p className="text-base font-medium">{h.empty}</p>
            <p className="text-sm text-muted-foreground">{h.emptyHint}</p>
          </div>
        ) : (
          <div ref={listRef} role="list" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto py-1 outline-none" onMouseLeave={() => setHoveredRow(null)}>
            {groups.map((g, gi) => {
              const isOpen = open.has(g.key);
              const activeGroup = row?.group === gi && row.piece === undefined;
              const anyLit = g.pieces.some(rowLit);
              return (
                <div key={g.key} role="listitem">
                  <div data-active={activeGroup ? "" : undefined} onMouseEnter={() => setHoveredRow({ group: gi })} onClick={() => setActive({ group: gi })}
                    className={cn("group/row flex items-center gap-2 px-2 py-1.5", activeGroup && "bg-accent", anyLit && "bg-primary-soft")}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon-xs" aria-expanded={isOpen} aria-label={isOpen ? h.close : h.open}
                          aria-keyshortcuts={ariaKeys(isOpen ? k.close : k.open)} onClick={() => toggle(g.key)}>
                          <ChevronRight className={cn("transition-transform", isOpen && "rotate-90")} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent><TipWithKeys label={isOpen ? h.close : h.open} keys={isOpen ? k.close : k.open} /></TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="w-44 shrink-0 truncate text-sm font-medium">{h.roles[g.key]}</span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">{ruleText(t, profile, g.key)}</TooltipContent>
                    </Tooltip>
                    {pickable(g.key) ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button type="button" onClick={() => { setActive({ group: gi }); setPicking(g.key as HardwareRole); }}
                            aria-keyshortcuts={ariaKeys(k.pick)}
                            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border bg-background px-2 text-left text-sm transition-colors hover:border-input hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50">
                            <span className="min-w-0 flex-1 truncate">{modelOf(g) ?? h.picker.default}</span>
                            <Pencil aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent><TipWithKeys label={h.picker.change} keys={k.pick} /></TooltipContent>
                      </Tooltip>
                    ) : (
                      <span className="min-w-0 flex-1 truncate px-2 text-sm text-muted-foreground">{modelOf(g)}</span>
                    )}
                    <span className="w-16 shrink-0 text-right text-sm tabular-nums">{h.quantity(g.quantity)}</span>
                  </div>
                  {isOpen && (
                    <div role="list" aria-label={h.roles[g.key]}>
                      {g.pieces.map((p, pi) => {
                        const activePiece = row?.group === gi && row.piece === pi;
                        const counted = pickable(g.key) && COUNTED_ROLES.has(g.key);
                        const changed = p.rule !== undefined && p.rule !== p.quantity;
                        return (
                          <div key={p.source} role="listitem" data-active={activePiece ? "" : undefined}
                            onMouseEnter={() => setHoveredRow({ group: gi, piece: pi })} onClick={() => setActive({ group: gi, piece: pi })}
                            className={cn("flex h-9 items-center gap-2 pr-2 pl-10", activePiece && "bg-accent", rowLit(p) && "bg-primary-soft")}>
                            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{p.label}</span>
                            {changed && (
                              <Tooltip>
                                <TooltipTrigger asChild><Badge variant="outline" className="shrink-0 text-2xs">{h.rule(p.rule!)}</Badge></TooltipTrigger>
                                <TooltipContent>{h.ruleHint}</TooltipContent>
                              </Tooltip>
                            )}
                            {counted ? (
                              <span className="flex shrink-0 items-center gap-0.5">
                                <IconTip label={h.less} keys={k.less} disabled={perLeaf(g, p) <= 1} onClick={() => step(g, p, -1)}><Minus /></IconTip>
                                <span className="w-12 text-center text-sm tabular-nums">{p.quantity}</span>
                                <IconTip label={h.more} keys={k.more} disabled={perLeaf(g, p) >= (MAX[g.key as HardwareRole] ?? 8)} onClick={() => step(g, p, 1)}><Plus /></IconTip>
                                <IconTip label={h.reset} keys={k.reset} disabled={!changed} onClick={() => setCount(g, p, undefined)}><RotateCcw /></IconTip>
                              </span>
                            ) : (
                              <span className="w-16 shrink-0 text-right text-sm tabular-nums">{p.quantity}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      {picking && (
        <HardwarePicker role={picking} profile={profile} current={currentOf(picking) ?? groups.find((g) => g.key === picking)?.ids[0]}
          scopes={cabinetsOf(groups.find((g) => g.key === picking) ?? { key: picking, quantity: 0, ids: [], pieces: [] })}
          onPick={(id, cab) => pick(picking, id, cab)} onClose={() => setPicking(null)} />
      )}
    </div>
  );
}

function IconTip({ label, keys, disabled, onClick, children }: { label: string; keys: Parameters<typeof TipWithKeys>[0]["keys"]; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={label} aria-keyshortcuts={ariaKeys(keys)} disabled={disabled}
          onClick={(e) => { e.stopPropagation(); onClick(); }}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent><TipWithKeys label={label} keys={keys} /></TooltipContent>
    </Tooltip>
  );
}
