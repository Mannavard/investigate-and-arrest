/**
 * Core: a few steps on foot among standing cars — from the pavement to a car's door, from the door to the
 * pavement — round the bodies in the way and never through them. A small grid search near the car, its
 * corners then pulled straight.
 */
import { GD, MW, T, inMap, type City } from '../gen';
import type { Pt } from '../engine/geom';
import type { World } from '../engine/world';
import { circle } from '../engine/shapes';
import { Layer } from './bodies';

const CELL = 4;
const FEET = circle(3.2);

/** Can someone stand here: no car, no wall. */
export function standFree(world: World, city: City, x: number, y: number): boolean {
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (!inMap(tx, ty) || city.bidx[ty * MW + tx] >= 0 || city.ground[ty * MW + tx] === GD.WALL) return false;
  return !world.any(FEET, { x, y, a: 0 }, Layer.CAR | Layer.PARKED);
}
/** On the pavement, clear of its edge. */
export function onPavement(city: City, x: number, y: number): boolean {
  return [[-5, 0], [5, 0], [0, -5], [0, 5]].every(([ox, oy]) => { const tx = Math.floor((x + ox) / T), ty = Math.floor((y + oy) / T); return inMap(tx, ty) && city.ground[ty * MW + tx] === GD.WALK; });
}

/** The shortest way from `from` to `to` (a point, or the first place that will do), at most `reach` px off; null if there is none. */
export function footway(world: World, city: City, from: Pt, to: Pt | ((x: number, y: number) => boolean), reach: number): Pt[] | null {
  const goal = typeof to === 'function' ? to : (x: number, y: number) => Math.hypot(x - to.x, y - to.y) <= CELL * 0.8;
  const N = Math.ceil(reach / CELL), W = 2 * N + 1;
  const at = (i: number): Pt => ({ x: from.x + ((i % W) - N) * CELL, y: from.y + (Math.floor(i / W) - N) * CELL });
  const start = N * W + N;
  const dist = new Map<number, number>([[start, 0]]);
  const prev = new Map<number, number>();
  const free = new Map<number, boolean>([[start, true]]);
  const isFree = (i: number) => { let f = free.get(i); if (f === undefined) { const p = at(i); f = standFree(world, city, p.x, p.y); free.set(i, f); } return f; };
  // Rings by distance: a step costs 10, a slanting one 14.
  const rings: number[][] = [[start]];
  for (let c = 0; c < rings.length; c++) {
    for (const u of rings[c] ?? []) {
      if (dist.get(u) !== c) continue;
      const p = at(u);
      if (goal(p.x, p.y)) {
        const out: Pt[] = [];
        for (let v: number | undefined = u; v !== undefined; v = prev.get(v)) out.push(at(v));
        out.reverse();
        if (typeof to !== 'function') out.push(to);
        return straighten(world, city, out);
      }
      const ux = u % W, uy = Math.floor(u / W);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = ux + dx, ny = uy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
        const v = ny * W + nx, d = c + (dx && dy ? 14 : 10);
        if (d >= (dist.get(v) ?? Infinity) || !isFree(v)) continue;
        dist.set(v, d); prev.set(v, u);
        (rings[d] ??= []).push(v);
      }
    }
  }
  return null;
}

/** Drops the corners he can cut without touching anything. */
function straighten(world: World, city: City, p: Pt[]): Pt[] {
  const clear = (a: Pt, b: Pt) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
    for (let i = 1; i < n; i++) if (!standFree(world, city, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
    return true;
  };
  const out = [p[0]];
  for (let i = 0; i < p.length - 1;) {
    let j = p.length - 1;
    while (j > i + 1 && !clear(p[i], p[j])) j--;
    out.push(p[j]);
    i = j;
  }
  return out;
}
