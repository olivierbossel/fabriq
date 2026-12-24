import { unitSource, type Compartment, type Design, type Element, type Front, type ProjectDesignInput, THICKNESS_KINDS } from "@timbr/engine";
import type { SceneSettings } from "@timbr/project-file";
import type { Messages } from "../i18n";
import { sectionOf } from "./sections";
import { changedValues, same, type Change, type Entry } from "./step-history";

/**
 * The name of a change, from the values it left behind and those it brought ("Shelf moved", "Cabinet 2 · Width: 900 mm"),
 * and the element concerned, to light it in the views.
 */
export interface ChangeLabel {
  text: string;
  target: ChangeTarget | null;
}

export type ChangeTarget =
  /** Of a unit: a cabinet, or the source of one of its pieces (a front: what its sources start with). */
  | { kind: "piece"; unit: string; cabinet?: string; source?: string }
  | { kind: "unit"; unit: string }
  | { kind: "object"; object: string };

export interface LabelContext {
  t: Messages;
  intl: string;
  /** The name of a unit as it is now. */
  unitName: (id: string) => string;
}

type Unit = ProjectDesignInput["meubles"][number];
type Cabinet = Design["cabinets"][number];
type Trim = NonNullable<Design["trims"]>[number];
type Items<T> = readonly T[] | undefined;

const figure = (intl: string, v: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(v);
const byId = <T extends { id: string }>(list: Items<T>) => new Map((list ?? []).map((x) => [x.id, x]));
const added = <T extends { id: string }>(a: Items<T>, b: Items<T>) => {
  const known = byId(a);
  return (b ?? []).filter((x) => !known.has(x.id));
};
/** The keys whose value differs. */
const differing = (a: object, b: object) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));

/* The furniture ----------------------------------------------------------------------------------- */

export function designLabel(c: LabelContext, before: ProjectDesignInput, after: ProjectDesignInput): ChangeLabel {
  const { history: h } = c.t;
  const more = added(before.meubles, after.meubles)[0];
  if (more) return { text: h.added(more.name), target: { kind: "unit", unit: more.id } };
  const less = added(after.meubles, before.meubles)[0];
  if (less) return { text: h.removed(less.name), target: null };
  const old = byId(before.meubles);
  const unit = after.meubles.find((m) => !same(old.get(m.id), m));
  if (!unit) return { text: h.changed(same(before.cutting, after.cutting) ? h.things.furniture : c.t.cutting.title), target: null };
  const was = old.get(unit.id)!;
  const keys = differing(was, unit);
  if (keys.length === 1 && keys[0] === "name") return { text: h.renamed(unit.name), target: { kind: "unit", unit: unit.id } };
  return unitLabel(c, was, unit);
}

function unitLabel(c: LabelContext, was: Unit, unit: Unit): ChangeLabel {
  const { t } = c;
  const h = t.history;
  const a = was.cabinets as Cabinet[];
  const b = unit.cabinets as Cabinet[];
  const piece = (text: string, at?: { cabinet?: string; source?: string }): ChangeLabel => ({ text, target: at ? { kind: "piece", unit: unit.id, ...at } : { kind: "unit", unit: unit.id } });
  const name = (list: readonly Cabinet[], x: Cabinet) => x.name || `${t.ed.kinds.cabinet} ${list.findIndex((y) => y.id === x.id) + 1}`;
  const more = added(a, b)[0];
  if (more) return piece(h.added(name(b, more)), { cabinet: more.id });
  const less = added(b, a)[0];
  if (less) return piece(h.removed(name(a, less)));

  const old = byId(a);
  const touched = b.filter((x) => !same(old.get(x.id), x));
  // Wall units follow their base unit, and others make room: the one changed in itself is the one meant.
  const own = touched.find((x) => differing(old.get(x.id)!, x).some((k) => k !== "placement"));
  const trims = (was.trims ?? []) as Trim[];
  const trimsNow = (unit.trims ?? []) as Trim[];
  if (!own) {
    const trimName = (x: Trim) => t.ed.unit[x.kind];
    const plus = added(trims, trimsNow)[0];
    if (plus) return piece(h.added(trimName(plus)), { source: unitSource(plus.id) });
    const minus = added(trimsNow, trims)[0];
    if (minus) return piece(h.removed(trimName(minus)));
    const known = byId(trims);
    const trim = trimsNow.find((x) => !same(known.get(x.id), x));
    if (trim) {
      const keys = differing(known.get(trim.id)!, trim);
      const what = keys.includes("turned") ? `${trimName(trim)} · ${h.things.grain}` : keys.includes("edges") ? `${trimName(trim)} · ${t.edging.piece.button}` : keys.includes("depth") ? `${trimName(trim)} · ${t.ed.unit.depth.label}` : keys.includes("material") ? `${trimName(trim)} · ${t.ed.piece.panelName}` : keys.includes("finish") ? `${trimName(trim)} · ${h.things.colours}` : trimName(trim);
      return piece(h.changed(what), { source: unitSource(trim.id) });
    }
    if (touched[0]) return piece(h.moved(name(b, touched[0])), { cabinet: touched[0].id });
    if (a.some((x, i) => x.id !== b[i]?.id)) return piece(h.moved(h.things.cabinets));
    const def = differing(was.defaults ?? {}, unit.defaults ?? {});
    return piece(h.changed(def.includes("materials") ? h.things.colours : def.includes("handle") ? h.things.handles : def.includes("hardware") ? h.things.hardware : h.things.furniture));
  }

  const prev = old.get(own.id)!;
  const keys = differing(prev, own);
  const label = name(b, own);
  const of = (what: string) => `${label} · ${what}`;
  const at = { cabinet: own.id };
  for (const k of ["width", "height", "depth"] as const) {
    if (keys.includes(k)) return piece(h.value(of(t.ed.fields[k]), `${figure(c.intl, own[k])} mm`), at);
  }
  if (keys.includes("thicknesses")) {
    const kind = THICKNESS_KINDS.find((k) => prev.thicknesses?.[k] !== own.thicknesses?.[k]) ?? "side";
    return piece(h.changed(of(t.thickness.history(t.thickness.kinds[kind]))), at);
  }
  if (keys.includes("columns")) {
    const inside = columnsLabel(c, prev, own);
    return piece(inside.text, inside.source ? { cabinet: own.id, source: inside.source } : at);
  }
  if (keys.includes("name")) return piece(h.renamed(label), at);
  if (keys.includes("depthPosition")) return piece(h.changed(of(t.ed.dims.depthPosition)), at);
  if (keys.includes("edges")) return piece(h.changed(of(t.edging.piece.button)), at);
  if (keys.includes("removed")) return piece((own.removed?.length ?? 0) > (prev.removed?.length ?? 0) ? h.removed(of(h.things.board)) : h.added(of(h.things.board)), at);
  if (keys.includes("turned")) return piece(h.changed(of(h.things.grain)), at);
  if (keys.includes("finishes")) return piece(h.changed(of(h.things.texture)), at);
  if (keys.includes("materials")) return piece(h.changed(of(h.things.colours)), at);
  if (keys.includes("handle")) return piece(h.changed(of(h.things.handles)), at);
  if (keys.some((k) => k === "hardware" || k === "feet" || k === "hangers")) return piece(h.changed(of(h.things.hardware)), at);
  if (keys.includes("base")) {
    // The plinth front's panel is a piece of the unit.
    const { material: a, ...was } = prev.base ?? { kind: "plinth" };
    const { material: b, ...now } = own.base ?? { kind: "plinth" };
    if (!same(a, b) && same(was, now)) return piece(h.changed(`${t.ed.unit.plinth} · ${t.ed.piece.panelName}`), { source: unitSource(`plinth-${own.id}`) });
    // So is its place in depth.
    const { align: c1, setback: s1, ...rest } = was;
    const { align: c2, setback: s2, ...restNow } = now;
    if (same(rest, restNow) && !(same(c1, c2) && same(s1, s2))) return piece(h.changed(`${t.ed.unit.plinth} · ${t.ed.unit.depth.label}`), { source: unitSource(`plinth-${own.id}`) });
    return piece(h.changed(of(h.things.base)), at);
  }
  if (keys.some((k) => k === "corners" || k === "planCorners" || k === "sideCorners")) return piece(h.changed(of(t.corners.title)), at);
  if (keys.includes("top")) return piece(h.changed(of(h.things.top)), at);
  if (keys.includes("back")) return piece(h.changed(of(h.things.back)), at);
  return piece(h.changed(keys.includes("doubleSided") ? of(h.things.options) : label), at);
}

interface Inside {
  text: string;
  source?: string;
}

const kindOf = (t: Messages, e: Element) => (e.type === "shelf" && e.glass ? t.ed.kinds.glassShelf : t.ed.kinds[e.type]);
const frontOf = (t: Messages, f: Front) => (f.kind === "panel" ? t.history.things.panel : f.kind === "lift_up" || f.kind === "drop_down" ? t.history.things.flap : t.history.things.door);
/** What the sources of a front start with (`…/door` also names the leaves `doorL` and `doorR`). */
const frontSource = (path: string, f: Front) => `${path}/${f.kind === "panel" ? "panel" : f.kind === "lift_up" || f.kind === "drop_down" ? "flap" : "door"}`;

interface Found<T> {
  path: string;
  value: T;
}

/** Everything inside a cabinet, by path. */
function contentOf(cab: Cabinet) {
  const elements = new Map<string, Found<Element>>();
  const fronts = new Map<string, Found<Front>>();
  const nodes = new Map<string, { node: Compartment; along: "height" | "width" | null }>();
  for (const col of cab.columns) {
    const visit = (n: Compartment, along: "height" | "width" | null) => {
      const path = `${cab.id}/${col.id}/${n.id}`;
      nodes.set(path, { node: n, along });
      for (const e of n.elements ?? []) elements.set(`${path}/${e.id}`, { path: `${path}/${e.id}`, value: e });
      if (n.front) fronts.set(path, { path, value: n.front });
      for (const k of n.split?.children ?? []) visit(k, n.split!.along);
    };
    visit(col.root, null);
  }
  return { elements, fronts, nodes };
}

const missing = <T>(from: Map<string, T>, to: Map<string, T>) => [...to].filter(([k]) => !from.has(k)).map(([, v]) => v);

function columnsLabel(c: LabelContext, before: Cabinet, after: Cabinet): Inside {
  const { t } = c;
  const h = t.history;
  if (before.columns.length !== after.columns.length) {
    const [more, less] = [added(before.columns, after.columns)[0], added(after.columns, before.columns)[0]];
    if (after.columns.length > before.columns.length) return { text: h.added(more ? t.ed.kinds.column(after.columns.findIndex((x) => x.id === more.id) + 1) : h.things.column) };
    return { text: h.removed(less ? t.ed.kinds.column(before.columns.findIndex((x) => x.id === less.id) + 1) : h.things.column) };
  }
  const a = contentOf(before);
  const b = contentOf(after);

  // An element more or less of a kind; one that only changed niche is moved.
  const plus = missing(a.elements, b.elements);
  const minus = missing(b.elements, a.elements);
  const count = (list: Found<Element>[], type: Element["type"]) => list.filter((e) => e.value.type === type).length;
  const more = plus.find((e) => count(plus, e.value.type) > count(minus, e.value.type));
  if (more) return { text: h.added(kindOf(t, more.value)), source: more.path };
  const less = minus.find((e) => count(minus, e.value.type) > count(plus, e.value.type));
  if (less) return { text: h.removed(kindOf(t, less.value)) };

  const frontPlus = missing(a.fronts, b.fronts)[0];
  const frontMinus = missing(b.fronts, a.fronts)[0];
  if (frontPlus && b.fronts.size > a.fronts.size) return { text: h.added(frontOf(t, frontPlus.value)), source: frontSource(frontPlus.path, frontPlus.value) };
  if (frontMinus && b.fronts.size < a.fronts.size) return { text: h.removed(frontOf(t, frontMinus.value)) };
  if (frontPlus) return { text: h.changed(frontOf(t, frontPlus.value)), source: frontSource(frontPlus.path, frontPlus.value) };

  const board = (along: "height" | "width" | null) => (along === "width" ? t.ed.kinds.boardWidth : t.ed.kinds.boardHeight);
  if (b.nodes.size !== a.nodes.size) {
    const grown = b.nodes.size > a.nodes.size;
    const n = grown ? missing(a.nodes, b.nodes).find((x) => x.along) : missing(b.nodes, a.nodes).find((x) => x.along);
    return { text: (grown ? h.added : h.removed)(board(n?.along ?? null)) };
  }

  const moved = plus.find((e) => minus.some((x) => x.value.type === e.value.type));
  if (moved) return { text: h.moved(kindOf(t, moved.value)), source: moved.path };
  for (const [path, e] of b.elements) {
    const was = a.elements.get(path)!;
    const keys = differing(was.value, e.value);
    if (!keys.length) continue;
    const what = kindOf(t, e.value);
    if (keys.every((k) => k === "at" || k === "u" || k === "v")) return { text: h.moved(what), source: path };
    if (e.value.type === "drawers" && keys.includes("count")) return { text: h.value(what, figure(c.intl, e.value.count ?? 1)), source: path };
    return { text: h.changed(keys.some((k) => k === "material" || k === "boxMaterial") ? `${what} · ${h.things.colours}` : what), source: path };
  }
  for (const [path, f] of b.fronts) {
    const keys = differing(a.fronts.get(path)!.value, f.value);
    if (!keys.length) continue;
    const what = frontOf(t, f.value);
    const detail = keys.includes("handle") ? h.things.handles : keys.includes("material") ? h.things.colours : keys.includes("hinges") || keys.includes("mechanism") ? h.things.hardware : null;
    return { text: h.changed(detail ? `${what} · ${detail}` : what), source: frontSource(path, f.value) };
  }
  for (const [path, { node, along }] of b.nodes) {
    const was = a.nodes.get(path)?.node;
    if (!was) continue;
    const keys = differing(was, node);
    if (keys.includes("size")) return { text: h.moved(board(along)) };
    if (keys.includes("materials")) return { text: h.changed(h.things.colours) };
    if (keys.includes("handle")) return { text: h.changed(h.things.handles) };
  }
  for (const [i, col] of after.columns.entries()) {
    const keys = differing(before.columns[i]!, col);
    if (!keys.length) continue;
    const what = t.ed.kinds.column(i + 1);
    for (const k of ["height", "depth"] as const) {
      if (keys.includes(k)) return { text: col[k] === undefined ? h.changed(`${what} · ${t.ed.fields[k]}`) : h.value(`${what} · ${t.ed.fields[k]}`, `${figure(c.intl, col[k])} mm`) };
    }
    if (keys.includes("width")) return { text: h.changed(h.things.columnWidths) };
    if (keys.includes("materials")) return { text: h.changed(`${what} · ${h.things.colours}`) };
    if (keys.includes("handle")) return { text: h.changed(`${what} · ${h.things.handles}`) };
  }
  return { text: h.changed(t.ed.kinds.cabinet) };
}

/* The scene --------------------------------------------------------------------------------------- */

type Objects = SceneSettings["objects"];

function sceneLabel(c: LabelContext, e: Entry): ChangeLabel {
  const { t } = c;
  const h = t.history;
  const p = t.present;
  const at = (path: string) => e.changes.find((x) => x.path.join("/") === path);
  const plain = (text: string): ChangeLabel => ({ text, target: null });
  const to = <T,>(path: string) => at(path)?.after as T;
  const toggled = (what: string, on: boolean) => plain((on ? h.shown : h.hidden)(what));

  if (at("objects")) return objectsLabel(c, at("objects")!.before as Objects, at("objects")!.after as Objects);
  if (at("room/plan")) return plain(h.changed(h.things.plan));
  if (at("room/preset")) return plain(h.value(p.room.preset, p.room.presets[to<SceneSettings["room"]["preset"]>("room/preset")]));
  const placed = e.changes.filter((x) => x.path[0] === "placements");
  if (placed.length) {
    const unit = placed[0]!.path[1]!;
    const name = c.unitName(unit);
    const target: ChangeTarget = { kind: "unit", unit };
    const keys = placed.map((x) => x.path[2]);
    const visible = placed.find((x) => x.path[2] === "visible");
    if (visible) return { text: (visible.after ? h.shown : h.hidden)(name), target };
    if (keys.some((k) => k === "doorsOpen" || k === "openFronts")) return { text: h.changed(`${name} · ${p.room.fronts}`), target };
    if (keys.includes("styling")) return { text: h.changed(`${name} · ${p.room.styling}`), target };
    return { text: h.moved(name), target };
  }
  if (at("decor")) return toggled(t.objects.show, to<boolean>("decor"));
  if (at("views")) {
    const [before, after] = [at("views")!.before as SceneSettings["views"], at("views")!.after as SceneSettings["views"]];
    const more = added(before, after)[0];
    if (more) return plain(h.added(more.name));
    const less = added(after, before)[0];
    if (less) return plain(h.removed(less.name));
    const known = byId(before);
    const view = after.find((v) => !same(known.get(v.id), v));
    if (view && known.get(view.id)?.name !== view.name) return plain(h.renamed(view.name));
    return plain(h.changed(view?.name ?? h.things.view));
  }
  if (at("room/wallColor")) return plain(h.changed(h.things.wallColour));
  if (at("room/wallTexture")) return plain(h.changed(h.things.walls));
  if (at("room/floorTexture") || at("room/floor")) return plain(h.changed(h.things.floor));
  if (at("room/window")) return toggled(p.room.window, to<boolean>("room/window"));
  if (at("room/door")) return toggled(p.room.door, to<boolean>("room/door"));
  if (at("room/width") || at("room/depth") || at("room/height")) return plain(h.changed(h.things.roomSize));
  if (at("environment/id")) return plain(h.value(p.light.environment, p.light.environments[to<SceneSettings["environment"]["id"]>("environment/id")]));
  if (at("environment/rotation")) return plain(h.value(p.light.rotation, `${figure(c.intl, to<number>("environment/rotation"))}°`));
  if (at("environment/intensity")) return plain(h.value(p.light.intensity, figure(c.intl, to<number>("environment/intensity"))));
  if (at("environment/background")) return plain(h.value(p.light.background, p.light.backgrounds[to<SceneSettings["environment"]["background"]>("environment/background")]));
  if (e.changes.every((x) => x.path[0] === "camera")) {
    if (e.changes.length === 1 && at("camera/aspect")) return plain(h.value(p.camera.aspect, p.camera.aspects[to<SceneSettings["camera"]["aspect"]>("camera/aspect")]));
    if (e.changes.length === 1 && at("camera/focalLength")) return plain(h.value(p.camera.focal.split(" ·")[0]!, `${to<number>("camera/focalLength")} mm`));
    if (e.changes.length === 1 && (at("camera/depthOfField") || at("camera/fStop"))) return plain(h.changed(p.camera.dof));
    const preset = to<SceneSettings["camera"]["preset"] | undefined>("camera/preset");
    if (preset && preset !== "free") return plain(h.value(p.camera.view, p.camera.presets[preset]));
    return plain(h.moved(h.things.camera));
  }
  if (e.changes.every((x) => x.path[0] === "render")) {
    if (at("render/engine")) return plain(h.value(p.render.engine, p.render.engines[to<SceneSettings["render"]["engine"]>("render/engine")]));
    if (at("render/samples")) return plain(h.value(p.render.quality, p.render.qualities[to<number>("render/samples")] ?? String(to<number>("render/samples"))));
    if (at("render/size")) return plain(h.value(p.render.size, p.render.sizes[to<number>("render/size")] ?? String(to<number>("render/size"))));
    return plain(h.changed(h.things.render));
  }
  return plain(h.changed(h.things.scene));
}

function objectsLabel({ t }: LabelContext, before: Objects, after: Objects): ChangeLabel {
  const h = t.history;
  const name = (o: { kind: string }) => (t.objects.kinds as Record<string, string>)[o.kind] ?? t.objects.tab;
  // Automatic until then: the whole list is new, and what changed in it is not known.
  if (!before || !after) return { text: after ? h.changed(t.objects.tab) : t.objects.autoAgain, target: null };
  const more = added(before, after)[0];
  if (more) return { text: h.added(name(more)), target: { kind: "object", object: more.id } };
  const less = added(after, before)[0];
  if (less) return { text: h.removed(name(less)), target: null };
  const known = byId(before);
  const one = after.find((o) => !same(known.get(o.id), o));
  if (!one) return { text: h.changed(t.objects.tab), target: null };
  const target: ChangeTarget = { kind: "object", object: one.id };
  if (known.get(one.id)!.visible !== one.visible) return { text: (one.visible ? h.shown : h.hidden)(name(one)), target };
  return { text: h.moved(name(one)), target };
}

/* The profile ------------------------------------------------------------------------------------- */

const nameOf = (x: unknown): string | null => {
  const o = x as { name?: unknown; text?: unknown; label?: unknown; key?: unknown; id?: unknown } | null;
  const v = [o?.name, o?.text, o?.label, o?.key, o?.id].find((s): s is string => typeof s === "string" && s !== "");
  return v ? (v.length > 60 ? `${v.slice(0, 59)}…` : v) : null;
};

/** The values of the profile that a change touched, without its version number. */
export const profileChanges = (before: object, after: object) => changedValues(before, after).filter((x) => x.path[0] !== "version");

/** The changes typed in one field make one step: the same single value, a text or a number, found inside lists too. */
export function typingKey(changes: readonly Change[]): string | null {
  if (changes.length !== 1) return null;
  const find = (a: unknown, b: unknown, path: string): string | null => {
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return null;
      const at = b.flatMap((x, i) => (same(a[i], x) ? [] : [i]));
      return at.length === 1 ? find(a[at[0]!], b[at[0]!], `${path}/${at[0]}`) : null;
    }
    if (typeof a === "object" && a && typeof b === "object" && b) {
      const keys = differing(a, b);
      return keys.length === 1 ? find((a as Record<string, unknown>)[keys[0]!], (b as Record<string, unknown>)[keys[0]!], `${path}/${keys[0]}`) : null;
    }
    const typed = (v: unknown) => v === undefined || v === null || typeof v === "string" || typeof v === "number";
    return typed(a) && typed(b) ? path : null;
  };
  const c = changes[0]!;
  return find(c.before, c.after, c.path.join("/"));
}

function profileLabel({ t }: LabelContext, before: object, after: object): ChangeLabel {
  const h = t.history;
  // What a change drags along (a group's rules, a pack's values) comes after what it is about.
  const c = profileChanges(before, after)[0];
  if (!c) return { text: h.changed(t.profile.title), target: null };
  const section = t.profileEditor.section[sectionOf(c.path.join("."))];
  const of = (text: string): ChangeLabel => ({ text: `${section} · ${text}`, target: null });
  if (Array.isArray(c.before ?? []) && Array.isArray(c.after ?? [])) {
    const key = (x: unknown, i: number) => { const o = x as { id?: unknown; key?: unknown; code?: unknown } | null; return String(o?.id ?? o?.key ?? o?.code ?? i); };
    const [a, b] = [(c.before ?? []) as unknown[], (c.after ?? []) as unknown[]].map((l) => new Map(l.map((x, i) => [key(x, i), x]))) as [Map<string, unknown>, Map<string, unknown>];
    const more = [...b].find(([k]) => !a.has(k));
    const less = [...a].find(([k]) => !b.has(k));
    if (more && b.size > a.size) return of(h.added(nameOf(more[1]) ?? more[0]));
    if (less && b.size < a.size) return of(h.removed(nameOf(less[1]) ?? less[0]));
    const one = more ?? [...b].find(([k, v]) => !same(a.get(k), v));
    return of(one ? h.changed(nameOf(one[1]) ?? one[0]) : h.moved(section));
  }
  return { text: h.changed(section), target: null };
}

/* ------------------------------------------------------------------------------------------------- */

export function labelOf(c: LabelContext, e: Entry): ChangeLabel {
  const h = c.t.history;
  const whole = e.changes[0]!;
  const label = whole.path[0] === "design" ? designLabel(c, whole.before as ProjectDesignInput, whole.after as ProjectDesignInput)
    : whole.path[0] === "profile" ? profileLabel(c, whole.before as object, whole.after as object)
    : sceneLabel(c, e);
  if (e.note) return { ...label, text: e.note === "drawing" ? h.drawingRead : h.imported };
  return label;
}

/** Whether a piece is the one a change is about. */
export function isTarget(target: ChangeTarget | null, source: string): boolean {
  if (target?.kind !== "piece" || !target.source) return false;
  const s = target.source;
  return source === s || source.startsWith(`${s}/`) || (s.endsWith("/door") && (source === `${s}L` || source === `${s}R`));
}
