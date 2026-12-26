/** Where those stand who work the scene: the examiner by the body; in the first case the partner (mentor.ts), at the street door, then by the body too. */
import type { Case } from './case';
import { FT, GD, MW, inMap, type City } from './gen';

/** In the town's tiles; `b` −1: in the street. */
export interface Spot { x: number; y: number; b: number; f: number }

/** Whether one can walk there without stepping on the road. */
export function pavement(city: City, x: number, y: number): boolean {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (!inMap(tx, ty) || city.bidx[ty * MW + tx] >= 0) return false;
  const v = city.ground[ty * MW + tx];
  return v === GD.WALK || v === GD.YARD || v === GD.GRASS || v === GD.LAWN || v === GD.DRIVE || v === GD.PARK || v === GD.LOT;
}

/** The meeting: the side of the door with more pavement, Gus by the door on it, the detective some steps further. */
export function meeting(city: City, k: Case): { gus: Spot; det: { x: number; y: number }; dir: number; row: number } {
  const { b } = k, out = b.front === 'S' ? 1 : -1, x0 = b.door.x + 0.5, row = b.door.y + out * 2 + 0.5;
  const reach = (dir: number) => { let n = 0; while (n < 7 && pavement(city, x0 + dir * (n + 1), row)) n++; return n; };
  const dir = reach(-1) >= reach(1) ? -1 : 1, n = reach(dir);
  return { gus: { x: x0 + dir * 1.1, y: b.door.y + out * 1.5 + 0.5, b: -1, f: 0 }, det: { x: x0 + dir * n, y: row }, dir, row };
}

/** The examiner's place: next to the body. */
export const examinerSpot = (k: Case) => freeSpot(k, 1.4);
/** The partner's: a step further off, not on top of her. */
export const byTheBody = (k: Case) => freeSpot(k, 2, examinerSpot(k));

/** A free spot in the victim's rooms, `off` tiles from the body or as near to that as can be, out of the way of all there is to look at and of `other`. */
function freeSpot(k: Case, off: number, other: Spot | null = null): Spot | null {
  const b = k.b, f = k.unit.floor, fl = b.floors[f], body = k.clues.find((c) => c.kind === 'body')!;
  const here = fl.room[Math.floor(body.y - b.y) * b.w + Math.floor(body.x - b.x)];
  let best: Spot | null = null, least = Infinity;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x, r = fl.room[i];
    if (fl.t[i] !== FT.FLOOR || fl.solid[i] || r < 0 || fl.rooms[r].unit !== k.unit.id) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) => fl.t[(y + ay) * b.w + x + ax] === FT.DOOR)) continue;
    const X = b.x + x + 0.5, Y = b.y + y + 0.5;
    if (k.clues.some((c) => c.b === b.id && c.f === f && Math.hypot(c.x - X, c.y - Y) < (c.kind === 'spot' ? 0.8 : 1.2))) continue;
    if (other && Math.hypot(other.x - X, other.y - Y) < 1.2) continue;
    const d = Math.abs(Math.hypot(body.x - X, body.y - Y) - off) + (r === here ? 0 : 20);
    if (d < least) { least = d; best = { x: X, y: Y, b: b.id, f }; }
  }
  return best;
}
