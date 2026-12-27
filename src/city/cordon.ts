/** What a shooting leaves on the pavement, drawn: the tracks in the snow, the glass, the cases, the tape round it all. */
import { T } from './gen';
import type { Street } from './street';

type Ctx = CanvasRenderingContext2D;
type Px = (c: string, x: number, y: number, w: number, h: number) => void;
const pen = (g: Ctx, vx: number, vy: number): Px => (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x * T - vx), Math.round(y * T - vy), w, h); };

/** The tracks till they are lost, and the glass under the window. */
export function groundOf(g: Ctx, s: Street, vx: number, vy: number) {
  const px = pen(g, vx, vy);
  let side = 1, left = 0.6;
  for (let i = 1; i < s.track.length; i++) {
    const a = s.track[i - 1], b = s.track[i], n = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / n, uy = (b.y - a.y) / n, along = Math.abs(ux) > Math.abs(uy);
    for (; left < n; left += 0.95) {
      const x = a.x + ux * left - uy * 0.16 * side, y = a.y + uy * left + ux * 0.16 * side;
      // The forefoot dug in, the heel hardly there: he ran.
      px('#343b58', x, y, along ? 4 : 2, along ? 2 : 4); px('#1c2138', x + ux * 0.12, y + uy * 0.12, along ? 3 : 1, along ? 1 : 3); px('#4a5272', x - ux * 0.28, y - uy * 0.28, 2, 2);
      side = -side;
    }
    left -= n;
  }
  for (let i = 0; i < 16; i++) px(i % 3 ? '#a8d0e0' : '#e8f6ff', s.glass.x - 0.7 + ((i * 37) % 23) / 16, s.glass.y - 0.2 + ((i * 17) % 9) / 16, 1, 1);
}
export function casingsOf(g: Ctx, s: Street, vx: number, vy: number) {
  const px = pen(g, vx, vy);
  for (const c of s.shots) { px('#7a86a4', c.x - 0.1, c.y - 0.08, 4, 3); px('#e0b050', c.x, c.y, 2, 1); px('#8a6420', c.x + 0.17, c.y, 1, 1); }
}
/** From stand to stand along three sides (the fourth is the wall): it sags, and stirs in the wind. */
export function tapeOf(g: Ctx, s: Street, vx: number, vy: number, t: number) {
  const px = pen(g, vx, vy), { x0, y0, x1, y1 } = s.box;
  // The wall is on the side the window is.
  const wall = Math.abs(s.glass.y - y0) < Math.abs(s.glass.y - y1) ? y0 : y1, out = wall === y0 ? y1 : y0, xs = [0, 1, 2, 3].map((i) => x0 + ((x1 - x0) * i) / 3);
  const line = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.round(Math.hypot(bx - ax, by - ay) * T), up = ax === bx;
    for (let i = 0; i < n; i++) {
      const u = i / n, sag = Math.sin(u * Math.PI) * 2 + Math.sin(u * 9 + t * 2) * 0.6, x = Math.round((ax + (bx - ax) * u) * T - vx), y = Math.round((ay + (by - ay) * u) * T - vy - 7 + (up ? 0 : sag));
      g.fillStyle = Math.floor(i / 4) % 2 ? '#1c1a22' : '#f0c838';
      if (up) g.fillRect(x + Math.round(sag / 2), y, 2, 1); else g.fillRect(x, y, 1, 2);
    }
  };
  line(x0, wall, x0, out); line(x1, wall, x1, out);
  for (const x of xs) { px('rgba(0,0,0,.35)', x - 0.2, out, 6, 2); px('#2a2c36', x, out - 0.6, 2, 8); px('#c8502c', x, out - 0.5, 2, 2); }
  for (let i = 1; i < xs.length; i++) line(xs[i - 1], out, xs[i], out);
}
