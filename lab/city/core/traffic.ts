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
import { MH, MW, NX, NY, ROAD, T, roadX, roadY, type City } from '../gen';
import type { Signal } from '../props';
import type { Body, World } from '../engine/world';
import { BRAKES_FOR, CAR, CAR_L, Layer } from './bodies';
import { findLane, type H, type TCar, type TLane } from './roads';
import { MODELS, flashes, modelFor, type ModelId } from './models';

const TAXI = '#c8a030';
/** How long a call lasts, and how far apart calls come (game s). */
const CALL = 70;
/** Lanes whose first car is sure to be one of these, so the street always has a few. */
const SURE: Record<number, ModelId> = { 1: 'police', 4: 'truck', 6: 'ambulance', 9: 'police', 12: 'truck', 14: 'police' };

export interface Lane extends TLane { stops: number[] }
export type Car = TCar;

const COLORS = ['#5a2a2a', '#26344e', '#38383e', '#6a6a62', '#2a4a3a', '#4a3a2a', '#7a7468', '#1e1e22', '#c8a030', '#c8a030'];
/** How far ahead a car looks for something in its way (px). */
const FEELER = 70;

export class Traffic {
  readonly lanes: Lane[] = [];
  private bodies = new Map<Car, Body>();

  constructor(private world: World, city: City) {
    let k = 0;
    const mk = (horiz: boolean, dir: 1 | -1, pos: number) => {
      const len = (horiz ? MW : MH) * T;
      const stops: number[] = [];
      const n = horiz ? NX : NY;
      for (let i = 0; i <= n; i++) {
        const a0 = horiz ? roadX(i) : roadY(i);
        stops.push(dir > 0 ? (a0 - 3) * T - 3 : (a0 + ROAD + 3) * T + 3);
      }
      const lane: Lane = { horiz, dir, pos, stops, len, cars: [] };
      this.lanes.push(lane);
      const count = 2 + (k % 2);
      for (let c = 0; c < count; c++) {
        const color = COLORS[(k * 3 + c * 7) % COLORS.length];
        // A cab is a cab; the rest are whatever the street drives, a delivery truck and a patrol among them.
        const model = color === TAXI ? 'sedan' : c === 0 && SURE[k] ? SURE[k] : modelFor(k * 31 + c * 7 + 3);
        const m = MODELS[model];
        const vmax = Math.min(m.vmax, 70 + ((k * 37 + c * 53) % 40));
        this.put(lane, { p: ((c + 0.3 * (k % 3)) / count) * len, v: vmax, vmax, color: m.service?.color || (m.colors ? m.colors[(k + c) % m.colors.length] : color), model });
      }
      k++;
    };
    for (let i = 0; i <= NX; i++) { mk(false, 1, (roadX(i) + 3) * T); mk(false, -1, (roadX(i) + 5) * T); }
    for (let j = 0; j <= NY; j++) { mk(true, 1, (roadY(j) + 5) * T); mk(true, -1, (roadY(j) + 3) * T); }
    for (const p of city.parked) world.add(Layer.PARKED, CAR, p.x, p.y, p.a ?? (p.horiz ? 0 : Math.PI / 2), p);
  }

  xy(lane: TLane, car: Car) { return lane.horiz ? { x: car.p, y: lane.pos } : { x: lane.pos, y: car.p }; }
  private angle(lane: TLane) { return lane.horiz ? (lane.dir > 0 ? 0 : Math.PI) : lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }

  /** Out of the traffic (its body goes too). */
  take(lane: TLane, car: Car) {
    const i = lane.cars.indexOf(car);
    if (i >= 0) lane.cars.splice(i, 1);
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
  join(h: H, road: number, car: Car) { const L = findLane(this.lanes, h, road); if (L) this.put(L as Lane, car); }

  /** Game seconds the traffic has run (calls come and go on it). */
  private clock = 0;

  /** One step of `dt` game seconds. */
  step(dt: number, light: (horiz: boolean) => Signal) {
    this.clock += dt;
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
        if (sig !== 'g' && !car.siren) {
          for (const s of lane.stops) {
            const d = (s - front) * lane.dir;
            // On yellow only a car that can still stop comfortably does; one at the line goes through.
            // On red everyone short of the line stops.
            const canStop = d > (car.v * car.v) / (2 * 140) + 4;
            if (d > -2 && d < 90 && (sig === 'r' ? d > -2 : canStop)) want = Math.min(want, Math.max(0, (d - 2) * 1.6));
          }
        }
        // Its own body pushed ahead: the first thing it would touch.
        const d = this.world.sweep(CAR, { x: body.x, y: body.y, a }, FEELER, BRAKES_FOR, body, Layer.CAR);
        if (d < Infinity) want = Math.min(want, Math.max(0, (d - 6) * 1.8));
        if (ahead !== car) {
          let gap = ((ahead.p - car.p) * lane.dir + lane.len) % lane.len - CAR_L - 8;
          if (gap < 0) gap = 0;
          want = Math.min(want, gap * 1.8);
        }
        car.v += Math.max(-220 * dt, Math.min(60 * dt, want - car.v));
        car.p += lane.dir * car.v * dt;
        if (car.p > lane.len + CAR_L) car.p -= lane.len + 2 * CAR_L;
        if (car.p < -CAR_L) car.p += lane.len + 2 * CAR_L;
        const q = this.xy(lane, car);
        this.world.move(body, q.x, q.y, a);
      });
    }
  }
}
