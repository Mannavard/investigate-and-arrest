/** What stands lit along the streets: the lamps, and the signals at the crossings. */
import { corners } from './paint';
import { GD, MW, NX, NY, T, aveX, aveY, litAt, pedAt, roadWX, roadWY, roadX, roadY, signalAt, type City } from './gen';
import { LAMP_ARM, drawLamp, drawParkLamp, type Ped, type Signal } from './props';
import type { Ctx } from './engine/draw';
import type { View } from './relief';

export type Lamp = City['lamps'][number];

export class Lamps {
  /** The two arms of a lamp reach across the pavement: one over the road, one over the walk. */
  private axes = new Map<object, [number, number] | null>();
  constructor(private city: City) {}

  /** The arms' direction for a street lamp; null for a lamp in the park (single, post-top). */
  axis(l: { x: number; y: number }): [number, number] | null {
    let a = this.axes.get(l);
    if (a === undefined) {
      const tx = Math.floor(l.x / T), ty = Math.floor(l.y / T);
      const road = (x: number, y: number) => { const g = this.city.ground[y * MW + x]; return g === GD.ROAD || g === GD.PARK; };
      const h = [1, 2, 3].some((d) => road(tx + d, ty) || road(tx - d, ty));
      const vtc = [1, 2, 3].some((d) => road(tx, ty + d) || road(tx, ty - d));
      a = h ? [1, 0] : vtc ? [0, 1] : null;
      this.axes.set(l, a);
    }
    return a;
  }
  /** Where a lamp's heads hang (world px): one per arm, or the lantern itself; empty for none known. */
  heads(l: Lamp): [number, number][] {
    if (l.kind === 'post') return [[l.x, l.y]];
    if (l.kind === 'arm') return [[l.x + l.ax! * LAMP_ARM, l.y + l.ay! * LAMP_ARM]];
    const ax = l.kind === 'double' ? [l.ax!, l.ay!] : this.axis(l);
    if (!ax) return [[l.x, l.y]];
    return [-1, 1].map((s) => [l.x + ax[0] * s * LAMP_ARM, l.y + ax[1] * s * LAMP_ARM]);
  }
  draw(S: Ctx, v: View, l: Lamp) {
    if (l.kind === 'post') { drawParkLamp(S, v, l.x, l.y); return; }
    if (l.kind === 'arm') { drawLamp(S, v, l.x, l.y, l.ax!, l.ay!, [1]); return; }
    if (l.kind === 'double') { drawLamp(S, v, l.x, l.y, l.ax!, l.ay!); return; }
    const ax = this.axis(l);
    if (ax) drawLamp(S, v, l.x, l.y, ax[0], ax[1]); else drawParkLamp(S, v, l.x, l.y);
  }
}

export interface SignalPole { px: number; py: number; ax: number; ay: number; fx: number; fy: number; sig: Signal; ped: { dx: number; dy: number; s: Ped }[] }
/**
 * The four signal poles of every crossing (right-hand traffic, far-side heads, as in New York):
 * southbound cars look at the arm from the south-west pole, northbound at the north-east one,
 * eastbound at the south-east one, westbound at the north-west one. Each arm reaches to the middle
 * of its lanes. Every pole also carries the walk heads for the two crosswalks that start there.
 * Only the crossings `near` the view.
 */
export function signalCorners(gameT: number, near: (x: number, y: number, m: number) => boolean): SignalPole[] {
  const ew = signalAt(true, gameT);
  const ns = signalAt(false, gameT);
  const pe = pedAt(true, gameT);
  const pn = pedAt(false, gameT);
  const out: SignalPole[] = [];
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NY; j++) {
      if (!litAt(i, j) || !near((roadX(i) + roadWX(i) / 2) * T, (roadY(j) + roadWY(j) / 2) * T, 16 * T)) continue;
      const [nw, ne, sw_, se] = corners(i, j);
      const x0 = roadX(i) * T;
      const y0 = roadY(j) * T;
      // To the middle of its way's lanes: on an avenue the arm reaches over both.
      const w = roadWX(i), h = roadWY(j), nx = aveX(i) ? 2 : 1, ny = aveY(j) ? 2 : 1;
      const ped = (sx: number, sy: number) => [{ dx: 3 * sx, dy: 0, s: pe }, { dx: 0, dy: 3 * sy, s: pn }];
      out.push(
        { px: sw_[0], py: sw_[1], ax: x0 + (2 + nx) * T, ay: sw_[1], fx: 0, fy: -1, sig: ns, ped: ped(1, -1) },
        { px: ne[0], py: ne[1], ax: x0 + (w - 2 - nx) * T, ay: ne[1], fx: 0, fy: 1, sig: ns, ped: ped(-1, 1) },
        { px: se[0], py: se[1], ax: se[0], ay: y0 + (h - 2 - ny) * T, fx: -1, fy: 0, sig: ew, ped: ped(-1, -1) },
        { px: nw[0], py: nw[1], ax: nw[0], ay: y0 + (2 + ny) * T, fx: 1, fy: 0, sig: ew, ped: ped(1, 1) },
      );
    }
  return out;
}
