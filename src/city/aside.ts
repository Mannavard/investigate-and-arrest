/**
 * Someone standing on the pavement lets a snow tractor by: as it comes up he takes a step or two out of
 * its way — to the house wall or to the kerb, whichever suits where he stands — watches it pass, and walks
 * back to his place. Only where he is drawn (and stood in the way) changes: his evening, as `locate` tells
 * it, stays the same.
 */
import { SPEED, T } from './gen';

/** A machine on the pavement: where it is, world px, and its unit heading. */
export interface Coming { x: number; y: number; dx: number; dy: number }
export interface Stood { x: number; y: number; dx: number; dy: number; moving: boolean }

/** How far from its middle line he stands to be clear of it: its half width, the room it keeps, his shoulder; px. */
const CLEAR = 14;
/** He starts to move when it is this near (px ahead of it), and goes back when it is this far past. */
const AHEAD = 48, PAST = 20;
/** Standing no further than this to the house side of its line, he goes to the kerb. */
const HOUSE = 6;

export class Asides {
  /** Who is off his place now, and by how much (px). */
  private off = new Map<number, { x: number; y: number }>();

  /**
   * Where person `id`, whose place is (x, y) in tiles, stands now, `dt` game seconds on. Null: at his
   * place, nothing coming. `still`: he can't move now (being talked to), and stays as he is.
   */
  step(id: number, x: number, y: number, machines: readonly Coming[], dt: number, still = false): Stood | null {
    const o = this.off.get(id) ?? { x: 0, y: 0 };
    let tx = 0, ty = 0, by: Coming | null = null;
    for (const m of machines) {
      const rx = x * T - m.x, ry = y * T - m.y;
      const along = rx * m.dx + ry * m.dy;
      // Across, toward the kerb (the tractors go round a block clockwise).
      const kx = m.dy, ky = -m.dx;
      const lat = rx * kx + ry * ky;
      if (along < -PAST || along > AHEAD || Math.abs(lat) >= CLEAR) continue;
      const go = (lat < -HOUSE ? -CLEAR : CLEAR) - lat;
      tx = kx * go; ty = ky * go; by = m;
      break;
    }
    if (!by && !o.x && !o.y) return null;
    let gx = tx - o.x, gy = ty - o.y;
    const d = Math.hypot(gx, gy);
    const most = still ? 0 : SPEED * T * Math.max(0, dt);
    if (d > most) { gx *= most / d; gy *= most / d; }
    const n = { x: o.x + gx, y: o.y + gy };
    if (Math.hypot(n.x, n.y) < 1e-6) this.off.delete(id); else this.off.set(id, n);
    const moving = !still && d > 1e-6;
    const px = x + n.x / T, py = y + n.y / T;
    // Out of its way, he watches it go by.
    return { x: px, y: py, dx: moving ? gx : by ? by.x - px * T : 0, dy: moving ? gy : by ? by.y - py * T : 1, moving };
  }

  /** He has walked off (or gone in): nothing to go back to. */
  drop(id: number) { this.off.delete(id); }
}
