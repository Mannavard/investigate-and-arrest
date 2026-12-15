/**
 * Tall things on the street in the relief view: trees, lamp posts, traffic-light posts. They lean
 * out from the screen centre like the building walls, so their tops sit higher than their feet and
 * you feel how tall they are. World px in, screen px out; same projection as drawSlab.
 */
import { disc, shade } from './paint';
import type { View } from './relief';

type Ctx = CanvasRenderingContext2D;
export type Signal = 'g' | 'y' | 'r';

/** Screen point of world (x, y) lifted z px. */
export const lift = (v: View, x: number, y: number, z: number): [number, number] => {
  const s = 1 + z * v.k;
  return [v.cx + (x - v.vx - v.cx) * s, v.cy + (y - v.vy - v.cy) * s];
};

/** A post from the ground to z: a line of 2-px dots, one per height step, darker at the foot. */
function post(S: Ctx, v: View, x: number, y: number, z: number, col: string) {
  for (let h = 0; h <= z; h++) {
    const [px, py] = lift(v, x, y, h);
    S.fillStyle = h < z * 0.3 ? shade(col, -0.3) : col;
    S.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
  }
}

export const TREE_TRUNK = 10;
/** A tree: the trunk, then the crown in three layers, each a bit higher and wider apart from the centre. */
export function drawTree(S: Ctx, v: View, t: { x: number; y: number; r: number }) {
  post(S, v, t.x, t.y, TREE_TRUNK, '#3a2a1e');
  const top = TREE_TRUNK + t.r * 1.2;
  const layers: [number, number, string][] = [
    [TREE_TRUNK + 2, 1, '#10201a'],
    [(TREE_TRUNK + top) / 2, 0.92, '#18301e'],
    [top, 0.7, '#21402a'],
  ];
  for (const [z, kr, col] of layers) {
    const [px, py] = lift(v, t.x, t.y, z);
    const s = 1 + z * v.k;
    const r = Math.max(2, Math.round(t.r * kr * s));
    disc(S, col, Math.round(px), Math.round(py), r);
    // Leaf clumps, fixed per tree.
    for (let k = 0; k < 4; k++) {
      const hh = ((k * 73856093) ^ (Math.round(t.x) * 19349663) ^ (Math.round(t.y + z) * 83492791)) >>> 0;
      disc(S, shade(col, k % 2 ? 0.18 : -0.12), Math.round(px - r / 2 + (hh % (r + 1))), Math.round(py - r / 2 + ((hh >>> 7) % (r + 1))), Math.max(1, Math.floor(r / 3)));
    }
  }
}

export const LAMP_Z = 26;
/** A lamp post with a short arm; returns where the bulb is on screen. */
export function drawLamp(S: Ctx, v: View, x: number, y: number): [number, number] {
  post(S, v, x, y, LAMP_Z, '#3a3a44');
  const [hx, hy] = lift(v, x, y, LAMP_Z);
  S.fillStyle = '#22222a';
  S.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4);
  return [hx, hy];
}

export const SIGNAL_Z = 17;
/** A traffic-light post: the box at the top shows both directions, east-west left, north-south right. */
export function drawSignal(S: Ctx, v: View, x: number, y: number, ew: Signal, ns: Signal) {
  post(S, v, x, y, SIGNAL_Z, '#2c2c34');
  const [hx, hy] = lift(v, x, y, SIGNAL_Z);
  const bx = Math.round(hx) - 3;
  const by = Math.round(hy) - 3;
  S.fillStyle = '#121216';
  S.fillRect(bx, by, 7, 5);
  const col = (s: Signal) => (s === 'g' ? '#4fff8a' : s === 'y' ? '#ffc23a' : '#ff3a3a');
  S.fillStyle = col(ew);
  S.fillRect(bx + 1, by + 1, 2, 3);
  S.fillStyle = col(ns);
  S.fillRect(bx + 4, by + 1, 2, 3);
}
