/**
 * Core: a car driven by hand. Gas, brake (and on into reverse), the wheel, the handbrake; it steers on
 * its axles (the slower it goes, the tighter it turns), stays on what a car can drive on (the road, the
 * kerb strips, the lots; slowly over a pavement or a yard; never into a house, a park, a lamp post or a
 * tree), and stops dead against anything solid in the world — a car, a parked one, someone on foot. It
 * is a body in the world the whole time: the traffic brakes for it as for any car.
 *
 * Behaviour only: who owns it, getting in, the pictures are the game's (game/garage.ts).
 */
import { GD, MW, T, inMap, type City } from '../gen';
import type { Body, World } from '../engine/world';
import { CAR, WHEELBASE, Layer } from './bodies';
import type { CarModel } from './models';

export interface Controls { gas: boolean; brake: boolean; left: boolean; right: boolean; hand: boolean }
/** Something a car can't go through that the world has no body for: a post, a trunk (world px). */
export interface Post { x: number; y: number; r: number }

const BRAKE = 260;
const REVERSE = 45;
const REV_ACC = 60;
const DRAG = 26;
/** Over a pavement or a yard: no faster than a walk and a half. */
const SLOW = 32;
const STEER = 0.62;
/** What it can't drive through. */
const SOLID = Layer.CAR | Layer.PARKED | Layer.PERSON | Layer.ANIMAL;

export class Handling {
  v = 0;
  steer = 0;
  /** Lamps: brake lights, the white reversing lights. */
  braking = false;
  reversing = false;
  /** The last knock it took (px/s), fading: the game may shake or say something. */
  knock = 0;

  constructor(private city: City, private world: World, public model: CarModel, readonly body: Body, private posts: Post[]) {}

  get x() { return this.body.x; }
  get y() { return this.body.y; }
  get a() { return this.body.a; }

  /** One step of `dt` game seconds. */
  step(dt: number, c: Controls) {
    for (let left = dt; left > 1e-6; left -= 0.02) this.sub(Math.min(0.02, left), c);
  }

  private sub(dt: number, c: Controls) {
    const m = this.model;
    const slow = this.surface(this.x, this.y) === 'slow';
    const top = slow ? SLOW : m.vmax;
    this.braking = false;
    if (c.hand) { this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 320 * dt); this.braking = true; }
    else if (c.gas && !c.brake) {
      if (this.v < -1) { this.v = Math.min(0, this.v + BRAKE * dt); this.braking = true; }
      else if (this.v < top) this.v = Math.min(top, this.v + m.accel * dt * (1 - 0.6 * (this.v / m.vmax)));
    } else if (c.brake) {
      if (this.v > 1) { this.v = Math.max(0, this.v - BRAKE * dt); this.braking = true; }
      else this.v = Math.max(-REVERSE, this.v - REV_ACC * dt);
    } else this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), DRAG * dt);
    // Over the kerb onto a pavement it rolls no faster than SLOW.
    if (this.v > top) this.v = Math.max(top, this.v - BRAKE * dt);
    this.reversing = this.v < -1;
    // The wheel: a hand's turn at a crawl, a nudge at speed; it comes back by itself.
    const want = ((c.right ? 1 : 0) - (c.left ? 1 : 0)) * STEER / (1 + Math.abs(this.v) / 90);
    this.steer += Math.sign(want - this.steer) * Math.min(Math.abs(want - this.steer), 3.5 * dt);
    const a = this.a + (this.v / WHEELBASE) * Math.tan(this.steer) * dt;
    const x = this.x + Math.cos(a) * this.v * dt;
    const y = this.y + Math.sin(a) * this.v * dt;
    if (this.free(x, y, a)) { this.world.move(this.body, x, y, a); }
    else if (this.free(this.x, this.y, a) && Math.abs(this.v) < 30) this.world.move(this.body, this.x, this.y, a);
    else {
      this.knock = Math.max(this.knock, Math.abs(this.v));
      this.v = Math.abs(this.v) > 25 ? -this.v * 0.2 : 0;
    }
    this.knock = Math.max(0, this.knock - 120 * dt);
  }

  /** What the ground under a point lets a car do. */
  private surface(px: number, py: number): 'ok' | 'slow' | 'no' {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (!inMap(tx, ty)) return 'no';
    if (this.city.bidx[ty * MW + tx] >= 0) return 'no';
    const v = this.city.ground[ty * MW + tx];
    if (v === GD.ROAD || v === GD.INTER || v === GD.CROSS || v === GD.PARK || v === GD.LOT) return 'ok';
    if (v === GD.WALK || v === GD.YARD) return 'slow';
    return 'no';
  }

  /** Its body set down here touches nothing new: ground, posts, bodies (those it already touches it may drive out of). */
  free(x: number, y: number, a: number): boolean {
    const { hl, hw } = this.model;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (const [lx, ly] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw], [hl, 0], [-hl, 0], [0, hw], [0, -hw]]) {
      if (this.surface(x + ca * lx - sa * ly, y + sa * lx + ca * ly) === 'no') return false;
    }
    for (const p of this.posts) {
      const dx = p.x - x, dy = p.y - y;
      if (Math.abs(dx) > 40 || Math.abs(dy) > 40) continue;
      const lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      if (Math.abs(lx) < hl + p.r && Math.abs(ly) < hw + p.r) return false;
    }
    const now = new Set(this.world.touching(CAR, { x: this.x, y: this.y, a: this.a }, SOLID, this.body));
    return !this.world.touching(CAR, { x, y, a }, SOLID, this.body).some((b) => !now.has(b));
  }
}
