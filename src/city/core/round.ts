/**
 * Core: the way round something that stands in the lane for good — a cab at its stop, a car left there.
 * Out into the next lane and back in: on an avenue the other lane of its way, on a street the oncoming
 * one, and only when that is clear for as long as it takes. A real path, driven like any other, laid so
 * that the body touches nothing on it.
 */
import type { Body, World } from '../engine/world';
import { T } from '../gen';
import { speedOf, staysPut } from './ahead';
import { BRAKES_FOR, CAR, CAR_L, Layer } from './bodies';
import { OPP, bands, isAve, laneAt, laneOfLat, longOf, nodeAhead, isH, pt, sgn, type H } from './roads';
import { roundPath, type Path } from './route';

/** What it drives at out there (px/s), for how long it needs the lane. */
const PACE = 36;
/** How near it goes by things (px): between a car stopped in the lane and those parked opposite there is a car's width and a hand each side. */
const TIGHT = 1;

/**
 * From (long, lat) on heading h, past `block`. `back`: it must come back to its own lane (it has a way to
 * follow); otherwise on an avenue it stays in the other. Null: no room, or not now.
 */
export function planRound(world: World, me: Body, h: H, road: number, block: Body[], back: boolean): Path | null {
  const d = sgn(h);
  const long = longOf(h, me.x, me.y);
  const k = laneOfLat(h, road, isH(h) ? me.y : me.x);
  const lat = laneAt(h, road, k);
  const ave = isAve(h, road);
  const side = ave ? laneAt(h, road, 1 - k) : laneAt(OPP[h], road);
  // On a street not quite to the middle of the oncoming lane: cars are parked along it too.
  const out = ave ? side : side + Math.sign(lat - side);
  const ahead = (x: number) => (x - long) * d;
  // Back in its lane before the next stop line, with room to stop at it.
  const node = nodeAhead(h, road, long);
  const line = node ? ahead(bands(h)[isH(h) ? node[0] : node[1]][d > 0 ? 0 : 1]) - 3 * T - 9 - CAR_L / 2 : Infinity;
  let far = Math.max(...block.map((b) => ahead(longOf(h, b.x, b.y)))) + CAR_L / 2;
  for (const [over, clear] of [[52, 8], [64, 8], [44, 8], [44, 2], [36, 2], [78, 8]]) {
    for (let more = 0; more < 3; more++) {
      const P = roundPath(h, road, long, lat, out, long + d * (far + CAR_L / 2 + clear), ave && !back ? side : lat, over);
      if (ahead(longOf(h, P.x[P.x.length - 1], P.y[P.y.length - 1])) > line) break;
      let hit: Body[] = [];
      for (let s = 2; s <= P.end && !hit.length; s += 4) hit = world.touching(CAR, P.poseAt(s), BRAKES_FOR, me, TIGHT);
      if (!hit.length) return laneClear(world, me, block, h, side, long, P.end, ave) ? P : null;
      // Another one standing a little further on: past that too.
      const next = Math.max(...hit.map((b) => ahead(longOf(h, b.x, b.y)))) + CAR_L / 2;
      if (next <= far + 4 || !hit.every((b) => staysPut(b))) break;
      far = next;
    }
  }
  return null;
}

/** The lane it goes out into: nobody alongside, nobody who would be there before it is done. */
function laneClear(world: World, me: Body, block: Body[], h: H, side: number, long: number, len: number, ave: boolean): boolean {
  const d = sgn(h);
  const p = (from: number, to: number, lat: number) => { const [ax, ay] = pt(h, long + d * from, lat - 6), [bx, by] = pt(h, long + d * to, lat + 6); return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)] as const; };
  return !world.inRect(...p(-200, len + 460, side), Layer.CAR, me).some((b) => {
    if (block.includes(b) || Math.abs((isH(h) ? b.y : b.x) - side) > 14) return false;
    const t = (longOf(h, b.x, b.y) - long) * d, v = speedOf(b);
    return ave ? t > -(CAR_L + 20 + v * 1.4) && t < CAR_L + 20 : t > -(CAR_L + 4) && t < len + CAR_L + 20 + Math.max(v, 30) * (len / PACE);
  });
}
