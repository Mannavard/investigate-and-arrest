/**
 * Core: what a driver sees coming — not only what stands in his way now, but who is walking into it, and
 * (`cars`) what drives across it. Each is carried on at the pace it has, to where it will be when the car
 * gets there. Also: what stands there for good, and is to be gone round.
 */
import type { Body, World } from '../engine/world';
import { overlap, type Pose } from '../engine/shapes';
import { CAR, CAR_L, Layer, WALKER } from './bodies';

const ONFOOT = Layer.PLAYER | Layer.PERSON | Layer.ANIMAL;
/** Standing or crawling, it reckons with this speed (px/s): how soon it would be there if it went now. */
const CREEP = 25;

/** The speed (px/s) of a car's body, whoever drives it. */
export const speedOf = (b: Body) => (b.owner as { v?: number } | null)?.v ?? 0;

/**
 * The first distance along its way (poseAt, from 0 at where it is, to `len`) at which the car, going `v`,
 * would meet someone who is walking now; Infinity if none. `cars`: also a car driving across its way.
 */
export function crossingAhead(world: World, me: Body | null, x: number, y: number, v: number, len: number, poseAt: (d: number) => Pose, cars = false): number {
  const R = len + 50;
  const near = world.inRect(x - R, y - R, x + R, y + R, ONFOOT | (cars ? Layer.CAR : 0), me)
    .map((b) => {
      if (!(b.layer & Layer.CAR)) return { b, vx: b.vx, vy: b.vy };
      const w = speedOf(b);
      return { b, vx: Math.cos(b.a) * w, vy: Math.sin(b.a) * w };
    })
    .filter((m) => Math.hypot(m.vx, m.vy) > 8);
  if (!near.length) return Infinity;
  const pace = Math.max(v, CREEP);
  for (let d = 2; d <= len; d += 6) {
    const p = poseAt(d);
    for (const { b, vx, vy } of near) {
      const car = b.layer & Layer.CAR;
      // A car going its own way (ahead of it, or towards it in the next lane) is no crossing.
      if (car && Math.abs(Math.sin(b.a - p.a)) < 0.5) continue;
      for (const t of [d / pace, d / pace + 0.4]) {
        if (overlap(CAR, p, car ? CAR : WALKER, { x: b.x + vx * t, y: b.y + vy * t, a: b.a }, 3)) return d;
      }
    }
  }
  return Infinity;
}

/** Someone is walking over the crosswalk about (x, y), by a car's width or so. */
export function walkersOn(world: World, x: number, y: number): boolean {
  return world.inRect(x - 24, y - 24, x + 24, y + 24, ONFOOT).some((b) => Math.hypot(b.vx, b.vy) > 8);
}

/** Bodies that touch the car behind its nose: someone brushing its side as it stands. Going on takes it away from them. */
export const besideMe = (me: Pose, b: Body) => (b.x - me.x) * Math.cos(me.a) + (b.y - me.y) * Math.sin(me.a) < CAR_L / 2 - 5;

/**
 * Someone is still in the crossing (its box, px) and not going the way of `a`: across it, or half round a
 * turn, or turning left before him. Green or not, nobody drives in on him: that is how a crossing locks up.
 */
export function boxTaken(world: World, me: Body | null, box: readonly [number, number, number, number], a: number): boolean {
  const M = 56;
  return world.inRect(box[0] - M, box[1] - M, box[2] + M, box[3] + M, Layer.CAR, me).some((b) => {
    const across = Math.abs(Math.sin(b.a - a)) > 0.25;
    if (b.x > box[0] && b.y > box[1] && b.x < box[2] && b.y < box[3]) return across || (Math.cos(b.a - a) < 0 && !!(b.owner as { leftAcross?: boolean } | null)?.leftAcross);
    // Past its line and on its way in.
    return across && speedOf(b) > 6 && ((box[0] + box[2]) / 2 - b.x) * Math.cos(b.a) + ((box[1] + box[3]) / 2 - b.y) * Math.sin(b.a) > 0;
  });
}

/** Whoever drives a car body can say whether it stands there for good (parked in the lane, waiting for a fare). */
export interface Stander { stands: boolean }
/** Will it stay where it is? A parked car, a cab at its stop: yes. A car in a queue, at a light: no. Null: who knows. */
export function staysPut(b: Body): boolean | null {
  if (b.layer & Layer.PARKED) return true;
  if (!(b.layer & Layer.CAR)) return false;
  const o = b.owner as (Partial<Stander> & { p?: number }) | null;
  if (typeof o?.stands === 'boolean') return o.stands;
  return typeof o?.p === 'number' ? false : null;
}
