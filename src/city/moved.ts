/**
 * A body that was moved: she was killed at home, and when it was quiet he took her away on a sled and left her under a
 * tree in a park. So there are two places. At the one the police are called to there is next to nothing: the clothes she
 * had on indoors, a laundry's tag, the runners' tracks as far as the road. Where she lived is for the detective to find:
 * back along the recordings of the one with the sled, or by her name (trace.ts). There the rest lies as in any case.
 *
 * The evening is as true as in a flat (case.ts): the trip with the sled is a walk of his like any other, and the cameras
 * and those he met have it. The dead one's own evening ends at home; that the body lies elsewhere only this file knows.
 *
 * Draft wording.
 */
import type { Case } from './case';
import { FT, GD, MH, MW, T, blockAt, blockRole, homeAddress, streetLabel, streetNear, type Building, type City, type Person, type Place, type Pt, type Seg } from './gen';
import { findPath, realize } from './move';
import { pullsOf } from './hidden';
import { way } from './words';
import type { Rng } from '../core/rng';

type Ctx = CanvasRenderingContext2D;
export interface Moved {
  /** Where the body lies: its middle, the town's tiles, and the way the head points. */
  x: number; y: number; side: 'W' | 'E';
  /** From where the snow keeps them to the body: the runners' tracks. */
  track: Pt[];
  /** Out at her door with it, at the tree, and off again with the sled empty. */
  out: number; laid: number; off: number;
  /** The patrolman's place. */
  cop: Pt;
  /** The laundry's mark on the collar: its number, and whose laundry. */
  tag: { no: number; b: number };
  /** The sled is his own (sledge.ts): out of his door with it, and at hers. None: in a case dealt before it was. */
  sled?: { got: number; there: number };
}

/** So long he is with her afterwards, till the stairs are quiet, s. */
export const WAITS = 25 * 60;
/** The same where he has to go home for the sled first; `W`: the way, s. */
export const waitsFor = (W: number) => Math.max(WAITS, Math.ceil((2 * W) / 60 + 11) * 60);
/** Nobody would walk about longer than that. */
export const TOO_LONG = 45 * 60;
/** A path worth following is no shorter, tiles; one on foot with a sled no longer. */
const FAR = [45, 125];

const ground = (city: City, x: number, y: number) => city.ground[Math.floor(y) * MW + Math.floor(x)];
const snowy = (g: number) => g === GD.GRASS || g === GD.YARD || g === GD.WALK || g === GD.LOT;

let spots: { city: City; at: Pt[] } | null = null;
/** Where one lies out in a park or the woods: found by a passer-by, or by those who combed it (hunt.ts). */
export const lieOf = (k: Case): Moved | null => k.moved ?? (k.lost?.dead && k.clues.some((c) => c.kind === 'body') ? k.lost.dead.lie : null);

/** Under a tree in a park or in the woods, off the paths: the town's tiles. */
export function parkSpots(city: City): Pt[] {
  if (spots?.city === city) return spots.at;
  const at: Pt[] = [], trees = city.trees.map((t) => ({ x: t.x / T, y: t.y / T }));
  for (let y = 4; y < MH - 4; y++) for (let x = 4; x < MW - 4; x++) {
    const b = blockAt(x, y), role = b && blockRole(b.bx, b.by);
    if (role !== 'park' && role !== 'woods') continue;
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -3; dx <= 3 && ok; dx++) ok = city.ground[(y + dy) * MW + x + dx] === GD.GRASS && city.bidx[(y + dy) * MW + x + dx] < 0;
    if (!ok) continue;
    let off = Infinity;
    for (const t of trees) off = Math.min(off, Math.hypot(t.x - x - 0.5, t.y - y - 0.5));
    if (off > 1.7 && off < 3.2) at.push({ x, y });
  }
  spots = { city, at };
  return at;
}
/** Where he would take her from this door: near, but not next door. The same whenever it is asked. */
export function spotFor(city: City, b: Building, rng: Rng): { x: number; y: number; far: number } | null {
  const d = b.door, near = parkSpots(city).map((p) => ({ ...p, d: Math.abs(p.x - d.x) + Math.abs(p.y - d.y) })).filter((p) => p.d >= 40 && p.d <= 115).sort((p, q) => p.d - q.d);
  for (let i = 0; i < 4 && near.length; i++) {
    const p = near[Math.min(near.length - 1, rng.int(0, Math.min(40, near.length - 1)))], far = findPath(city, d, p).length;
    if (far >= FAR[0] && far <= FAR[1]) return { x: p.x, y: p.y, far };
  }
  return null;
}

/** The tracks, the patrolman's place, the laundry: once he has been there and gone. Null: the place will not do. */
export function layMoved(city: City, rng: Rng, b: Building, segs: Seg[], at: Place): Moved | null {
  const i = segs.findIndex((s) => s.k === 'stay' && s.place === at), there = segs[i], went = segs.slice(0, i).reverse().find((s) => s.k === 'walk');
  if (!there || at.k !== 'out' || went?.k !== 'walk') return null;
  const x = at.x, y = at.y, way = [...went.path].map((c) => ({ x: (c % MW) + 0.5, y: Math.floor(c / MW) + 0.5 }));
  // The runners do not turn at every tile: rounded off.
  const line = way.map((_, n) => { const s = way.slice(Math.max(0, n - 2), n + 3); return { x: s.reduce((a, p) => a + p.x, 0) / s.length, y: s.reduce((a, p) => a + p.y, 0) / s.length }; });
  // From the body back to where the cars have worn the snow away.
  let from = line.length - 1;
  while (from > 0 && snowy(ground(city, line[from].x, line[from].y))) from--;
  const last = line[line.length - 1], side = last.x <= x ? 'W' as const : 'E' as const, track = [...line.slice(from + 1), { x: x + (side === 'W' ? -0.9 : 0.9), y: y - 0.45 }];
  if (track.length < 7) return null;
  const free = (p: Pt) => ground(city, p.x, p.y) === GD.GRASS && !city.trees.some((t) => Math.hypot(t.x / T - p.x, t.y / T - p.y) < 0.9) && track.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 0.8);
  const cop = [[2.6, 0.5], [-2.6, 0.5], [2.4, 1.3], [-2.4, 1.3], [0, 2.4], [0, -2.4]].map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find(free);
  if (!cop) return null;
  // The laundry nearest to her.
  const shops = city.buildings.filter((q) => q.kind === 'laundry').map((q) => ({ q, d: Math.hypot(q.door.x - b.door.x, q.door.y - b.door.y) })).sort((p, q) => p.d - q.d);
  if (!shops.length) return null;
  const { q } = shops[0];
  const out = segs.slice(0, i).reverse().find((s) => s.k === 'stay')!.t1;
  return { x, y, side, track, out, laid: there.t0, off: there.t1, cop, tag: { no: rng.int(112, 989), b: q.id } };
}

/** The first who comes by near enough to see somebody lying there; `t`: when. */
export function finder(city: City, m: Moved, not: Person[]): { p: Person; t: number } | null {
  let best: { p: Person; t: number } | null = null;
  const from = m.off + 10 * 60, till = m.off + 80 * 60;
  for (const p of city.people) {
    if (not.includes(p) || !p.resident || p.gone || p.home === null || p.age < 16) continue;
    for (const s of realize(city, p)) {
      if (s.t1 < from || s.t0 > (best?.t ?? till)) continue;
      if (s.k === 'stay') {
        // One with a dog, or on a bench.
        if (s.place.k === 'out' && Math.hypot(s.place.x - m.x, s.place.y - m.y) < 9) { const t = Math.max(from, s.t0); if (t < (best?.t ?? till)) best = { p, t }; }
        continue;
      }
      if (s.k !== 'walk') continue;
      for (let i = 0; i < s.path.length; i++) {
        const t = s.at[i];
        if (t < from || t >= (best?.t ?? till)) continue;
        const c = s.path[i];
        if (Math.hypot((c % MW) + 0.5 - m.x, Math.floor(c / MW) + 0.5 - m.y) < 9) { best = { p, t }; break; }
      }
    }
  }
  return best;
}

// ---- the two places ----

/** Where the call is to: the body in the park, or the street door of the house. */
export const callAt = (k: Case): Pt => (k.moved ? { x: k.moved.x, y: k.moved.y } : { x: k.b.door.x + 0.5, y: k.b.door.y + 0.5 });
/** Where the victim lived, whatever address the call was to. */
export const homeOfVictim = (k: Case, city: City) => (k.street || k.moved ? homeAddress(city, k.unit) : k.address);
export const parkAddress = (city: City, x: number, y: number) => { const b = blockAt(Math.floor(x), Math.floor(y)); return `${b && blockRole(b.bx, b.by) === 'woods' ? 'Роща' : 'Парк'}, ${streetLabel(streetNear(city, x, y))}`; };
/** By the body in the park. */
export const byBody = (m: Moved, at: { b: number; x: number; y: number }) => at.b < 0 && Math.hypot(at.x - m.x, at.y - m.y) < 11;
/** Seen near the killing: about the house at its hour, or about the park when the sled was there. */
export function nearKilling(k: Pick<Case, 'b' | 'tk' | 'moved'>, e: Pt, t: number): boolean {
  const { b, tk, moved: m } = k, far = (x: number, y: number) => Math.hypot(e.x - x, e.y - y);
  return (far(b.door.x + 0.5, b.door.y + 0.5) < 45 && Math.abs(t - tk) <= 45 * 60) || (!!m && far(m.x, m.y) < 45 && t >= m.out && t <= m.off + 15 * 60);
}
/** The house whose own camera is broken, or the night would be told by one look. Where the body was moved from it works: one has to come to it first, and he with the sled has been seen by then. */
export const blindOf = (k: { b: Building; moved?: Moved }) => (k.moved ? -1 : k.b.id);
/** Is he pulling the sled now: with her on it, or empty? */
export const sledOf = (k: Pick<Case, 'killer' | 'back' | 'moved' | 'lost'>, p: Person, t: number): 'full' | 'empty' | null => (k.lost ? pullsOf(k, p, t) : !k.moved || p !== k.killer || t > k.back ? null : t < k.moved.out ? (k.moved.sled && t >= k.moved.sled.got && t < k.moved.sled.there ? 'empty' : null) : t < k.moved.laid ? 'full' : t >= k.moved.off ? 'empty' : null);

// ---- in words ----

/** No word of who: some could not tell a man from a woman. */
export const PULLS = { full: ' На верёвке санки, на них что-то накрытое.', empty: ' На верёвке пустые санки.' };
export function sledWay(city: City, m: Moved): string {
  const a = m.track[m.track.length - 1], c = m.track[0];
  return `От тела они ведут ${way(c.x - a.x, c.y - a.y)} и обрываются у проезжей части, ${streetLabel(streetNear(city, c.x, c.y))}.`;
}
export const tagText = (city: City, m: Moved) => `Бирка прачечной на изнанке воротника: ${city.buildings[m.tag.b].address}, № ${m.tag.no}.`;
export const NO_BLOOD = 'Крови на снегу почти нет.';

// ---- drawn ----

const px = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
/** The runners' two lines, and his steps between them. */
export function drawTrack(g: Ctx, m: Moved, vx: number, vy: number) {
  let left = 0, side = 1;
  const dot = (c: string, x: number, y: number, w: number, h: number) => px(g, c, x * T - vx, y * T - vy, w, h);
  for (let i = 1; i < m.track.length; i++) {
    const a = m.track[i - 1], b = m.track[i], n = Math.hypot(b.x - a.x, b.y - a.y);
    if (!n) continue;
    const ux = (b.x - a.x) / n, uy = (b.y - a.y) / n, flat = Math.abs(ux) > Math.abs(uy);
    for (let s = 0; s < n; s += 0.06) for (const o of [-0.34, 0.34]) { const x = a.x + ux * s - uy * o, y = a.y + uy * s + ux * o; dot('#7580a0', x, y, 1, 1); dot('#4a5272', x, y + 0.06, 1, 1); }
    for (; left < n; left += 0.62) { dot('#39415f', a.x + ux * left - uy * 0.12 * side, a.y + uy * left + ux * 0.12 * side, flat ? 3 : 2, flat ? 2 : 3); side = -side; }
    left -= n;
  }
}
/** The sled behind the one who pulls it, he at (x, y) going (dx, dy). */
export function drawSled(g: Ctx, x: number, y: number, dx: number, dy: number, full: boolean) {
  const n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, flat = Math.abs(ux) >= Math.abs(uy), [w, h] = flat ? [22, 9] : [9, 22];
  const sx = x - ux * 21, sy = y - uy * 21, X = sx - w / 2, Y = sy - h / 2;
  px(g, 'rgba(0,0,0,.35)', X + 1, Y + 2, w, h);
  px(g, '#7a4a24', X, Y, w, h);
  if (full) { px(g, '#3a4a5c', X + 1, Y + 1, w - 2, h - 2); px(g, '#4c6076', X + 2, Y + 2, w - 5, h - 6); for (let i = 1; i < 3; i++) if (flat) px(g, '#c8b48a', X + (w * i) / 3, Y, 1, h); else px(g, '#c8b48a', X, Y + (h * i) / 3, w, 1); }
  // Slats with the snow showing between.
  else for (let i = 0; i < 3; i++) if (flat) px(g, '#a86a38', X + 1, Y + 1 + i * 3, w - 2, 1); else px(g, '#a86a38', X + 1 + i * 3, Y + 1, 1, h - 2);
  for (let i = 0; i < 9; i++) px(g, '#c8b48a', sx + ux * (11 + i * 1.1), sy + uy * (11 + i * 1.1), 1, 1);
}

const drags = new WeakMap<Case, { x: number; y: number }[]>();
/** The way she was dragged over her own floor, from the blood to the door (tile middles of the building, the door last). */
function dragOf(k: Case): { x: number; y: number }[] {
  const was = drags.get(k);
  if (was) return was;
  const b = k.b, fl = b.floors[k.unit.floor], from = k.clues.find((c) => c.kind === 'blood'), to = k.clues.find((c) => c.kind === 'door'), out: { x: number; y: number }[] = [];
  drags.set(k, out);
  if (!from || !to) return out;
  const cell = (c: { x: number; y: number }) => Math.floor(c.y - b.y) * b.w + Math.floor(c.x - b.x), s = cell(from), e = cell(to), by = new Map([[s, -1]]), line = [s];
  for (let i = 0; i < line.length && !by.has(e); i++) for (const d of [1, -1, b.w, -b.w]) {
    const n = line[i] + d;
    if (by.has(n) || (n !== e && (fl.solid[n] || (fl.t[n] !== FT.FLOOR && fl.t[n] !== FT.DOOR)))) continue;
    by.set(n, line[i]);
    line.push(n);
  }
  if (by.has(e)) for (let i = e; i >= 0; i = by.get(i)!) out.unshift({ x: (i % b.w) + 0.5, y: Math.floor(i / b.w) + 0.5 });
  return out;
}

/** The smear on her floor: broken, the further from the blood the thinner. (px, py): the building's corner on the canvas. */
export function drawSmear(g: CanvasRenderingContext2D, k: Case, px: number, py: number) {
  const way = dragOf(k), all = (way.length - 1) * T;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], c = way[i], dx = Math.sign(c.x - a.x), dy = Math.sign(c.y - a.y);
    for (let s = 0; s < T; s++) {
      const at = (i - 1) * T + s, left = 1 - at / all;
      const x = Math.round(px + a.x * T + dx * s), y = Math.round(py + a.y * T + dy * s);
      for (let w = -3; w <= 3; w++) {
        // The same specks every frame: by the place alone.
        const h = (Math.imul(at * 31 + (w + 3) * 7 + k.victim.id, 2654435761) >>> 16) % 100;
        if (h > 22 + left * 62) continue;
        g.fillStyle = Math.abs(w) === 3 || h % 3 === 0 ? 'rgba(74,16,22,0.55)' : 'rgba(110,20,28,0.6)';
        g.fillRect(x + dy * w, y + dx * w, 1, 1);
      }
    }
  }
}
