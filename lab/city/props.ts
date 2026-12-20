/**
 * Tall things on the street in the relief view: trees, lamp posts, traffic-light posts. They lean
 * out from the screen centre like the building walls, so their tops sit higher than their feet and
 * you feel how tall they are. World px in, screen px out; same projection as drawSlab.
 */
import { disc, shade, snowCrown } from './paint';
import { WINTER } from './season';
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
    // Snow on every tier of boughs, most on the top one.
    if (WINTER && z > TREE_TRUNK + 2) snowCrown(S, Math.round(px), Math.round(py), r, Math.round(t.x) * 3 + Math.round(t.y) + Math.round(z));
  }
}

export const LAMP_Z = 28;
/** How far each arm reaches from the post, world px. */
export const LAMP_ARM = 8;
/**
 * A street lamp: the post rises, and its arms (`sides`: both ways along `ax, ay`, or one) curve out and
 * up, each ending in a shade, a grey dish seen from above with its dark rim. The bulb
 * is under the dish, so from above you don't see it, only the light it throws on the ground.
 */
export function drawLamp(S: Ctx, v: View, x: number, y: number, ax: number, ay: number, sides: number[] = [-1, 1]) {
  // Base plinth, then the post.
  const [bx, by] = lift(v, x, y, 0);
  S.fillStyle = '#1a1a20';
  S.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 5, 5);
  post(S, v, x, y, LAMP_Z - 6, '#2c2c34');
  for (const side of sides) {
    // The arm: out and up in a curve.
    for (let k = 0; k <= LAMP_ARM; k++) {
      const f = k / LAMP_ARM;
      const [px, py] = lift(v, x + ax * side * k, y + ay * side * k, LAMP_Z - 6 + Math.sqrt(f) * 6);
      S.fillStyle = '#34343e';
      S.fillRect(Math.round(px) - 1, Math.round(py) - 1, 2, 2);
    }
    const hx = x + ax * side * LAMP_ARM, hy = y + ay * side * LAMP_ARM;
    const [sx, sy] = lift(v, hx, hy, LAMP_Z);
    const cx = Math.round(sx), cy = Math.round(sy);
    // The dish: an oval laid along the arm, dark rim, grey top, one highlight.
    const long = ax !== 0;
    const [w, h] = long ? [7, 5] : [5, 7];
    S.fillStyle = '#18181e';
    S.fillRect(cx - (w >> 1), cy - (h >> 1) + 1, w, h - 2);
    S.fillRect(cx - (w >> 1) + 1, cy - (h >> 1), w - 2, h);
    S.fillStyle = '#5c606a';
    S.fillRect(cx - (w >> 1) + 1, cy - (h >> 1) + 1, w - 2, h - 2);
    S.fillStyle = '#80848e';
    S.fillRect(cx - 1, cy - 1, 1, 1);
  }
}

/**
 * A low clipped hedge (a box of box-shrub, knee high): its flat top lit from the upper left, the leaf
 * texture in small clumps, the side that faces the camera in shade; in winter a cap of snow on top.
 */
export function drawHedge(S: Ctx, v: View, h: { x0: number; y0: number; x1: number; y1: number }, snow: boolean) {
  const Z = 5;
  const [ax, ay] = lift(v, h.x0, h.y0, 0), [bx, by] = lift(v, h.x1, h.y1, 0);
  const [tx, ty] = lift(v, h.x0, h.y0, Z), [ux, uy] = lift(v, h.x1, h.y1, Z);
  // The sides: the box from its foot to its top.
  S.fillStyle = '#1c3020';
  const x0 = Math.round(Math.min(ax, tx)), y0 = Math.round(Math.min(ay, ty)), x1 = Math.round(Math.max(bx, ux)), y1 = Math.round(Math.max(by, uy));
  S.fillRect(x0, y0, x1 - x0, y1 - y0);
  // The top.
  const X = Math.round(tx), Y = Math.round(ty), W = Math.round(ux - tx), H = Math.round(uy - ty);
  // Its leaves and snow are its own, seeded by where it stands, not where it is on the screen (no shimmer as one walks by).
  const hx = Math.round(h.x0), hy = Math.round(h.y0);
  S.fillStyle = '#2e4a30';
  S.fillRect(X, Y, W, H);
  for (let k = 0; k < (W * H) / 6; k++) {
    const q = ((hx * 31 + hy * 17 + k * 2654435761) >>> 0);
    S.fillStyle = q % 3 ? '#3a5c3a' : '#23392a';
    S.fillRect(X + (q % W), Y + ((q >>> 8) % H), 2, 1);
  }
  S.fillStyle = '#4a6e48';
  S.fillRect(X, Y, W, 1);
  S.fillRect(X, Y, 1, H);
  if (snow) {
    // A soft cap over the whole top, ragged at the edges; the leaves show through in a few places.
    S.fillStyle = '#d6dbe8';
    S.fillRect(X, Y, W, H);
    for (let k = 0; k < W + H; k++) {
      const q = ((hx * 13 + hy * 7 + k * 2246822519) >>> 0);
      const along = q % Math.max(W, H);
      S.fillStyle = q % 5 ? '#2e4a30' : '#3a5c3a';
      if (W >= H) S.fillRect(X + (along % W), (q >>> 9) % 2 ? Y + H - 1 : Y, 1, 1);
      else S.fillRect((q >>> 9) % 2 ? X + W - 1 : X, Y + (along % H), 1, 1);
    }
    for (let k = 0; k < (W * H) / 14; k++) { const q = ((hx * 29 + hy * 3 + k * 2654435761) >>> 0); S.fillStyle = '#2e4a30'; S.fillRect(X + 1 + (q % Math.max(1, W - 2)), Y + 1 + ((q >>> 8) % Math.max(1, H - 2)), 1, 1); }
    S.fillStyle = '#eef1f8';
    S.fillRect(X + 1, Y + 1, W - 2, 1);
  }
}

export const PARK_Z = 18;
/**
 * A park lamp: a slim post with one lantern on top under a round cap. From above only the dark cap
 * shows, the glass is under it.
 */
export function drawParkLamp(S: Ctx, v: View, x: number, y: number) {
  const [bx, by] = lift(v, x, y, 0);
  S.fillStyle = '#1a1e1a';
  S.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 4, 4);
  post(S, v, x, y, PARK_Z - 2, '#26302a');
  const [cx, cy] = lift(v, x, y, PARK_Z).map(Math.round) as [number, number];
  S.fillStyle = '#121614';
  S.fillRect(cx - 2, cy - 3, 5, 7);
  S.fillRect(cx - 3, cy - 2, 7, 5);
  S.fillStyle = '#2e3a32';
  S.fillRect(cx - 2, cy - 2, 5, 5);
  S.fillStyle = '#46564a';
  S.fillRect(cx - 1, cy - 1, 1, 1);
}

export type Ped = 'walk' | 'flash' | 'stop';
/** A lamp that is lit right now, for the glow pass after the night shading. Screen px. */
export interface Glint { x: number; y: number; rgb: string; w: number; h: number }

const ARM_Z = 24;
const HEAD_Z = 17;
const PED_Z = 11;

/**
 * One corner of a crossing, New York style. The pole stands on the kerb; a mast arm reaches out over
 * the lanes of the traffic that arrives on this side (signals are far-side, on the driver's right,
 * so the head hangs past the crossing and looks back at the cars waiting at the line). The head is
 * three lamps one above another — red on top, yellow, green — with the lit one bright. Low on the
 * pole, a pedestrian head for each crosswalk leaving this corner: the white walking figure, the
 * orange hand (flashing while the crossing clears).
 *
 * (px, py): the pole; (ax, ay): the end of the arm over the lanes; (fx, fy): the way the head looks
 * (toward oncoming cars). `ped` lists the two pedestrian heads: offset from the pole and state.
 */
export function drawCorner(S: Ctx, v: View, px: number, py: number, ax: number, ay: number, fx: number, fy: number,
  sig: Signal, ped: { dx: number; dy: number; s: Ped }[], t: number, glints: Glint[]) {
  // Pole, a little thicker than a lamp post, galvanised grey.
  for (let h = 0; h <= ARM_Z; h++) {
    const [x, y] = lift(v, px, py, h);
    S.fillStyle = h < 4 ? '#3a3e46' : '#7c828c';
    S.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  }
  // Mast arm out over the road.
  const n = Math.ceil(Math.hypot(ax - px, ay - py));
  for (let k = 0; k <= n; k++) {
    const [x, y] = lift(v, px + ((ax - px) * k) / n, py + ((ay - py) * k) / n, ARM_Z);
    S.fillStyle = '#8a909a';
    S.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 2);
  }
  // Head hanging from the arm: a yellow-painted housing (as in NY), lamps on the side toward the cars.
  for (let z = HEAD_Z - 1; z <= ARM_Z; z++) {
    const [x, y] = lift(v, ax, ay, z);
    // The hanger above, then the housing: black with the yellow backplate showing round it.
    if (z > HEAD_Z + 7) { S.fillStyle = '#8a909a'; S.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); continue; }
    S.fillStyle = '#c8a020';
    S.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
    S.fillStyle = '#16161a';
    S.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
  }
  const lamps: [Signal, number, string, string][] = [['r', HEAD_Z + 6, '#ff3a30', '#3a1010'], ['y', HEAD_Z + 3, '#ffb22a', '#3a2a08'], ['g', HEAD_Z, '#3aff9a', '#0c2a18']];
  for (const [s, z, on, off] of lamps) {
    const [x, y] = lift(v, ax + fx * 2, ay + fy * 2, z);
    const rx = Math.round(x) - 1, ry = Math.round(y) - 1;
    S.fillStyle = s === sig ? on : off;
    S.fillRect(rx, ry, 2, 2);
    if (s === sig) glints.push({ x: rx, y: ry, rgb: on, w: 2, h: 2 });
  }
  // Pedestrian heads.
  for (const p of ped) {
    const [x, y] = lift(v, px + p.dx, py + p.dy, PED_Z);
    const rx = Math.round(x) - 2, ry = Math.round(y) - 2;
    S.fillStyle = '#1a1a1e';
    S.fillRect(rx, ry, 4, 4);
    const lit = p.s === 'walk' || p.s === 'stop' || Math.floor(t * 2) % 2 === 0;
    if (!lit) continue;
    const col = p.s === 'walk' ? '#f4f4f0' : '#ff7a1a';
    S.fillStyle = col;
    // The figure is tall and thin, the hand a squat block.
    if (p.s === 'walk') S.fillRect(rx + 1, ry, 1, 4); else S.fillRect(rx + 1, ry + 1, 2, 2);
    glints.push(p.s === 'walk' ? { x: rx + 1, y: ry, rgb: col, w: 1, h: 4 } : { x: rx + 1, y: ry + 1, rgb: col, w: 2, h: 2 });
  }
}
