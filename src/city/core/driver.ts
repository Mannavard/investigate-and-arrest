/**
 * Core: a car driven along a Path the way the street's traffic drives — up to its speed, slowing into
 * turns and to the kerb, stopping at the line on red, braking for anything its body would touch a little
 * further along the path (asked of the world: cars, people, animals), and out from the kerb only into a
 * gap. It is a body in the world while it drives. It knows nothing of who drives or why.
 */
import type { City } from '../gen';
import type { Signal } from '../props';
import { toLocal, toWorld, type Pt } from '../engine/geom';
import type { Body, World } from '../engine/world';
import { BRAKES_FOR, CAR, CAR_L, CAR_W, KEEP, Layer } from './bodies';
import { SHIFT, Stops, angleOf, block, findLane, kerbFree, laneAt, laneOfLat, lanesAt, latOf, longOf, sgn, stripAt, type H, type Spot, type TLane } from './roads';
import { slide, straight, type Path } from './route';

export interface Roads { lanes: TLane[]; light(horiz: boolean): Signal; stops: Stops }

/** How far ahead along its path it looks for what's in the way (px). */
const LOOK = 110;

export class Driver {
  x = 0;
  y = 0;
  a = 0;
  v = 0;
  vmax = 100;
  path: Path | null = null;
  /** Distance along the path, and the point it has passed. */
  s = 0;
  k = 0;
  /** Comes to a stop at the end of the path; otherwise runs off its end at speed. */
  halts = true;
  /** Its body in the world while it is out (null when it isn't). */
  body: Body | null = null;
  /** Starting from this kerb spot: waits for a gap in the lane before it noses out. */
  private from: Spot | null = null;
  /** The stop-sign crossing it has its turn at: its key, and where along the path it has left it. */
  private turn: { key: number; end: number } | null = null;
  private stops: Stops | null = null;
  /** Its turn at a stop sign given back (a new drive, or off the road). */
  private letGo() { if (this.turn) { this.stops?.leave(this.turn.key, this); this.turn = null; } }

  constructor(private world: World) {}

  /** In the world as a body (a car the others see), or out of it. */
  show(on: boolean) {
    if (on && !this.body) this.body = this.world.add(Layer.CAR, CAR, this.x, this.y, this.a, this);
    if (!on && this.body) { this.world.remove(this.body); this.body = null; this.letGo(); }
  }

  follow(P: Path, o: { v?: number; from?: Spot | null; halts?: boolean } = {}) {
    this.letGo();
    this.path = P;
    this.s = 0;
    this.k = 0;
    if (o.v !== undefined) this.v = o.v;
    this.from = o.from ?? null;
    this.halts = o.halts ?? true;
    this.pose();
  }

  get arrived(): boolean {
    const P = this.path;
    if (!P) return false;
    return this.halts ? this.s >= P.end - 0.3 && this.v < 3 : this.s >= P.end;
  }
  /** The lane it is on, on a straight; null in a turn or a slide. */
  get onLane() { return this.path?.run[this.k] ?? null; }
  /** Left (-1) or right (1) indicator: a little before it turns or slides. */
  get signal(): number {
    const P = this.path;
    if (!P || this.arrived) return 0;
    for (let i = this.k; i < P.s.length && P.s[i] - this.s < 70; i += 2) if (P.blink[i]) return P.blink[i];
    return 0;
  }

  local(lx: number, ly: number): Pt { return toWorld(this.x, this.y, this.a, lx, ly); }
  toLocal(p: Pt): [number, number] { return toLocal(this.x, this.y, this.a, p); }
  /** Stood still, square to the road. */
  squareTo(h: H) { this.a = angleOf(h); this.v = 0; this.sync(); }

  // ---- driving ----

  /** One step of `dt` game seconds. */
  step(dt: number, roads: Roads) {
    const P = this.path;
    if (!P) return;
    const left = P.end - this.s;
    let want = this.vmax;
    if (this.halts) want = Math.min(want, Math.max(0, left) * 1.5 + (left > 0.5 ? 4 : 0));
    // Turns and the kerb ahead.
    for (let i = this.k; i < P.s.length && P.s[i] - this.s < 90; i += 2) want = Math.min(want, P.vlim[i] + (P.s[i] - this.s) * 1.3);
    // Red lights; on yellow, a car that can still stop comfortably does. A stop sign: stop at the line,
    // in when the crossing is its turn.
    this.stops = roads.stops;
    if (this.turn && this.s > this.turn.end) this.letGo();
    for (const g of P.gates) {
      const d = g.s - this.s;
      if (d < -2 || d > 90) continue;
      if (!g.lit) {
        if (this.turn?.key === g.key) continue;
        if (d < 7 && this.v < 6 && roads.stops.ask(g.key, g.horiz, this)) { this.letGo(); this.turn = { key: g.key, end: g.end }; continue; }
        want = Math.min(want, Math.max(0, (d - 2) * 1.6));
        continue;
      }
      const sig = roads.light(g.horiz);
      if (sig === 'r' || (sig === 'y' && d > (this.v * this.v) / 280 + 4)) want = Math.min(want, Math.max(0, (d - 2) * 1.6));
    }
    // A left turn: into the oncoming lane only through a gap.
    for (const y of P.yields) {
      const d = y.s - this.s;
      if (d < -1 || d > 90) continue;
      if (this.oncoming(roads, y)) want = Math.min(want, Math.max(0, (d - 1) * 1.6));
    }
    want = Math.min(want, this.clearAhead(P), this.gapToPullOut(roads));
    this.v += Math.max(-240 * dt, Math.min(70 * dt, want - this.v));
    if (this.v < 0) this.v = 0;
    this.s = Math.min(P.end, this.s + this.v * dt);
    this.pose();
  }

  /**
   * Its body set down a little further along the path, point by point: the first place it would touch
   * something, and the speed that stops short of it. Cars it already overlaps, or is already closer to
   * than it keeps, it drives out of: else a car swinging in to the kerb with its tail a pixel from the
   * one stopped beside it would wait for that car, and that car for it, for good.
   */
  private clearAhead(P: Path): number {
    const me = this.body;
    const here = { x: this.x, y: this.y, a: this.a };
    const pass = new Set(this.world.touching(CAR, here, Layer.CAR, me, KEEP));
    for (let i = this.k; i < P.s.length; i += 2) {
      const d = P.s[i] - this.s;
      if (d < 1) continue;
      if (d > LOOK) break;
      const hit = this.world.touching(CAR, P.poseAt(P.s[i], i), BRAKES_FOR, me, KEEP);
      if (hit.some((b) => !pass.has(b) && !this.yieldsToMe(b) && !this.waitsBehind(b))) return Math.max(0, (d - 3) * 1.8);
    }
    return Infinity;
  }

  /**
   * A car it is already in front of, in that car's way, and that can still stop short of it: that car
   * waits for this one (the traffic brakes for what is ahead), so this one goes on. Without it, a car
   * across another's lane and the car it stopped would each wait for the other for good.
   */
  private yieldsToMe(b: Body): boolean {
    if (!(b.layer & Layer.CAR)) return false;
    const v = (b.owner as { v?: number } | null)?.v ?? 0;
    const ux = Math.cos(b.a), uy = Math.sin(b.a);
    const rx = this.x - b.x, ry = this.y - b.y;
    const along = rx * ux + ry * uy;
    const across = Math.abs(-rx * uy + ry * ux);
    return along > 0 && across < CAR_W + 4 && along - CAR_L - 4 > (v * v) / (2 * 200);
  }

  /**
   * A car standing still behind it (or beside, a little back): one its tail swings near as it turns in
   * to the kerb. That car is waiting for this one; were this one to wait for it, neither would move.
   */
  private waitsBehind(b: Body): boolean {
    if (!(b.layer & Layer.CAR)) return false;
    if (((b.owner as { v?: number } | null)?.v ?? 0) > 1) return false;
    return (b.x - this.x) * Math.cos(this.a) + (b.y - this.y) * Math.sin(this.a) < 0;
  }

  /** Something on the oncoming lanes (an avenue has two) at the point a left turn crosses them, or coming up too fast to leave a gap. */
  private oncoming(roads: Roads, y: Path['yields'][number]): boolean {
    return lanesAt(roads.lanes, y.h, y.road).some((L) => L.cars.some((c) => { const t = (y.at - c.p) * sgn(y.h); return t > -(CAR_L / 2 + 26) && t < CAR_L / 2 + 26 + c.v * 2.4; }));
  }

  /** Out from the kerb only into a gap: nothing alongside, and what's coming up behind far enough back for its speed. */
  private gapToPullOut(roads: Roads): number {
    const fr = this.from;
    if (!fr) return Infinity;
    const lane = laneAt(fr.h, fr.road);
    // The gap is chosen before it moves. Once it has started out it goes on: the car coming up
    // behind now brakes for it, and stopping half out would leave each waiting for the other.
    if (this.s > 2 || Math.abs(latOf(fr.h, this.x, this.y) - lane) < 10) { this.from = null; return Infinity; }
    const L = findLane(roads.lanes, fr.h, fr.road);
    const me = longOf(fr.h, this.x, this.y);
    const busy = L?.cars.some((c) => { const t = (me - c.p) * sgn(fr.h); return t > -(CAR_L + 8) && t < CAR_L + 30 + c.v * 1.1; });
    return busy ? 0 : Infinity;
  }

  private pose() {
    const P = this.path!;
    this.k = P.at(this.s, this.k);
    if (P.s.length < 2) return;
    const q = P.poseAt(this.s, this.k);
    this.x = q.x;
    this.y = q.y;
    this.a = q.a;
    this.sync();
  }
  private sync() { if (this.body) this.world.move(this.body, this.x, this.y, this.a); }

  // ---- changing the drive ----

  /**
   * Pull in at the first kerb ahead it can still stop at: a free spot within a block or so, else
   * double-parked. The path is cut there. Null if the drive has nowhere left to stop.
   */
  pullOver(city: City): Spot | null {
    const P = this.path;
    if (!P) return null;
    const minS = this.s + Math.max(30, (this.v * this.v) / 400 + 10);
    let fallback: { i: number; c: number; r: { h: H; road: number } } | null = null;
    for (let i = this.k; i < P.x.length; i += 2) {
      if (P.s[i] < minS) continue;
      if (P.s[i] > minS + 520 && fallback) break;
      const r = P.run[i];
      if (!r) continue;
      const long0 = longOf(r.h, P.x[i], P.y[i]);
      const c = long0 + sgn(r.h) * SHIFT;
      // The slide needs SHIFT px of straight lane on the same road.
      let ok = P.s[i] + SHIFT <= P.end;
      for (let j = i; ok && j < P.x.length && P.s[j] <= P.s[i] + SHIFT; j++) { const q = P.run[j]; if (!q || q.h !== r.h || q.road !== r.road) ok = false; }
      if (!ok) continue;
      const rg = block(r.h, c);
      if (!rg || c < rg[0] || c > rg[1] || !block(r.h, long0)) continue;
      if (!kerbFree(city, r.h, r.road, c)) { fallback ??= { i, c, r }; continue; }
      return this.cutTo(i, r, stripAt(r.h, r.road), c);
    }
    return fallback ? this.cutTo(fallback.i, fallback.r, laneAt(fallback.r.h, fallback.r.road), fallback.c) : null;
  }
  private cutTo(i: number, r: { h: H; road: number }, lat: number, c: number): Spot {
    const P = this.path!;
    // From the lane it is in at that point (an avenue's inner one, maybe).
    const lane = latOf(r.h, P.x[i], P.y[i]);
    const k = laneOfLat(r.h, r.road, lane);
    P.cut(i);
    const long0 = longOf(r.h, P.x[i], P.y[i]);
    if (Math.abs(lat - lane) > 0.5) slide(P, r.h, long0, lane, lat, 1);
    else straight(P, r.h, r.road, long0, c, k);
    return { h: r.h, road: r.road, long: c, lat };
  }
}
