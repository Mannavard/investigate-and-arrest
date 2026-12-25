/**
 * Core: a car driven along a Path the way the street's traffic drives — up to its speed, slowing into
 * turns and to the kerb, stopping at the line on red, braking for anything its body would touch a little
 * further along the path (asked of the world: cars, people, animals), and out from the kerb only into a
 * gap. It is a body in the world while it drives. It knows nothing of who drives or why.
 */
import { T, type City } from '../gen';
import type { Signal } from '../props';
import { toLocal, toWorld, type Pt } from '../engine/geom';
import { overlap } from '../engine/shapes';
import type { Body, World } from '../engine/world';
import { besideMe, boxTaken, crossingAhead, speedOf, staysPut, walkersOn } from './ahead';
import { BRAKES_FOR, CAR, CAR_L, CAR_W, KEEP, Layer } from './bodies';
import { planRound } from './round';
import { SHIFT, Stops, angleOf, bands, block, boxOf, findLane, kerbFree, wayOut, laneAt, laneOfLat, lanesOf, latOf, pt, longOf, sgn, stripAt, type H, type Spot, type TLane } from './roads';
import { laterPath, route, slide, straight, type Path } from './route';

/** See Driver.save. */
export interface DriveSave { at: Spot; left: number; v: number }

export interface Roads { lanes: TLane[]; light(horiz: boolean): Signal; stops: Stops }

/** How far ahead along its path it looks for what's in the way (px). */
const LOOK = 110;
/** How far short of a car that stands there for good it stops: room to pull out round it. */
export const BERTH = 34;
/** Behind a car in a queue. */
const QUEUE = 8;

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
  /** What it is braking for now, and how far off along the path that is. */
  block: Body[] = [];
  blockAt = Infinity;
  /** How long it has stood behind that. */
  held = 0;
  /** Going round something: till here along the path. */
  private rounding = 0;
  /** Out in another lane, or moving back: those behind leave it room. */
  get swinging() { return this.rounding > 0 || this.held > 2; }

  /** It stays where it is: no drive, or done with it (others go round it, see ahead.ts). */
  get stands() { return !this.path || this.arrived; }
  /** Its place at the kerb has been taken by a car that stays there. */
  get shutOut() { return this.held > 4 && this.halts && !!this.path && this.path.end - this.s < 200 && this.block.every((b) => staysPut(b)); }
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
    this.held = 0;
    this.rounding = 0;
    this.block = [];
    this.pose();
  }

  get arrived(): boolean {
    const P = this.path;
    if (!P) return false;
    return this.halts ? this.s >= P.end - 0.3 && this.v < 3 : this.s >= P.end;
  }
  /** The lane it is on, on a straight; null in a turn or a slide. */
  get onLane() { return this.path?.run[this.k] ?? null; }
  /** In a left turn, past the point where it waits for a gap: what comes the other way lets it finish. */
  get leftAcross() { return !!this.path?.yields.some((y) => this.s > y.s + 0.5 && this.s < y.s + 150 && (this.path!.turn[this.k] || this.s < y.s + 8)); }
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
    for (let i = this.k; i < P.s.length && P.s[i] - this.s < 90; i++) want = Math.min(want, P.vlim[i] + (P.s[i] - this.s) * 1.3);
    // Red lights; on yellow, a car that can still stop comfortably does. A stop sign: stop at the line,
    // in when the crossing is its turn.
    this.stops = roads.stops;
    if (this.turn && this.s > this.turn.end) this.letGo();
    for (const g of P.gates) {
      const d = g.s - this.s;
      const left = P.yields.some((y) => y.s > g.s && y.s < g.end);
      // Its left turn stays its till it is through.
      if (left && d < -2 && this.s < g.end) roads.stops.askLeft(g.key, this);
      if (d < -2 || d > 90) continue;
      if (!g.lit && this.turn?.key === g.key) continue;
      // No room on the far side: it waits at the line, not in the middle of the crossing.
      if (d < 40 && (this.jammedAt(P, g.end) || boxTaken(this.world, this.body, boxOf(g.key), this.a) || this.walkers(P, g) || (left && !roads.stops.askLeft(g.key, this)))) { want = Math.min(want, Math.max(0, (d - 2) * 1.6)); continue; }
      if (!g.lit) {
        if (d < 7 && this.v < 6 && roads.stops.ask(g.key, g.horiz, this, Math.sign(Math.cos(this.a) + Math.sin(this.a)), left)) { this.letGo(); this.turn = { key: g.key, end: g.end }; continue; }
        want = Math.min(want, Math.max(0, (d - 2) * 1.6));
        continue;
      }
      const sig = roads.light(g.horiz);
      if (sig === 'r' || (sig === 'y' && d > (this.v * this.v) / 280 + 4)) want = Math.min(want, Math.max(0, (d - 2) * 1.6));
    }
    // A lane change: into a gap.
    let wait: Body | null = null;
    for (const m of P.merges) {
      const d = m.s - this.s;
      if (d <= -1 || d >= 60) continue;
      const by = this.beside(m);
      if (!by) continue;
      want = Math.min(want, Math.max(0, (d - 1) * 1.6));
      wait = by;
    }
    // Side by side with one that stands too — waiting to change over the other way, as like as not: one of them goes on a car's length first.
    this.abreast = wait && this.v < 2 && speedOf(wait) < 2 ? this.abreast + dt : 0;
    if (this.abreast > 1.5 && this.body && wait!.id > this.body.id && this.changeLater(wait!)) return;
    // A left turn: into the oncoming lane only through a gap.
    for (const y of P.yields) {
      const d = y.s - this.s;
      if (d < -1 || d > 90) continue;
      if (this.oncoming(y)) want = Math.min(want, Math.max(0, (d - 1) * 1.6));
    }
    const people = crossingAhead(this.world, this.body, this.x, this.y, this.v, 70, (d) => P.poseAt(this.s + d, this.k), !this.onLane || this.crossing);
    if (people < Infinity) want = Math.min(want, Math.max(0, (people - 8) * 1.8));
    want = Math.min(want, this.clearAhead(P), this.gapToPullOut(roads));
    if (this.goRound(dt)) return;
    this.v += Math.max(-240 * dt, Math.min(70 * dt, want - this.v));
    if (this.v < 0) this.v = 0;
    this.s = Math.min(P.end, this.s + this.v * dt);
    this.pose();
  }

  /** In a crossing, or about to be: past its line and not out of it yet. */
  get crossing() { return !!this.path?.gates.some((g) => this.s > g.s - 20 && this.s < g.end); }
  /** A car standing where it would come out of the crossing. */
  private jammedAt(P: Path, s: number) {
    return s < P.end && this.world.touching(CAR, P.poseAt(s, this.k), Layer.CAR | Layer.PARKED, this.body, KEEP).some((b) => speedOf(b) < 6);
  }

  /**
   * Stood behind something that is there for good, it goes round; too close to swing out, it first backs up
   * a little. Met head-on out there, it backs up too, and the other goes by. True: it moved backwards.
   */
  private goRound(dt: number): boolean {
    const P = this.path!;
    if (this.rounding && this.s >= this.rounding) this.rounding = 0;
    this.held = this.v < 2 && this.blockAt < BERTH + 12 ? this.held + dt : 0;
    if (!this.held || !this.body) return false;
    if (this.rounding) return this.held % 12 > 4 && this.held % 12 < 9 && this.s > 4 && this.backUp(dt);
    const stays = this.block.map((b) => staysPut(b));
    if (stays.includes(false) || (stays.includes(null) && this.held < 8) || this.held < 1.2) return false;
    const r = P.run[this.k];
    if (!r) return false;
    // Not every step: the look for a way takes a while, and nothing changes that fast.
    if (Math.floor(this.held / 0.5) !== Math.floor((this.held - dt) / 0.5)) {
      const R = planRound(this.world, this.body, r.h, r.road, this.block, true);
      const s = R && this.sAt(P, r, longOf(r.h, R.x[R.x.length - 1], R.y[R.y.length - 1]));
      if (R && s) {
        const end = R.end;
        R.join(P, s);
        this.path = R;
        this.s = 0; this.k = 0; this.held = 0;
        this.rounding = end;
        return false;
      }
    }
    return this.blockAt < BERTH - 4 && this.held > 2 && this.backUp(dt);
  }
  /** Where along its straight the path comes to `long`; null if it turns off or ends before. */
  private sAt(P: Path, r: { h: H; road: number }, long: number, over = false): number | null {
    const d = sgn(r.h);
    for (let i = this.k; i < P.s.length; i++) {
      const q = P.run[i];
      // (`over`: its own change of lanes on the way does not count.)
      if (over && !q && !P.turn[i]) continue;
      if (!q || q.h !== r.h || q.road !== r.road) return null;
      if ((longOf(r.h, P.x[i], P.y[i]) - long) * d >= 0) return P.s[i];
    }
    return null;
  }
  private backUp(dt: number): boolean {
    const P = this.path!;
    if (this.world.any(CAR, P.poseAt(this.s - 14, this.k), BRAKES_FOR, this.body, 0) && !this.world.any(CAR, this, BRAKES_FOR, this.body, 0)) return false;
    this.v = 0;
    this.s -= 12 * dt;
    this.pose();
    return true;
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
    // Those it is closer to than it keeps: it may go by them, but not into them.
    const close = new Set(this.world.touching(CAR, here, BRAKES_FOR, me, KEEP));
    const inside = new Set(this.world.touching(CAR, here, Layer.CAR | Layer.PARKED, me));
    for (const b of close) if (!(b.layer & (Layer.CAR | Layer.PARKED)) && besideMe(here, b)) inside.add(b);
    this.block = [];
    this.blockAt = Infinity;
    // A path that runs off its end at speed: on past it, along the lane it joins.
    const over = this.halts ? 0 : LOOK;
    for (let i = this.k; i < P.s.length + over / 4; i += 2) {
      const s = i < P.s.length ? P.s[i] : P.end + (i - P.s.length + 1) * 4;
      const d = s - this.s;
      if (d < 1) continue;
      if (d > LOOK) break;
      const at = P.poseAt(s, Math.min(i, P.s.length - 1));
      const hit = this.world.touching(CAR, at, BRAKES_FOR, me, KEEP)
        .filter((b) => !inside.has(b) && ((!close.has(b) && !(this.rounding && staysPut(b))) || overlap(CAR, at, b.shape, b)) && !this.yieldsToMe(b) && !this.waitsBehind(b)
          // One going the other way it may pass as near as it likes, so it does not touch.
          && (Math.cos(b.a - at.a) > -0.7 || overlap(CAR, at, b.shape, b)));
      if (!hit.length) continue;
      this.block = hit;
      this.blockAt = d;
      const onLane = !this.rounding && !!P.run[this.k];
      return Math.max(0, (d - (!onLane ? 3 : hit.some((b) => staysPut(b) || (b.owner instanceof Driver && b.owner.swinging)) ? BERTH : QUEUE)) * 1.8);
    }
    return Infinity;
  }

  /**
   * A car it is already in front of, in that car's way, and that can still stop short of it: that car
   * waits for this one (the traffic brakes for what is ahead), so this one goes on. Without it, a car
   * across another's lane and the car it stopped would each wait for the other for good.
   */
  private yieldsToMe(b: Body): boolean {
    if (!(b.layer & Layer.CAR) || staysPut(b)) return false;
    const v = speedOf(b);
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
    if (speedOf(b) > 1) return false;
    return (b.x - this.x) * Math.cos(this.a) + (b.y - this.y) * Math.sin(this.a) < 0;
  }

  /**
   * Something on the oncoming lanes (an avenue has two) at the point a left turn crosses them, or coming up
   * too fast to leave a gap, or already past its line and on the way in.
   */
  private oncoming(y: Path['yields'][number]): boolean {
    const d = sgn(y.h);
    const box = bands(y.h).find(([a, b]) => y.at >= a && y.at <= b);
    const line = box ? Math.abs(y.at - (d > 0 ? box[0] : box[1])) + 3 * T : 0;
    for (let k = 0; k < lanesOf(y.h, y.road); k++) if (this.inLane(y.h, laneAt(y.h, y.road, k), y.at - d * 330, y.at + d * 60).some((b) => {
      const t = (y.at - longOf(y.h, b.x, b.y)) * d, v = speedOf(b);
      return t > -(CAR_L / 2 + 26) && (t < CAR_L / 2 + 26 + v * 2.4 || (v > 2 && t < line + CAR_L / 2));
    })) return true;
    return false;
  }
  /** Cars on this lane line, going its way, between two points along it. */
  private inLane(h: H, lat: number, from: number, to: number): Body[] {
    const [ax, ay] = pt(h, Math.min(from, to), lat - 5), [bx, by] = pt(h, Math.max(from, to), lat + 5), a = angleOf(h);
    return this.world.inRect(ax, ay, bx, by, Layer.CAR, this.body).filter((b) => Math.abs(latOf(h, b.x, b.y) - lat) < 15 && Math.cos(b.a - a) > 0.8);
  }
  /** Somebody in the lane it wants to move over into: alongside, or coming up behind. */
  private beside(m: Path['merges'][number]): Body | null {
    const d = sgn(m.h), me = longOf(m.h, this.x, this.y);
    return this.inLane(m.h, m.lat, me - d * 200, me + d * 80).find((b) => {
      const t = (longOf(m.h, b.x, b.y) - me) * d, v = speedOf(b);
      return t > -(CAR_L + 12 + Math.max(0, v - this.v * 0.5) * 1.6) && t < CAR_L + 12;
    }) ?? null;
  }
  /** How long it has stood beside a car in the lane it wants. */
  private abreast = 0;
  /** Changes over a car's length further on, if there is road for it before its turn. */
  private changeLater(b: Body): boolean {
    const P = this.path!, r = P.run[this.k];
    if (!r) return false;
    const long = longOf(r.h, this.x, this.y), k = laneOfLat(r.h, r.road, latOf(r.h, this.x, this.y));
    const on = Math.max(20, (longOf(r.h, b.x, b.y) - long) * sgn(r.h) + CAR_L + 16);
    const R = laterPath(r.h, r.road, long, k, 1 - k, on);
    const end = R.x.length - 1, s = this.sAt(P, r, longOf(r.h, R.x[end], R.y[end]), true);
    if (!s) return false;
    R.join(P, s);
    this.path = R;
    this.s = 0; this.k = 0; this.abreast = 0;
    return true;
  }
  /** People on the crosswalks it is to drive over: it lets them finish, at its line. */
  private walkers(P: Path, g: Path['gates'][number]) {
    const a = P.poseAt(g.s + CAR_L / 2 + 20, this.k), b = P.poseAt(Math.min(P.end, g.end - CAR_L / 2 - 18), this.k);
    return walkersOn(this.world, a.x, a.y) || walkersOn(this.world, b.x, b.y);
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
    const busy = L?.cars.some((c) => { if (c.out) return false; const t = (me - c.p) * sgn(fr.h); return t > -(CAR_L + 8) && t < CAR_L + 30 + c.v * 1.1; });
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

  // ---- saves ----

  /**
   * The drive as a save keeps it: the lane it is on, or comes to next out of a turn (a few car's lengths at
   * most), and how far is left from there; null — only the kerb it pulls in to is ahead.
   */
  save(): DriveSave | null {
    const P = this.path;
    if (!P || this.arrived) return null;
    for (let i = this.k; i < P.s.length; i++) {
      const r = P.run[i];
      if (r) return { at: { ...r, long: longOf(r.h, P.x[i], P.y[i]), lat: latOf(r.h, P.x[i], P.y[i]) }, left: P.end - P.s[i], v: this.v };
    }
    return null;
  }
  /** On along the lane to `to`, as it was. False: no way there from here but round the block — it was as good as there. */
  resume(d: DriveSave | null, to: Spot): boolean {
    const P = d && route(d.at, false, to);
    if (!P || P.end > d.left + 200) return false;
    this.standAt(d.at);
    this.follow(P, { v: d.v });
    return true;
  }
  /** Stood here, square to the road. */
  standAt(s: Spot) {
    const [x, y] = pt(s.h, s.long, s.lat);
    this.path = null;
    Object.assign(this, { x, y, a: angleOf(s.h), v: 0 });
    this.sync();
  }

  // ---- changing the drive ----

  /**
   * Pull in at the first kerb ahead it can still stop at: a free spot within a block or so, else
   * double-parked. The path is cut there. Null if the drive has nowhere left to stop.
   */
  pullOver(city: City): Spot | null {
    const P = this.path;
    if (!P) return null;
    const minS = this.s + Math.max(30, (this.v * this.v) / 400 + 10);
    let fallback: { i: number; c: number; r: { h: H; road: number }; way: boolean } | null = null;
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
      if (!kerbFree(city, r.h, r.road, c, this.world)) { if (!fallback || (!fallback.way && wayOut(city, r.h, r.road, c))) fallback = { i, c, r, way: wayOut(city, r.h, r.road, c) }; continue; }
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
