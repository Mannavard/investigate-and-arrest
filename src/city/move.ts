/**
 * How people move: a person's evening is a plan (stays: where, until when); `realize` turns it into
 * segments — standing somewhere, walking the street, walking inside a building — and `locate` says
 * where anyone is at any moment. Everything that asks «where was he» (drawing, cameras, witnesses, the
 * case) goes through `locate`, so they all see the same thing.
 *
 * Inside a building he walks the way the detective does: through the street door, along the corridor,
 * up the dog-leg stairs, to his chair. Paths from the street door are read off one breadth-first tree
 * per building (built once, on first use); other indoor walks search from where he stands.
 *
 * The detective can stop someone (`hold`): he stands where he is, and when let go (`letGo`) the rest
 * of his night runs that much later. What happened before stays as it was.
 */
import {
  FT, GD, MW, SIM0, SPEED, T, T0, crossingOf, litAt, nextWalk,
  type Building, type City, type Person, type Place, type Pt, type Seg,
} from './gen';
import { Lru } from './engine/lru';
import type { Side } from '../core/types';

// ---- the street ----------------------------------------------------------------------------------

const pedOk = (v: number) => v === GD.WALK || v === GD.CROSS || v === GD.YARD || v === GD.GRASS || v === GD.LOT || v === GD.DRIVE;
/** The eight steps, in the order they are tried: straight ones first. */
const STEPS = [-1, 1, -MW, MW, -MW - 1, -MW + 1, MW - 1, MW + 1];

/** Street paths already found, door to door (people share most of them: home ↔ the bar on the corner). */
const streetMemo = new Map<number, Int32Array>();
/** The ways from the doors walked from last: for each tile, the step it is come to by (its number in STEPS + 1; 0 — no way). */
let trees = new Lru<number, Uint8Array>(128);
/** For each tile: which of STEPS lead somewhere from it, never cutting a corner; and whether one walks there. */
let exits = new Uint8Array(0), walk = new Uint8Array(0), queue = new Int32Array(0);
/** All of these belong to one city's ground. */
let memoFor: Uint8Array | null = null;

function survey(g: Uint8Array) {
  const n = g.length, MH = n / MW;
  memoFor = g;
  streetMemo.clear();
  trees = new Lru(128);
  walk = Uint8Array.from(g, (v) => (pedOk(v) ? 1 : 0));
  exits = new Uint8Array(n);
  queue = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % MW, y = (i - x) / MW;
    const l = x > 0, r = x < MW - 1, u = y > 0, d = y < MH - 1;
    // Diagonals too, but never cutting a corner: both straight neighbours must be walkable.
    const okL = l && walk[i - 1], okR = r && walk[i + 1], okU = u && walk[i - MW], okD = d && walk[i + MW];
    exits[i] = (l ? 1 : 0) | (r ? 2 : 0) | (u ? 4 : 0) | (d ? 8 : 0) | (okL && okU ? 16 : 0) | (okR && okU ? 32 : 0) | (okL && okD ? 64 : 0) | (okR && okD ? 128 : 0);
  }
}

/** Breadth first from `s` over the whole street: a door (not walked on itself) is come to, and gone no further from. */
function treeFrom(s: number): Uint8Array {
  const by = new Uint8Array(walk.length);
  by[s] = 255;
  let qh = 0, qt = 0;
  queue[qt++] = s;
  while (qh < qt) {
    const i = queue[qh++], out = exits[i];
    for (let k = 0; k < 8; k++) {
      if (!(out >> k & 1)) continue;
      const j = i + STEPS[k];
      if (by[j]) continue;
      by[j] = k + 1;
      if (walk[j]) queue[qt++] = j;
    }
  }
  return by;
}

/**
 * Shortest walk on pavements and crossings (8-way, never cutting a corner). Global tile indices.
 * The result is shared (memoized): don't change it.
 */
export function findPath(city: City, from: Pt, to: Pt): Int32Array {
  if (memoFor !== city.ground) survey(city.ground);
  const s = from.y * MW + from.x;
  const e = to.y * MW + to.x;
  const key = s * walk.length + e;
  const hit = streetMemo.get(key);
  if (hit) return hit;
  const by = trees.of(s, () => treeFrom(s));
  let out: Int32Array;
  if (!by[e]) out = new Int32Array([s, e]);
  else {
    const way = [e];
    for (let i = e; i !== s;) way.push((i -= STEPS[by[i] - 1]));
    out = Int32Array.from(way.reverse());
  }
  streetMemo.set(key, out);
  return out;
}

const taped = (city: City, c: number) => { const o = city.cordon!.box, x = (c % MW) + 0.5, y = Math.floor(c / MW) + 0.5; return x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1; };
/** The way that keeps off the taped piece; if there is none, the way there always is. */
function roundPath(city: City, from: Pt, to: Pt): Int32Array {
  const straight = findPath(city, from, to), { x0, y0, x1, y1 } = city.cordon!.box, shut: number[] = [];
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { const c = y * MW + x; if (walk[c] && taped(city, c)) { shut.push(c); walk[c] = 0; } }
  const s = from.y * MW + from.x, e = to.y * MW + to.x, was = shut.map((c) => [c, exits[c]] as const);
  // No step onto it, nor past its corner.
  const near = new Map<number, number>();
  for (const c of shut) for (const k of STEPS) near.set(c + k, exits[c + k]);
  for (const [i] of near) { let v = exits[i]; for (let k = 0; k < 8; k++) if (shut.includes(i + STEPS[k])) v &= ~(1 << k); exits[i] = v; }
  const by = treeFrom(s);
  for (const c of shut) walk[c] = 1;
  for (const [i, v] of near) exits[i] = v;
  for (const [i, v] of was) exits[i] = v;
  if (!by[e]) return straight;
  const way = [e];
  for (let i = e; i !== s;) way.push((i -= STEPS[by[i] - 1]));
  return Int32Array.from(way.reverse());
}

/** Walking pace, but at the kerb of a crossing with lights he waits for his walk light. */
function walkTimes(city: City, path: Int32Array, t0: number) {
  const at = new Float64Array(path.length);
  const go = new Float64Array(path.length);
  let t = t0;
  for (let i = 0; i < path.length; i++) {
    at[i] = t;
    const b = path[i + 1];
    if (b !== undefined && city.ground[b] === GD.CROSS && city.ground[path[i]] !== GD.CROSS) {
      const dx = Math.abs((b % MW) - (path[i] % MW));
      const dy = Math.abs(Math.floor(b / MW) - Math.floor(path[i] / MW));
      // At lights he waits for the walk; over a street at a stop sign he just crosses (the cars stop).
      const c = crossingOf(b % MW, Math.floor(b / MW));
      if (!c || litAt(c[0], c[1])) t = nextWalk(dx >= dy, t);
    }
    go[i] = t;
    t += 1 / SPEED;
  }
  return { at, go };
}

// ---- inside a building ---------------------------------------------------------------------------

/** A spot inside: floor, local tile; `half` — on the half-landing below that floor. */
export interface Spot { f: number; x: number; y: number; half?: boolean }
type Zone = 'A' | 'B' | 'L' | null;

/** Where on the dog-leg stair a local tile is (as the detective's stairs: see main.ts tryStep). */
export function stairZone(b: Building, x: number, y: number): Zone {
  const s = b.stair;
  if (!s || (x !== s.a && x !== s.b)) return null;
  if (y === s.land) return 'L';
  if (s.rows.includes(y)) return x === s.a ? 'A' : 'B';
  return null;
}

/**
 * One step across a stair zone boundary: the new (floor, half), or null if it can't be taken.
 * Up flight A to the landing and you are on the next floor's half-landing; down B into its corridor.
 */
export function stairStep(b: Building, f: number, half: boolean, z0: Zone, z1: Zone): { f: number; half: boolean } | null {
  if (z0 === z1) return { f, half };
  if ((z0 === 'A' && z1 === 'B') || (z0 === 'B' && z1 === 'A')) return null;
  if (z1 === 'L' && z0 === null) return null;
  if (z1 === 'L' && z0 === 'A' && !half) return f + 1 < b.floors.length ? { f: f + 1, half: true } : null;
  if (z1 === 'L' && z0 === 'B' && !half) return { f, half: true };
  if (z0 === 'L' && z1 === 'A' && half) return { f: f - 1, half: false };
  if (z0 === 'B' && z1 === null && half) return { f, half: false };
  return { f, half };
}

const walkTile = (v: number) => v === FT.FLOOR || v === FT.DOOR || v === FT.STAIRS;
const nodeOf = (b: Building, lvl: number, x: number, y: number) => (lvl * b.h + y) * b.w + x;
export const unpack = (b: Building, n: number) => {
  const x = n % b.w;
  const r = (n - x) / b.w;
  const y = r % b.h;
  const lvl = (r - y) / b.h;
  return { lvl, f: lvl >> 1, half: (lvl & 1) === 1, x, y };
};

let iprev = new Int32Array(0);
let iqueue = new Int32Array(0);
/** Still climbing out of the furniture he started in. */
let iclimb = new Uint8Array(0);

/**
 * Breadth-first over (floor, half, tile). A solid tile (a chair, a bed) can be stepped onto — that is
 * where he sits — but not walked through. Stops at `goal` if given; fills `into` (parents) either way.
 */
function indoorBfs(b: Building, start: number, goal: number, into: Int32Array, shut?: Set<number>): void {
  const n = b.floors.length * 2 * b.w * b.h;
  if (iqueue.length < n) { iqueue = new Int32Array(n); iclimb = new Uint8Array(n); }
  into.fill(-2, 0, n);
  into[start] = -1;
  iclimb[start] = 1;
  let qh = 0;
  let qt = 0;
  iqueue[qt++] = start;
  while (qh < qt) {
    const i = iqueue[qh++];
    if (i === goal) return;
    const c = unpack(b, i);
    const fl = b.floors[c.f];
    // Sat down: no walking on from a chair — unless he is getting up out of it.
    const solid = fl.solid[c.y * b.w + c.x];
    if (solid && !iclimb[i]) continue;
    const z0 = stairZone(b, c.x, c.y);
    for (const [dx, dy] of DIRS) {
      const nx = c.x + dx;
      const ny = c.y + dy;
      if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) continue;
      // Off the stairs (most steps) the level stays; on them, the stair rule says.
      const z1 = stairZone(b, nx, ny);
      let lvl = c.lvl;
      if (z0 !== z1) {
        const st = stairStep(b, c.f, c.half, z0, z1);
        if (!st) continue;
        lvl = st.f * 2 + (st.half ? 1 : 0);
      }
      const k = ny * b.w + nx;
      if (!walkTile(b.floors[lvl >> 1].t[k])) continue;
      const j = (lvl * b.h + ny) * b.w + nx;
      if (into[j] !== -2 || shut?.has(j)) continue;
      into[j] = i;
      iclimb[j] = solid && b.floors[lvl >> 1].solid[k] ? 1 : 0;
      iqueue[qt++] = j;
    }
  }
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Per building: the tree of ways from the street door, made on first use. */
const doorTrees = new WeakMap<Building, Int32Array>();
function doorTree(b: Building): Int32Array {
  let t = doorTrees.get(b);
  if (!t) {
    t = new Int32Array(b.floors.length * 2 * b.w * b.h);
    indoorBfs(b, nodeOf(b, 0, b.door.x - b.x, b.door.y - b.y), -1, t);
    doorTrees.set(b, t);
  }
  return t;
}

const spotNode = (b: Building, s: Spot) => nodeOf(b, s.f * 2 + (s.half ? 1 : 0), Math.floor(s.x), Math.floor(s.y));
const trace = (par: Int32Array, end: number): number[] | null => {
  if (par[end] === -2) return null;
  const out: number[] = [];
  for (let i = end; i !== -1; i = par[i]) out.push(i);
  return out;
};

/**
 * The way to a spot from a search tree. A spot inside a piece of furniture (the far side of a double
 * bed, a seat mid-row) is not reached by walking: he walks to the nearest free tile and climbs over.
 */
function reach(b: Building, par: Int32Array, end: number): number[] | null {
  const direct = trace(par, end);
  if (direct) return direct;
  const e = unpack(b, end);
  const fl = b.floors[e.f];
  let best = -1;
  let bd = Infinity;
  for (let y = Math.max(0, e.y - 3); y <= Math.min(b.h - 1, e.y + 3); y++)
    for (let x = Math.max(0, e.x - 3); x <= Math.min(b.w - 1, e.x + 3); x++) {
      const j = nodeOf(b, e.lvl, x, y);
      if (par[j] === -2 || fl.solid[y * b.w + x] || stairZone(b, x, y)) continue;
      const d = Math.abs(x - e.x) + Math.abs(y - e.y);
      if (d < bd) { bd = d; best = j; }
    }
  if (best < 0) return null;
  const way = trace(par, best)!;
  // Over the furniture, x first then y (the list runs end → start).
  const n = unpack(b, best);
  const extra: number[] = [];
  let { x, y } = n;
  while (x !== e.x) { x += Math.sign(e.x - x); extra.push(nodeOf(b, e.lvl, x, y)); }
  while (y !== e.y) { y += Math.sign(e.y - y); extra.push(nodeOf(b, e.lvl, x, y)); }
  return [...extra.reverse(), ...way];
}

/** In from the street door (or `from` another spot) to a spot, not stepping on these tiles (the building's own, on the spot's floor); null if there is no such way. */
export function wayRound(b: Building, to: Spot, over: { x: number; y: number }[], from?: Spot): Int32Array | null {
  const into = new Int32Array(b.floors.length * 2 * b.w * b.h), e = spotNode(b, to);
  indoorBfs(b, from ? spotNode(b, from) : nodeOf(b, 0, b.door.x - b.x, b.door.y - b.y), e, into, new Set(over.map((q) => nodeOf(b, to.f * 2, q.x, q.y))));
  const way = trace(into, e);
  return way && Int32Array.from(way.reverse());
}

/** Which tiles of a floor one can get to from the street door without stepping on `over`. */
export function openTo(b: Building, f: number, over: { x: number; y: number }[]): (x: number, y: number) => boolean {
  const into = new Int32Array(b.floors.length * 2 * b.w * b.h);
  indoorBfs(b, nodeOf(b, 0, b.door.x - b.x, b.door.y - b.y), -1, into, new Set(over.map((q) => nodeOf(b, f * 2, q.x, q.y))));
  return (x, y) => into[nodeOf(b, f * 2, x, y)] !== -2;
}

/** The way inside b from one spot to another; null if there is none (then he is just there). */
export function indoorPath(b: Building, from: Spot | 'door', to: Spot | 'door'): Int32Array | null {
  if (from === 'door' && to === 'door') return null;
  if (from === 'door' || to === 'door') {
    const s = spotNode(b, (from === 'door' ? to : from) as Spot);
    const way = reach(b, doorTree(b), s);
    if (!way) return null;
    // `way` runs spot → door.
    return Int32Array.from(from === 'door' ? way.reverse() : way);
  }
  const n = b.floors.length * 2 * b.w * b.h;
  if (iprev.length < n) iprev = new Int32Array(n);
  const s = spotNode(b, from);
  const e = spotNode(b, to);
  if (s === e) return null;
  indoorBfs(b, s, e, iprev);
  const way = reach(b, iprev, e);
  return way ? Int32Array.from(way.reverse()) : null;
}

// ---- the plan made into segments ----------------------------------------------------------------

const entryOf = (city: City, p: Place): Pt => (p.k === 'in' ? city.buildings[p.b].door : { x: Math.floor(p.x), y: Math.floor(p.y) });

export function iwalk(b: Building, path: Int32Array, t0: number): Seg & { k: 'iwalk' } {
  const at = new Float64Array(path.length);
  for (let i = 0; i < path.length; i++) at[i] = t0 + i / SPEED;
  return { k: 'iwalk', b: b.id, path, t0, t1: at[at.length - 1], at };
}

export function realize(city: City, p: Person): Seg[] {
  if (p.segs) return p.segs;
  const segs: Seg[] = [];
  let t = SIM0;
  const inside = (b: Building, from: Spot | 'door', to: Spot | 'door') => {
    const path = indoorPath(b, from, to);
    if (!path || path.length < 2) return;
    const s = iwalk(b, path, t);
    segs.push(s);
    t = s.t1;
  };
  p.stays.forEach((s, i) => {
    const last = i === p.stays.length - 1;
    const dep = last ? Infinity : Math.max(s.until, t + 30);
    segs.push({ k: 'stay', place: s.place, t0: t, t1: dep });
    if (last) return;
    t = dep;
    const a = s.place;
    const next = p.stays[i + 1].place;
    // Room to room under one roof: through the corridors, not the street.
    if (a.k === 'in' && next.k === 'in' && a.b === next.b) { inside(city.buildings[a.b], a, next); return; }
    if (a.k === 'in') inside(city.buildings[a.b], a, 'door');
    let path = findPath(city, entryOf(city, a), entryOf(city, next)), times = walkTimes(city, path, t);
    // Round a taped piece of the pavement, once it is taped.
    if (city.cordon && path.some((c, n) => times.at[n] > city.cordon!.from && taped(city, c))) { path = roundPath(city, entryOf(city, a), entryOf(city, next)); times = walkTimes(city, path, t); }
    const { at, go } = times;
    segs.push({ k: 'walk', path, t0: t, t1: at[at.length - 1], at, go });
    t = at[at.length - 1];
    if (next.k === 'in') inside(city.buildings[next.b], 'door', next);
  });
  p.segs = segs;
  plans.set(p, segs);
  return segs;
}
/** Each one's day as first worked out: whoever has another by now was turned from it by the game. */
const plans = new WeakMap<Person, Seg[]>();
export const strayed = (p: Person, segs: Seg[] | null) => !!segs && plans.get(p) !== segs;
/** His first plan, whatever the game has turned him to since: what the evening was before the detective came. */
export function planOf(city: City, p: Person): Seg[] {
  const now = p.segs, had = plans.get(p);
  if (!now) return realize(city, p);
  if (had) return had;
  p.segs = null;
  const plan = realize(city, p);
  p.segs = now;
  return plan;
}

// ---- where he is ---------------------------------------------------------------------------------

/**
 * Where someone is at t. `b` −1 is the street; otherwise building b, floor f. x, y are global tile
 * coordinates (indoors too). `place` is set while he stays somewhere, null while he walks.
 */
export interface Where {
  seg: Seg;
  /** In the back of a car: not drawn, not to be talked to. */
  car?: boolean;
  b: number;
  f: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  moving: boolean;
  place: Place | null;
}

function segAt(segs: Seg[], t: number): number {
  let lo = 0;
  let hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].t0 <= t) lo = m; else hi = m - 1; }
  return lo;
}

export function locate(city: City, p: Person, t: number): Where {
  if (p.held !== undefined && t > p.held) return { ...locate(city, p, p.held), moving: false };
  return whereOn(city, p, realize(city, p), t);
}
/** Where he was at t by his first plan: what a camera has of him. */
export const locateThen = (city: City, p: Person, t: number): Where => whereOn(city, p, planOf(city, p), t);

function whereOn(city: City, p: Person, segs: Seg[], t: number): Where {
  const seg = segs[segAt(segs, t)];
  if (seg.k === 'ride') {
    return { seg, b: -1, f: 0, x: seg.car.x / T, y: seg.car.y / T, dx: 0, dy: 1, moving: true, place: null, car: true };
  }
  if (seg.k === 'walk') {
    const n = seg.path.length;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (seg.at[m] <= t) lo = m; else hi = m - 1; }
    const i = lo;
    const a = seg.path[i];
    const b = seg.path[Math.min(i + 1, n - 1)];
    const ax = a % MW, ay = (a - ax) / MW, bx = b % MW, by = (b - bx) / MW;
    const still = i < n - 1 && t < seg.go[i];
    const f = i >= n - 1 || still ? 0 : Math.min(1, (t - seg.go[i]) * SPEED);
    return { seg, b: -1, f: 0, x: ax + (bx - ax) * f + 0.5 + p.ox, y: ay + (by - ay) * f + 0.5 + p.oy, dx: bx - ax, dy: by - ay, moving: !still && i < n - 1, place: null };
  }
  if (seg.k === 'iwalk') {
    const B = city.buildings[seg.b];
    const n = seg.path.length;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (seg.at[m] <= t) lo = m; else hi = m - 1; }
    const i = lo;
    const a = unpack(B, seg.path[i]);
    const c = unpack(B, seg.path[Math.min(i + 1, n - 1)]);
    const k = i >= n - 1 ? 0 : Math.min(1, (t - seg.at[i]) * SPEED);
    // On the stairs the floor changes at the landing: drawn on the floor he steps onto.
    const f = k > 0.5 ? c.f : a.f;
    return { seg, b: seg.b, f, x: B.x + a.x + (c.x - a.x) * k + 0.5, y: B.y + a.y + (c.y - a.y) * k + 0.5, dx: c.x - a.x, dy: c.y - a.y, moving: i < n - 1, place: null };
  }
  const pl = seg.place;
  if (pl.k === 'in') {
    const B = city.buildings[pl.b];
    const [dx, dy] = pl.side === 'N' ? [0, 1] : pl.side === 'S' ? [0, -1] : pl.side === 'W' ? [1, 0] : pl.side === 'E' ? [-1, 0] : [0, 1];
    return { seg, b: pl.b, f: pl.f, x: B.x + pl.x + 0.5, y: B.y + pl.y + 0.5, dx, dy, moving: false, place: pl };
  }
  return { seg, b: -1, f: 0, x: pl.x, y: pl.y, dx: 0, dy: 1, moving: false, place: pl };
}

/** Where he stays at t (null while walking). */
export const stayAt = (city: City, p: Person, t: number): Place | null => locate(city, p, t).place;

// ---- the detective stops someone -----------------------------------------------------------------

/** He stops where he is from t (the detective is talking to him). */
export function hold(p: Person, t: number) {
  if (p.held === undefined) p.held = t;
}

/**
 * He goes on at t: the segment he was in is split where he stood, a stay put in for the time held,
 * and everything after runs that much later.
 */
export function letGo(city: City, p: Person, t: number) {
  const t0 = p.held;
  if (t0 === undefined) return;
  p.held = undefined;
  const d = t - t0;
  if (d <= 0) return;
  const segs = realize(city, p);
  const w = locate(city, p, t0);
  const k = segAt(segs, t0);
  const seg = segs[k];
  const before = segs.slice(0, k);
  if (seg.k === 'stay') { p.segs = [...before, { ...seg, t1: seg.t1 + d }, ...segs.slice(k + 1).map((s) => shiftBy(s, d))]; return; }
  // In the back of a car: he sits it out; nothing to split.
  if (seg.k === 'ride') return;
  else {
    // Split the walk at the step he was on; he stands there, then walks on from it.
    const n = seg.path.length;
    let i = 0;
    while (i < n - 1 && seg.at[i + 1] <= t0) i++;
    const head = seg.path.slice(0, i + 1);
    const tail = seg.path.slice(i);
    const back = seg.at[i];
    // He stood just where he was stopped.
    const there: Place = w.b < 0
      ? { k: 'out', x: w.x, y: w.y, what: 'разговаривает' }
      : (() => {
        const B = city.buildings[w.b];
        const lx = Math.floor(w.x) - B.x;
        const ly = Math.floor(w.y) - B.y;
        const ri = B.floors[w.f].room[ly * B.w + lx];
        return { k: 'in' as const, b: w.b, f: w.f, x: w.x - B.x - 0.5, y: w.y - B.y - 0.5, unit: ri >= 0 ? B.floors[w.f].rooms[ri].unit : -1, what: 'разговаривает' };
      })();
    // He walks on from just where he stood: part of the way to the next step was already behind him.
    const lead = seg.k === 'iwalk' ? seg.at[i] : seg.go[i];
    const frac = i >= n - 1 ? 0 : Math.max(0, Math.min(1, (t0 - lead) * SPEED));
    const dd = t - frac / SPEED - lead;
    const mid: Seg[] = [];
    if (seg.k === 'iwalk') {
      if (i > 0) mid.push({ ...seg, path: head, t1: back, at: seg.at.slice(0, i + 1) });
      mid.push({ k: 'stay', place: there, t0: i > 0 ? back : seg.t0, t1: t });
      if (tail.length > 1) mid.push({ ...seg, path: tail, t0: t, t1: seg.t1 + dd, at: seg.at.slice(i).map((v) => v + dd) });
    } else {
      if (i > 0) mid.push({ ...seg, path: head, t1: back, at: seg.at.slice(0, i + 1), go: seg.go.slice(0, i + 1) });
      mid.push({ k: 'stay', place: there, t0: i > 0 ? back : seg.t0, t1: t });
      if (tail.length > 1) mid.push({ ...seg, path: tail, t0: t, t1: seg.t1 + dd, at: seg.at.slice(i).map((v) => v + dd), go: seg.go.slice(i).map((v) => v + dd) });
    }
    // Everything after moves by dd, not d: he stood from his arrival at that step.
    p.segs = [...before, ...mid, ...segs.slice(k + 1).map((s) => shiftBy(s, dd))];
  }
}

export function shiftBy(s: Seg, d: number): Seg {
  if (s.k === 'ride') return { ...s, t0: s.t0 + d, t1: s.t1 + d };
  if (s.k === 'stay') return { ...s, t0: s.t0 + d, t1: s.t1 + d };
  if (s.k === 'iwalk') return { ...s, t0: s.t0 + d, t1: s.t1 + d, at: s.at.map((v) => v + d) };
  return { ...s, t0: s.t0 + d, t1: s.t1 + d, at: s.at.map((v) => v + d), go: s.go.map((v) => v + d) };
}

// ---- a knock: he comes to his door, then goes back to what he was doing ---------------------------

/**
 * From where he is at t0, through the flat to `at` (inside, by his door): he stands there till fromDoor.
 * `at.side` is where his back is, as for any place: away from the door, so he faces whoever knocked.
 * The same for one woken by the knock who gets up and stands by his bed (`what` says which).
 */
export function toDoor(city: City, p: Person, t0: number, b: Building, at: Spot & { side?: Side }, unit: number, what = 'у двери') {
  const segs = realize(city, p);
  if (!p.away) p.away = segs;
  const w = locate(city, p, t0);
  const out = cutAt(segs, t0);
  let t = t0;
  if (w.b === b.id) {
    const ip = indoorPath(b, { f: w.f, x: Math.floor(w.x) - b.x, y: Math.floor(w.y) - b.y }, at);
    if (ip && ip.length > 1) { const s = iwalk(b, ip, t); out.push(s); t = s.t1; }
  }
  out.push({ k: 'stay', place: { k: 'in', b: b.id, f: at.f, x: at.x, y: at.y, unit, what, side: at.side }, t0: t, t1: Infinity });
  p.segs = out;
}

/** Back from the door at t0 to where his evening has him, and on with it from there. */
export function fromDoor(city: City, p: Person, t0: number) {
  const plan = p.away;
  if (!plan) return;
  p.away = undefined;
  const here = locate(city, p, t0);
  const now = p.segs!;
  p.segs = plan;
  const there = locate(city, p, t0);
  const out = cutAt(now, t0);
  let t = t0;
  if (here.b >= 0 && here.b === there.b) {
    const B = city.buildings[here.b];
    const ip = indoorPath(B, { f: here.f, x: Math.floor(here.x) - B.x, y: Math.floor(here.y) - B.y }, { f: there.f, x: Math.floor(there.x) - B.x, y: Math.floor(there.y) - B.y });
    if (ip && ip.length > 1) { const s = iwalk(B, ip, t); out.push(s); t = s.t1; }
  }
  const rest = plan.filter((s) => s.t1 > t);
  if (rest.length && rest[0].k === 'stay' && rest[0].t0 < t) rest[0] = { ...rest[0], t0: t };
  p.segs = [...out, ...rest];
}

// ---- the patrol: walked out to its car, walked in from it ------------------------------------------

/**
 * From where he is at t0 out to the pavement tile `to` (indoors first, to the street door): his
 * segments from t0, and when he gets there.
 */
export function walkOut(city: City, p: Person, t0: number, to: Pt): { segs: Seg[]; t: number } {
  const w = locate(city, p, t0);
  const segs: Seg[] = [];
  let t = t0;
  if (w.b >= 0) {
    const B = city.buildings[w.b];
    const ip = indoorPath(B, { f: w.f, x: Math.floor(w.x - B.x), y: Math.floor(w.y - B.y) }, 'door');
    if (ip && ip.length > 1) { const s = iwalk(B, ip, t); segs.push(s); t = s.t1; }
  }
  const from: Pt = w.b >= 0 ? city.buildings[w.b].door : { x: Math.floor(w.x), y: Math.floor(w.y) };
  const out = findPath(city, from, to);
  if (out.length > 1) { const { at, go } = walkTimes(city, out, t); segs.push({ k: 'walk', path: out, t0: t, t1: at[at.length - 1], at, go }); t = at[at.length - 1]; }
  return { segs, t };
}

/** Along the street from tile to tile, from t0. */
export function walkTo(city: City, from: Pt, to: Pt, t0: number): Seg & { k: 'walk' } {
  const path = findPath(city, from, to), { at, go } = walkTimes(city, path, t0);
  return { k: 'walk', path, t0, t1: at[at.length - 1], at, go };
}
/** From the pavement tile `from` at t0 in through `dest`'s building door to it, and there he stays. */
export function walkInto(city: City, from: Pt, t0: number, dest: Place & { k: 'in' }): { segs: Seg[]; t: number } {
  const db = city.buildings[dest.b];
  const segs: Seg[] = [];
  let t = t0;
  const inn = findPath(city, from, db.door);
  if (inn.length > 1) { const { at, go } = walkTimes(city, inn, t); segs.push({ k: 'walk', path: inn, t0: t, t1: at[at.length - 1], at, go }); t = at[at.length - 1]; }
  const ip = indoorPath(db, 'door', dest);
  if (ip && ip.length > 1) { const s = iwalk(db, ip, t); segs.push(s); t = s.t1; }
  segs.push({ k: 'stay', place: dest, t0: t, t1: Infinity });
  return { segs, t };
}

/** His segments cut at t: what he did before stays, the one running is ended there. */
export function cutAt(segs: Seg[], t: number): Seg[] {
  return segs.filter((s) => s.t0 < t).map((s) => (s.t1 > t ? { ...s, t1: t } as Seg : s));
}

/**
 * He runs for it from where he is at t0 to the street tile `to` (out of the building first), `k` times
 * walking pace; then hides at `hide`. His new segments from t0 on, and when he gets there.
 */
export function runTo(city: City, p: Person, t0: number, to: Pt, hide: Place, k = 2.3): { segs: Seg[]; t1: number } {
  const w = locate(city, p, t0);
  const segs: Seg[] = [];
  let t = t0;
  const fast = (n: number) => { const at = new Float64Array(n); for (let i = 0; i < n; i++) at[i] = t + i / (SPEED * k); return at; };
  let from: Pt = { x: Math.floor(w.x), y: Math.floor(w.y) };
  if (w.b >= 0) {
    const B = city.buildings[w.b];
    const ip = indoorPath(B, { f: w.f, x: Math.floor(w.x) - B.x, y: Math.floor(w.y) - B.y }, 'door');
    if (ip && ip.length > 1) { const at = fast(ip.length); segs.push({ k: 'iwalk', b: B.id, path: ip, t0: t, t1: at[at.length - 1], at }); t = at[at.length - 1]; }
    from = B.door;
  }
  const path = findPath(city, from, to);
  if (path.length > 1) { const at = fast(path.length); segs.push({ k: 'walk', path, t0: t, t1: at[at.length - 1], at, go: at }); t = at[at.length - 1]; }
  segs.push({ k: 'stay', place: hide, t0: t, t1: Infinity });
  return { segs, t1: t };
}
