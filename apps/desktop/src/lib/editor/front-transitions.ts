/**
 * Transitions of the fronts between two sets of poses. Each front has one parameter, its opening `k` (0 closed, 1 its
 * full hinge angle or runner length, see `motion.ts`), driven by a critically damped spring: a natural ease-out with
 * no bounce, that keeps its speed when the target changes midway. Poses in between are always a real opening of the
 * front (a turn about its hinge, a slide along its runners), never a blend of matrices. Pure: time in seconds, no
 * clock; `FrontAnimator.step` is called by the 3D views each frame while something moves.
 *
 * Choreography (`planTransition`): drawers and pull-outs going in move first, then doors and flaps (opening or
 * closing), then drawers and pull-outs coming out. So a door opens before the drawers behind it, and those drawers are
 * in before it closes. Fronts moving in the same phase start a short stagger apart. `verifyPlan` simulates the plan
 * against a collision check and delays a front that would pass through another until that one has stopped.
 */

export type MoveKind = "turn" | "slide";

export const TRANSITION = {
  /** Time for a door or flap to cover its whole travel (to 99.5 %), seconds. */
  turn: 0.45,
  /** The same for a drawer or pull-out. */
  slide: 0.36,
  /** Delay between fronts of the same phase, seconds, and the most it adds up to. */
  stagger: 0.05,
  maxStagger: 0.3,
  /** The next phase starts when the last front of the one before has run this share of its time. */
  overlap: 0.6,
} as const;

/** ω·T at which a critically damped spring from rest is within 0.5 % of its target. */
const SETTLE = 7.43;
const EPS = 1e-4;

export const omegaFor = (kind: MoveKind) => SETTLE / TRANSITION[kind];

/** One step of a critically damped spring toward `target` (exact solution, stable for any dt). */
export function springStep(value: number, velocity: number, target: number, omega: number, dt: number): { value: number; velocity: number } {
  const x0 = value - target;
  const e = Math.exp(-omega * dt);
  const a = velocity + omega * x0;
  const x = (x0 + a * dt) * e;
  const v = (velocity - omega * a * dt) * e;
  return { value: target + x, velocity: v };
}

export interface PlanFront {
  source: string;
  kind: MoveKind;
  /** Opening now and asked for (0–1). */
  from: number;
  to: number;
  /** Order in the list of fronts (cabinet, column, from the top): the stagger follows it. */
  order: number;
}

/** 0: slides going in, 1: turns, 2: slides coming out. */
export function phaseOf(f: Pick<PlanFront, "kind" | "from" | "to">): 0 | 1 | 2 {
  return f.kind === "turn" ? 1 : f.to < f.from ? 0 : 2;
}

/** Each moving front's start delay, seconds. Fronts that do not move are left out. */
export function planTransition(fronts: readonly PlanFront[]): Map<string, number> {
  const delays = new Map<string, number>();
  const moving = fronts.filter((f) => Math.abs(f.to - f.from) > EPS);
  let start = 0;
  for (const phase of [0, 1, 2] as const) {
    const list = moving.filter((f) => phaseOf(f) === phase).sort((a, b) => a.order - b.order || a.source.localeCompare(b.source));
    if (!list.length) continue;
    const gap = list.length > 1 ? Math.min(TRANSITION.stagger, TRANSITION.maxStagger / (list.length - 1)) : 0;
    list.forEach((f, i) => delays.set(f.source, start + i * gap));
    const last = start + (list.length - 1) * gap;
    start = last + TRANSITION.overlap * TRANSITION[phase === 1 ? "turn" : "slide"];
  }
  return delays;
}

interface Track {
  kind: MoveKind;
  value: number;
  velocity: number;
  /** Where it heads now, and the bounds it stays in (closed, its targets, where it was). */
  target: number;
  lo: number;
  hi: number;
  /** The next target and the time it takes over. */
  next: { target: number; at: number } | null;
}

export interface Retarget {
  kind: MoveKind;
  target: number;
  order: number;
}

/**
 * The openings of every moving front over time. `retarget` gives new targets (with the plan's delays); `step` moves
 * them; `value` reads one. A front new to the animator starts at its target (no transition on first show).
 */
export class FrontAnimator {
  private time = 0;
  private readonly tracks = new Map<string, Track>();

  value(source: string): number {
    return this.tracks.get(source)?.value ?? 0;
  }

  /** Every front's opening now. */
  values(): Map<string, number> {
    return new Map([...this.tracks].map(([s, t]) => [s, t.value]));
  }

  /** Every front's final opening (after pending targets). */
  targets(): Map<string, number> {
    return new Map([...this.tracks].map(([s, t]) => [s, t.next?.target ?? t.target]));
  }

  get busy(): boolean {
    for (const t of this.tracks.values()) if (t.next || t.value !== t.target || t.velocity !== 0) return true;
    return false;
  }

  /**
   * New targets. Without `reduced`, the fronts that move follow `planTransition` (checked by `check` when given); with
   * it, every front jumps to its target. Fronts missing from `targets` are dropped.
   */
  retarget(targets: ReadonlyMap<string, Retarget>, opts: { reduced?: boolean; check?: ((k: ReadonlyMap<string, number>) => [string, string] | null) | undefined } = {}): void {
    for (const s of [...this.tracks.keys()]) if (!targets.has(s)) this.tracks.delete(s);
    const plan: PlanFront[] = [];
    for (const [source, r] of targets) {
      const t = this.tracks.get(source);
      const to = Math.min(1, Math.max(0, r.target));
      if (!t || opts.reduced) {
        this.tracks.set(source, { kind: r.kind, value: to, velocity: 0, target: to, lo: to, hi: to, next: null });
        continue;
      }
      t.kind = r.kind;
      const final = t.next?.target ?? t.target;
      if (Math.abs(final - to) <= EPS && Math.abs(t.value - to) <= EPS && !t.next) continue;
      plan.push({ source, kind: r.kind, from: t.value, to, order: r.order });
    }
    if (!plan.length) return;
    let delays = planTransition(plan);
    if (opts.check) delays = verifyPlan(this.values(), this.velocities(), plan, delays, opts.check);
    for (const f of plan) {
      const t = this.tracks.get(f.source)!;
      const delay = delays.get(f.source) ?? 0;
      // Until its turn, a front keeps heading where it was going (no stop, no jump).
      if (delay <= 0) {
        t.next = null;
        this.aim(t, f.to);
      } else t.next = { target: f.to, at: this.time + delay };
    }
  }

  /**
   * Fronts seen for the first time start where they are asked to be (no transition on mount or when a front is added):
   * the first frame drawn already shows them there. Fronts already known are left alone.
   */
  seed(source: string, kind: Retarget["kind"], target: number): void {
    if (this.tracks.has(source)) return;
    const to = Math.min(1, Math.max(0, target));
    this.tracks.set(source, { kind, value: to, velocity: 0, target: to, lo: to, hi: to, next: null });
  }

  /** Sets a front's opening at once (a drag): no transition, nothing pending. */
  set(source: string, k: number): void {
    const t = this.tracks.get(source);
    const v = Math.min(1, Math.max(0, k));
    if (t) Object.assign(t, { value: v, velocity: 0, target: v, lo: v, hi: v, next: null });
  }

  /** Heads a front for `target` now, on its spring (no plan, no delay): the fronts making way during a drag. */
  head(source: string, target: number): void {
    const t = this.tracks.get(source);
    const to = Math.min(1, Math.max(0, target));
    if (!t || (Math.abs((t.next?.target ?? t.target) - to) <= EPS && !t.next)) return;
    t.next = null;
    this.aim(t, to);
  }

  /** Every front at its final opening at once (before a render). */
  settle(): void {
    for (const t of this.tracks.values()) {
      const v = t.next?.target ?? t.target;
      Object.assign(t, { value: v, velocity: 0, target: v, lo: v, hi: v, next: null });
    }
  }

  /** Moves every front by `dt` seconds. Returns whether anything still moves. */
  step(dt: number): boolean {
    this.time += dt;
    let busy = false;
    for (const t of this.tracks.values()) {
      if (t.next && this.time >= t.next.at) {
        this.aim(t, t.next.target);
        t.next = null;
      }
      if (t.value !== t.target || t.velocity !== 0) advance(t, dt);
      if (t.next || t.value !== t.target) busy = true;
    }
    return busy;
  }

  private velocities(): Map<string, number> {
    return new Map([...this.tracks].map(([s, t]) => [s, t.velocity]));
  }

  private aim(t: Track, target: number) {
    t.lo = Math.max(0, Math.min(t.lo, t.value, target, t.target));
    t.hi = Math.min(1, Math.max(t.hi, t.value, target, t.target));
    t.target = target;
  }
}

/** One spring step of a track: it never passes its target and stays within its bounds. */
function advance(t: Track, dt: number) {
  const before = t.value - t.target;
  const next = springStep(t.value, t.velocity, t.target, omegaFor(t.kind), dt);
  const after = next.value - t.target;
  const crossed = before !== 0 && Math.sign(after) !== Math.sign(before) && Math.abs(after) > 0;
  if (crossed || (Math.abs(after) < EPS && Math.abs(next.velocity) < 0.01)) {
    Object.assign(t, { value: t.target, velocity: 0, lo: t.target, hi: t.target });
    return;
  }
  t.value = Math.min(t.hi, Math.max(t.lo, next.value));
  t.velocity = t.value === next.value ? next.velocity : 0;
}

/**
 * Simulates the plan (60 steps a second) and, when two fronts overlap on the way, starts the later of the two after
 * the other has stopped. A few rounds at most; what is left is the resolver's business (end poses never overlap).
 */
export function verifyPlan(
  values: ReadonlyMap<string, number>, velocities: ReadonlyMap<string, number>, plan: readonly PlanFront[], delays: Map<string, number>,
  check: (k: ReadonlyMap<string, number>) => [string, string] | null,
): Map<string, number> {
  const out = new Map(delays);
  const byId = new Map(plan.map((f) => [f.source, f]));
  for (let round = 0; round < 6; round++) {
    const hit = simulate(values, velocities, plan, out, check);
    if (!hit) break;
    const [a, b] = hit.pair.map((s) => byId.get(s));
    // Only fronts of this plan can be held back; the later one waits until the earlier one is done.
    const movers = [a, b].filter((f): f is PlanFront => !!f);
    if (!movers.length) break;
    const later = movers.reduce((x, y) => ((out.get(y.source) ?? 0) > (out.get(x.source) ?? 0) ? y : x));
    const other = movers.find((f) => f !== later);
    const after = other ? (out.get(other.source) ?? 0) + TRANSITION[other.kind] : hit.time;
    if (after <= (out.get(later.source) ?? 0)) break;
    out.set(later.source, after);
  }
  return out;
}

function simulate(
  values: ReadonlyMap<string, number>, velocities: ReadonlyMap<string, number>, plan: readonly PlanFront[], delays: ReadonlyMap<string, number>,
  check: (k: ReadonlyMap<string, number>) => [string, string] | null,
): { pair: [string, string]; time: number } | null {
  const a = new FrontAnimator();
  const all = new Map<string, Retarget>();
  for (const [s, v] of values) all.set(s, { kind: plan.find((f) => f.source === s)?.kind ?? "turn", target: v, order: 0 });
  a.retarget(all, { reduced: true });
  const tracks = (a as unknown as { tracks: Map<string, Track> }).tracks;
  for (const [s, v] of velocities) {
    const t = tracks.get(s);
    if (t) t.velocity = v;
  }
  for (const f of plan) {
    const t = tracks.get(f.source);
    if (!t) continue;
    const d = delays.get(f.source) ?? 0;
    if (d <= 0) Object.assign(t, { target: f.to, lo: Math.min(t.value, f.to), hi: Math.max(t.value, f.to) });
    else t.next = { target: f.to, at: d };
  }
  const dt = 1 / 60;
  for (let i = 1; i <= 240; i++) {
    const busy = a.step(dt);
    if (i % 2 === 0) {
      const pair = check(a.values());
      if (pair) return { pair, time: i * dt };
    }
    if (!busy) break;
  }
  return null;
}
