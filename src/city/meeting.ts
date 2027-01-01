/** Where the partner stands in the first case (mentor.ts): at the street door, then by the body. */
import type { Case } from './case';
import { FT, GD, MW, inMap, type City } from './gen';
import { indoorPath, openTo, unpack, wayRound } from './move';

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

/** By the body: a step off it. */
export const byTheBody = (k: Case) => (k.street ? null : freeSpot(k, 2));

/** By the patrolman: where the two of them hear him out together. */
export function byTheCop(k: Case): Spot | null {
  const cop = !k.street && !k.moved && k.clues.find((c) => c.kind === 'patrol');
  if (!cop) return null;
  const { b } = k, fl = b.floors[cop.f], cx = Math.floor(cop.x - b.x), cy = Math.floor(cop.y - b.y);
  const open = (x: number, y: number) => x >= 0 && y >= 0 && x < b.w && y < b.h && fl.t[y * b.w + x] === FT.FLOOR && !fl.solid[y * b.w + x];
  // On from him step by step, never over a wall; not in the doorway, and not where the detective comes up to him.
  const seen = new Set([cy * b.w + cx]), q: [number, number, number][] = [[cx, cy, 0]];
  while (q.length) {
    const [x, y, d] = q.shift()!;
    const byDoor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) => fl.t[(y + ay) * b.w + x + ax] === FT.DOOR);
    if (d && !byDoor) return { x: b.x + x + 0.5, y: b.y + y + 0.5, b: b.id, f: cop.f };
    if (d < 4) for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = (y + ay) * b.w + x + ax; if (!seen.has(i) && open(x + ax, y + ay)) { seen.add(i); q.push([x + ax, y + ay, d + 1]); } }
  }
  return null;
}

/** In at the door (or on `from` where he stands in the house) and to his place by the body, not over the dead: in the town's tiles, floor by floor. */
export function wayIn(k: Case, to: Spot, from?: Spot): { x: number; y: number; f: number }[] | null {
  const b = k.b, own = (q: Spot) => ({ f: q.f, x: Math.floor(q.x - b.x), y: Math.floor(q.y - b.y) }), s = own(to), a = from && own(from), { side } = k.body;
  const c = { x: Math.floor(k.body.x), y: Math.floor(k.body.y) }, along = side === 'N' || side === 'S' ? { x: 0, y: 1 } : { x: 1, y: 0 };
  const ends = [-1, 1].map((n) => ({ x: c.x + along.x * n, y: c.y + along.y * n }));
  // Where there is no room to go round the whole of it, at least not over the middle.
  const way = wayRound(b, s, [c, ...ends], a) ?? wayRound(b, s, [c], a) ?? indoorPath(b, a ?? 'door', s);
  return way && [...way].map((n) => { const q = unpack(b, n); return { x: b.x + q.x + 0.5, y: b.y + q.y + 0.5, f: q.f }; });
}

/** A free spot in the victim's rooms, `off` tiles from the body or as near to that as can be, out of the way of all there is to look at. */
function freeSpot(k: Case, off: number): Spot | null {
  const b = k.b, f = k.unit.floor, fl = b.floors[f], body = k.clues.find((c) => c.kind === 'body')!;
  const here = fl.room[Math.floor(body.y - b.y) * b.w + Math.floor(body.x - b.x)];
  // The dead may lie right in the doorway: then on this side of it, sooner than step over.
  const open = openTo(b, f, [{ x: Math.floor(k.body.x), y: Math.floor(k.body.y) }]);
  let best: Spot | null = null, least = Infinity;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x, r = fl.room[i];
    if (fl.t[i] !== FT.FLOOR || fl.solid[i] || r < 0 || fl.rooms[r].unit !== k.unit.id) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) => fl.t[(y + ay) * b.w + x + ax] === FT.DOOR)) continue;
    const X = b.x + x + 0.5, Y = b.y + y + 0.5;
    if (k.clues.some((c) => c.b === b.id && c.f === f && Math.hypot(c.x - X, c.y - Y) < (c.kind === 'spot' ? 0.8 : 1.2))) continue;
    const d = Math.abs(Math.hypot(body.x - X, body.y - Y) - off) + (r === here ? 0 : 20) + (open(x, y) ? 0 : 40);
    if (d < least) { least = d; best = { x: X, y: Y, b: b.id, f }; }
  }
  return best;
}
