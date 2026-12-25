/**
 * Core: the road grid as a driver sees it. Right-hand traffic, as main.ts runs it: a street is 8 tiles —
 * parking strip (2), two lanes, parking strip (2): lanes on the tile lines 3 and 5, the strips on 1 and
 * 7. An avenue is 14: pavement strip (2, pockets cut into it), two lanes each way on 3, 5 and 9, 11, the
 * median between. World px; «long» is along the road, «lat» across it.
 *
 * Also: the traffic's lanes (main.ts keeps the cars), and kerb spots — where a car can stop by the
 * pavement without touching the parked ones, getting in or getting out.
 */
import { GD, MW, NX, NY, T, aveX, aveY, litAt, roadWX, roadWY, roadX, roadY, type Building, type City } from '../gen';
import { ease, type Pt } from '../engine/geom';
import { overlap, type Pose } from '../engine/shapes';
import type { World } from '../engine/world';
import { staysPut } from './ahead';
import { CAR, CAR_L, CAR_W, KEEP, Layer, WALKER, WHEELBASE } from './bodies';
import type { ModelId } from './models';

export { CAR_L, CAR_W };
/** How long the slide between a lane and the kerb is. */
export const SHIFT = 64;
/** Kerb stops keep this far from the crossing behind them: room to slide in. */
const MARGIN = SHIFT + 3 * T + 10;
/** And this far from the one ahead: room to slide out and still stop at the line. */
const MARGIN_ON = SHIFT + 3 * T + CAR_L / 2 + 12;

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

/** Road `road` of heading h: where it starts across, how wide it is (tiles), whether it is an avenue. */
export const roadAt = (h: H, road: number) => (isH(h) ? roadY(road) : roadX(road));
export const widthOf = (h: H, road: number) => (isH(h) ? roadWY(road) : roadWX(road));
export const isAve = (h: H, road: number) => (isH(h) ? aveY(road) : aveX(road));
/** Lanes each way: two on an avenue, one on a street. */
export const lanesOf = (h: H, road: number) => (isAve(h, road) ? 2 : 1);
/**
 * The lane line a car of heading h drives on, on road `road` (a column for N/S, a row for E/W): lane 0
 * by the kerb, lane 1 (an avenue's) by the middle. The kerb is on the driver's right.
 */
export const laneAt = (h: H, road: number, k = 0) => (roadAt(h, road) + (h === 'S' || h === 'W' ? 3 + 2 * k : widthOf(h, road) - 3 - 2 * k)) * T;
/** Which of its road's lanes a lat (px across) is nearest to. */
export const laneOfLat = (h: H, road: number, lat: number) => {
  let best = 0;
  for (let k = 1; k < lanesOf(h, road); k++) if (Math.abs(laneAt(h, road, k) - lat) < Math.abs(laneAt(h, road, best) - lat)) best = k;
  return best;
};
/** The parking strip beside that lane. */
export const stripAt = (h: H, road: number) => laneAt(h, road) + kerbSide(h) * 2 * T;
/** The kerb's edge on that side (where the pavement starts). */
export const edgeAt = (h: H, road: number) => roadAt(h, road) * T + (kerbSide(h) > 0 ? widthOf(h, road) * T : 0);
export const pt = (h: H, long: number, lat: number): [number, number] => (isH(h) ? [long, lat] : [lat, long]);
export const longOf = (h: H, x: number, y: number) => (isH(h) ? x : y);
export const latOf = (h: H, x: number, y: number) => (isH(h) ? y : x);

/** The crossings a road of this heading meets: [near, far] px along it. */
export const BANDS_H = Array.from({ length: NX + 1 }, (_, i) => [roadX(i) * T, (roadX(i) + roadWX(i)) * T] as const);
export const BANDS_V = Array.from({ length: NY + 1 }, (_, j) => [roadY(j) * T, (roadY(j) + roadWY(j)) * T] as const);
export const bands = (h: H) => (isH(h) ? BANDS_H : BANDS_V);

/** The stretch of kerb between two crossings that holds `long`, less the margins; null in a crossing. */
export function block(h: H, long: number): [number, number] | null {
  const bs = bands(h);
  for (let k = 0; k + 1 < bs.length; k++) if (long >= bs[k][1] && long < bs[k + 1][0]) return [bs[k][1] + (sgn(h) > 0 ? MARGIN : MARGIN_ON), bs[k + 1][0] - (sgn(h) > 0 ? MARGIN_ON : MARGIN)];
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

// ---- stop signs ----------------------------------------------------------------------------------------

/** The middle of crossing (i, j), where its roads meet: [x0, y0, x1, y1], px. */
export const boxOf = (key: number): [number, number, number, number] => { const i = Math.floor(key / 32), j = key % 32; return [BANDS_H[i][0], BANDS_V[j][0], BANDS_H[i][1], BANDS_V[j][1]]; };
/** A crossing's key. */
export const crossKey = (i: number, j: number) => i * 32 + j;
export { litAt };

/**
 * Where two streets meet there are no lights: a stop sign each way. Every car comes to a stop at the line,
 * then goes when the crossing is its: nothing in it crossing its way, and no car across its way that
 * stopped at its line before this one did. Cars along the same road (either way) share it. A car keeps
 * its turn from the moment it goes till it has left the crossing behind; the traffic's lane cars and the
 * drivers (cabs, patrols) ask the same keeper.
 */
export class Stops {
  /** Game seconds (the traffic's clock). */
  clock = 0;
  /** How long a car stands at the line before it may go. */
  static DWELL = 0.7;
  private held = new Map<number, Map<object, { horiz: boolean; t: number; dir: number; left: boolean }>>();
  /** Who is turning left at a crossing now: one at a time, or two from opposite sides would each wait for the other in the middle. */
  private lefts = new Map<number, { who: object; seen: number }>();
  private waiting = new Map<number, Map<object, { horiz: boolean; t: number; seen: number }>>();

  /** Stopped at the line of crossing `key`, going along (`horiz`): may it go now? If so the crossing is its. */
  ask(key: number, horiz: boolean, who: object, dir: number, left = false): boolean {
    const W = this.waiting.get(key) ?? new Map();
    this.waiting.set(key, W);
    const H = this.held.get(key) ?? new Map();
    this.held.set(key, H);
    const me = W.get(who) ?? { horiz, t: this.clock, seen: this.clock };
    me.seen = this.clock;
    W.set(who, me);
    // The gone and the forgotten: a waiter not seen for a second, a turn held for two minutes.
    for (const [o, w] of W) if (this.clock - w.seen > 1) W.delete(o);
    for (const [o, h] of H) if (this.clock - h.t > 120) H.delete(o);
    if (this.clock - me.t < Stops.DWELL) return false;
    // Along the same road both ways go at once, unless one of them turns left across the other.
    for (const h of H.values()) if (h.horiz !== horiz || (h.dir !== dir && (h.left || left))) return false;
    // Across its way: one that has waited longer goes first; and while the crossing is this way's, one
    // waiting across stops any more from going in after the first.
    for (const [o, w] of W) if (o !== who && w.horiz !== horiz && (w.t < me.t || H.size)) return false;
    W.delete(who);
    H.set(who, { horiz, t: this.clock, dir, left });
    return true;
  }
  /** May it turn left there: true, and the left turn is its till it is not asked for any more. */
  askLeft(key: number, who: object): boolean {
    const l = this.lefts.get(key);
    if (l && l.who !== who && this.clock - l.seen < 0.5) return false;
    this.lefts.set(key, { who, seen: this.clock });
    return true;
  }
  /** Out of the crossing (or off the road): its turn is over. */
  leave(key: number, who: object) { this.held.get(key)?.delete(who); this.waiting.get(key)?.delete(who); }
}

// ---- the traffic's lanes --------------------------------------------------------------------------------

export interface TCar {
  p: number; v: number; vmax: number; color: string;
  model?: ModelId;
  /** A patrol car or an ambulance on a call: lights going, a little faster. */
  siren?: boolean;
  /** The stop-sign crossing it has its turn at, and where along the lane it will have left it. */
  pass?: number;
  passEnd?: number;
  /** How long it has stood behind something that does not move. */
  held?: number;
  /** Off the map: gone off the far end of its road, it waits out of sight till there is room to come in again. */
  out?: boolean;
  /** The crossing it last chose its way on at (the plows). */
  chose?: number;
}
export interface TLane { horiz: boolean; dir: 1 | -1; pos: number; len: number; cars: TCar[] }

export function laneH(l: TLane): H { return l.horiz ? (l.dir > 0 ? 'E' : 'W') : l.dir > 0 ? 'S' : 'N'; }
export function laneRoad(l: TLane): number {
  const h = laneH(l);
  for (let r = 0; r <= (isH(h) ? NY : NX); r++) for (let k = 0; k < lanesOf(h, r); k++) if (Math.abs(laneAt(h, r, k) - l.pos) < 1) return r;
  return -1;
}
export const findLane = (lanes: TLane[], h: H, road: number, k = 0) => lanes.find((l) => laneH(l) === h && Math.abs(l.pos - laneAt(h, road, k)) < 1);
/** All the lanes of heading h on a road. */
export const lanesAt = (lanes: TLane[], h: H, road: number) => lanes.filter((l) => laneH(l) === h && Math.abs(l.pos - roadAt(h, road) * T - widthOf(h, road) * T / 2) < widthOf(h, road) * T / 2);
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
function slideClear(city: City, h: H, from: number, latA: number, latB: number, world?: World): boolean {
  const [fx, fy] = pt(h, from, latA);
  const near = city.parked.filter((p) => Math.abs(p.x - fx) < SHIFT + 2 * CAR_L && Math.abs(p.y - fy) < SHIFT + 2 * CAR_L);
  // A cab or a patrol standing at the kerb is as good as parked.
  if (!near.length && !world) return true;
  for (const q of slidePoses(h, from, latA, latB)) {
    if (world?.touching(CAR, q, Layer.CAR, null, KEEP).some((b) => staysPut(b))) return false;
    for (const p of near) if (overlap(CAR, q, CAR, { x: p.x, y: p.y, a: p.a ?? (p.horiz ? 0 : Math.PI / 2) }, KEEP)) return false;
  }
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
export function kerbFree(city: City, h: H, road: number, c: number, world?: World): boolean {
  const lat = stripAt(h, road);
  for (let t = c - CAR_L / 2 - 2; t <= c + CAR_L / 2 + 2; t += 4) {
    const [x, y] = pt(h, t, lat);
    if (city.ground[Math.floor(y / T) * MW + Math.floor(x / T)] !== GD.PARK) return false;
  }
  const lane = laneAt(h, road);
  // The way in over road, not the pavement: an avenue's pocket has to be long enough for the slide.
  for (const f of [0.35, 0.7]) {
    const [x, y] = pt(h, c - sgn(h) * SHIFT * (1 - f), lane + (lat - lane) * f);
    if (city.ground[Math.floor(y / T) * MW + Math.floor(x / T)] === GD.WALK) return false;
  }
  return slideClear(city, h, c - sgn(h) * SHIFT, lane, lat, world) && slideClear(city, h, c, lat, lane, world);
}
/** Stopped in the lane at `c`: its kerb-side rear door opens on a gap between the parked cars, and he can walk through to the pavement. */
export function wayOut(city: City, h: H, road: number, c: number): boolean {
  const at = c - sgn(h) * 6, edge = edgeAt(h, road), lane = laneAt(h, road);
  const [px, py] = pt(h, at, (edge + lane) / 2);
  return !city.parked.some((p) => Math.abs(p.x - px) < 60 && Math.abs(p.y - py) < 60
    && [CAR_W / 2 + 6, CAR_W / 2 + 14, CAR_W / 2 + 22].some((o) => { const [x, y] = pt(h, at, lane + kerbSide(h) * o); return overlap(WALKER, { x, y, a: 0 }, CAR, { x: p.x, y: p.y, a: p.a ?? (p.horiz ? 0 : Math.PI / 2) }, 1); }));
}

/**
 * Where to stop by `want` on this side of this road: the nearest free kerb spot within `reach`, else
 * double-parked in the lane. `avoid`: someone standing out in the road — the car must not pull in on
 * top of him, nor slide into him on the way.
 */
export function stopNear(city: City, h: H, road: number, want: number, reach: number, avoid?: Pt, world?: World): Spot | null {
  const rg = block(h, want);
  if (!rg) return null;
  // The body on its way in, as the car will brake for him (KEEP), with a pixel to spare.
  const lane = laneAt(h, road);
  const me = { x: avoid?.x ?? 0, y: avoid?.y ?? 0, a: 0 };
  const inWay = (c: number, lat: number) => !!avoid && slidePoses(h, c - sgn(h) * SHIFT, lane, lat).some((q) => overlap(CAR, q, WALKER, me, KEEP + 1));
  const find = (lat: number, free: ((c: number) => boolean) | null, reach: number) => {
    let best = -1;
    let bd = Infinity;
    for (let c = rg[0]; c <= rg[1]; c += 2) {
      const d = Math.abs(c - want);
      if (d > reach || d >= bd || inWay(c, lat) || (free && !free(c))) continue;
      best = c;
      bd = d;
    }
    return best;
  };
  const lat = stripAt(h, road);
  const c = find(lat, (c) => kerbFree(city, h, road, c, world), Math.max(reach, Math.min(reach * 1.4, 30 * T)));
  if (c >= 0) return { h, road, long: c, lat };
  // Double-parked: where he can get from its door to the pavement, not up against a parked car.
  const w = find(lane, (c) => wayOut(city, h, road, c), reach);
  const c2 = w >= 0 ? w : find(lane, null, reach);
  return c2 >= 0 ? { h, road, long: c2, lat: laneAt(h, road) } : null;
}

/** The kerb someone at world px (px, py) stands at, and where a car would stop for him; null away from any road. */
export function kerbAt(city: City, px: number, py: number, reach = 10 * T, world?: World): Spot | null {
  let best: Spot | null = null;
  let bd = Infinity;
  for (const h of HS)
    for (let road = 0; road <= (isH(h) ? NY : NX); road++) {
      // How far onto the pavement he is (negative: out in the road).
      const o = (latOf(h, px, py) - edgeAt(h, road)) * kerbSide(h);
      if (o < -2.5 * T || o > 3.6 * T) continue;
      const long = longOf(h, px, py);
      const sp = stopNear(city, h, road, long, reach, { x: px, y: py }, world);
      if (!sp) continue;
      const score = Math.abs(o) + Math.abs(sp.long - long) * 0.3 + (Math.abs(sp.lat - laneAt(h, road)) < 1 ? 4 * T : 0);
      if (score < bd) { bd = score; best = sp; }
    }
  return best;
}

/** The kerb by a building's street door. */
export function doorKerb(city: City, b: Building, world?: World): Spot | null {
  // A door on the south wall looks onto the road below it: its kerb is that road's north side.
  const h: H = b.front === 'S' ? 'W' : 'E';
  let road = -1;
  for (let j = 0; j <= NY; j++) {
    if (b.front === 'S' && roadY(j) > b.door.y) { road = j; break; }
    if (b.front === 'N' && roadY(j) + roadWY(j) <= b.door.y) road = j;
  }
  if (road < 0) return null;
  return stopNear(city, h, road, (b.door.x + 0.5) * T, 30 * T, undefined, world);
}
