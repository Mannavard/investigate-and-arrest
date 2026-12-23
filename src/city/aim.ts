/**
 * What E and F act on. Everything in reach — a door, a person, a clue, a car, a cat — is weighed on one
 * scale: how far its edge is and how far he would have to turn to it. What he walks into wins.
 * Pure (no city, no DOM): main.ts gathers the candidates, tests/city/aim.test.ts holds the rules.
 */
export interface Cand<V> {
  v: V;
  /** Its middle, tiles. */
  x: number; y: number;
  /** Half its size each way: 0.5 for a door's tile, a body's girth for a person. */
  hw: number; hh: number;
  /** Tiles added to its weight: more — given way to others. */
  bias?: number;
  /** It stops him where he stands (a shut door): pressed against it, he means it. */
  blocks?: boolean;
}
export interface Eye { x: number; y: number; dx: number; dy: number }

/** Turning all the way round to a thing is worth this many tiles of distance. */
const TURN = 1.4;
/** Pressed against a shut door: ahead of anything beside him or even on the same spot. */
const PRESS = 0.7;
/** His own half-width (0.28) and a little: how far ahead a thing is touched. */
const TOUCH = 0.5;
/** What is chosen stays so until another is better by this much: people sway, the mark should not. */
const HOLD = 0.12;

export function weigh<V>(e: Eye, c: Cand<V>): number {
  const n = Math.hypot(e.dx, e.dy) || 1;
  const fx = e.dx / n, fy = e.dy / n;
  const gap = Math.hypot(Math.max(0, Math.abs(c.x - e.x) - c.hw), Math.max(0, Math.abs(c.y - e.y) - c.hh));
  const cx = c.x - e.x, cy = c.y - e.y, d = Math.hypot(cx, cy);
  // Underfoot there is no direction to speak of: neither ahead nor behind.
  const sure = Math.min(1, d / 0.5);
  const cos = d > 1e-6 ? (cx * fx + cy * fy) / d : 0;
  const turn = (TURN / 2) * (1 - cos * sure);
  const px = e.x + fx * TOUCH, py = e.y + fy * TOUCH;
  const press = c.blocks && Math.abs(px - c.x) <= c.hw && Math.abs(py - c.y) <= c.hh;
  return gap + turn + (c.bias ?? 0) - (press ? PRESS : 0);
}

/** The one he means; `last` is what was chosen a moment ago. */
export function choose<V>(e: Eye, cands: Cand<V>[], last?: (v: V) => boolean): V | null {
  let best: V | null = null;
  let bw = Infinity;
  for (const c of cands) {
    const w = weigh(e, c) - (last?.(c.v) ? HOLD : 0);
    if (w < bw) { bw = w; best = c.v; }
  }
  return best;
}

/** Whether nothing opaque stands between two points; the tiles they are on themselves don't count. */
export function clearLine(ax: number, ay: number, bx: number, by: number, opaque: (tx: number, ty: number) => boolean): boolean {
  const ta = [Math.floor(ax), Math.floor(ay)], tb = [Math.floor(bx), Math.floor(by)];
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.1);
  for (let i = 1; i < n; i++) {
    const tx = Math.floor(ax + ((bx - ax) * i) / n), ty = Math.floor(ay + ((by - ay) * i) / n);
    if ((tx === ta[0] && ty === ta[1]) || (tx === tb[0] && ty === tb[1])) continue;
    if (opaque(tx, ty)) return false;
  }
  return true;
}
