/**
 * Core: the road grid as a driver sees it. Right-hand traffic, as main.ts runs it: a road is 8 tiles —
 * parking strip (2), two lanes, parking strip (2). Lanes run on the tile lines 3 and 5 of the road, the
 * parking strips on 1 and 7. World px; «long» is along the road, «lat» across it.
 *
 * Also: the traffic's lanes (main.ts keeps the cars), and kerb spots — where a car can stop by the
 * pavement without touching the parked ones, getting in or getting out.
 */
import { GD, MW, NX, NY, ROAD, T, roadX, roadY, type Building, type City } from '../gen';
import { ease, type Pt } from '../engine/geom';
import { overlap, type Pose } from '../engine/shapes';
import { CAR, CAR_L, CAR_W, KEEP, WALKER, WHEELBASE } from './bodies';
import type { ModelId } from './models';

export { CAR_L, CAR_W };
/** How long the slide between a lane and the kerb is. */
export const SHIFT = 64;
/** Kerb stops keep this far from a crossing: room to slide out and still stop at the line. */
const MARGIN = SHIFT + 3 * T + 10;

// ---- headings ----------------------------------------------------------------------------------------

export type H = 'N' | 'S' | 'E' | 'W';
export const HS: H[] = ['N', 'E', 'S', 'W'];
export const UV: Record<H, [number, number]> = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };
export const LEFT: Record<H, H> = { N: 'W', W: 'S', S: 'E', E: 'N' };
export const RIGHT: Record<H, H> = { N: 'E', E: 'S', S: 'W', W: 'N' };
export const OPP: Record<H, H> = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const isH = (h: H) => h === 'E' || h === 'W';
export const sgn = (h: H) => (h === 'E' || h === 'S' ? 1 : -1);
export const angleOf = (h: H) => Math.atan2(UV[h][1], UV[h][0]);
/** The kerb is on the driver's right: that way (in lat) from the lane. */
export const kerbSide = (h: H) => (h === 'E' || h === 'N' ? 1 : -1);

// ---- where things are ----------------------------------------------------------------------------------

/** The lane line a car of heading h drives on, on road `road` (a column for N/S, a row for E/W). */
export const laneAt = (h: H, road: number) => (h === 'S' ? (roadX(road) + 3) * T : h === 'N' ? (roadX(road) + 5) * T : h === 'E' ? (roadY(road) + 5) * T : (roadY(road) + 3) * T);
/** The parking strip beside that lane. */
export const stripAt = (h: H, road: number) => laneAt(h, road) + kerbSide(h) * 2 * T;
/** The kerb's edge on that side (where the pavement starts). */
export const edgeAt = (h: H, road: number) => (isH(h) ? roadY(road) : roadX(road)) * T + (kerbSide(h) > 0 ? ROAD * T : 0);
export const pt = (h: H, long: number, lat: number): [number, number] => (isH(h) ? [long, lat] : [lat, long]);
export const longOf = (h: H, x: number, y: number) => (isH(h) ? x : y);
export const latOf = (h: H, x: number, y: number) => (isH(h) ? y : x);

/** The crossings a road of this heading meets: [near, far] px along it. */
export const BANDS_H = Array.from({ length: NX + 1 }, (_, i) => [roadX(i) * T, (roadX(i) + ROAD) * T] as const);
export const BANDS_V = Array.from({ length: NY + 1 }, (_, j) => [roadY(j) * T, (roadY(j) + ROAD) * T] as const);
export const bands = (h: H) => (isH(h) ? BANDS_H : BANDS_V);

/** The stretch of kerb between two crossings that holds `long`, less the margins; null in a crossing. */
export function block(h: H, long: number): [number, number] | null {
  const bs = bands(h);
  for (let k = 0; k + 1 < bs.length; k++) if (long >= bs[k][1] && long < bs[k + 1][0]) return [bs[k][1] + MARGIN, bs[k + 1][0] - MARGIN];
  return null;
}
/** The next crossing ahead as grid indices (i, j), or null when the road runs off the map. */
export function nodeAhead(h: H, road: number, long: number): [number, number] | null {
  const bs = bands(h);
  let k = -1;
  if (sgn(h) > 0) { for (let n = 0; n < bs.length; n++) if (bs[n][0] > long) { k = n; break; } }
  else for (let n = bs.length - 1; n >= 0; n--) if (bs[n][1] < long) { k = n; break; }
  if (k < 0) return null;
  return isH(h) ? [k, road] : [road, k];
}
export const nodeBehind = (h: H, road: number, long: number) => nodeAhead(OPP[h], road, long);

// ---- the traffic's lanes --------------------------------------------------------------------------------

export interface TCar {
  p: number; v: number; vmax: number; color: string;
  model?: ModelId;
  /** A patrol car or an ambulance on a call: lights going, a little faster. */
  siren?: boolean;
}
export interface TLane { horiz: boolean; dir: 1 | -1; pos: number; len: number; cars: TCar[] }

export function laneH(l: TLane): H { return l.horiz ? (l.dir > 0 ? 'E' : 'W') : l.dir > 0 ? 'S' : 'N'; }
export function laneRoad(l: TLane): number {
  const h = laneH(l);
  for (let r = 0; r <= (isH(h) ? NY : NX); r++) if (Math.abs(laneAt(h, r) - l.pos) < 1) return r;
  return -1;
}
export const findLane = (lanes: TLane[], h: H, road: number) => lanes.find((l) => laneH(l) === h && Math.abs(l.pos - laneAt(h, road)) < 1);
/** A lane car's centre and angle. */
export function carPose(l: TLane, c: TCar): { x: number; y: number; a: number } {
  return { x: l.horiz ? c.p : l.pos, y: l.horiz ? l.pos : c.p, a: angleOf(laneH(l)) };
}

// ---- kerb spots --------------------------------------------------------------------------------------

/** A place on a road: on a lane line (lat = laneAt) or at the kerb (lat = stripAt). */
export interface Spot { h: H; road: number; long: number; lat: number }

/**
 * The body, slid across from latA to latB over SHIFT px (as a route's slide drives it, nose turned into
 * the slide), touches no parked car: the tail swings into the car behind on the way in, the nose into
 * the car ahead on the way out.
 */
function slideClear(city: City, h: H, from: number, latA: number, latB: number): boolean {
  const [fx, fy] = pt(h, from, latA);
  const near = city.parked.filter((p) => Math.abs(p.x - fx) < SHIFT + 2 * CAR_L && Math.abs(p.y - fy) < SHIFT + 2 * CAR_L);
  if (!near.length) return true;
  for (const q of slidePoses(h, from, latA, latB))
    for (const p of near) if (overlap(CAR, q, CAR, { x: p.x, y: p.y, a: p.a ?? (p.horiz ? 0 : Math.PI / 2) }, KEEP)) return false;
  return true;
}

/**
 * Where a car stands, step by step, as it slides across the road from latA to latB over SHIFT px from
 * `from` (as route.ts drives a slide: on its axles, nose turned into the slide), then stopped square.
 */
export function slidePoses(h: H, from: number, latA: number, latB: number): Pose[] {
  const d = sgn(h);
  const lat = (l: number) => latA + (latB - latA) * ease(Math.max(0, Math.min(1, l / SHIFT)));
  const out: Pose[] = [];
  for (let l = 0; l <= SHIFT + 0.1; l += 4) {
    const [fx, fy] = pt(h, from + d * (l + WHEELBASE / 2), lat(l + WHEELBASE / 2));
    const [rx, ry] = pt(h, from + d * (l - WHEELBASE / 2), lat(l - WHEELBASE / 2));
    out.push({ x: (fx + rx) / 2, y: (fy + ry) / 2, a: Math.atan2(fy - ry, fx - rx) });
  }
  return out;
}
/** A kerb spot a car can pull into and out of: parking strip the whole length, and room past the parked cars both ways. */
export function kerbFree(city: City, h: H, road: number, c: number): boolean {
  const lat = stripAt(h, road);
  for (let t = c - CAR_L / 2 - 2; t <= c + CAR_L / 2 + 2; t += 4) {
    const [x, y] = pt(h, t, lat);
    if (city.ground[Math.floor(y / T) * MW + Math.floor(x / T)] !== GD.PARK) return false;
  }
  const lane = laneAt(h, road);
  return slideClear(city, h, c - sgn(h) * SHIFT, lane, lat) && slideClear(city, h, c, lat, lane);
}

/**
 * Where to stop by `want` on this side of this road: the nearest free kerb spot within `reach`, else
 * double-parked in the lane. `avoid`: someone standing out in the road — the car must not pull in on
 * top of him, nor slide into him on the way.
 */
export function stopNear(city: City, h: H, road: number, want: number, reach: number, avoid?: Pt): Spot | null {
  const rg = block(h, want);
  if (!rg) return null;
  // The body on its way in, as the car will brake for him (KEEP), with a pixel to spare.
  const lane = laneAt(h, road);
  const me = { x: avoid?.x ?? 0, y: avoid?.y ?? 0, a: 0 };
  const inWay = (c: number, lat: number) => !!avoid && slidePoses(h, c - sgn(h) * SHIFT, lane, lat).some((q) => overlap(CAR, q, WALKER, me, KEEP + 1));
  const find = (lat: number, free: boolean) => {
    let best = -1;
    let bd = Infinity;
    for (let c = rg[0]; c <= rg[1]; c += 2) {
      const d = Math.abs(c - want);
      if (d > reach || d >= bd || inWay(c, lat) || (free && !kerbFree(city, h, road, c))) continue;
      best = c;
      bd = d;
    }
    return best;
  };
  const lat = stripAt(h, road);
  const c = find(lat, true);
  if (c >= 0) return { h, road, long: c, lat };
  const c2 = find(laneAt(h, road), false);
  return c2 >= 0 ? { h, road, long: c2, lat: laneAt(h, road) } : null;
}

/** The kerb someone at world px (px, py) stands at, and where a car would stop for him; null away from any road. */
export function kerbAt(city: City, px: number, py: number, reach = 10 * T): Spot | null {
  let best: Spot | null = null;
  let bd = Infinity;
  for (const h of HS)
    for (let road = 0; road <= (isH(h) ? NY : NX); road++) {
      // How far onto the pavement he is (negative: out in the road).
      const o = (latOf(h, px, py) - edgeAt(h, road)) * kerbSide(h);
      if (o < -2.5 * T || o > 3.6 * T) continue;
      const long = longOf(h, px, py);
      const sp = stopNear(city, h, road, long, reach, { x: px, y: py });
      if (!sp) continue;
      const score = Math.abs(o) + Math.abs(sp.long - long) * 0.3 + (Math.abs(sp.lat - laneAt(h, road)) < 1 ? 4 * T : 0);
      if (score < bd) { bd = score; best = sp; }
    }
  return best;
}

/** The kerb by a building's street door. */
export function doorKerb(city: City, b: Building): Spot | null {
  // A door on the south wall looks onto the road below it: its kerb is that road's north side.
  const h: H = b.front === 'S' ? 'W' : 'E';
  let road = -1;
  for (let j = 0; j <= NY; j++) {
    if (b.front === 'S' && roadY(j) > b.door.y) { road = j; break; }
    if (b.front === 'N' && roadY(j) + ROAD <= b.door.y) road = j;
  }
  if (road < 0) return null;
  return stopNear(city, h, road, (b.door.x + 0.5) * T, 30 * T);
}
