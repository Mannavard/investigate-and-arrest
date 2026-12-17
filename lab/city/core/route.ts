/**
 * Core: a drive through the grid as a polyline a car follows — lane runs, turns at the crossings,
 * slides to and from the kerb — with what each stretch asks of the driver: a speed limit, the
 * indicator, and the stop lines where the lights rule.
 */
import { NX, NY, T } from '../gen';
import { ease } from '../engine/geom';
import { WHEELBASE } from './bodies';
import {
  BANDS_H, BANDS_V, CAR_L, HS, LEFT, OPP, RIGHT, SHIFT, UV, bands, isH, laneAt, longOf, nodeAhead, nodeBehind, pt, sgn,
  type H, type Spot,
} from './roads';

const STEP = 2;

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
  /** Stop lines: the car's centre must not pass `s` unless its axis (`horiz`) has green. */
  gates: { s: number; horiz: boolean }[] = [];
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

/** Along the lane from `from` to `to` (long px); the stop lines of the crossings it enters. */
export function straight(P: Path, h: H, road: number, from: number, to: number) {
  const d = sgn(h);
  const len = (to - from) * d;
  if (len <= 0) return;
  const lat = laneAt(h, road);
  const s0 = P.end;
  for (const [a, b] of bands(h)) {
    const k = ((d > 0 ? a : b) - from) * d;
    // The stop line is three tiles (the crosswalk) short of the crossing; the gate is for the car's centre.
    if (k > 0 && k <= len) P.gates.push({ s: s0 + k - 3 * T - 3 - CAR_L / 2, horiz: isH(h) });
  }
  const n = Math.max(1, Math.ceil(len / STEP));
  for (let i = 0; i <= n; i++) { const [x, y] = pt(h, from + (d * len * i) / n, lat); P.push(x, y, { h, road }, Infinity, 0); }
}
/** Across the road (to or from the kerb) over SHIFT px, eased so it starts and ends square to the road. */
export function slide(P: Path, h: H, from: number, latA: number, latB: number, blink: number) {
  const n = SHIFT / STEP;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = pt(h, from + sgn(h) * SHIFT * t, latA + (latB - latA) * ease(t));
    P.push(x, y, null, 34, blink);
  }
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
      const c = cost + (isH(hout) ? BANDS_H[1][0] - BANDS_H[0][0] : BANDS_V[1][0] - BANDS_V[0][0]);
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
  if (out) slide(P, a.h, a.long, a.lat, laneAt(a.h, a.road), -1);
  let h = a.h;
  let road = a.road;
  let long = l0;
  for (const st of steps) {
    if (st.hout === st.hin) continue;
    const vert = isH(st.hin) ? st.hout : st.hin;
    const hor = isH(st.hin) ? st.hin : st.hout;
    const cx = laneAt(vert, st.i);
    const cy = laneAt(hor, st.j);
    const entry = isH(st.hin) ? BANDS_H[st.i][sgn(st.hin) > 0 ? 0 : 1] : BANDS_V[st.j][sgn(st.hin) > 0 ? 0 : 1];
    const exit = isH(st.hout) ? BANDS_H[st.i][sgn(st.hout) > 0 ? 1 : 0] : BANDS_V[st.j][sgn(st.hout) > 0 ? 1 : 0];
    const cin = longOf(st.hin, cx, cy);
    const cout = longOf(st.hout, cx, cy);
    // As wide as the crossing allows: in from its near edge, out by its far edge.
    const r = Math.min(Math.abs(cin - entry), Math.abs(exit - cout)) - 2;
    straight(P, h, road, long, cin - sgn(st.hin) * r);
    // A left turn crosses the oncoming lane: it waits for a gap at the start of the turn.
    if (st.hout === LEFT[st.hin]) P.yields.push({ s: P.end, h: OPP[st.hin], road, at: cin });
    curve(P, cx, cy, st.hin, st.hout, r);
    h = st.hout;
    road = isH(h) ? st.j : st.i;
    long = cout + sgn(h) * r;
  }
  const lane = laneAt(h, road);
  straight(P, h, road, long, b.long - sgn(h) * SHIFT);
  if (Math.abs(b.lat - lane) > 0.5) slide(P, h, b.long - sgn(h) * SHIFT, lane, b.lat, 1);
  else straight(P, h, road, b.long - sgn(h) * SHIFT, b.long);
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
