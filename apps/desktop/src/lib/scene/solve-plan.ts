import type { RoomBox, RoomPoint, RoomReading } from "@timbr/ai";
import { ROOM_PRESETS, type PlanInnerWall, type PlanNote, type PlanObstacle, type PlanOpening, type PlanSlope, type PlanSpot, type PlanWall, type RoomPlan, type RoomPreset } from "@timbr/project-file";
import { ROOM_SPECS } from "./presets";
import { clamp, completeRoom, DEFAULT_DOOR, DEFAULT_HEIGHT, DEFAULT_SILL, DEFAULT_WINDOW_HEIGHT, turnFacing, wallLine, type DraftRoom, type Pt } from "./room-plan";

/**
 * From what was read on a sketch to the plan (DESIGN.md: Scene, Room plan). Pure. The written dimensions place things,
 * near-right angles become right, and what has no dimension follows the sketch's own scale between the places that are
 * known. Dimensions that contradict each other are reported, never silently chosen: the first one holds, the longest
 * before its parts.
 */

/** Walls this close to level or upright (degrees) are drawn so. */
const STRAIGHT = 9;
/** Two written dimensions agree within this (mm), or this share of the longer. */
const AGREE = 10;
const AGREE_SHARE = 0.005;

const round = (v: number) => Math.round(v) || 0;
const dist = (a: RoomPoint, b: RoomPoint) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The places along one direction of the page: each has a pixel, and after `settle` a place in mm. */
class Axis {
  readonly px: number[] = [];
  private readonly parent: number[] = [];
  /** mm from the place's group's first one. */
  private readonly off: number[] = [];
  private mm: number[] = [];

  add(px: number): number {
    this.px.push(px);
    this.parent.push(this.px.length - 1);
    this.off.push(0);
    return this.px.length - 1;
  }

  private root(i: number): { root: number; off: number } {
    let off = 0;
    let at = i;
    while (this.parent[at] !== at) {
      off += this.off[at]!;
      at = this.parent[at]!;
    }
    return { root: at, off };
  }

  /** Says that `b` is `mm` after `a`. When that is known already: how far apart they are, else null. */
  link(a: number, b: number, mm: number): number | null {
    const ra = this.root(a);
    const rb = this.root(b);
    if (ra.root === rb.root) return rb.off - ra.off;
    this.parent[rb.root] = ra.root;
    this.off[rb.root] = ra.off + mm - rb.off;
    return null;
  }

  /** The place nearest to a pixel, within `reach`. */
  near(px: number, reach: number, among: readonly number[]): number | null {
    let best: number | null = null;
    for (const i of among) if (Math.abs(this.px[i]! - px) <= reach && (best === null || Math.abs(this.px[i]! - px) < Math.abs(this.px[best]! - px) - 0.5)) best = i;
    return best;
  }

  /** Places every group: the largest first, then each between the known places around it, at `scale` (mm per pixel) past them. */
  settle(scale: number) {
    const groups = new Map<number, Array<{ i: number; off: number }>>();
    this.px.forEach((_, i) => {
      const r = this.root(i);
      groups.set(r.root, [...(groups.get(r.root) ?? []), { i, off: r.off }]);
    });
    const span = (g: Array<{ i: number; off: number }>) => Math.max(...g.map((q) => q.off)) - Math.min(...g.map((q) => q.off));
    const knots: Array<{ px: number; mm: number }> = [];
    for (const g of [...groups.values()].sort((a, b) => span(b) - span(a) || b.length - a.length)) {
      const middle = { px: g.reduce((s, q) => s + this.px[q.i]!, 0) / g.length, off: g.reduce((s, q) => s + q.off, 0) / g.length };
      const shift = knots.length ? interpolate(knots, middle.px, scale) - middle.off : -Math.min(...g.map((q) => q.off));
      for (const q of g) {
        this.mm[q.i] = q.off + shift;
        knots.push({ px: this.px[q.i]!, mm: q.off + shift });
      }
      knots.sort((a, b) => a.px - b.px || a.mm - b.mm);
    }
  }

  at(i: number): number {
    return this.mm[i]!;
  }

  /** A place that was not given one: between those that were. */
  between(px: number, scale: number): number {
    return interpolate(this.px.map((p, i) => ({ px: p, mm: this.mm[i]! })).sort((a, b) => a.px - b.px || a.mm - b.mm), px, scale);
  }
}

function interpolate(knots: ReadonlyArray<{ px: number; mm: number }>, px: number, scale: number): number {
  const i = knots.findIndex((k) => k.px > px);
  const after = i < 0 ? undefined : knots[i];
  const before = knots[(i < 0 ? knots.length : i) - 1];
  if (!before) return after!.mm - (after!.px - px) * scale;
  if (!after) return before.mm + (px - before.px) * scale;
  return after.px - before.px < 0.5 || after.mm < before.mm ? before.mm : before.mm + ((px - before.px) / (after.px - before.px)) * (after.mm - before.mm);
}

interface Side { id: string; from: RoomPoint; to: RoomPoint; length: number | null; thickness: number | null; drawn: boolean; cutFrom: boolean; cutTo: boolean; flipped: boolean }

/** The walls around the room end to end. A gap between two of them becomes a wall Fabriq adds. */
function chain(reading: RoomReading, reach: number): { sides: Side[]; closed: boolean } {
  const left: Side[] = reading.walls.filter((w) => !w.inner).map((w) => ({ ...w, drawn: true, flipped: false }));
  const flip = (s: Side): Side => ({ ...s, from: s.to, to: s.from, cutFrom: s.cutTo, cutTo: s.cutFrom, flipped: !s.flipped });
  const sides = [left.shift()!];
  let added = 0;
  while (left.length) {
    const start = sides[0]!.from;
    const end = sides[sides.length - 1]!.to;
    // Going on from the end comes first, so that the walls keep the order they were read in.
    const ways = left.flatMap((w, i) => [
      { d: dist(end, w.from), i, atEnd: true, turn: false }, { d: dist(end, w.to), i, atEnd: true, turn: true },
      { d: dist(start, w.to), i, atEnd: false, turn: false }, { d: dist(start, w.from), i, atEnd: false, turn: true },
    ]);
    const rank = (c: (typeof ways)[number]) => (c.d > reach ? 2 : c.atEnd ? 0 : 1);
    const { d, i, atEnd, turn } = ways.reduce((m, c) => (rank(c) < rank(m) || (rank(c) === rank(m) && c.d < m.d - 0.01) ? c : m));
    const [w] = left.splice(i, 1);
    const next = turn ? flip(w!) : w!;
    const gap = (from: RoomPoint, to: RoomPoint): Side[] => (d > reach ? [{ id: `gap${(added += 1)}`, from, to, length: null, thickness: null, drawn: false, cutFrom: false, cutTo: false, flipped: false }] : []);
    if (atEnd) sides.push(...gap(end, next.from), next);
    else sides.unshift(next, ...gap(next.to, start));
  }
  return { sides, closed: sides.length >= 3 && dist(sides[0]!.from, sides[sides.length - 1]!.to) <= reach };
}

export interface SolvedRoom {
  plan: RoomPlan;
  height: number;
  preset: RoomPreset;
}

/** The plan of the room on the sketch. `size`: the image's, in pixels. `preset`: the type of room when none is written. */
export function solvePlan(reading: RoomReading, size: { width: number; height: number }, preset: RoomPreset): SolvedRoom {
  const page = Math.max(size.width, size.height);
  const reach = page * 0.04;
  const type = ROOM_PRESETS.find((p) => p === reading.roomType && p !== "studio") ?? preset;
  const { sides, closed } = chain(reading, reach);
  const x = new Axis();
  const y = new Axis();
  const notes: PlanNote[] = [];
  const guess = (item: string | null, text = "") => notes.push({ item, kind: "guess", written: null, plan: null, text });

  // ---- The places ----
  const n = sides.length;
  const corner = (i: number): RoomPoint => {
    if (!closed && i === 0) return sides[0]!.from;
    if (!closed && i === n) return sides[n - 1]!.to;
    const a = sides[(i - 1 + n) % n]!.to;
    const b = sides[i % n]!.from;
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const corners = Array.from({ length: closed ? n : n + 1 }, (_, i) => corner(i)).map((p) => ({ x: x.add(p[0]), y: y.add(p[1]) }));
  const wallIds = new Map(sides.map((s, i) => [s.id, `w${i + 1}`]));
  const ends = sides.map((s, i) => ({ s, id: `w${i + 1}`, a: corners[i]!, b: corners[(i + 1) % corners.length]! }));
  const lean = (a: RoomPoint, b: RoomPoint): "x" | "y" | null => {
    const angle = (Math.atan2(Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0])) * 180) / Math.PI;
    return angle <= STRAIGHT ? "x" : angle >= 90 - STRAIGHT ? "y" : null;
  };
  const at = (c: { x: number; y: number }): RoomPoint => [x.px[c.x]!, y.px[c.y]!];
  const runs = ends.map((e) => lean(at(e.a), at(e.b)));
  ends.forEach((e, i) => {
    if (runs[i] === "x") y.link(e.a.y, e.b.y, 0);
    if (runs[i] === "y") x.link(e.a.x, e.b.x, 0);
  });
  const inner = reading.walls.filter((w) => w.inner).map((w, i) => {
    const run = lean(w.from, w.to);
    const a = { x: x.add(w.from[0]), y: y.add(w.from[1]) };
    const b = { x: x.add(w.to[0]), y: y.add(w.to[1]) };
    if (run === "x") y.link(a.y, b.y, 0);
    if (run === "y") x.link(a.x, b.x, 0);
    const id = `i${i + 1}`;
    wallIds.set(w.id, id);
    return { w, id, a, b, run };
  });

  /** The wall a thing is at: the one named, else the nearest. */
  const lines = [...ends.map((e, i) => ({ id: e.id, a: e.a, b: e.b, run: runs[i]!, length: e.s.length, flipped: e.s.flipped })), ...inner.map((e) => ({ id: e.id, a: e.a, b: e.b, run: e.run, length: e.w.length, flipped: false }))];
  const away = (p: RoomPoint, l: (typeof lines)[number]) => {
    const [a, b] = [at(l.a), at(l.b)];
    const d = dist(a, b) || 1;
    const u = clamp(((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / d, 0, d);
    return dist(p, [a[0] + ((b[0] - a[0]) * u) / d, a[1] + ((b[1] - a[1]) * u) / d]);
  };
  const nearest = (p: RoomPoint) => lines.reduce((m, l) => (away(p, l) < away(p, m) ? l : m));
  const named = (id: string | null) => lines.find((l) => l.id === wallIds.get(id ?? "")) ?? null;

  const openings = reading.openings.map((o, i) => {
    const line = named(o.wall) ?? nearest([(o.from[0] + o.to[0]) / 2, (o.from[1] + o.to[1]) / 2]);
    const on = line.run === "x" ? x : line.run === "y" ? y : null;
    const k = line.run === "x" ? 0 : 1;
    return { o, id: `o${i + 1}`, line, on, from: on ? on.add(o.from[k]) : -1, to: on ? on.add(o.to[k]) : -1 };
  });

  const boxed = <B extends RoomBox>(b: B, id: string) => {
    const [l, t, r, d] = b.box;
    const middle: RoomPoint = [(l + r) / 2, (t + d) / 2];
    const sideAway = (q: (typeof lines)[number]) => Math.min(...[[middle[0], t], [middle[0], d], [l, middle[1]], [r, middle[1]]].map((p) => away(p as RoomPoint, q)));
    const closest = lines.reduce((m, q) => (sideAway(q) < sideAway(m) ? q : m));
    const line = named(b.wall) ?? (sideAway(closest) <= page * 0.05 ? closest : null);
    const s = { left: x.add(l), top: y.add(t), right: x.add(r), bottom: y.add(d) };
    // Against its wall: the side that touches it is on it.
    const touches = line !== null && sideAway(line) <= page * 0.05;
    let back: "left" | "top" | "right" | "bottom" | null = null;
    if (line?.run === "x") {
      const w = y.px[line.a.y]!;
      back = Math.abs(t - w) <= Math.abs(d - w) ? "top" : "bottom";
      if (touches) y.link(line.a.y, s[back], 0);
    } else if (line?.run === "y") {
      const w = x.px[line.a.x]!;
      back = Math.abs(l - w) <= Math.abs(r - w) ? "left" : "right";
      if (touches) x.link(line.a.x, s[back], 0);
    }
    return { b, id, line, back, touches, ...s, middle };
  };
  const spots = reading.furniture.map((b, i) => boxed(b, `f${i + 1}`));
  const built = reading.obstacles.map((b, i) => boxed(b, `b${i + 1}`));

  // ---- What is written ----
  const scales: number[] = [];
  const written: Array<{ mm: number; item: string | null; run: () => number | null }> = [];
  /** `to` is `mm` from `from`, on the side it is drawn. */
  const say = (axis: Axis, from: number, to: number, mm: number, item: string | null) => {
    const px = axis.px[to]! - axis.px[from]!;
    if (from === to) return;
    if (Math.abs(px) > page * 0.01) scales.push(mm / Math.abs(px));
    written.push({ mm, item, run: () => {
      const known = axis.link(from, to, px < 0 ? -mm : mm);
      return known === null ? null : Math.abs(known);
    } });
  };
  for (const l of lines) {
    if (l.length === null) continue;
    if (l.run) say(l.run === "x" ? x : y, l.run === "x" ? l.a.x : l.a.y, l.run === "x" ? l.b.x : l.b.y, l.length, l.id);
    else {
      // A wall at an angle: its length is shared as it is drawn.
      const [a, b] = [at(l.a), at(l.b)];
      const d = dist(a, b);
      scales.push(l.length / d);
      for (const [axis, i, j, part] of [[x, l.a.x, l.b.x, b[0] - a[0]], [y, l.a.y, l.b.y, b[1] - a[1]]] as const) {
        const mm = (l.length * Math.abs(part)) / d;
        written.push({ mm, item: l.id, run: () => {
          const known = axis.link(i, j, part < 0 ? -mm : mm);
          return known === null ? null : Math.abs(known);
        } });
      }
    }
  }
  const walls = { x: [...corners.map((c) => c.x), ...inner.flatMap((e) => [e.a.x, e.b.x])], y: [...corners.map((c) => c.y), ...inner.flatMap((e) => [e.a.y, e.b.y])] };
  const things = {
    x: [...openings.filter((o) => o.on === x).flatMap((o) => [o.from, o.to]), ...[...spots, ...built].flatMap((s) => [s.left, s.right])],
    y: [...openings.filter((o) => o.on === y).flatMap((o) => [o.from, o.to]), ...[...spots, ...built].flatMap((s) => [s.top, s.bottom])],
  };
  let lost = 0;
  for (const d of reading.dimensions) {
    const run = lean(d.from, d.to);
    if (!run) {
      lost += 1;
      continue;
    }
    const axis = run === "x" ? x : y;
    const k = run === "x" ? 0 : 1;
    const near = (p: RoomPoint) => axis.near(p[k], page * 0.025, [...walls[run], ...things[run]]);
    const a = near(d.from);
    const b = near(d.to);
    if (a === null || b === null || a === b) {
      lost += 1;
      continue;
    }
    const item = (i: number) => openings.find((o) => o.on === axis && (o.from === i || o.to === i))?.id
      ?? [...spots, ...built].find((s) => [s.left, s.right, s.top, s.bottom].includes(i) && (axis === x ? s.left === i || s.right === i : s.top === i || s.bottom === i))?.id ?? null;
    say(axis, a, b, d.mm, item(b) ?? item(a));
  }
  for (const o of openings) if (o.on && o.o.width !== null) say(o.on, o.from, o.to, o.o.width, o.id);
  for (const s of [...spots, ...built]) {
    const along = s.back === null || s.back === "top" || s.back === "bottom";
    if (s.line && !s.back) continue; // on a wall at an angle: placed along it below
    const [across, out] = along ? [[x, s.left, s.right], [y, s.top, s.bottom]] as const : [[y, s.top, s.bottom], [x, s.left, s.right]] as const;
    if (s.b.width !== null) say(across[0], across[1], across[2], s.b.width, s.id);
    if (s.b.depth !== null) say(out[0], out[1], out[2], s.b.depth, s.id);
  }
  for (const w of written.sort((a, b) => b.mm - a.mm)) {
    const known = w.run();
    if (known !== null && Math.abs(known - w.mm) > Math.max(AGREE, AGREE_SHARE * w.mm)) notes.push({ item: w.item, kind: "conflict", written: round(w.mm), plan: round(known), text: "" });
  }

  // ---- The sketch's scale, for what is not written ----
  scales.sort((a, b) => a - b);
  let scale = scales[Math.floor(scales.length / 2)];
  if (scale === undefined) {
    const door = openings.find((o) => o.o.kind === "door");
    const spans = [Math.max(...corners.map((c) => x.px[c.x]!)) - Math.min(...corners.map((c) => x.px[c.x]!)), Math.max(...corners.map((c) => y.px[c.y]!)) - Math.min(...corners.map((c) => y.px[c.y]!))];
    scale = door && dist(door.o.from, door.o.to) > page * 0.01 ? DEFAULT_DOOR.width / dist(door.o.from, door.o.to) : ROOM_SPECS[type].width / Math.max(...spans, 1);
    guess(null);
  }
  x.settle(scale);
  y.settle(scale);

  // ---- The pieces, in mm ----
  const place = (c: { x: number; y: number }): Pt => [x.at(c.x), y.at(c.y)];
  const thickness = (v: number | null) => v ?? sides.find((s) => s.thickness !== null)?.thickness ?? 160;
  const outer = ends.map((e): Pick<PlanWall, "id" | "thickness" | "origin"> => ({ id: e.id, thickness: thickness(e.s.thickness), origin: e.s.drawn ? "drawn" : "added" }));
  const insides = inner.map((e): PlanInnerWall => {
    const [a, b] = [place(e.a), place(e.b)];
    return { id: e.id, x1: round(a[0]), y1: round(a[1]), x2: round(b[0]), y2: round(b[1]), thickness: e.w.thickness ?? 100, height: null, origin: "drawn" };
  });
  const mmLine = (l: (typeof lines)[number]) => {
    const [a, b] = [place(l.a), place(l.b)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { a, b, length, dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length] as Pt };
  };
  /** How far along its wall a place of the image is, in mm. */
  const along = (p: RoomPoint, l: (typeof lines)[number]) => {
    const [a, b] = [at(l.a), at(l.b)];
    const d = dist(a, b) || 1;
    return ((((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / d) / d) * mmLine(l).length;
  };
  const height = reading.ceiling ?? DEFAULT_HEIGHT;

  const planOpenings = openings.map(({ o, id, line, on, from, to }): PlanOpening => {
    const l = mmLine(line);
    const t = (i: number, p: RoomPoint) => {
      if (!on) return along(p, line);
      const k = on === x ? 0 : 1;
      return (on.at(i) - l.a[k]) * Math.sign(l.dir[k] || 1);
    };
    const [a, b] = [t(from, o.from), t(to, o.to)];
    const width = !on && o.width !== null ? o.width : Math.max(300, Math.abs(b - a));
    const middle = (a + b) / 2;
    const door = o.kind !== "window";
    const h = o.height ?? (door ? DEFAULT_DOOR.height : DEFAULT_WINDOW_HEIGHT);
    const sill = o.sill ?? (door ? 0 : Math.max(0, Math.min(DEFAULT_SILL, height - h)));
    if (o.unsure) guess(id);
    // "from" is the wall's start when the opening was given in the wall's own direction.
    return { id, kind: o.kind, wall: line.id, at: round(middle - width / 2), width: round(width), sill: round(sill), height: round(Math.max(100, Math.min(h, height - sill))), hinge: (o.hinge === "from") === a <= b ? "start" : "end", swing: o.swing, origin: "drawn" };
  });

  const inside = corners.map(place).reduce<Pt>((s, p) => [s[0] + p[0] / corners.length, s[1] + p[1] / corners.length], [0, 0]);
  const footprint = (s: (typeof spots)[number] | (typeof built)[number]) => {
    if (s.line && !s.back) {
      // Against a wall at an angle: along it, its back on it.
      const l = mmLine(s.line);
      const width = s.b.width ?? Math.max(s.b.box[2] - s.b.box[0], s.b.box[3] - s.b.box[1]) * scale;
      const depth = s.b.depth ?? Math.min(600, Math.min(s.b.box[2] - s.b.box[0], s.b.box[3] - s.b.box[1]) * scale);
      let into: Pt = [-l.dir[1], l.dir[0]];
      if ((inside[0] - l.a[0]) * into[0] + (inside[1] - l.a[1]) * into[1] < 0) into = [-into[0], -into[1]];
      const t = clamp(along(s.middle, s.line), width / 2, l.length - width / 2);
      return { x: round(l.a[0] + l.dir[0] * t + (into[0] * depth) / 2), y: round(l.a[1] + l.dir[1] * t + (into[1] * depth) / 2), width: round(width), depth: round(depth), rotation: turnFacing(into) };
    }
    const [l, r] = [x.at(s.left), x.at(s.right)].sort((a, b) => a - b) as [number, number];
    const [t, b] = [y.at(s.top), y.at(s.bottom)].sort((p, q) => p - q) as [number, number];
    const w = Math.max(20, r - l);
    const d = Math.max(20, b - t);
    const facing: Pt = s.back === "bottom" ? [0, -1] : s.back === "left" ? [1, 0] : s.back === "right" ? [-1, 0] : [0, 1];
    const turned = facing[0] !== 0;
    return { x: round((l + r) / 2), y: round((t + b) / 2), width: round(turned ? d : w), depth: round(turned ? w : d), rotation: turnFacing(facing) };
  };
  const planSpots = spots.map((s): PlanSpot => {
    if (s.b.unsure) guess(s.id);
    return { id: s.id, ...footprint(s), meuble: null, origin: "drawn" };
  });
  const planObstacles: PlanObstacle[] = built.map((s) => {
    if (s.b.unsure) guess(s.id);
    return { kind: s.b.kind, id: s.id, ...footprint(s), base: s.b.kind === "radiator" ? 120 : null, height: s.b.height ?? (s.b.kind === "radiator" ? 600 : s.b.kind === "beam" ? 200 : null), origin: "drawn" };
  });
  reading.slopes.forEach((s, i) => {
    const line = named(s.wall);
    if (!line || !ends.some((e) => e.id === line.id)) return;
    const id = `s${i + 1}`;
    planObstacles.push({ kind: "slope", id, wall: line.id, low: s.low ?? 1200, depth: s.depth ?? 1500, origin: "drawn" } satisfies PlanSlope);
    if (s.low === null || s.depth === null) guess(id);
  });

  const draft: DraftRoom = {
    points: corners.map(place), walls: outer, closed,
    cut: { start: sides[0]!.cutFrom, end: sides[n - 1]!.cutTo },
    inner: insides, openings: planOpenings, obstacles: planObstacles, spots: planSpots, sourceSha: null,
  };
  const plan = completeRoom(draft, type);
  // An opening drawn past the end of its wall by a hair is in it.
  const fitted = plan.openings.map((o) => {
    const l = wallLine(plan, o.wall);
    return l && o.width < l.length ? { ...o, at: round(clamp(o.at, 0, l.length - o.width)) } : o;
  });
  for (const text of reading.notes) guess(null, text);
  if (lost) guess(null);
  // One plain "not sure" for the whole plan is enough.
  const bare = notes.findIndex((q) => q.item === null && !q.text && q.kind === "guess");
  return { plan: { ...plan, openings: fitted, notes: notes.filter((q, i) => q.item !== null || q.text !== "" || q.kind !== "guess" || i === bare).slice(0, 80) }, height, preset: type };
}
