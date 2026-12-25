/**
 * Core: a cab for hire. A yellow cab is one of the street's cars until someone at the kerb hails: then
 * the nearest free cab that can reach him leaves the traffic, pulls in beside him and waits. He walks
 * round to its rear door on the kerb side, the door swings open, he gets in, it shuts; given a kerb to go
 * to, it drives there the way the traffic does (Driver), pulls in, lets him out and goes back into the
 * traffic.
 *
 * This is behaviour only: where the cab and its passenger are, what state it is in. What is said, the
 * menus and the pictures are the game's (game/taxi.ts, game/taxiLook.ts).
 */
import { T, type City } from '../gen';
import type { Signal } from '../props';
import type { Pt } from '../engine/geom';
import type { World } from '../engine/world';
import { Driver, type DriveSave } from './driver';
import { circle } from '../engine/shapes';
import { CAR, Layer } from './bodies';
import { footway, onPavement } from './onfoot';
import { CAR_L, kerbAt, kerbSide, laneAt, laneH, laneRoad, pt, latOf, longOf, isH, sgn, type Spot, type TCar, type TLane } from './roads';
import { pullAway, route, type Path } from './route';
import type { Traffic } from './traffic';

export const TAXI = '#c8a030';
const VMAX = 100;
const WALK = 3.2 * T;
/** A cab further than this along the roads is not sent: one comes from up the street instead. */
const SEND = 700;

export type CabState = 'off' | 'coming' | 'waiting' | 'boarding' | 'choosing' | 'riding' | 'alighting';
/** waiting: it stands at the kerb for him; seated: he is in and the door shut; there: arrived where he asked. */
export type CabEvent = 'waiting' | 'seated' | 'there';

/** The one who rides: tile coords, as main keeps the detective. */
export interface Rider { x: number; y: number; b: number; f: number; half: boolean; dx: number; dy: number; phase: number; moving: boolean }

export interface CabHost {
  city: City;
  world: World;
  traffic: Traffic;
  light(horiz: boolean): Signal;
  rider: Rider;
  on(e: CabEvent): void;
}

interface Beat { dur: number; run: (k: number) => void; done?: () => void }

/** The cab in a save. `left`: he was getting out of it, and it is one of the street's again. */
export type CabSave = { state: 'off' } | { state: 'left' } | {
  state: 'coming' | 'waiting' | 'choosing' | 'riding'; at: [number, number, number]; stop: Spot; drive: DriveSave | null; vmax: number;
  hailAt: Pt | null; toRoad: [number, number]; far: number; cancel: boolean;
};

export class Cab {
  state: CabState = 'off';
  car: Driver;
  /** Where the drive ends: the kerb spot (or double-parked in the lane). */
  stop: Spot | null = null;
  /** The rear door he uses: 0 shut … 1 open; on the kerb side (1), or the road side (-1) when a car stands against the other. */
  door = 0;
  side: 1 | -1 = 1;
  /** Where he raised his hand, and the way he faces (to the road). */
  hailAt: Pt | null = null;
  toRoad: [number, number] = [0, 1];
  /** He walked off before it came: it goes back into the traffic at the first chance. */
  cancel = false;
  /** The rider while the cab moves him: world px; shown = out of the car, on foot. */
  readonly man = { x: 0, y: 0, dx: 0, dy: 1, phase: 0, moving: false, shown: false };
  private carVmax = 90;
  /** How far he was from its stop when he hailed it (px). */
  private far = 0;
  private beats: Beat[] = [];
  private beatT = 0;

  constructor(private h: CabHost) { this.car = new Driver(h.world); }

  get x() { return this.car.x; }
  get y() { return this.car.y; }
  get a() { return this.car.a; }
  get v() { return this.car.v; }
  /** The rider is the cab's: he doesn't walk, it moves him. */
  get holds() { return this.state === 'boarding' || this.state === 'choosing' || this.state === 'riding' || this.state === 'alighting'; }
  /** For hire: the roof sign lit. */
  get free() { return this.state === 'coming' || this.state === 'waiting'; }
  get hazards() { return this.state === 'waiting' || this.state === 'boarding' || this.state === 'alighting' || this.state === 'choosing'; }
  get signal() { return this.state === 'waiting' ? 0 : this.car.signal; }
  /** How much of the drive is left (px). */
  get left() { const P = this.car.path; return P ? P.end - this.car.s : 0; }

  // ---- hailing ----

  /** The kerb the rider stands at, where a cab would stop for him; null if not at one. */
  kerb(): Spot | null {
    const r = this.h.rider;
    return r.b >= 0 ? null : kerbAt(this.h.city, r.x * T, r.y * T, 14 * T, this.h.world);
  }

  /** Send for a cab to this kerb spot. */
  hail(at: Spot): boolean {
    if (this.state !== 'off') return false;
    const { traffic } = this.h;
    let best: { P: Path; L: TLane; c: TCar } | null = null;
    for (const L of traffic.lanes) {
      const road = laneRoad(L);
      if (road < 0) continue;
      for (const c of L.cars) {
        if (c.color !== TAXI) continue;
        const P = route({ h: laneH(L), road, long: c.p, lat: L.pos }, false, at);
        if (P && P.end <= SEND && (!best || P.end < best.P.end)) best = { P, L, c };
      }
    }
    if (best) {
      this.car = new Driver(this.h.world);
      traffic.take(best.L, best.c);
      this.carVmax = best.c.vmax;
      this.car.follow(best.P, { v: best.c.v });
    } else {
      // None about: one comes round the corner from up the street.
      const L = traffic.lanes.find((l) => laneH(l) === at.h && Math.abs(l.pos - laneAt(at.h, at.road)) < 1);
      if (!L) return false;
      // Where there is room for it on the road, further off if need be.
      const p0 = [520, 600, 680, 760, 440].map((d) => Math.max(-CAR_L, Math.min(L.len + CAR_L, at.long - sgn(at.h) * d)))
        .find((p) => !L.cars.some((c) => !c.out && Math.abs(c.p - p) < CAR_L * 2) && !this.h.world.any(CAR, { x: L.horiz ? p : L.pos, y: L.horiz ? L.pos : p, a: L.horiz ? 0 : Math.PI / 2 }, Layer.CAR, null, 10));
      if (p0 === undefined) return false;
      const P = route({ h: at.h, road: at.road, long: p0, lat: L.pos }, false, at);
      if (!P) return false;
      this.carVmax = 90;
      this.car = new Driver(this.h.world);
      this.car.follow(P, { v: 70 });
    }
    this.car.vmax = VMAX;
    this.car.show(true);
    this.stop = at;
    this.state = 'coming';
    this.cancel = false;
    const r = this.h.rider;
    this.hailAt = { x: r.x * T, y: r.y * T };
    this.far = Math.hypot(...this.toStop());
    // He faces the road: away from the kerb.
    const k = -kerbSide(at.h);
    this.toRoad = isH(at.h) ? [0, k] : [k, 0];
    r.dx = this.toRoad[0];
    r.dy = this.toRoad[1];
    return true;
  }

  /** Not wanted after all. */
  dismiss() {
    this.cancel = true;
    if (this.state === 'waiting') this.leave();
  }

  /** From him to where it is to stop (px). */
  private toStop(): [number, number] {
    const st = this.stop!, r = this.h.rider;
    const [x, y] = pt(st.h, st.long, st.lat);
    return [x - r.x * T, y - r.y * T];
  }

  /**
   * One of the street's cars again: out from the kerb into a gap; let go on its way, on from where it is.
   */
  private leave() {
    const st = this.stop;
    const midway = !this.car.arrived;
    if (!midway && st) {
      const long = longOf(st.h, this.x, this.y), lat = latOf(st.h, this.x, this.y);
      this.car.follow(pullAway(st.h, st.road, long, lat), { v: 0, from: { ...st, long, lat }, halts: false });
    }
    this.h.traffic.adopt({ p: 0, v: this.v, vmax: this.carVmax, color: TAXI, model: 'sedan' }, this.car, true);
    // The next one is another car.
    this.car = new Driver(this.h.world);
    this.state = 'off';
    this.stop = null;
    this.hailAt = null;
  }

  // ---- getting in and out ----

  /** Close enough to its door to get in. */
  canBoard(): boolean {
    if (this.state !== 'waiting') return false;
    const r = this.h.rider;
    return ([1, -1] as const).some((side) => { const door = this.car.local(-6, 17 * side); return Math.hypot(r.x * T - door.x, r.y * T - door.y) < 5.5 * T; });
  }

  /** Room to open that rear door and stand by it. */
  private doorClear(side: 1 | -1) {
    return !this.h.world.any(circle(3.5), { ...this.car.local(-6, 17 * side), a: 0 }, Layer.CAR | Layer.PARKED, this.car.body);
  }

  board() {
    const r = this.h.rider;
    const m = this.man;
    Object.assign(m, { x: r.x * T, y: r.y * T, dx: r.dx, dy: r.dy, phase: r.phase, moving: false, shown: true });
    this.state = 'boarding';
    const L = (lx: number, ly: number) => this.car.local(lx, ly);
    // To the kerb-side door if he can get to it, else round to the other; never through a car on the way.
    const from = { x: m.x, y: m.y };
    let pts: Pt[] | null = null;
    for (const side of [1, -1] as const) {
      if (!this.doorClear(side)) continue;
      pts = footway(this.h.world, this.h.city, from, L(-6, 17 * side), 10 * T);
      if (pts) { this.side = side; break; }
    }
    if (!pts) { this.side = 1; pts = [from, L(-6, 17)]; }
    const sd = this.side;
    this.beats = [];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) this.beats.push(this.walk(a, b)); }
    const inward = L(0, -sd);
    const face = () => { m.dx = inward.x - this.x; m.dy = inward.y - this.y; };
    this.beats.push(
      { dur: 0.35, run: (k) => { this.door = k; m.moving = false; face(); } },
      { dur: 0.15, run: () => {} },
      this.walk(L(-6, 17 * sd), L(-6, sd), face),
      { dur: 0.3, run: (k) => { m.shown = false; this.door = 1 - k; } },
      { dur: 0.25, run: () => {}, done: () => { this.state = 'choosing'; this.h.on('seated'); } },
    );
    this.beatT = 0;
  }

  /** It stands: at its stop, at a light, in a queue — he can get out. */
  get still() { return this.state === 'choosing' || (this.state === 'riding' && this.v < 6); }

  /** Out where it stands. False: a car against either door. */
  alight(): boolean {
    const side = ([1, -1] as const).find((q) => this.doorClear(q));
    if (!side) return false;
    this.side = side;
    this.car.v = 0;
    const m = this.man;
    const L = (lx: number, ly: number) => this.car.local(lx, ly);
    const out = L(0, side);
    const seat = L(-6, side);
    const door = L(-6, 17 * side);
    // On to the pavement if it is near, round whatever stands between; else he is left standing by the door.
    const way = footway(this.h.world, this.h.city, door, (x, y) => onPavement(this.h.city, x, y), 7 * T) ?? [door];
    this.landing = way[way.length - 1];
    const face = () => { m.dx = out.x - this.x; m.dy = out.y - this.y; };
    Object.assign(m, { x: seat.x, y: seat.y, moving: false, shown: false });
    face();
    this.state = 'alighting';
    this.beats = [
      { dur: 0.35, run: (k) => { this.door = k; } },
      this.walk(seat, door, () => { m.shown = true; face(); }),
      ...(way.length > 1 ? way.slice(1).map((p, i) => this.walk(way[i], p, (k) => { this.door = i ? 0 : 1 - k; })) : [{ dur: 0.3, run: (k: number) => { this.door = 1 - k; m.moving = false; } }]),
      {
        dur: 0.35, run: () => { m.moving = false; },
        done: () => {
          const r = this.h.rider;
          Object.assign(r, { x: m.x / T, y: m.y / T, dx: m.dx, dy: m.dy, phase: m.phase, moving: false, b: -1, f: 0, half: false });
          m.shown = false;
          this.door = 0;
          this.landing = null;
          this.leave();
        },
      },
    ];
    this.beatT = 0;
    return true;
  }

  /** A walk from a to b; where it starts is read when it begins (an earlier beat may have moved him). */
  private walk(a: Pt, b: Pt, after?: (k: number) => void): Beat {
    const m = this.man;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let ph = -1;
    return {
      dur: Math.max(0.05, len / WALK),
      run: (k) => {
        if (ph < 0) ph = m.phase;
        m.x = a.x + (b.x - a.x) * k;
        m.y = a.y + (b.y - a.y) * k;
        if (len > 0.5) { m.dx = b.x - a.x; m.dy = b.y - a.y; }
        m.phase = ph + ((len * k) / T) * 4.5;
        m.moving = k < 1;
        after?.(k);
      },
    };
  }

  // ---- where to ----

  /**
   * Drive him to this kerb. 'ok'; 'turn' when it is in a turn and can't take a new way yet; 'none'
   * when there's no way there.
   */
  goTo(to: Spot): 'ok' | 'turn' | 'none' {
    let P: Path | null;
    const fromKerb = this.state === 'choosing';
    if (fromKerb) P = route(this.stop!, true, to);
    else {
      const r = this.car.onLane;
      if (!r) return 'turn';
      P = route({ h: r.h, road: r.road, long: longOf(r.h, this.x, this.y), lat: latOf(r.h, this.x, this.y) }, false, to);
    }
    if (!P) return 'none';
    this.car.vmax = VMAX;
    this.car.follow(P, fromKerb ? { v: 0, from: this.stop } : {});
    this.stop = to;
    this.state = 'riding';
    return 'ok';
  }

  /** Pull in at the first kerb ahead it can still stop at. */
  pullOver(): boolean {
    const sp = this.car.pullOver(this.h.city);
    if (sp) this.stop = sp;
    this.car.held = 0;
    return !!sp;
  }

  // ---- saves ----

  /** Getting out: the spot he is walking to (world px). */
  landing: Pt | null = null;

  save(): CabSave {
    if (this.state === 'off' || !this.stop) return { state: 'off' };
    if (this.state === 'alighting') return { state: 'left' };
    return {
      state: this.state === 'boarding' ? 'waiting' : this.state, at: [this.x, this.y, this.a], stop: this.stop,
      drive: this.state === 'coming' || this.state === 'riding' ? this.car.save() : null, vmax: this.carVmax,
      hailAt: this.hailAt, toRoad: this.toRoad, far: this.far, cancel: this.cancel,
    };
  }
  load(s: CabSave) {
    if (s.state === 'off') return;
    if (s.state === 'left') { this.h.traffic.comeIn({ p: 0, v: 0, vmax: this.carVmax, color: TAXI, model: 'sedan' }); return; }
    const [x, y, a] = s.at;
    Object.assign(this.car, { x, y, a, vmax: VMAX });
    this.stop = s.stop;
    this.carVmax = s.vmax;
    this.hailAt = s.hailAt;
    this.toRoad = s.toRoad;
    this.far = s.far;
    this.cancel = s.cancel;
    this.state = s.state;
    const moving = s.state === 'coming' || s.state === 'riding';
    const there = moving && !this.car.resume(s.drive, s.stop);
    if (there) this.car.standAt(s.stop);
    this.car.show(true);
    this.h.traffic.makeRoom(this.car.body!);
    // Pulling in when it was saved: there now.
    if (there) this.arrive();
  }

  // ---- time ----

  /** Real time: the walk to the door, the door, the waiting. */
  tick(dt: number) {
    const r = this.h.rider;
    if (this.state === 'coming' && !this.cancel && this.hailAt && (r.b >= 0 || (Math.hypot(r.x * T - this.hailAt.x, r.y * T - this.hailAt.y) > 6 * T && Math.hypot(...this.toStop()) > this.far + 6 * T))) this.cancel = true;
    if (this.state === 'waiting' && (this.cancel || r.b >= 0 || Math.hypot(r.x * T - this.x, r.y * T - this.y) > Math.max(9 * T, this.far + 5 * T))) this.leave();
    if (this.state === 'boarding' || this.state === 'alighting') {
      const b = this.beats[0];
      if (b) {
        this.beatT += dt;
        const k = Math.min(1, this.beatT / b.dur);
        b.run(k);
        if (k >= 1) { this.beats.shift(); this.beatT = 0; b.done?.(); }
      }
    }
    if (this.holds && this.state !== 'boarding') { r.x = this.x / T; r.y = this.y / T; r.b = -1; }
  }

  /** Game time (the traffic's small steps): the drive. */
  drive(dt: number) {
    if (this.state !== 'coming' && this.state !== 'riding') return;
    this.car.step(dt, { lanes: this.h.traffic.lanes, light: this.h.light, stops: this.h.traffic.stops });
    if (this.cancel && this.state === 'coming' && this.car.onLane) { this.leave(); return; }
    // Someone took its place at the kerb meanwhile: the next one along.
    if (this.car.shutOut) this.pullOver();
    if (this.car.arrived) this.arrive();
  }

  private arrive() {
    if (this.stop) this.car.squareTo(this.stop.h);
    if (this.state === 'coming') {
      if (this.cancel) { this.leave(); return; }
      this.state = 'waiting';
      this.h.on('waiting');
      return;
    }
    this.h.on('there');
    // No room at either door: he stays in and says when.
    if (!this.alight()) this.state = 'choosing';
  }
}
