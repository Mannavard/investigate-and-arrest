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
import { BRAKES_FOR, CAR, CAR_L, Layer } from './bodies';
import { Stops, crossKey, findLane, isAve, laneAt, lanesOf, laneOfLat, litAt, type H, type TCar, type TLane } from './roads';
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

  xy(lane: TLane, car: Car) { const d = car.dl ?? 0; return lane.horiz ? { x: car.p, y: lane.pos + d } : { x: lane.pos + d, y: car.p }; }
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

  /**
   * Round what stands in the lane ahead (`d` px off): only a car that stands still and is no lane car (a
   * queue moves on its own), and not near a crossing. On an avenue into the other lane its way when there
   * is a gap; on a street out over the middle line when the oncoming lane is clear well ahead, and back.
   */
  private goRound(lane: Lane, car: Car, body: Body, a: number, d: number) {
    const ux = Math.cos(a), uy = Math.sin(a);
    const front = car.p + (lane.dir * CAR_L) / 2;
    const hits = this.world.touching(CAR, { x: body.x + ux * (d + 4), y: body.y + uy * (d + 4), a }, BRAKES_FOR, body);
    const lanes = new Set(this.bodies.values());
    if (!hits.length || hits.some((b) => !(b.layer & (Layer.CAR | Layer.PARKED)) || lanes.has(b) || ((b.owner as { v?: number } | null)?.v ?? 0) > 1)) return;
    const back = front + lane.dir * (d + CAR_L + 34);
    // Back in its lane before the next stop line.
    if (lane.xs.some((x) => (x.s - front) * lane.dir > -CAR_L && (x.s - back) * lane.dir < 12)) return;
    const beside = (pos: number, dir: number) => this.lanes.find((l) => l.horiz === lane.horiz && l.dir === dir && Math.abs(l.pos - pos) < 1);
    const same = beside(lane.pos + 2 * T, lane.dir) ?? beside(lane.pos - 2 * T, lane.dir);
    const pose = (L: Lane) => (lane.horiz ? { x: car.p, y: L.pos, a } : { x: L.pos, y: car.p, a });
    if (same) {
      if (same.cars.some((c) => { const t = (c.p - car.p) * lane.dir; return t > -(CAR_L + 40) && t < CAR_L + 30; })) return;
      if (this.world.any(CAR, pose(same), BRAKES_FOR | Layer.PARKED, body, 4)) return;
      lane.cars.splice(lane.cars.indexOf(car), 1);
      same.cars.push(car);
      car.dl = lane.pos - same.pos;
      car.dlTo = 0;
      return;
    }
    const opp = beside(lane.pos + 2 * T, -lane.dir) ?? beside(lane.pos - 2 * T, -lane.dir);
    if (!opp) return;
    if (opp.cars.some((c) => { const t = (c.p - car.p) * lane.dir; return t > -(CAR_L + 10) && t < 300 + c.v * 2; })) return;
    if (this.world.sweep(CAR, pose(opp), d + CAR_L + 60, BRAKES_FOR, body) < Infinity) return;
    car.dlTo = opp.pos - lane.pos;
    car.back = back;
  }
  /** The sideways part of going round: over to dlTo, and back once past. */
  private steer(lane: Lane, car: Car, dt: number) {
    if (car.dlTo === undefined) return;
    if (car.back !== undefined && (car.p - car.back) * lane.dir > 0) { car.dlTo = 0; car.back = undefined; }
    // Met head-on out there (something came after all): it gives up and tucks back in.
    car.stall = car.dlTo !== 0 && car.v < 1 ? (car.stall ?? 0) + dt : 0;
    if (car.stall > 1.5) { car.dlTo = 0; car.back = undefined; car.stall = 0; }
    const dl = car.dl ?? 0;
    const step = Math.max(-36 * dt, Math.min(36 * dt, car.dlTo - dl));
    car.dl = dl + step;
    if (car.dlTo === 0 && Math.abs(car.dl) < 0.01) { car.dl = undefined; car.dlTo = undefined; }
  }

  /** Game seconds the traffic has run (calls come and go on it). */
  private clock = 0;
  private release(car: Car) { if (car.pass !== undefined) { this.stops.leave(car.pass, car); car.pass = undefined; } }

  /** One step of `dt` game seconds. */
  step(dt: number, light: (horiz: boolean) => Signal) {
    this.clock += dt;
    this.stops.clock = this.clock;
    for (const lane of this.lanes) {
      const sig = light(lane.horiz);
      const a = this.angle(lane);
      const ordered = lane.cars.slice().sort((x, y) => (x.p - y.p) * lane.dir);
      ordered.forEach((car, i) => {
        const ahead = ordered[(i + 1) % ordered.length];
        const body = this.bodies.get(car)!;
        if (car.model && flashes(car.model)) {
          // Now and then a call: lights on for a minute or so, then back to the round.
          const tick = Math.floor((this.clock + (car.vmax * 13) % CALL) / CALL);
          const h = Math.imul(tick + car.vmax * 7, 2654435761) >>> 0;
          car.siren = h % 100 < (car.model === 'police' ? 30 : 45);
        }
        let want = car.siren ? car.vmax + 35 : car.vmax;
        const front = car.p + (lane.dir * CAR_L) / 2;
        // Its turn at a stop sign is over once its tail is out of the crossing.
        if (car.pass !== undefined && (car.p - (lane.dir * CAR_L) / 2 - car.passEnd!) * lane.dir > 0) this.release(car);
        for (const x of lane.xs) {
          const d = (x.s - front) * lane.dir;
          if (d <= -2 || d >= 90) continue;
          if (x.lit) {
            // On yellow only a car that can still stop comfortably does; one at the line goes through.
            // On red everyone short of the line stops.
            if (sig === 'g' || car.siren) continue;
            const canStop = d > (car.v * car.v) / (2 * 140) + 4;
            if (sig === 'r' || canStop) want = Math.min(want, Math.max(0, (d - 2) * 1.6));
          } else if (car.pass !== x.key) {
            // A stop sign: to the line, stop, and in when the crossing is its turn.
            if (d < 7 && car.v < 6 && this.stops.ask(x.key, lane.horiz, car)) { car.pass = x.key; car.passEnd = x.end; continue; }
            want = Math.min(want, Math.max(0, (d - 2) * 1.6));
          }
        }
        // Its own body pushed ahead: the first thing it would touch.
        const d = this.world.sweep(CAR, { x: body.x, y: body.y, a }, FEELER, BRAKES_FOR, body, Layer.CAR);
        if (d < Infinity) want = Math.min(want, Math.max(0, (d - 6) * 1.8));
        // Stood behind something that will not move — a car stopped in the lane, double-parked — it goes round.
        car.held = d < 30 && car.v < 2 && car.dlTo === undefined ? (car.held ?? 0) + dt : 0;
        if (car.held > 3) { car.held = 0; this.goRound(lane, car, body, a, d); }
        this.steer(lane, car, dt);
        if (ahead !== car) {
          let gap = ((ahead.p - car.p) * lane.dir + lane.len) % lane.len - CAR_L - 8;
          if (gap < 0) gap = 0;
          want = Math.min(want, gap * 1.8);
        }
        car.v += Math.max(-220 * dt, Math.min(60 * dt, want - car.v));
        car.p += lane.dir * car.v * dt;
        if (car.p > lane.len + CAR_L) { car.p -= lane.len + 2 * CAR_L; this.release(car); }
        if (car.p < -CAR_L) { car.p += lane.len + 2 * CAR_L; this.release(car); }
        const q = this.xy(lane, car);
        this.world.move(body, q.x, q.y, a);
      });
    }
  }
}
