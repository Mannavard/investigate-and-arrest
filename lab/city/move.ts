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
  FT, GD, MH, MW, SPEED, T, T0, nextWalk,
  type Building, type Car, type City, type Person, type Place, type Pt, type Seg,
} from './gen';

// ---- the street ----------------------------------------------------------------------------------

const pedOk = (v: number) => v === GD.WALK || v === GD.CROSS || v === GD.YARD || v === GD.GRASS || v === GD.LOT || v === GD.DRIVE;
let prev = new Int32Array(0);
let queue = new Int32Array(0);
const grow = (n: number) => { if (prev.length < n) { prev = new Int32Array(n); queue = new Int32Array(n); } };

/** Street paths already found, door to door (people share most of them: home ↔ the bar on the corner). */
const streetMemo = new Map<number, Int32Array>();
/** The memo belongs to one city's ground. */
let memoFor: Uint8Array | null = null;

/**
 * Shortest walk on pavements and crossings (8-way BFS, never cutting a corner). Global tile indices.
 * The result is shared (memoized): don't change it.
 */
export function findPath(city: City, from: Pt, to: Pt): Int32Array {
  const n = city.ground.length;
  if (memoFor !== city.ground) { streetMemo.clear(); memoFor = city.ground; }
  const s = from.y * MW + from.x;
  const e = to.y * MW + to.x;
  const key = s * n + e;
  const hit = streetMemo.get(key);
  if (hit) return hit;
  grow(n);
  prev.fill(-2, 0, n);
  let qh = 0;
  let qt = 0;
  queue[qt++] = s;
  prev[s] = -1;
  const g = city.ground;
  const MH = n / MW;
  const ok = (j: number) => pedOk(g[j]);
  const visit = (i: number, j: number) => {
    if (prev[j] !== -2 || (j !== e && !pedOk(g[j]))) return;
    prev[j] = i;
    queue[qt++] = j;
  };
  while (qh < qt) {
    const i = queue[qh++];
    if (i === e) break;
    const x = i % MW;
    const y = (i - x) / MW;
    const l = x > 0, r = x < MW - 1, u = y > 0, d = y < MH - 1;
    if (l) visit(i, i - 1);
    if (r) visit(i, i + 1);
    if (u) visit(i, i - MW);
    if (d) visit(i, i + MW);
    // Diagonals too, but never cutting a corner: both straight neighbours must be walkable.
    const okL = l && ok(i - 1), okR = r && ok(i + 1), okU = u && ok(i - MW), okD = d && ok(i + MW);
    if (okL && okU) visit(i, i - MW - 1);
    if (okR && okU) visit(i, i - MW + 1);
    if (okL && okD) visit(i, i + MW - 1);
    if (okR && okD) visit(i, i + MW + 1);
  }
  let out: Int32Array;
  if (prev[e] === -2) out = new Int32Array([s, e]);
  else {
    const way: number[] = [];
    for (let i = e; i !== -1; i = prev[i]) way.push(i);
    out = Int32Array.from(way.reverse());
  }
  streetMemo.set(key, out);
  return out;
}

/** Walking pace, but at the kerb of a crossing he waits for his walk light. */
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
      t = nextWalk(dx >= dy, t);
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
const unpack = (b: Building, n: number) => {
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
function indoorBfs(b: Building, start: number, goal: number, into: Int32Array): void {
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
      if (into[j] !== -2) continue;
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

function iwalk(b: Building, path: Int32Array, t0: number): Seg & { k: 'iwalk' } {
  const at = new Float64Array(path.length);
  for (let i = 0; i < path.length; i++) at[i] = t0 + i / SPEED;
  return { k: 'iwalk', b: b.id, path, t0, t1: at[at.length - 1], at };
}

export function realize(city: City, p: Person): Seg[] {
  if (p.segs) return p.segs;
  const segs: Seg[] = [];
  let t = T0;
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
    const path = findPath(city, entryOf(city, a), entryOf(city, next));
    const { at, go } = walkTimes(city, path, t);
    segs.push({ k: 'walk', path, t0: t, t1: at[at.length - 1], at, go });
    t = at[at.length - 1];
    if (next.k === 'in') inside(city.buildings[next.b], 'door', next);
  });
  p.segs = segs;
  return segs;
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
  const segs = realize(city, p);
  const seg = segs[segAt(segs, t)];
  if (seg.k === 'ride') {
    const c = carAt(seg.car, t);
    return { seg, b: -1, f: 0, x: c ? c.x / T : 0, y: c ? c.y / T : 0, dx: 0, dy: 1, moving: true, place: null, car: true };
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

function shiftBy(s: Seg, d: number): Seg {
  if (s.k === 'ride') return { ...s, t0: s.t0 + d, t1: s.t1 + d };
  if (s.k === 'stay') return { ...s, t0: s.t0 + d, t1: s.t1 + d };
  if (s.k === 'iwalk') return { ...s, t0: s.t0 + d, t1: s.t1 + d, at: s.at.map((v) => v + d) };
  return { ...s, t0: s.t0 + d, t1: s.t1 + d, at: s.at.map((v) => v + d), go: s.go.map((v) => v + d) };
}

// ---- a car on a job: the patrol ------------------------------------------------------------------

const DRIVE_SPEED = 5; // tiles a second, in town
const roadOk = (v: number) => v === GD.ROAD || v === GD.INTER || v === GD.PARK || v === GD.CROSS;

/** Shortest drive on the carriageway, tile to tile (4-way). Global tile indices; empty if none. */
export function drivePath(city: City, from: Pt, to: Pt): Int32Array {
  const g = city.ground;
  const n = g.length;
  grow(n);
  prev.fill(-2, 0, n);
  const s = from.y * MW + from.x, e = to.y * MW + to.x;
  let qh = 0, qt = 0;
  queue[qt++] = s; prev[s] = -1;
  while (qh < qt) {
    const i = queue[qh++];
    if (i === e) break;
    const x = i % MW;
    for (const j of [x + 1 < MW ? i + 1 : -1, x > 0 ? i - 1 : -1, i + MW < n ? i + MW : -1, i - MW]) {
      if (j < 0 || prev[j] !== -2 || !roadOk(g[j])) continue;
      prev[j] = i; queue[qt++] = j;
    }
  }
  if (prev[e] === -2) return new Int32Array(0);
  const out: number[] = [];
  for (let i = e; i !== -1; i = prev[i]) out.push(i);
  return Int32Array.from(out.reverse());
}

/** A drive along `path` from t0; slower round the corners. */
export function driveLeg(path: Int32Array, t0: number): Car['legs'][number] & { k: 'drive' } {
  const at = new Float64Array(path.length);
  let t = t0;
  for (let i = 0; i < path.length; i++) {
    at[i] = t;
    const turn = i > 0 && i < path.length - 1 && path[i + 1] - path[i] !== path[i] - path[i - 1];
    t += (turn ? 2.2 : 1) / DRIVE_SPEED;
  }
  return { k: 'drive', pts: path, at, t0, t1: at[at.length - 1] ?? t0 };
}

/** Where the car is at t (pixels), which way it lies; null when it is off the street. */
export function carAt(c: Car, t: number): { x: number; y: number; horiz: boolean; dir: number } | null {
  for (const l of c.legs) {
    if (t < l.t0 || t > l.t1) continue;
    if (l.k === 'park') return { x: l.x, y: l.y, horiz: l.horiz, dir: 1 };
    const n = l.pts.length;
    if (n < 2) continue;
    let i = 0;
    while (i < n - 2 && l.at[i + 1] <= t) i++;
    const a = l.pts[i], b = l.pts[i + 1];
    const ax = a % MW, ay = (a - ax) / MW, bx = b % MW, by = (b - bx) / MW;
    const k = Math.max(0, Math.min(1, (t - l.at[i]) / Math.max(1e-6, l.at[i + 1] - l.at[i])));
    const horiz = ay === by;
    return { x: (ax + (bx - ax) * k + 0.5) * T, y: (ay + (by - ay) * k + 0.5) * T, horiz, dir: horiz ? Math.sign(bx - ax) : Math.sign(by - ay) };
  }
  return null;
}

/**
 * A place at the kerb near `near` for a car to pull up: four tiles of parking lane, nobody parked on
 * them. Its middle (pixels), which way it lies, the lane tile to drive to and the pavement tile beside it.
 */
export function kerbStop(city: City, near: Pt, busy: { x: number; y: number }[] = []): { x: number; y: number; horiz: boolean; road: Pt; walk: Pt } | null {
  const g = city.ground;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= MW || y >= MH ? -1 : g[y * MW + x]);
  const taken = (cx: number, cy: number) =>
    city.parked.some((p) => Math.abs(p.x - cx) < 4 * T && Math.abs(p.y - cy) < 3 * T) || busy.some((p) => Math.abs(p.x - cx) < 4 * T && Math.abs(p.y - cy) < 3 * T);
  let best: { x: number; y: number; horiz: boolean; road: Pt; walk: Pt } | null = null;
  let bd = Infinity;
  for (let y = Math.max(0, near.y - 14); y <= Math.min(MH - 2, near.y + 14); y++)
    for (let x = Math.max(0, near.x - 14); x <= Math.min(MW - 2, near.x + 14); x++) {
      for (const horiz of [true, false]) {
        const w = horiz ? 4 : 2, h = horiz ? 2 : 4;
        let ok = true;
        for (let j = 0; j < h && ok; j++) for (let i = 0; i < w && ok; i++) if (at(x + i, y + j) !== GD.PARK) ok = false;
        if (!ok) continue;
        // The pavement along its kerb side.
        const side = horiz ? [[1, -1], [1, 2]] : [[-1, 1], [2, 1]];
        const walk = side.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((q) => pedOk(at(q.x, q.y)));
        if (!walk) continue;
        const cx = (x + w / 2) * T, cy = (y + h / 2) * T;
        if (taken(cx, cy)) continue;
        const d = Math.hypot(x + w / 2 - near.x, y + h / 2 - near.y);
        if (d < bd) { bd = d; best = { x: cx, y: cy, horiz, road: { x: x + (horiz ? 1 : 0), y: y + (horiz ? 0 : 1) }, walk }; }
      }
    }
  return best;
}

/**
 * Someone taken by the patrol from where he is at `t0`, to `dest` (a place indoors: the station's cell,
 * the jail's). The car comes from `base` (a kerb near the station), pulls up near him, he is walked out to
 * it, it drives to the kerb by `dest`, he is walked in. Returns his new segments from t0 on and the car;
 * null if no way could be found.
 */
export type Stop = NonNullable<ReturnType<typeof kerbStop>>;
export function convoy(city: City, p: Person, t0: number, base: Building, dest: Place & { k: 'in' }, color: string, ready: Stop | null = null): { segs: Seg[]; car: Car } | null {
  const w = locate(city, p, t0);
  const from: Pt = w.b >= 0 ? city.buildings[w.b].door : { x: Math.floor(w.x), y: Math.floor(w.y) };
  const db = city.buildings[dest.b];
  // `ready`: a car already standing at the kerb by him (the backup) takes him.
  const home = ready ?? kerbStop(city, base.door);
  const pick = ready ?? kerbStop(city, from, home ? [home] : []);
  const drop = kerbStop(city, db.door, [...(home ? [home] : []), ...(pick ? [pick] : [])]);
  if (!home || !pick || !drop) return null;
  const toPick = ready ? Int32Array.of(pick.road.y * MW + pick.road.x) : drivePath(city, home.road, pick.road);
  const toDrop = drivePath(city, pick.road, drop.road);
  if ((!ready && toPick.length < 2) || toDrop.length < 2) return null;
  const segs: Seg[] = [];
  const leg1 = ready ? { k: 'drive' as const, pts: toPick, at: Float64Array.of(t0), t0, t1: t0 } : driveLeg(toPick, t0);
  // He waits where he is until the car is there, then is walked out to it.
  let t = leg1.t1;
  const here: Place = w.place ?? (w.b < 0
    ? { k: 'out', x: w.x, y: w.y, what: 'задержан' }
    : (() => { const B = city.buildings[w.b]; return { k: 'in' as const, b: w.b, f: w.f, x: w.x - B.x - 0.5, y: w.y - B.y - 0.5, unit: -1, what: 'задержан' }; })());
  segs.push({ k: 'stay', place: { ...here, what: 'задержан', act: undefined, pose: undefined } as Place, t0, t1: t });
  if (w.b >= 0 && here.k === 'in') {
    const ip = indoorPath(city.buildings[w.b], { f: w.f, x: Math.floor(here.x), y: Math.floor(here.y) }, 'door');
    if (ip && ip.length > 1) { const s = iwalk(city.buildings[w.b], ip, t); segs.push(s); t = s.t1; }
  }
  const out = findPath(city, from, pick.walk);
  if (out.length > 1) { const { at, go } = walkTimes(city, out, t); segs.push({ k: 'walk', path: out, t0: t, t1: at[at.length - 1], at, go }); t = at[at.length - 1]; }
  const board = t + 2;
  const leg2 = driveLeg(toDrop, board);
  const car: Car = { color, legs: [leg1, { k: 'park', x: pick.x, y: pick.y, horiz: pick.horiz, t0: leg1.t1, t1: board }, leg2] };
  segs.push({ k: 'ride', car, t0: t, t1: leg2.t1 + 2 });
  t = leg2.t1 + 2;
  const inn = findPath(city, drop.walk, db.door);
  if (inn.length > 1) { const { at, go } = walkTimes(city, inn, t); segs.push({ k: 'walk', path: inn, t0: t, t1: at[at.length - 1], at, go }); t = at[at.length - 1]; }
  const ip = indoorPath(db, 'door', dest);
  if (ip && ip.length > 1) { const s = iwalk(db, ip, t); segs.push(s); t = s.t1; }
  segs.push({ k: 'stay', place: dest, t0: t, t1: Infinity });
  // The car waits at the kerb till he is in, then stays parked there.
  car.legs.push({ k: 'park', x: drop.x, y: drop.y, horiz: drop.horiz, t0: leg2.t1, t1: Infinity });
  return { segs, car };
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
