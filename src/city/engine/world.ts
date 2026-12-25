/**
 * Engine: the bodies in the world and the questions asked of them — «what does this shape touch»,
 * «how far can it go before it touches something». Each body has a shape, a pose and a layer (a bit);
 * queries take a mask of layers they care about.
 *
 * Broad phase: a spatial hash (uniform grid of `cell` px). A body sits in every cell its bounding box
 * covers and is re-filed only when that set of cells changes, so moving a car a few px is cheap. Narrow
 * phase: shapes.ts. Bodies can be switched off (inside a building, inside a car) without removing them.
 */
import { aabb, overlap, type Pose, type Shape } from './shapes';

export interface Body extends Pose {
  readonly id: number;
  layer: number;
  shape: Shape;
  /** Off: in the world, but nothing finds it. */
  off: boolean;
  /** How it moves now (px/s), for those that say so (people on foot): what comes its way can reckon with it. */
  vx: number;
  vy: number;
  /** Whatever the body stands for (a car, a person). */
  owner: unknown;
  /** The grid cells it is filed in, as [x0, y0, x1, y1]. */
  cells: [number, number, number, number] | null;
}

export class World {
  private grid = new Map<number, Body[]>();
  private all = new Set<Body>();
  private nid = 1;
  /** Query stamp: a body seen in several cells is tested once. */
  private stamp = 0;
  private seen = new Map<Body, number>();

  constructor(private readonly cell = 64) {}

  add(layer: number, shape: Shape, x: number, y: number, a = 0, owner: unknown = null): Body {
    const b: Body = { id: this.nid++, layer, shape, x, y, a, off: false, vx: 0, vy: 0, owner, cells: null };
    this.all.add(b);
    this.file(b);
    return b;
  }
  remove(b: Body) {
    this.unfile(b);
    this.all.delete(b);
  }
  move(b: Body, x: number, y: number, a = b.a) {
    b.x = x; b.y = y; b.a = a;
    const c = this.cellsOf(b);
    const o = b.cells;
    if (o && o[0] === c[0] && o[1] === c[1] && o[2] === c[2] && o[3] === c[3]) return;
    this.unfile(b);
    this.file(b, c);
  }
  /** Every body in these layers (on or off). */
  bodies(mask: number): Body[] { return [...this.all].filter((b) => b.layer & mask); }
  /** Takes out every body in these layers (for things re-added each frame). */
  clear(mask: number) { for (const b of [...this.all]) if (b.layer & mask) this.remove(b); }

  // ---- queries ----

  /** The live bodies of `mask` whose boxes meet the rectangle. */
  inRect(x0: number, y0: number, x1: number, y1: number, mask: number, ignore?: Body | null): Body[] {
    const out: Body[] = [];
    const st = ++this.stamp;
    const C = this.cell;
    for (let cy = Math.floor(y0 / C); cy <= Math.floor(y1 / C); cy++)
      for (let cx = Math.floor(x0 / C); cx <= Math.floor(x1 / C); cx++) {
        const list = this.grid.get(key(cx, cy));
        if (!list) continue;
        for (const b of list) {
          if (b.off || !(b.layer & mask) || b === ignore || this.seen.get(b) === st) continue;
          this.seen.set(b, st);
          out.push(b);
        }
      }
    return out;
  }
  /** The live bodies of `mask` the placed shape overlaps (grown by `pad`). */
  touching(shape: Shape, p: Pose, mask: number, ignore?: Body | null, pad = 0): Body[] {
    const [x0, y0, x1, y1] = aabb(shape, p);
    return this.inRect(x0 - pad, y0 - pad, x1 + pad, y1 + pad, mask, ignore).filter((b) => overlap(shape, p, b.shape, b, pad));
  }
  any(shape: Shape, p: Pose, mask: number, ignore?: Body | null, pad = 0): boolean { return this.touching(shape, p, mask, ignore, pad).length > 0; }

  /**
   * How far the shape can go straight ahead (along its angle) before it touches something: 0..len, or
   * Infinity if the way is clear. Bodies of `pass` it already overlaps at the start are passed through
   * (two cars that met by a wrap of the road must not lock up for good), and those of any layer `skip` says so of.
   */
  sweep(shape: Shape, p: Pose, len: number, mask: number, ignore?: Body | null, pass = 0, step = 3, skip?: (b: Body) => boolean): number {
    const ux = Math.cos(p.a), uy = Math.sin(p.a);
    const end = { x: p.x + ux * len, y: p.y + uy * len, a: p.a };
    const [a0, a1, a2, a3] = aabb(shape, p);
    const [b0, b1, b2, b3] = aabb(shape, end);
    let cands = this.inRect(Math.min(a0, b0), Math.min(a1, b1), Math.max(a2, b2), Math.max(a3, b3), mask, ignore);
    if (!cands.length) return Infinity;
    if (pass || skip) cands = cands.filter((b) => !((b.layer & pass) || skip?.(b)) || !overlap(shape, p, b.shape, b));
    for (let d = 0; d <= len; d += step) {
      const q = { x: p.x + ux * d, y: p.y + uy * d, a: p.a };
      for (const b of cands) if (overlap(shape, q, b.shape, b)) return d;
    }
    return Infinity;
  }

  // ---- the grid ----

  private cellsOf(b: Body): [number, number, number, number] {
    const [x0, y0, x1, y1] = aabb(b.shape, b);
    const C = this.cell;
    return [Math.floor(x0 / C), Math.floor(y0 / C), Math.floor(x1 / C), Math.floor(y1 / C)];
  }
  private file(b: Body, c = this.cellsOf(b)) {
    b.cells = c;
    for (let cy = c[1]; cy <= c[3]; cy++)
      for (let cx = c[0]; cx <= c[2]; cx++) {
        const k = key(cx, cy);
        let list = this.grid.get(k);
        if (!list) this.grid.set(k, (list = []));
        list.push(b);
      }
  }
  private unfile(b: Body) {
    const c = b.cells;
    if (!c) return;
    for (let cy = c[1]; cy <= c[3]; cy++)
      for (let cx = c[0]; cx <= c[2]; cx++) {
        const list = this.grid.get(key(cx, cy));
        if (!list) continue;
        const i = list.indexOf(b);
        if (i >= 0) { list[i] = list[list.length - 1]; list.pop(); }
      }
    b.cells = null;
    this.seen.delete(b);
  }
}

/** Grid cell key; cells may be negative (cars run off the map edge before they wrap). */
const key = (cx: number, cy: number) => (cy + 4096) * 8192 + (cx + 4096);
