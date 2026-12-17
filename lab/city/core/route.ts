/**
 * Core: a drive through the grid as a polyline a car follows — lane runs, turns at the crossings,
 * slides to and from the kerb — with what each stretch asks of the driver: a speed limit, the
 * indicator, and the stop lines where the lights rule.
 */
import { NX, NY, T, litAt } from '../gen';
import { ease } from '../engine/geom';
import { WHEELBASE } from './bodies';
import {
  BANDS_H, BANDS_V, CAR_L, HS, LEFT, OPP, RIGHT, SHIFT, UV, bands, crossKey, isAve, isH, laneAt, laneOfLat, lanesOf, longOf, nodeAhead, nodeBehind, pt, sgn,
  type H, type Spot,
} from './roads';

const STEP = 2;
/** A street of houses is driven slower than an avenue (px / game s); an avenue asks only the car's own top speed. */
const STREET_LIMIT = 85;
/** A block on an avenue costs this much of one on a street: the way round by it is the quicker. */
const AVE_COST = 0.65;

/** A drive, every ~2 px. */
export class Path {
  x: number[] = [];
  y: number[] = [];
  /** Distance along the drive. */
  s: number[] = [];
  /** On a lane line (straight): which road; null in a turn or a slide to the kerb. */
  run: ({ h: H; road: number } | null)[] = [];
  /** The speed this point may be taken at. */
  vlim: number[] = [];
  /** -1 left indicator, 1 right, 0 none. */
  blink: number[] = [];
  turn: boolean[] = [];
  /**
   * Stop lines: the car's centre must not pass `s` unless its axis (`horiz`) has green — or, at a stop
   * sign (`lit` false), till it has stopped and the crossing `key` is its turn; `end`: past it, it has left.
   */
  gates: { s: number; horiz: boolean; lit: boolean; key: number; end: number }[] = [];
  /**
   * Left turns: at `s` it waits until the oncoming lane (heading h on `road`) is clear around `at` (long
   * px), the point where the turn crosses it. Past `s` it is committed.
   */
  yields: { s: number; h: H; road: number; at: number }[] = [];
  get end() { return this.s.length ? this.s[this.s.length - 1] : 0; }
  push(x: number, y: number, run: { h: H; road: number } | null, vlim: number, blink: number, turn = false) {
    const n = this.x.length;
    if (n) {
      const d = Math.hypot(x - this.x[n - 1], y - this.y[n - 1]);
      if (d < 0.01) return;
      this.s.push(this.s[n - 1] + d);
    } else this.s.push(0);
    this.x.push(x); this.y.push(y); this.run.push(run); this.vlim.push(vlim); this.blink.push(blink); this.turn.push(turn);
  }
  /** Ends the drive at point i. */
  cut(i: number) {
    const n = i + 1;
    for (const a of [this.x, this.y, this.s, this.run, this.vlim, this.blink, this.turn]) a.length = n;
    this.gates = this.gates.filter((g) => g.s <= this.s[i]);
    this.yields = this.yields.filter((g) => g.s <= this.s[i]);
  }
  /** The index of the last point at or before s. */
  at(s: number, from = 0): number {
    let k = Math.max(0, Math.min(from, this.s.length - 1));
    while (k > 0 && this.s[k] > s) k--;
    while (k + 1 < this.s.length && this.s[k + 1] <= s) k++;
    return k;
  }
  /** The point at distance s; before the start and past the end, on along the first or last stretch. */
  pointAt(s: number, from = 0): { x: number; y: number } {
    const n = this.s.length;
    if (n < 2) return { x: this.x[0] ?? 0, y: this.y[0] ?? 0 };
    const i = Math.min(this.at(s, from), n - 2);
    const f = (s - this.s[i]) / (this.s[i + 1] - this.s[i]);
    return { x: this.x[i] + (this.x[i + 1] - this.x[i]) * f, y: this.y[i] + (this.y[i + 1] - this.y[i]) * f };
  }
  /**
   * Where a car whose middle is s along the drive stands: front axle on the path half a wheelbase
   * ahead, rear axle half behind, the body between them. On a straight that is the path itself; in a
   * turn the body cuts a little inside the curve, as a real car's does, instead of its tail swinging out.
   */
  poseAt(s: number, from = 0): { x: number; y: number; a: number } {
    const f = this.pointAt(s + WHEELBASE / 2, from);
    const r = this.pointAt(s - WHEELBASE / 2, from);
    return { x: (f.x + r.x) / 2, y: (f.y + r.y) / 2, a: Math.atan2(f.y - r.y, f.x - r.x) };
  }
}

/** Along lane k from `from` to `to` (long px); the stop lines of the crossings it enters. */
export function straight(P: Path, h: H, road: number, from: number, to: number, k = 0) {
  const d = sgn(h);
  const len = (to - from) * d;
  if (len <= 0) return;
  const lat = laneAt(h, road, k);
  const lim = isAve(h, road) ? Infinity : STREET_LIMIT;
  const s0 = P.end;
  bands(h).forEach(([a, b], n) => {
    const k = ((d > 0 ? a : b) - from) * d;
    const [ci, cj] = isH(h) ? [n, road] : [road, n];
    // The stop line is three tiles (the crosswalk) short of the crossing; the gate is for the car's centre.
    if (k > 0 && k <= len) P.gates.push({ s: s0 + k - 3 * T - 3 - CAR_L / 2, horiz: isH(h), lit: litAt(ci, cj), key: crossKey(ci, cj), end: s0 + k + (b - a) + 3 * T + CAR_L });
  });
  const n = Math.max(1, Math.ceil(len / STEP));
  for (let i = 0; i <= n; i++) { const [x, y] = pt(h, from + (d * len * i) / n, lat); P.push(x, y, { h, road }, lim, 0); }
}
/** Across the road (to or from the kerb, or a lane over) over SHIFT px, eased so it starts and ends square to the road. */
export function slide(P: Path, h: H, from: number, latA: number, latB: number, blink: number, vlim = 34) {
  const n = SHIFT / STEP;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = pt(h, from + sgn(h) * SHIFT * t, latA + (latB - latA) * ease(t));
    P.push(x, y, null, vlim, blink);
  }
}
/** The indicator for moving across from latA to latB on heading h: right is toward the kerb. */
const sideOf = (h: H, latA: number, latB: number) => (Math.sign(latB - latA) === (h === 'E' || h === 'N' ? 1 : -1) ? 1 : -1);
/** A lane change takes this much road, at this speed. */
const CHANGE = SHIFT * 1.5;

/**
 * Along road (h, road) from `from` to `to`, starting in lane k0 and ending in lane k1: a lane change
 * where there is room for it — late enough that the lane it leaves is the one it entered by, early
 * enough to be done before `to`. Without the room it keeps its lane.
 */
function run(P: Path, h: H, road: number, from: number, to: number, k0: number, k1: number): number {
  const d = sgn(h);
  const len = (to - from) * d;
  if (k0 === k1 || len < CHANGE + 40) { straight(P, h, road, from, to, k0); return k0; }
  const at = to - d * (CHANGE + 30);
  straight(P, h, road, from, at, k0);
  const a = laneAt(h, road, k0), b = laneAt(h, road, k1);
  const n = Math.ceil(CHANGE / STEP);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = pt(h, at + d * CHANGE * t, a + (b - a) * ease(t));
    P.push(x, y, null, Infinity, sideOf(h, a, b));
  }
  straight(P, h, road, at + d * CHANGE, to, k1);
  return k1;
}
/** A turn at a crossing: a curve round the corner (cx, cy) where the two lane lines meet. */
function curve(P: Path, cx: number, cy: number, hin: H, hout: H, r: number) {
  const [ix, iy] = UV[hin];
  const [ox, oy] = UV[hout];
  const ax = cx - ix * r, ay = cy - iy * r, bx = cx + ox * r, by = cy + oy * r;
  const right = RIGHT[hin] === hout;
  const n = Math.ceil((r * 1.6) / STEP);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    P.push(u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by, null, right ? 30 : 40, right ? 1 : -1, true);
  }
}

interface Step { i: number; j: number; hin: H; hout: H }

/**
 * Crossing by crossing, the cheapest way from (h0, r0) at l0 to the kerb at (hd, rd, ld): straight on,
 * left or right at each crossing (no U-turns), turns cost a little. [] when it's straight ahead.
 */
function plan(h0: H, r0: number, l0: number, hd: H, rd: number, ld: number, lead: number): Step[] | null {
  const dep = nodeBehind(hd, rd, ld);
  if (!dep) return null;
  // Ahead on this very stretch, no crossing between: straight there.
  if (h0 === hd && r0 === rd && (ld - l0) * sgn(h0) >= lead) {
    const lo = Math.min(l0, ld), hi = Math.max(l0, ld);
    if (!bands(h0).some(([a, b]) => b > lo && a < hi)) return [];
  }
  const start = nodeAhead(h0, r0, l0);
  if (!start) return null;
  const key = (i: number, j: number, h: H) => (i * (NY + 1) + j) * 4 + HS.indexOf(h);
  const G = (NX + 1) * (NY + 1) * 4;
  const dist = new Float64Array(G + 1).fill(Infinity);
  const prev = new Int32Array(G + 1).fill(-1);
  const via = new Array<H | null>(G + 1).fill(null);
  const done = new Uint8Array(G + 1);
  const k0 = key(start[0], start[1], h0);
  dist[k0] = 0;
  for (;;) {
    let u = -1;
    for (let k = 0; k <= G; k++) if (!done[k] && dist[k] < Infinity && (u < 0 || dist[k] < dist[u])) u = k;
    if (u < 0 || u === G) break;
    done[u] = 1;
    const hin = HS[u % 4];
    const n = Math.floor(u / 4);
    const i = Math.floor(n / (NY + 1));
    const j = n % (NY + 1);
    for (const hout of [hin, LEFT[hin], RIGHT[hin]]) {
      const cost = dist[u] + (hout === hin ? 0 : hout === RIGHT[hin] ? 30 : 60);
      if (i === dep[0] && j === dep[1] && hout === hd && cost < dist[G]) { dist[G] = cost; prev[G] = u; via[G] = hout; }
      const ni = i + (hout === 'E' ? 1 : hout === 'W' ? -1 : 0);
      const nj = j + (hout === 'S' ? 1 : hout === 'N' ? -1 : 0);
      if (ni < 0 || nj < 0 || ni > NX || nj > NY) continue;
      const v = key(ni, nj, hout);
      const c = cost + (isH(hout) ? BANDS_H[1][0] - BANDS_H[0][0] : BANDS_V[1][0] - BANDS_V[0][0]) * (isAve(hout, isH(hout) ? j : i) ? AVE_COST : 1);
      if (c < dist[v]) { dist[v] = c; prev[v] = u; via[v] = hout; }
    }
  }
  if (prev[G] < 0) return null;
  const steps: Step[] = [];
  for (let v = G; v !== k0; v = prev[v]) {
    const u = prev[v];
    const n = Math.floor(u / 4);
    steps.push({ i: Math.floor(n / (NY + 1)), j: n % (NY + 1), hin: HS[u % 4], hout: via[v]! });
  }
  return steps.reverse();
}

/** The drive from a (on its lane, or at the kerb when `out`) to the spot b (kerb or lane). */
export function route(a: Spot, out: boolean, b: Spot): Path | null {
  const l0 = out ? a.long + sgn(a.h) * SHIFT : a.long;
  const steps = plan(a.h, a.road, l0, b.h, b.road, b.long, SHIFT + (out ? 10 : 60));
  if (!steps) return null;
  const P = new Path();
  // Out from the kerb into the kerb lane; from a lane, the lane it is in.
  if (out) slide(P, a.h, a.long, a.lat, laneAt(a.h, a.road), -1);
  let h = a.h;
  let road = a.road;
  let long = l0;
  let k = out ? 0 : laneOfLat(a.h, a.road, a.lat);
  for (const st of steps) {
    if (st.hout === st.hin) continue;
    const left = st.hout === LEFT[st.hin];
    const roadOut = isH(st.hout) ? st.j : st.i;
    // Right from the kerb lane into the kerb lane; left from the inner lane into the inner lane.
    const kIn = left ? lanesOf(st.hin, road) - 1 : 0;
    const kOut = left ? lanesOf(st.hout, roadOut) - 1 : 0;
    const vert = isH(st.hin) ? st.hout : st.hin;
    const hor = isH(st.hin) ? st.hin : st.hout;
    const cx = laneAt(vert, st.i, isH(st.hin) ? kOut : kIn);
    const cy = laneAt(hor, st.j, isH(st.hin) ? kIn : kOut);
    const entry = isH(st.hin) ? BANDS_H[st.i][sgn(st.hin) > 0 ? 0 : 1] : BANDS_V[st.j][sgn(st.hin) > 0 ? 0 : 1];
    const exit = isH(st.hout) ? BANDS_H[st.i][sgn(st.hout) > 0 ? 1 : 0] : BANDS_V[st.j][sgn(st.hout) > 0 ? 1 : 0];
    const cin = longOf(st.hin, cx, cy);
    const cout = longOf(st.hout, cx, cy);
    // As wide as the crossing allows: in from its near edge, out by its far edge.
    const r = Math.min(Math.abs(cin - entry), Math.abs(exit - cout)) - 2;
    k = run(P, h, road, long, cin - sgn(st.hin) * r, k, kIn);
    // A left turn crosses the oncoming lanes: it waits for a gap at the start of the turn.
    if (left) P.yields.push({ s: P.end, h: OPP[st.hin], road, at: cin });
    curve(P, cx, cy, st.hin, st.hout, r);
    h = st.hout;
    road = roadOut;
    long = cout + sgn(h) * r;
    k = kOut;
  }
  // To the kerb from the kerb lane.
  const want = laneOfLat(h, road, b.lat);
  k = run(P, h, road, long, b.long - sgn(h) * SHIFT, k, want);
  const lane = laneAt(h, road, k);
  if (Math.abs(b.lat - lane) > 0.5) slide(P, h, b.long - sgn(h) * SHIFT, lane, b.lat, 1);
  else straight(P, h, road, b.long - sgn(h) * SHIFT, b.long, k);
  return P;
}

/** From where it stands on this road (kerb or lane) back onto the lane line and a little on. */
export function pullAway(h: H, road: number, long: number, lat: number): Path {
  const P = new Path();
  const lane = laneAt(h, road);
  if (Math.abs(lat - lane) > 0.5) { slide(P, h, long, lat, lane, -1); long += sgn(h) * SHIFT; }
  straight(P, h, road, long, long + sgn(h) * 40);
  return P;
}
