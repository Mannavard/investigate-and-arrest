/**
 * Core: the street's traffic. Every road has a lane each way (right-hand); each lane carries a few cars
 * that run its length and come round again from the map's edge. A car keeps its distance to the one
 * ahead in its lane, stops at the line on red (on yellow only if it comfortably can), and brakes for
 * anything its body would touch a little ahead — people, animals, a car across its way — asking the
 * world (engine/world.ts) rather than a list of who is where.
 *
 * Parked cars are bodies too (static). Something that leaves the traffic (a cab answering a hail) is
 * taken out with `take` and handed back with `put`.
 */
import { MH, MW, NX, NY, T, roadWX, roadWY, roadX, roadY, type City } from '../gen';
import type { Signal } from '../props';
import type { Body, World } from '../engine/world';
import { besideMe, boxTaken, crossingAhead, speedOf, staysPut, walkersOn } from './ahead';
import { BRAKES_FOR, CAR, CAR_L, Layer } from './bodies';
import { BERTH, Driver } from './driver';
import { HS, Stops, angleOf, boxOf, crossKey, findLane, isAve, isH, laneAt, laneH, laneOfLat, laneRoad, lanesOf, latOf, litAt, longOf, roadAt, widthOf, type H, type TCar, type TLane } from './roads';
import { planRound } from './round';
import { pullAway, turnPath, type Path } from './route';
import { MODELS, flashes, modelFor, type ModelId } from './models';

const TAXI = '#c8a030';
/** How long a call lasts, and how far apart calls come (game s). */
const CALL = 70;
/** Lanes whose first car is sure to be one of these, so the street always has a few. */
const SURE: Record<number, ModelId> = { 1: 'police', 4: 'truck', 6: 'ambulance', 9: 'police', 12: 'truck', 14: 'police' };

/** A crossing on a lane's way: its stop line, where a car has left it behind, its key, and whether lights rule it. */
export interface Cross { s: number; end: number; key: number; lit: boolean }
export interface Lane extends TLane { stops: number[]; xs: Cross[] }
export type Car = TCar;

const COLORS = ['#5a2a2a', '#26344e', '#38383e', '#6a6a62', '#2a4a3a', '#4a3a2a', '#7a7468', '#1e1e22', '#c8a030', '#c8a030'];
/** How far ahead a car looks for something in its way (px). */
const FEELER = 70;

/** The road (and the way along it) a car standing square at a kerb is on. */
function nearestRoad(c: { x: number; y: number; a: number }): { h: H; road: number } | null {
  const h = HS.find((q) => Math.cos(angleOf(q) - c.a) > 0.7);
  if (!h) return null;
  for (let road = 0; road <= (isH(h) ? NY : NX); road++) {
    const o = latOf(h, c.x, c.y) / T - roadAt(h, road);
    if (o >= 0 && o <= widthOf(h, road)) return { h, road };
  }
  return null;
}

/** The street in a save: each car as [lane, along it, speed, top speed, colour, model, 1 — off the map; 2 — was in a turn]. */
export interface TrafficSave { clock: number; cars: [number, number, number, number, string, ModelId | 0, 0 | 1 | 2][] }

export class Traffic {
  readonly lanes: Lane[] = [];
  /** The stop-sign crossings' keeper, shared with the drivers. */
  readonly stops = new Stops();
  private bodies = new Map<Car, Body>();

  constructor(private world: World, city: City) {
    let k = 0;
    const mk = (horiz: boolean, dir: 1 | -1, pos: number, ave: boolean, road: number) => {
      const len = (horiz ? MW : MH) * T;
      const stops: number[] = [];
      const xs: Cross[] = [];
      const n = horiz ? NX : NY;
      for (let i = 0; i <= n; i++) {
        const a0 = horiz ? roadX(i) : roadY(i);
        const w = horiz ? roadWX(i) : roadWY(i);
        const s = dir > 0 ? (a0 - 3) * T - 3 : (a0 + w + 3) * T + 3;
        const [ci, cj] = horiz ? [i, road] : [road, i];
        stops.push(s);
        xs.push({ s, end: dir > 0 ? (a0 + w + 3) * T : (a0 - 3) * T, key: crossKey(ci, cj), lit: litAt(ci, cj) });
      }
      const lane: Lane = { horiz, dir, pos, stops, xs, len, cars: [] };
      this.lanes.push(lane);
      const count = 2 + (k % 2);
      for (let c = 0; c < count; c++) {
        const color = COLORS[(k * 3 + c * 7) % COLORS.length];
        // A cab is a cab; the rest are whatever the street drives, a delivery truck and a patrol among them.
        const model = color === TAXI ? 'sedan' : c === 0 && SURE[k] ? SURE[k] : modelFor(k * 31 + c * 7 + 3);
        const m = MODELS[model];
        // An avenue runs faster than a street of houses.
        const vmax = Math.min(m.vmax, (ave ? 95 : 65) + ((k * 37 + c * 53) % (ave ? 40 : 30)));
        this.put(lane, { p: ((c + 0.3 * (k % 3)) / count) * len, v: vmax, vmax, color: m.service?.color || (m.colors ? m.colors[(k + c) % m.colors.length] : color), model });
      }
      k++;
    };
    // Every lane of every road, each way (an avenue's two).
    for (let i = 0; i <= NX; i++) for (const h of ['S', 'N'] as H[]) for (let q = 0; q < lanesOf(h, i); q++) mk(false, h === 'S' ? 1 : -1, laneAt(h, i, q), isAve(h, i), i);
    for (let j = 0; j <= NY; j++) for (const h of ['E', 'W'] as H[]) for (let q = 0; q < lanesOf(h, j); q++) mk(true, h === 'E' ? 1 : -1, laneAt(h, j, q), isAve(h, j), j);
    for (const p of city.parked) world.add(Layer.PARKED, CAR, p.x, p.y, p.a ?? (p.horiz ? 0 : Math.PI / 2), p);
  }

  xy(lane: TLane, car: Car) { return lane.horiz ? { x: car.p, y: lane.pos } : { x: lane.pos, y: car.p }; }
  private angle(lane: TLane) { return lane.horiz ? (lane.dir > 0 ? 0 : Math.PI) : lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }

  /** Out of the traffic (its body goes too). */
  take(lane: TLane, car: Car) {
    const i = lane.cars.indexOf(car);
    if (i >= 0) lane.cars.splice(i, 1);
    this.release(car);
    const b = this.bodies.get(car);
    if (b) { this.world.remove(b); this.bodies.delete(car); }
  }
  /** Into a lane's traffic. */
  put(lane: TLane, car: Car) {
    lane.cars.push(car);
    const { x, y } = this.xy(lane, car);
    this.bodies.set(car, this.world.add(Layer.CAR, CAR, x, y, this.angle(lane), car));
  }
  /** Into the lane of heading h on road `road`. */
  join(h: H, road: number, car: Car, lat?: number) { const L = findLane(this.lanes, h, road, lat === undefined ? 0 : laneOfLat(h, road, lat)); if (L) this.put(L as Lane, car); }

  // ---- off the lane line: turns, going round, pulling away ----

  /** Cars driven along a path for a while (a turn, round something, out from the kerb), then lane cars again. */
  readonly paths: { car: Car; drv: Driver; soon: boolean }[] = [];

  /**
   * One of the traffic's cars that `drv` drives now: when its path is done (`soon`: as soon as it is on a lane
   * line) it is a lane car. If the path ends at a kerb, it pulls out from there.
   */
  adopt(car: Car, drv: Driver, soon = false) { drv.vmax = car.vmax; this.paths.push({ car, drv, soon }); }

  /** Out of its lane and along this path. */
  private onto(lane: Lane, car: Car, P: Path) {
    const { x, y } = this.xy(lane, car);
    this.take(lane, car);
    const drv = new Driver(this.world);
    Object.assign(drv, { x, y, a: this.angle(lane) });
    drv.follow(P, { v: car.v, halts: false });
    drv.show(true);
    car.held = 0;
    this.adopt(car, drv);
  }

  private stepPaths(dt: number, light: (horiz: boolean) => Signal) {
    for (let i = this.paths.length - 1; i >= 0; i--) {
      const { car, drv, soon } = this.paths[i];
      drv.step(dt, { lanes: this.lanes, light, stops: this.stops });
      car.v = drv.v;
      const r = drv.onLane;
      if (!drv.arrived && !(soon && r && !drv.crossing)) continue;
      if (!r) {
        // Ended at a kerb: out again, when there is a gap.
        const near = nearestRoad(drv);
        if (near) drv.follow(pullAway(near.h, near.road, longOf(near.h, drv.x, drv.y), latOf(near.h, drv.x, drv.y)), { v: 0, from: { ...near, long: longOf(near.h, drv.x, drv.y), lat: latOf(near.h, drv.x, drv.y) }, halts: false });
        this.paths[i].soon = true;
        continue;
      }
      this.paths.splice(i, 1);
      drv.show(false);
      car.p = longOf(r.h, drv.x, drv.y);
      this.join(r.h, r.road, car, latOf(r.h, drv.x, drv.y));
    }
  }

  /** Every car of the street's as it stands now, the ones on a path too (not those out of sight past the map's edge). */
  *each(): Generator<{ car: Car; x: number; y: number; a: number; signal: number }> {
    for (const lane of this.lanes) {
      const a = this.angle(lane);
      for (const car of lane.cars) if (!car.out) { const { x, y } = this.xy(lane, car); yield { car, x, y, a, signal: 0 }; }
    }
    for (const { car, drv } of this.paths) yield { car, x: drv.x, y: drv.y, a: drv.a, signal: drv.signal };
  }

  /** The plows' say at each crossing they come up to: the heading to go on by, or null for straight on. */
  chooser: ((lane: Lane, car: Car, x: Cross) => H | null) | null = null;

  /** Game seconds the traffic has run (calls come and go on it). */
  private clock = 0;
  private release(car: Car) { if (car.pass !== undefined) { this.stops.leave(car.pass, car); car.pass = undefined; } }

  /** In again from the map's edge, if nobody is in the way there. */
  private enter(lane: Lane, car: Car) {
    const body = this.bodies.get(car)!;
    const { x, y } = this.xy(lane, car);
    const a = this.angle(lane);
    if (lane.cars.some((c) => c !== car && !c.out && (c.p - car.p) * lane.dir < CAR_L * 2.5 && (c.p - car.p) * lane.dir > -CAR_L * 1.5)) return;
    if (this.world.any(CAR, { x: x + Math.cos(a) * CAR_L, y: y + Math.sin(a) * CAR_L, a }, Layer.CAR, body, 4)) return;
    car.out = undefined;
    car.v = car.vmax * 0.8;
    body.off = false;
    this.world.move(body, x, y, a);
  }

  /** A car standing where one would come out of crossing `x`. */
  private jammed(lane: Lane, me: Body, x: Cross) {
    const p = x.end + (lane.dir * CAR_L) / 2;
    return this.world.touching(CAR, { x: lane.horiz ? p : lane.pos, y: lane.horiz ? lane.pos : p, a: me.a }, Layer.CAR | Layer.PARKED, me, 2).some((b) => speedOf(b) < 6);
  }

  /** People on the crosswalks this side and that side of crossing `x`, on its way. */
  private walkers(lane: Lane, x: Cross) {
    return [x.s + lane.dir * 21, x.end - lane.dir * 18].some((p) => walkersOn(this.world, lane.horiz ? p : lane.pos, lane.horiz ? lane.pos : p));
  }

  /** Round the corner at crossing `x`, out on heading `out`. */
  private turn(lane: Lane, car: Car, x: Cross, out: H): boolean {
    const h = laneH(lane), road = laneRoad(lane);
    if (road < 0) return false;
    this.onto(lane, car, turnPath(h, road, car.p, laneOfLat(h, road, lane.pos), Math.floor(x.key / 32), x.key % 32, out));
    return true;
  }

  /** Past what stands in the lane for good, by the lane beside; too close to swing out, it backs up a little first. True: it is off its lane line, or moving back. */
  private goRound(lane: Lane, car: Car, body: Body, block: Body[], d: number, dt: number): boolean {
    const stays = block.map((b) => staysPut(b));
    if (!stays.length || stays.includes(false) || (stays.includes(null) && car.held! < 8)) return false;
    // Not every step: the look for a way takes a while.
    if (Math.floor(car.held! / 0.5) !== Math.floor((car.held! - dt) / 0.5)) {
      const P = planRound(this.world, body, laneH(lane), laneRoad(lane), block, false);
      if (P) { this.onto(lane, car, P); return true; }
    }
    if (d > BERTH - 4 || car.held! < 2) return false;
    const back = { x: body.x - Math.cos(body.a) * 14, y: body.y - Math.sin(body.a) * 14, a: body.a };
    if (this.world.any(CAR, back, BRAKES_FOR, body)) return false;
    car.p -= lane.dir * 12 * dt;
    const q = this.xy(lane, car);
    this.world.move(body, q.x, q.y, body.a);
    return true;
  }

  /** Out of sight, to come in again from its road's start when there is room. */
  private sendOff(lane: TLane, car: Car) {
    this.release(car);
    car.out = true;
    car.chose = undefined;
    car.p = lane.dir > 0 ? -CAR_L : lane.len + CAR_L;
    const body = this.bodies.get(car);
    if (body) body.off = true;
  }
  /** One more car for the street, from the map's edge. */
  comeIn(car: Car) { const L = this.lanes[0]; this.put(L, car); this.sendOff(L, car); }
  /** Whatever of the street's stands where this one has been put comes round again. */
  makeRoom(body: Body) {
    const hit = new Set(this.world.touching(body.shape, body, Layer.CAR, body, 4).map((b) => b.owner));
    for (const lane of this.lanes) for (const car of lane.cars) if (hit.has(car)) this.sendOff(lane, car);
  }

  // ---- saves ----

  save(): TrafficSave {
    const cars: TrafficSave['cars'] = [];
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const add = (lane: TLane, car: Car, p: number, how: 0 | 1 | 2) => cars.push([this.lanes.indexOf(lane as Lane), r2(p), r2(car.v), car.vmax, car.color, car.model ?? 0, how]);
    for (const lane of this.lanes) for (const car of lane.cars) add(lane, car, car.p, car.out ? 1 : 0);
    // In a turn or round something: on the lane it comes out on.
    for (const { car, drv } of this.paths) {
      const at = drv.save()?.at, lane = at && findLane(this.lanes, at.h, at.road, laneOfLat(at.h, at.road, at.lat));
      if (lane) add(lane, car, at.long, 2); else add(this.lanes[0], car, 0, 1);
    }
    return { clock: r2(this.clock), cars };
  }
  load(s: TrafficSave) {
    for (const lane of this.lanes) for (const car of [...lane.cars]) this.take(lane, car);
    this.clock = s.clock;
    for (const [l, p, v, vmax, color, model, how] of s.cars) {
      const lane = this.lanes[l], car: Car = { p, v, vmax, color, model: model || undefined };
      this.put(lane, car);
      const body = this.bodies.get(car)!;
      if (how === 1 || (how === 2 && this.world.any(body.shape, body, Layer.CAR, body, 4))) this.sendOff(lane, car);
    }
  }

  /** One step of `dt` game seconds. */
  step(dt: number, light: (horiz: boolean) => Signal) {
    this.clock += dt;
    this.stops.clock = this.clock;
    this.stepPaths(dt, light);
    for (const lane of this.lanes) {
      const sig = light(lane.horiz);
      const a = this.angle(lane);
      for (const car of lane.cars) if (car.out) this.enter(lane, car);
      const ordered = lane.cars.filter((c) => !c.out).sort((x, y) => (x.p - y.p) * lane.dir);
      ordered.forEach((car, i) => {
        const ahead = ordered[i + 1];
        const body = this.bodies.get(car)!;
        if (car.model && flashes(car.model)) {
          // Now and then a call: lights on for a minute or so, then back to the round.
          const tick = Math.floor((this.clock + (car.vmax * 13) % CALL) / CALL);
          const h = Math.imul(tick + car.vmax * 7, 2654435761) >>> 0;
          car.siren = h % 100 < (car.model === 'police' ? 30 : 45);
        }
        let wary = false;
        let want = car.siren ? car.vmax + 35 : car.vmax;
        const front = car.p + (lane.dir * CAR_L) / 2;
        // Its turn at a stop sign is over once its tail is out of the crossing.
        if (car.pass !== undefined && (car.p - (lane.dir * CAR_L) / 2 - car.passEnd!) * lane.dir > 0) this.release(car);
        for (const x of lane.xs) {
          const d = (x.s - front) * lane.dir;
          if (d <= -2 || d >= 90) continue;
          if (this.chooser && car.model === 'plow' && car.chose !== x.key && d > 4) {
            car.chose = x.key;
            const out = this.chooser(lane, car, x);
            if (out && this.turn(lane, car, x, out)) return;
          }
          // No room on the far side of the crossing: it waits at the line, not in the middle.
          if (d < 40 && car.pass !== x.key && (this.jammed(lane, body, x) || boxTaken(this.world, body, boxOf(x.key), a) || this.walkers(lane, x))) { want = Math.min(want, Math.max(0, (d - 2) * 1.6)); continue; }
          if (x.lit) {
            // On yellow only a car that can still stop comfortably does; one at the line goes through.
            // On red everyone short of the line stops.
            if (sig === 'g') continue;
            // On a call it goes through on red too, but slowly, looking both ways (below).
            if (car.siren) { want = Math.min(want, 45); wary = true; continue; }
            const canStop = d > (car.v * car.v) / (2 * 140) + 4;
            if (sig === 'r' || canStop) want = Math.min(want, Math.max(0, (d - 2) * 1.6));
          } else if (car.pass !== x.key) {
            // A stop sign: to the line, stop, and in when the crossing is its turn.
            if (d < 7 && car.v < 6 && this.stops.ask(x.key, lane.horiz, car, lane.dir)) { car.pass = x.key; car.passEnd = x.end; continue; }
            want = Math.min(want, Math.max(0, (d - 2) * 1.6));
          }
        }
        if (car.siren) for (const x of lane.xs) if (sig !== 'g' && (front - x.s) * lane.dir >= -2 && (x.end - front) * lane.dir > 0) { want = Math.min(want, 45); wary = true; }
        // Its own body pushed ahead: the first thing it would touch.
        const ux = Math.cos(a), uy = Math.sin(a);
        const d = this.world.sweep(CAR, { x: body.x, y: body.y, a }, FEELER, BRAKES_FOR, body, Layer.CAR, 3, (b) => besideMe(body, b));
        let block: Body[] = [];
        if (d < Infinity) {
          block = this.world.touching(CAR, { x: body.x + ux * (d + 1), y: body.y + uy * (d + 1), a }, BRAKES_FOR, body);
          const stays = block.some((b) => staysPut(b) || (b.owner instanceof Driver && b.owner.swinging));
          want = Math.min(want, Math.max(0, (d - (stays ? BERTH : block.some((b) => b.owner instanceof Driver) ? 14 : 6)) * 1.8));
        }
        // Whoever is walking into its way: it lets them by.
        const people = crossingAhead(this.world, body, body.x, body.y, car.v, FEELER, (s) => ({ x: body.x + ux * s, y: body.y + uy * s, a }), wary);
        if (people < Infinity) want = Math.min(want, Math.max(0, (people - 8) * 1.8));
        // Stood behind something that will not move — a cab at its stop, a car left in the lane — it goes round.
        car.held = d < BERTH + 12 && car.v < 2 ? (car.held ?? 0) + dt : 0;
        if (car.held > 1.2 && this.goRound(lane, car, body, block, d, dt)) return;
        if (ahead) want = Math.min(want, Math.max(0, (ahead.p - car.p) * lane.dir - CAR_L - 8) * 1.8);
        car.v += Math.max(-220 * dt, Math.min(60 * dt, want - car.v));
        car.p += lane.dir * car.v * dt;
        // Off the end of its road: out of sight till there is room at the other end.
        if (lane.dir > 0 ? car.p > lane.len + CAR_L : car.p < -CAR_L) {
          this.sendOff(lane, car);
        }
        const q = this.xy(lane, car);
        this.world.move(body, q.x, q.y, a);
      });
    }
  }
}
