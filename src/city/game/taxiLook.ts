/**
 * Game: how a cab looks — the car (the same as the traffic's yellow cab, as a picture that turns), its
 * rear door swinging open, its lamps and light at night, and the detective's hand raised for it.
 */
import { T } from '../gen';
import { canvas, shade } from '../paint';
import { CAR_L } from '../core/bodies';
import { TAXI, type Cab, type Rider } from '../core/cab';

type Ctx = CanvasRenderingContext2D;
export type Glow = (g: Ctx, x: number, y: number, r: number, rgb: string, a: number) => void;

const sprites = new Map<boolean, HTMLCanvasElement>();
/** The cab as drawCar draws it, with the roof sign lit or not. Origin at (24, 12). */
function sprite(lit: boolean): HTMLCanvasElement {
  let c = sprites.get(lit);
  if (c) return c;
  const [cv, g] = canvas(52, 26);
  const r = (col: string, x: number, y: number, w: number, h: number) => { g.fillStyle = col; g.fillRect(x + 24, y + 12, w, h); };
  const C = TAXI;
  r('rgba(0,0,0,0.4)', -21, -8, 46, 20);
  r(shade(C, -0.45), -22, -10, 44, 20);
  r(C, -21, -9, 42, 18);
  r(shade(C, 0.12), -20, -9, 40, 1);
  r(shade(C, -0.2), 6, -9, 1, 18);
  r('#141a24', 9, -8, 4, 16);
  r('#3a4a60', 10, -7, 1, 5);
  r('#141a24', -14, -8, 3, 16);
  r(shade(C, 0.06), -11, -8, 20, 16);
  r(shade(C, 0.16), -10, -7, 18, 1);
  r('#141a24', -11, -9, 20, 1);
  r('#141a24', -11, 8, 20, 1);
  r(shade(C, -0.35), -1, -10, 1, 2);
  r(shade(C, -0.35), -1, 8, 1, 2);
  r('#cfc8a8', 20, -8, 2, 3);
  r('#cfc8a8', 20, 5, 2, 3);
  r('#6a1a1a', -22, -8, 1, 3);
  r('#6a1a1a', -22, 5, 1, 3);
  r('#141414', -4, -2, 5, 4);
  r(lit ? '#e8d070' : '#5a4c30', -3, -1, 3, 2);
  sprites.set(lit, cv);
  return cv;
}

/** On the road layer, with the traffic. The man getting in or out is drawn under its roof. */
export function drawCab(g: Ctx, cab: Cab, vx: number, vy: number, drawMan: (x: number, y: number, dx: number, dy: number, phase: number, moving: boolean) => void) {
  if (cab.state === 'off') return;
  const m = cab.man;
  if (m.shown) drawMan(m.x - vx, m.y - vy, m.dx, m.dy, m.phase, m.moving);
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(Math.round(cab.x - vx), Math.round(cab.y - vy));
  g.rotate(cab.a);
  g.drawImage(sprite(cab.free), -24, -12);
  if (cab.door > 0.02) {
    // The opening, and the leaf swung out on its front hinge.
    g.fillStyle = '#141a24';
    const sd = cab.side;
    g.fillRect(-11, sd > 0 ? 8 : -10, 10, 2);
    g.translate(-1, 9 * sd);
    g.rotate(-sd * cab.door * 1.15);
    g.fillStyle = shade(TAXI, -0.12);
    g.fillRect(-10, -1, 10, 2);
    g.fillStyle = '#2a3446';
    g.fillRect(-8, -1, 5, 1);
  }
  g.restore();
}

/**
 * His hand up at the kerb while the cab comes. Seen from above, a raised arm is a sleeve at the shoulder
 * and a hand just out beside the head, swaying side to side in bursts, the way one waves at a cab.
 */
export function drawArm(g: Ctx, cab: Cab, d: Rider, look: { coat: string; skin: string }, vx: number, vy: number, t: number) {
  if (cab.state !== 'coming' || cab.cancel || d.moving || !cab.hailAt || Math.hypot(d.x * T - cab.hailAt.x, d.y * T - cab.hailAt.y) > T) return;
  if (cab.left < 30) return;
  const [rx, ry] = cab.toRoad;
  const sx = -ry, sy = rx;
  const cx = d.x * T - vx, cy = d.y * T - vy;
  const wave = t % 1.8 < 1.1 ? Math.sin(t * 11) * 1.3 : 0;
  const px = (u: number, v: number) => [Math.round(cx + sx * u + rx * v), Math.round(cy + sy * u + ry * v)];
  g.fillStyle = look.coat;
  for (const [u, v] of [[3, 0], [4, 0.5]]) { const [x, y] = px(u, v); g.fillRect(x, y, 2, 2); }
  const [hx, hy] = px(5.5 + wave * 0.5, 1 + wave * 0.6);
  g.fillStyle = look.skin;
  g.fillRect(hx, hy, 2, 2);
}

const blinkOn = (t: number) => Math.floor(t * 2.6) % 2 === 0;
const blinkSides = (cab: Cab) => (cab.hazards ? [-1, 1] : cab.signal ? [cab.signal] : []);

/** Lamps that stay bright through the night shading. */
export function drawLamps(g: Ctx, cab: Cab, vx: number, vy: number, t: number) {
  if (cab.state === 'off') return;
  const px = (ox: number, oy: number) => { const p = cab.car.local(ox, oy); return [Math.round(p.x - vx), Math.round(p.y - vy)]; };
  g.fillStyle = '#fff6d8';
  for (const oy of [-7, 6]) { const [a, b] = px(21, oy); g.fillRect(a - 1, b - 1, 2, 2); }
  g.fillStyle = cab.v < 10 ? '#ff4040' : '#c02828';
  for (const oy of [-7, 6]) { const [a, b] = px(-22, oy); g.fillRect(a - 1, b - 1, 2, 2); }
  if (cab.free) { g.fillStyle = '#ffe890'; const [a, b] = px(-2, 0); g.fillRect(a - 1, b - 1, 2, 2); }
  if (!blinkOn(t)) return;
  g.fillStyle = '#ffb030';
  for (const sd of blinkSides(cab)) for (const ox of [20, -21]) { const [a, b] = px(ox, sd * 9); g.fillRect(a - 1, b - 1, 2, 2); }
}

/** Its light on the night (world px on the light layer). */
export function lightCab(L: Ctx, cab: Cab, glow: Glow, dark: number, t: number) {
  if (cab.state === 'off') return;
  const ux = Math.cos(cab.a), uy = Math.sin(cab.a);
  if (dark >= 0.25)
    for (const side of [-7, 7]) {
      const fx = cab.x + (ux * CAR_L) / 2 - uy * side;
      const fy = cab.y + (uy * CAR_L) / 2 + ux * side;
      const gr = L.createRadialGradient(fx, fy, 0, fx, fy, 95);
      gr.addColorStop(0, `rgba(255,240,200,${0.6 * dark})`);
      gr.addColorStop(1, 'rgba(255,240,200,0)');
      L.fillStyle = gr;
      L.beginPath();
      L.moveTo(fx, fy);
      L.arc(fx, fy, 95, cab.a - 0.2, cab.a + 0.2);
      L.closePath();
      L.fill();
    }
  glow(L, cab.x - (ux * CAR_L) / 2, cab.y - (uy * CAR_L) / 2, 16, '255,40,40', cab.v < 10 ? 0.65 : 0.5);
  if (cab.free) glow(L, cab.x, cab.y, 12, '255,220,130', 0.45 * dark);
  if (blinkOn(t)) for (const sd of blinkSides(cab)) for (const ox of [20, -21]) { const p = cab.car.local(ox, sd * 9); glow(L, p.x, p.y, 9, '255,170,60', 0.55); }
}
