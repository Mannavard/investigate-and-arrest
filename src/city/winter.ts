/**
 * Lab (dev only): the town in winter, for the New Year.
 *  - SnowField: the snow on every paved tile; it keeps falling in drifts, and only a blade moves it.
 *    Drawn tile by tile between the ground and what stands on it.
 *  - Tractors: little sidewalk plows going round the blocks, scraping the pavements to the kerb.
 *  - Plows: a few of the street's cars turned plow trucks, scraping their lanes; handed lane to lane off screen.
 *  - Lights: the New Year strings — houses' eaves, their paths and fences, a fir and a snowman in front;
 *    the town's buildings along their parapets, over the shop fronts and round tenants' windows;
 *    fairy lights in the kerb trees, the big tree in the park.
 *  - Snowfall: the flakes over the picture.
 * Whether it is winter: season.ts.
 */
import { BH, BW, FT, GD, MH, MW, NX, NY, SW, T, roadWX, roadWY, roadX, roadY, type City } from './gen';
import { canvas, hash, rect, type Ctx, type Glow } from './engine/draw';
import { disc, shade } from './paint';
import { TREE_TRUNK, lift } from './props';
import { FH, FH0, heightOf, type View } from './relief';
import { SNOW, SNOW_HI, SNOW_LO, SNOW_SH, snowRect } from './season';
import { MODELS, type ModelId } from './core/models';
import { Layer, MACHINE_STOPS_FOR, TRACTOR } from './core/bodies';
import type { Body, World } from './engine/world';
import { packLevels, unpackLevels } from './save/pack';
import type { Car, Cross, Lane, Traffic } from './core/traffic';
import { LEFT, RIGHT, findLane, isH, laneH, laneOfLat, laneRoad, lanesOf, type H } from './core/roads';


/** How hard it snows now, 0.25 … 1: it eases off and comes on again over the hours. */
export const snowfall = (gameT: number) => {
  const h = gameT / 3600;
  const s = spellAt(h);
  if (!s) return 0;
  // In over a quarter of an hour, out over another; between, heavier and lighter by turns.
  const ramp = Math.min(1, (h - s.from) / 0.25, (s.to - h) / 0.25);
  return ramp * Math.max(0.35, Math.min(1, 0.7 + 0.22 * Math.sin(h * 2.1 + s.from) + 0.1 * Math.sin(h * 5.3)));
};

/**
 * When it snows: spells of two to three hours with dry spells of two to five hours between, the same
 * for the same hour every time (so the plows have the dry hours to clear the streets). Game hours from
 * the clock's start; the first spell's start depends on nothing but the hour.
 */
const spellHash = (k: number) => ((Math.imul(k + 17, 2654435761) ^ Math.imul(k + 5, 40503)) >>> 0) / 4294967296;
export function spellAt(h: number): { from: number; to: number } | null {
  let t = -3 - 4 * spellHash(-1);
  for (let k = 0; t <= h && k < 10000; k++) {
    const from = t, to = from + 2 + spellHash(2 * k);
    if (h < to) return h >= from ? { from, to } : null;
    t = to + 2 + 3 * spellHash(2 * k + 1);
  }
  return null;
}

// ---- the snow on the ground ------------------------------------------------------------------------

const K_WALK = 1;
const K_ROAD = 2;
/** Depth 0 … 1 by look: bare, a dusting, packed (a path) or slush (a road), fresh. */
const L1 = 0.1, L2 = 0.3, L3 = 0.62;
const levelOf = (d: number) => (d < L1 ? 0 : d < L2 ? 1 : d < L3 ? 2 : 3);

/** At full fall bare paving turns fresh white in about half an hour of game time. */
const FALL = 0.00045;

/**
 * The snow on the ground. It starts as the services left it (pavements cleared with a bank at the kerb,
 * crossings and doorsteps swept, the roads slush in the lanes) and keeps falling on everything alike, a
 * thin veil thickening: each look fades in over the one before, never tile by tile. Feet and ordinary wheels leave it be; only a blade moves
 * it — the plows on the roads, the tractors on the pavements, each throwing it to the kerb.
 */
export class SnowField {
  readonly depth = new Float32Array(MW * MH);
  readonly kind = new Uint8Array(MW * MH);
  /** How deep it can get on each tile: the salted lanes stay slush, the rest fills right up. */
  private top = new Float32Array(MW * MH);
  private atlas: HTMLCanvasElement;

  constructor(private city: City) {
    this.atlas = paintAtlas();
    this.lay();
  }

  /** It keeps settling while it falls (only then), the same everywhere; on the salted lanes it never gets past slush. */
  tick(dtG: number, gameT: number) {
    const add = FALL * snowfall(gameT) * Math.min(dtG, 600);
    if (!add) return; // none falls: nothing to lay
    const d = this.depth, k = this.kind, top = this.top;
    for (let i = 0; i < d.length; i++) if (k[i] && d[i] < top[i]) d[i] = Math.min(top[i], d[i] + add);
  }

  /** For a save: how deep it lies, in 64 levels. */
  save(): string { return packLevels(Uint8Array.from(this.depth, (d) => Math.round(d * 63))); }
  load(s: string) {
    const v = new Uint8Array(this.depth.length);
    if (unpackLevels(s, v)) for (let i = 0; i < v.length; i++) if (this.kind[i]) this.depth[i] = v[i] / 63;
  }

  /** A blade over world px (x, y): scraped down to the paving. */
  scrape(x: number, y: number) {
    const i = this.at(Math.floor(x / T), Math.floor(y / T));
    if (i >= 0 && this.kind[i]) this.depth[i] = 0;
  }
  /** Snow thrown off a blade onto world px (x, y), if that tile is one of `onto` (ground kinds). */
  heap(x: number, y: number, amt: number, onto: number[]) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T), i = this.at(tx, ty);
    if (i >= 0 && this.kind[i] && onto.includes(this.city.ground[i])) this.depth[i] = Math.min(1, this.depth[i] + amt);
  }

  private lay() {
    const G = this.city.ground;
    const g = (x: number, y: number) => (x < 0 || y < 0 || x >= MW || y >= MH ? GD.OUTER : G[y * MW + x]);
    const near = (x: number, y: number, ...v: number[]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => v.includes(g(x + dx, y + dy)));
    for (let i = 0; i < MW * MH; i++) {
      const v = G[i];
      const x = i % MW, y = (i / MW) | 0;
      if (v === GD.WALK || v === GD.YARD || v === GD.LOT || v === GD.DRIVE) {
        this.kind[i] = K_WALK;
        this.top[i] = 1;
        if (v === GD.WALK) this.depth[i] = near(x, y, GD.ROAD, GD.PARK) && !near(x, y, GD.CROSS) ? 0.9 : 0.2;
        else if (v === GD.YARD) this.depth[i] = 0.45;
        else if (v === GD.LOT) this.depth[i] = near(x, y, GD.BLD, GD.LAWN, GD.GRASS, GD.WALL) ? 0.9 : 0.45;
        else this.depth[i] = 0.15;
      } else if (v === GD.ROAD || v === GD.INTER || v === GD.CROSS || v === GD.PARK) {
        this.kind[i] = K_ROAD;
        this.depth[i] = v === GD.PARK ? 0.9 : v === GD.CROSS ? 0.2 : 0.34;
        this.top[i] = v === GD.PARK ? 1 : 0.4;
      }
    }
    // Doorsteps swept: the tiles in front of every door.
    for (const b of this.city.buildings) {
      const out = b.front === 'S' ? b.y + b.h : b.y - 1;
      for (let dy = 0; dy < 2; dy++) for (let x = b.door.x - 1; x <= b.door.x + 1; x++) {
        const yy = out + (b.front === 'S' ? dy : -dy);
        const i = this.at(x, yy);
        if (i >= 0 && this.kind[i]) this.depth[i] = Math.min(this.depth[i], 0.05);
      }
    }
  }

  at(tx: number, ty: number) { return tx < 0 || ty < 0 || tx >= MW || ty >= MH ? -1 : ty * MW + tx; }

  /** The snow in view, tile by tile, over the ground; a bank's edge lit on its north-west side. */
  draw(S: Ctx, vx: number, vy: number, sw: number, sh: number) {
    const x0 = Math.max(0, Math.floor(vx / T)), x1 = Math.min(MW - 1, Math.floor((vx + sw) / T));
    const y0 = Math.max(0, Math.floor(vy / T)), y1 = Math.min(MH - 1, Math.floor((vy + sh) / T));
    const d = this.depth, k = this.kind;
    const lv = (i: number) => (i < 0 || !k[i] ? 3 : levelOf(d[i]));
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        const i = ty * MW + tx;
        if (!k[i]) continue;
        const l = levelOf(d[i]);
        const px = tx * T - vx, py = ty * T - vy;
        const v = hash(tx, ty) & 3;
        // The look it has, and the next one dusting in over it as the depth climbs toward it.
        const lo = [0, L1, L2, L3][l], hi = [L1, L2, L3, 1][l];
        const f = l < 3 ? Math.min(1, Math.max(0, (d[i] - lo) / (hi - lo))) : 0;
        if (l) S.drawImage(this.atlas, v * T, ((k[i] - 1) * 3 + l - 1) * T, T, T, px, py, T, T);
        if (f > 0.02) {
          S.globalAlpha = f * f * (3 - 2 * f);
          S.drawImage(this.atlas, v * T, ((k[i] - 1) * 3 + l) * T, T, T, px, py, T, T);
          S.globalAlpha = 1;
        }
        if (l < 3) continue;
        // The edge of a bank against a cleared strip: lit toward the moon, in shade away from it.
        if (lv(this.at(tx, ty - 1)) <= 1) rect(S, SNOW_HI, px, py, T, 1);
        if (lv(this.at(tx - 1, ty)) <= 1) rect(S, SNOW_HI, px, py, 1, T);
        if (lv(this.at(tx, ty + 1)) <= 1) { rect(S, SNOW_SH, px, py + T - 1, T, 1); rect(S, 'rgba(20,24,50,0.35)', px, py + T, T, 1); }
        if (lv(this.at(tx + 1, ty)) <= 1) { rect(S, SNOW_SH, px + T - 1, py, 1, T); rect(S, 'rgba(20,24,50,0.35)', px + T, py, 1, T); }
      }
  }
}

/** One tile of snow for each kind (pavement, road), depth level (1–3) and four variants: a strip of tiles. */
function paintAtlas(): HTMLCanvasElement {
  const [c, g] = canvas(4 * T, 6 * T);
  for (let kind = 0; kind < 2; kind++)
    for (let l = 1; l <= 3; l++)
      for (let v = 0; v < 4; v++) {
        const x = v * T, y = (kind * 3 + l - 1) * T;
        const h = (k: number) => hash(v * 7 + k, l * 13 + kind, 9);
        if (l === 1) {
          // A dusting: the paving shows through, white caught in its joints.
          rect(g, kind ? 'rgba(200,206,220,0.16)' : 'rgba(214,220,232,0.24)', x, y, T, T);
          for (let k = 0; k < (kind ? 10 : 16); k++) { const q = h(k); rect(g, q % 4 ? 'rgba(226,230,240,0.75)' : SNOW_HI, x + (q % T), y + ((q >>> 8) % T), q % 5 ? 1 : 2, 1); }
        } else if (l === 2 && kind === 0) {
          // A trodden path: packed grey-white, footprints pressed in it.
          rect(g, 'rgba(178,184,200,0.92)', x, y, T, T);
          for (let k = 0; k < 8; k++) { const q = h(k); rect(g, q % 3 ? '#c4c9d6' : '#a2a8ba', x + (q % T), y + ((q >>> 8) % T), 2, 1); }
          for (let k = 0; k < 2; k++) { const q = h(20 + k); const fx = x + 2 + (q % 7), fy = y + 2 + ((q >>> 8) % 7); rect(g, '#8e94a8', fx, fy, 1, 2); rect(g, '#8e94a8', fx + 2, fy + 2, 1, 2); }
        } else if (l === 2) {
          // Slush on a road: grey-brown churned snow, wet black showing in the ruts.
          rect(g, 'rgba(112,112,118,0.78)', x, y, T, T);
          for (let k = 0; k < 10; k++) { const q = h(k); rect(g, q % 3 === 0 ? '#9a9ca6' : q % 3 === 1 ? '#56565e' : '#7e7a78', x + (q % T), y + ((q >>> 8) % T), 2 + (q % 3), 1); }
          for (let k = 0; k < 3; k++) { const q = h(30 + k); rect(g, '#c8ccd6', x + (q % T), y + ((q >>> 8) % T), 1, 1); }
        } else {
          // Fresh snow, a road's a shade greyer for the grit thrown on it.
          snowRect(g, x, y, T, T, v * 5 + kind);
          if (kind) for (let k = 0; k < 4; k++) { const q = h(k); rect(g, '#a8a8b0', x + (q % T), y + ((q >>> 8) % T), 1, 1); }
        }
      }
  return c;
}

// ---- the sidewalk tractors -------------------------------------------------------------------------

interface Tractor { pts: [number, number][]; seg: number; s: number; x: number; y: number; dx: number; dy: number; laps: number; ph: number; bx: number; by: number }

const blockRect = (bx: number, by: number) => ({ x: roadX(bx) + roadWX(bx) + SW, y: roadY(by) + roadWY(by) + SW, w: BW, h: BH });
/** A block's pavement ring, along its middle line, clockwise from the north-west corner (world px). */
function ring(bx: number, by: number): [number, number][] {
  const r = blockRect(bx, by);
  const x0 = (r.x - 1.5) * T, x1 = (r.x + r.w + 1.5) * T, y0 = (r.y - 1.5) * T, y1 = (r.y + r.h + 1.5) * T;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
}
/** Slower than a walker (13 px a game second). */
const TRACTOR_V = 9;

/**
 * The sidewalk tractors: one to a block, never two on the same one. Each is a body in the shared world
 * (layer MACHINE): it stops for whatever stands in front of it — a walker, an animal, a car, another
 * machine — and cars brake for it in turn.
 */
export class Tractors {
  readonly all: Tractor[] = [];
  private bodies = new Map<Tractor, Body>();

  constructor(private snow: SnowField, private world: World, n = 6) {
    const free = this.freeBlocks(0);
    for (let k = 0; k < n && free.length; k++) {
      const t: Tractor = { pts: [], seg: 0, s: 0, x: 0, y: 0, dx: 1, dy: 0, laps: 0, ph: k * 0.37, bx: -1, by: -1 };
      const [bx, by] = free.splice(hash(k, 7) % free.length, 1)[0];
      this.place(t, bx, by, k * 5 + 3);
      // Start part way round the block.
      t.seg = k % 4;
      [t.x, t.y] = t.pts[t.seg];
      this.all.push(t);
      this.bodies.set(t, world.add(Layer.MACHINE, TRACTOR, t.x, t.y, 0, t));
    }
  }

  /** The blocks with no tractor on them, in a shuffled order (by `salt`). */
  private freeBlocks(salt: number): [number, number][] {
    const out: [number, number][] = [];
    for (let by = 0; by < NY; by++) for (let bx = 0; bx < NX; bx++) if (!this.all.some((t) => t.bx === bx && t.by === by)) out.push([bx, by]);
    return out.sort((a, b) => hash(a[0], a[1], salt) - hash(b[0], b[1], salt));
  }

  private place(t: Tractor, bx: number, by: number, n: number) {
    t.bx = bx; t.by = by;
    t.pts = ring(bx, by);
    t.seg = 0; t.s = 0;
    [t.x, t.y] = t.pts[0];
    t.laps = 1 + (hash(n, 3) % 2);
  }

  /** For a save, each one's block and how far round it he is: [bx, by, side, along it, rounds left, …]. */
  save(): number[] { return this.all.flatMap((t) => [t.bx, t.by, t.seg, Math.round(t.s), t.laps]); }
  load(s: number[]) {
    this.all.forEach((t, i) => {
      if (s.length < i * 5 + 5) return;
      [t.bx, t.by, t.seg, t.s, t.laps] = s.slice(i * 5, i * 5 + 5);
      t.pts = ring(t.bx, t.by);
      const [ax, ay] = t.pts[t.seg], [bx, by] = t.pts[t.seg + 1], len = Math.hypot(bx - ax, by - ay);
      t.dx = (bx - ax) / len; t.dy = (by - ay) / len;
      t.x = ax + t.dx * t.s; t.y = ay + t.dy * t.s;
      this.world.move(this.bodies.get(t)!, t.x, t.y, Math.atan2(t.dy, t.dx));
    });
  }

  /**
   * `seen`: is world px (x, y) on screen (a tractor moves on to another block only out of sight). `shut`: a stretch
   * taped off by the police, in tiles: nobody clears snow there. One that comes up to it stops, and goes off
   * elsewhere when nobody looks.
   */
  tick(dtG: number, seen: (x: number, y: number) => boolean, gameT: number, shut?: { x0: number; y0: number; x1: number; y1: number }) {
    const M = 1.5, taped = (x: number, y: number) => !!shut && x > (shut.x0 - M) * T && x < (shut.x1 + M) * T && y > (shut.y0 - M) * T && y < (shut.y1 + M) * T;
    /** Does the way round this block lead through the tape? */
    const barred = (bx: number, by: number) => { const p = ring(bx, by); return !!shut && p.slice(1).some(([x, y], i) => { const [a, b] = p[i]; return Math.max(a, x) > (shut.x0 - M) * T && Math.min(a, x) < (shut.x1 + M) * T && Math.max(b, y) > (shut.y0 - M) * T && Math.min(b, y) < (shut.y1 + M) * T; }); };
    for (const t of this.all) {
      if (shut && barred(t.bx, t.by) && !seen(t.x, t.y)) {
        const other = this.freeBlocks(Math.floor(gameT / 60) + Math.round(t.ph * 100)).find(([x, y]) => { if (barred(x, y)) return false; const [[px, py]] = ring(x, y); return !seen(px, py); });
        if (other) this.place(t, other[0], other[1], Math.floor(gameT / 60));
      }
      const body = this.bodies.get(t)!;
      let go = TRACTOR_V * Math.min(dtG, 120);
      while (go > 0) {
        const [ax, ay] = t.pts[t.seg], [bx, by] = t.pts[t.seg + 1];
        const len = Math.hypot(bx - ax, by - ay);
        t.dx = (bx - ax) / len; t.dy = (by - ay) / len;
        const st = Math.min(go, len - t.s, 4);
        if (taped(t.x + t.dx * (st + 6), t.y + t.dy * (st + 6)) && !taped(t.x, t.y)) break;
        // Something in the way just ahead: it waits (off screen, where nobody sees, it goes on regardless).
        if (seen(t.x, t.y) && this.world.any(TRACTOR, { x: t.x + t.dx * st, y: t.y + t.dy * st, a: Math.atan2(t.dy, t.dx) }, MACHINE_STOPS_FOR, body, 2)) break;
        t.s += st; go -= st;
        t.x = ax + t.dx * t.s; t.y = ay + t.dy * t.s;
        this.clear(t);
        if (t.s >= len - 1e-6) {
          t.s = 0; t.seg++;
          if (t.seg >= t.pts.length - 1) {
            t.seg = 0;
            // Round enough times: on to a block no other tractor works, if no one is looking.
            if (--t.laps <= 0 && !seen(t.x, t.y)) {
              const free = this.freeBlocks(Math.floor(gameT / 60) + Math.round(t.ph * 100));
              const open = free.find(([x, y]) => !barred(x, y));
              if (open) { const [nbx, nby] = open; this.place(t, nbx, nby, Math.floor(gameT / 60)); }
              else t.laps = 1;
              break;
            }
          }
        }
      }
      this.world.move(body, t.x, t.y, Math.atan2(t.dy, t.dx));
    }
  }

  /** The blade a pavement wide: the middle and the house side scraped, the snow thrown onto the kerb bank. */
  private clear(t: Tractor) {
    const ox = t.dy, oy = -t.dx; // toward the kerb (it goes clockwise)
    this.snow.scrape(t.x, t.y);
    this.snow.scrape(t.x - ox * T, t.y - oy * T);
    this.snow.heap(t.x + ox * T, t.y + oy * T, 0.05, [GD.WALK]);
  }

  draw(S: Ctx, vx: number, vy: number, sw: number, sh: number) {
    for (const t of this.all) {
      if (t.x < vx - 20 || t.y < vy - 20 || t.x > vx + sw + 20 || t.y > vy + sh + 20) continue;
      S.save();
      S.translate(Math.round(t.x - vx), Math.round(t.y - vy));
      S.rotate(Math.atan2(t.dy, t.dx));
      S.drawImage(tractorSprite(), -12, -8);
      S.restore();
    }
  }

  /** Each one's beacon: an amber light going round. */
  beacons(): { x: number; y: number; ph: number }[] {
    return this.all.map((t) => ({ x: t.x - t.dx * 1, y: t.y - t.dy * 1, ph: t.ph }));
  }
}

let tractorImg: HTMLCanvasElement | null = null;
/** A sidewalk tractor from above, nose to +x: rear wheels, the orange body and cab, a blade a pavement wide in front. */
function tractorSprite(): HTMLCanvasElement {
  if (tractorImg) return tractorImg;
  const [c, g] = canvas(24, 16);
  const r = (col: string, x: number, y: number, w: number, h: number) => rect(g, col, x + 12, y + 8, w, h);
  r('rgba(0,0,0,0.35)', -7, -4, 15, 10);
  // Wheels, big at the back.
  r('#18181c', -8, -6, 5, 2); r('#18181c', -8, 4, 5, 2);
  r('#18181c', 1, -5, 3, 1); r('#18181c', 1, 4, 3, 1);
  // Body and cab.
  r('#7a3e0e', -7, -4, 12, 8);
  r('#e88a1e', -6, -3, 10, 6);
  r('#f4a848', -6, -3, 10, 1);
  r('#1a2230', -3, -3, 4, 6);
  r('#3a4a5a', -3, -3, 4, 1);
  r('#2a2a30', -2, -1, 2, 2);
  // The blade, angled, and its arms.
  r('#3a3c42', 5, -1, 2, 2);
  for (let y = -7; y <= 6; y++) { const x = 7 + Math.floor((y + 7) / 7); r('#b8bcc4', x, y, 2, 1); r('#eceff4', x, y, 1, 1); }
  tractorImg = c;
  return c;
}

// ---- the plows in the traffic ----------------------------------------------------------------------

/**
 * The plows: a fleet of the street's cars turned plow trucks. Each works the streets as a plow driver
 * does: down its lane, and at every crossing on to the next stretch that has the most snow on it —
 * straight on or round the corner; never off the map.
 */
export class Plows {
  private last = new Map<Car, [number, number]>();
  private snow: SnowField | null = null;
  private readonly lanes: Lane[];

  constructor(private traffic: Traffic, n = 16) {
    const lanes = this.lanes = traffic.lanes;
    traffic.chooser = (lane, car, x) => (this.isPlow(car) ? this.choose(lane, car, x) : null);
    // Spread over the lanes: every few lanes, its first car that is no service car.
    for (let i = 0; i < n; i++) {
      const lane = lanes[Math.floor((i * lanes.length) / n)];
      const car = lane?.cars.find((c) => !c.model || !MODELS[c.model].service);
      if (car && !this.isPlow(car)) this.make(car);
    }
  }

  private make(car: Car) {
    car.model = 'plow';
    car.color = MODELS.plow.service!.color;
    car.vmax = Math.min(car.vmax, 45);
    car.v = Math.min(car.v, car.vmax);
  }

  isPlow(car: Car) { return car.model === 'plow'; }

  /** The snow on a lane's stretch from `p0` on, to its next crossing (a mean over its tiles); -1: the map's edge, no way on. */
  private snowAhead(snow: SnowField, L: Lane, p0: number): number {
    const next = L.xs.map((x) => (x.s - p0) * L.dir).filter((d) => d > 5 * T).sort((a, b) => a - b)[0];
    if (next === undefined) return -1;
    let sum = 0;
    for (let d = T; d < next; d += T) {
      const p = p0 + L.dir * d;
      const [x, y] = L.horiz ? [p, L.pos] : [L.pos, p];
      const i = Math.floor(y / T) * MW + Math.floor(x / T);
      if (i >= 0 && i < snow.depth.length) sum += snow.depth[i];
    }
    return sum / Math.max(1, next / T);
  }

  /**
   * Coming up to a crossing: on along the snowiest stretch (a little for going straight on). Right from the
   * kerb lane, left from the inner one; the turn itself is driven like any car's (traffic.ts). Null: straight on.
   */
  private choose(lane: Lane, car: Car, x: Cross): H | null {
    const snow = this.snow;
    if (!snow) return null;
    const h = laneH(lane), road = laneRoad(lane);
    const k = laneOfLat(h, road, lane.pos), many = lanesOf(h, road) > 1;
    const [i, j] = [Math.floor(x.key / 32), x.key % 32];
    const mid = (x.s + x.end) / 2;
    // Two plows do not take the same stretch if another one is open.
    const busy = (L: Lane) => L.cars.some((c) => c !== car && this.isPlow(c));
    const opts: { h: H | null; s: number }[] = [];
    const add = (to: H | null, L: Lane | undefined, p: number, more: number) => {
      const s = L ? this.snowAhead(snow, L, p) : -1;
      if (L && s >= 0) opts.push({ h: to, s: s + more - (busy(L) ? 0.5 : 0) + (Math.random() - 0.5) * 0.02 });
    };
    add(null, lane, mid, 0.08);
    for (const to of [RIGHT[h], LEFT[h]]) {
      const left = to === LEFT[h];
      if (many && left !== (k > 0)) continue;
      const r = isH(to) ? j : i;
      const L = findLane(this.lanes, to, r, left ? lanesOf(to, r) - 1 : 0) as Lane | undefined;
      add(to, L, lane.pos, 0);
    }
    opts.sort((a, b) => b.s - a.s);
    return opts[0]?.h ?? null;
  }

  /** Each plow scrapes its lane to the asphalt and throws the snow onto the kerbside strip. */
  tick(snow: SnowField) {
    this.snow = snow;
    for (const { car, x, y, a } of this.traffic.each()) {
      if (!this.isPlow(car)) continue;
      const ux = Math.cos(a), uy = Math.sin(a);
      const prev = this.last.get(car);
      this.last.set(car, [x, y]);
      let [px, py] = prev ?? [x, y];
      if (Math.hypot(x - px, y - py) > 400) [px, py] = [x, y];
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 6));
      for (let s = 0; s <= n; s++) {
        const cx = px + ((x - px) * s) / n, cy = py + ((y - py) * s) / n;
        for (const o of [-10, -4, 4, 10]) snow.scrape(cx - uy * o, cy + ux * o);
        snow.heap(cx - uy * 22, cy + ux * 22, 0.06, [GD.PARK]);
      }
    }
  }
}

// ---- the New Year lights ---------------------------------------------------------------------------

/** One bulb: world px, height, colour, its place along the string. */
interface Bulb { x: number; y: number; z: number; c: string; i: number }
type Theme = 'multi' | 'warm' | 'icy' | 'candy';
interface Strand { bulbs: Bulb[]; theme: Theme; x0: number; y0: number; x1: number; y1: number; hide: number; size: 1 | 2; wall?: { face: 'N' | 'S'; e: number }; icicles?: { face: 'N' | 'S' | 'W' | 'E'; e: number; a0: number; a1: number; z: number } }
export interface Fir { x: number; y: number; r: number; h: number; seed: number }
export interface Snowman { x: number; y: number; dx: number; dy: number; scarf: string }

const MULTI = ['#ff3a3a', '#3aff6a', '#ffd23a', '#4a8aff', '#ff6ad8'];
const THEME_COLS: Record<Theme, string[]> = { multi: MULTI, warm: ['#ffd890'], icy: ['#bfe4ff', '#ffffff'], candy: ['#ff3a3a', '#fff4e0'] };

/** Bulbs every `step` px from (ax, ay, az) to (bx, by, bz), sagging `sag` px in the middle. */
function line(out: Bulb[], cols: string[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, step: number, sag = 0) {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
  for (let k = 0; k <= n; k++) {
    const f = k / n;
    out.push({ x: ax + (bx - ax) * f, y: ay + (by - ay) * f, z: az + (bz - az) * f - sag * Math.sin(Math.PI * f), c: cols[out.length % cols.length], i: out.length });
  }
}
function strand(bulbs: Bulb[], theme: Theme, hide = -1, size: 1 | 2 = 2): Strand {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of bulbs) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x); y1 = Math.max(y1, b.y); }
  return { bulbs, theme, x0, y0, x1, y1, hide, size };
}

export class Lights {
  readonly strands: Strand[] = [];
  readonly firs: Fir[] = [];
  readonly snowmen: Snowman[] = [];
  /** Stars on the firs' tops (world px and height). */
  private stars: { x: number; y: number; z: number; big: boolean }[] = [];
  /** Where the lights throw colour on the snow at night (world px). */
  private pools: { x: number; y: number; r: number; rgb: string; a: number }[] = [];
  /** A soft glow round a bulb, one per colour. */
  private halo = new Map<string, HTMLCanvasElement>();

  constructor(city: City) {
    const G = city.ground;
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= MW || y >= MH ? GD.OUTER : G[y * MW + x]);
    const themes: Theme[] = ['multi', 'warm', 'icy', 'candy', 'multi'];
    // Every house: its eaves, its path, its fence, a fir and a snowman on the front lawn.
    for (const b of city.buildings) {
      if (b.kind !== 'house') continue;
      const th = themes[hash(b.id, 4) % themes.length];
      const H = heightOf(b.floors.length);
      const x0 = b.x * T + 1, y0 = b.y * T + 1, x1 = (b.x + b.w) * T - 1, y1 = (b.y + b.h) * T - 1;
      const cols = THEME_COLS[th];
      for (const [ax, ay, bx, by, face] of [[x0, y0, x1, y0, 'N'], [x1, y0, x1, y1, 'E'], [x1, y1, x0, y1, 'S'], [x0, y1, x0, y0, 'W']] as [number, number, number, number, 'N' | 'S' | 'W' | 'E'][]) {
        const bulbs: Bulb[] = [];
        line(bulbs, cols, ax, ay, H, bx, by, H, 4);
        const s = strand(bulbs, th, b.id);
        // Icicle lights hang down the wall under the eaves where it faces the camera.
        s.icicles = { face, e: face === 'N' ? y0 - 1 : face === 'S' ? y1 + 1 : face === 'W' ? x0 - 1 : x1 + 1, a0: face === 'N' || face === 'S' ? x0 : y0, a1: face === 'N' || face === 'S' ? x1 : y1, z: H };
        this.strands.push(s);
      }
      this.pools.push({ x: (b.x + b.w / 2) * T, y: (b.y + b.h / 2) * T, r: Math.max(b.w, b.h) * T * 0.75, rgb: th === 'icy' ? '170,200,255' : th === 'warm' ? '255,200,130' : '255,150,150', a: 0.22 });
      // The front path: stakes with a lamp each side, candy-striped, from the door to the pavement.
      const dir = b.front === 'S' ? 1 : -1;
      const path: Bulb[] = [];
      let ty = b.front === 'S' ? b.y + b.h : b.y - 1;
      let n = 0;
      while (at(b.door.x, ty) === GD.DRIVE && n < 6) { ty += dir; n++; }
      if (n > 1) {
        const ya = (b.front === 'S' ? b.y + b.h : b.y) * T, yb = ya + dir * n * T;
        for (const sx of [b.door.x * T - 1, (b.door.x + 1) * T + 1]) line(path, ['#ff4040', '#fff0d0'], sx, ya + dir * 4, 3, sx, yb - dir * 4, 3, 6);
        this.strands.push(strand(path, 'candy', -1, 1));
      }
      // The lawn in front of the house: where a fir and a snowman can stand.
      const ly = b.front === 'S' ? b.y + b.h + 1.5 : b.y - 1.5;
      const free = (cx: number, r: number) => {
        for (let yy = Math.floor(ly - 1); yy <= Math.floor(ly + 1); yy++) for (let xx = Math.floor(cx - 1); xx <= Math.floor(cx + 1); xx++) if (at(xx, yy) !== GD.LAWN) return false;
        return !city.trees.some((t) => Math.hypot(t.x - cx * T, t.y - ly * T) < t.r + r) && !city.parked.some((p) => Math.hypot(p.x - cx * T, p.y - ly * T) < 30);
      };
      const spots = [-5, 5, -7, 7, -9, 9, -3, 3].map((o) => b.door.x + 0.5 + o);
      const fx = spots.find((x) => free(x, 10));
      if (fx !== undefined) {
        const f: Fir = { x: fx * T, y: ly * T, r: 9, h: 30, seed: b.id };
        this.firs.push(f);
        this.strands.push(strand(firBulbs(f, th === 'icy' ? THEME_COLS.icy : MULTI, 3.2, 18), th === 'icy' ? 'icy' : 'multi', -1, 1));
        this.stars.push({ x: f.x, y: f.y, z: f.h + 2, big: false });
      }
      const mx = spots.find((x) => x !== fx && (fx === undefined || Math.abs(x - fx) > 2) && free(x, 6));
      if (mx !== undefined && hash(b.id, 8) % 3) this.snowmen.push({ x: mx * T, y: ly * T, dx: 0, dy: dir, scarf: ['#c02a2a', '#2a6ac0', '#2a9a4a'][b.id % 3] });
    }
    // Picket fences (the houses') with a string along the rail.
    for (const f of city.fences) {
      if (f.kind !== 'picket') continue;
      const bulbs: Bulb[] = [];
      line(bulbs, THEME_COLS.warm, f.x0, f.y0 - 1, 4, f.x1, f.y1 - 1, 4, 5, 1);
      this.strands.push(strand(bulbs, 'warm', -1, 1));
    }
    // The town's buildings dressed for the holiday, on the street side: a string along the parapet, festoons
    // over a shop's glass, and here and there a flat whose tenants framed their window in lights.
    for (const b of city.buildings) {
      if (b.kind === 'house' || b.kind === 'prison') continue;
      const H = heightOf(b.floors.length);
      const face = b.front;
      const e = face === 'S' ? (b.y + b.h) * T + 1 : b.y * T - 1;
      const xa = b.x * T + 2, xb = (b.x + b.w) * T - 2;
      const wall = { face, e };
      const th = (['warm', 'multi', 'icy', 'warm', 'candy'] as Theme[])[hash(b.id, 21) % 5];
      // Along the parapet: scallops, a dip between every pair of hooks.
      if (hash(b.id, 22) % 4) {
        const bulbs: Bulb[] = [];
        for (let x = xa; x < xb - 1; x += 24) line(bulbs, THEME_COLS[th], x, e, H - 1, Math.min(xb, x + 24), e, H - 1, 3, 3);
        const st = strand(bulbs, th, b.id, 1);
        st.wall = wall;
        this.strands.push(st);
      }
      // Over the shop front, under the sign: festoons the width of the building.
      if (b.sign && b.kind !== 'police' && b.kind !== 'court' && b.kind !== 'hospital') {
        const bulbs: Bulb[] = [];
        const ft: Theme = hash(b.id, 23) % 2 ? 'multi' : 'warm';
        for (let x = xa; x < xb - 1; x += 12) line(bulbs, THEME_COLS[ft], x, e, FH0 - 1, Math.min(xb, x + 12), e, FH0 - 1, 3, 3);
        const st = strand(bulbs, ft, b.id, 1);
        st.wall = wall;
        this.strands.push(st);
        this.pools.push({ x: (xa + xb) / 2, y: e + (face === 'S' ? 10 : -10), r: 40, rgb: ft === 'warm' ? '255,210,140' : '255,170,170', a: 0.14 });
      }
      // Windows framed in lights: a few flats (or offices) on each floor above the street.
      const row = face === 'S' ? b.h - 1 : 0;
      for (let f = 1; f < b.floors.length; f++)
        for (let i = 1; i < b.w - 1; i++) {
          if (b.floors[f].t[row * b.w + i] !== FT.WIN || hash(b.id * 31 + f, i, 24) % 5) continue;
          const wt: Theme = (['multi', 'warm', 'icy'] as Theme[])[hash(b.id, f * 7 + i, 25) % 3];
          const x0 = (b.x + i) * T + 1, x1 = (b.x + i + 1) * T - 1;
          const z0 = FH0 + (f - 1) * FH + 1, z1 = z0 + 8;
          const bulbs: Bulb[] = [];
          line(bulbs, THEME_COLS[wt], x0, e, z1, x1, e, z1, 2);
          line(bulbs, THEME_COLS[wt], x1, e, z1 - 2, x1, e, z0, 2);
          line(bulbs, THEME_COLS[wt], x0, e, z1 - 2, x0, e, z0, 2);
          const st = strand(bulbs, wt, b.id, 1);
          st.wall = wall;
          this.strands.push(st);
        }
    }
    // Fairy lights in the trees along the kerbs and the avenue's median; a few in the park.
    city.trees.forEach((t, i) => {
      const tx = Math.floor(t.x / T), ty = Math.floor(t.y / T);
      const kerb = [[0, -2], [0, 2], [-2, 0], [2, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => { const v = at(tx + dx, ty + dy); return v === GD.ROAD || v === GD.PARK; });
      const park = at(tx, ty) === GD.GRASS && hash(i, 6) % 3 === 0;
      if (!kerb && !park) return;
      const bulbs: Bulb[] = [];
      const top = TREE_TRUNK + t.r * 1.2;
      for (let k = 0; k < 14; k++) {
        const q = hash(i, k, 7);
        const a = (q % 628) / 100, d = (((q >>> 10) % 100) / 100) * t.r * 0.8;
        bulbs.push({ x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d, z: TREE_TRUNK + 3 + ((q >>> 18) % 100) / 100 * (top - TREE_TRUNK - 3), c: park ? MULTI[k % MULTI.length] : '#ffe0a0', i: k });
      }
      this.strands.push(strand(bulbs, park ? 'multi' : 'warm', -1, 1));
      this.pools.push({ x: t.x, y: t.y, r: t.r + 10, rgb: '255,215,150', a: 0.07 });
    });
    // The town's tree in the middle of the park, strings running down from its star to the plaza.
    const pr = (() => { for (let by = 0; by < NY; by++) for (let bx = 0; bx < NX; bx++) { const r = blockRect(bx, by); if (at(r.x + 1, r.y + 1) === GD.GRASS && at(r.x + (r.w >> 1) - 1, r.y + (r.h >> 1) - 1) === GD.YARD) return r; } return null; })();
    if (pr) {
      const cx = (pr.x + Math.floor(pr.w / 2)) * T, cy = (pr.y + Math.floor(pr.h / 2)) * T;
      const f: Fir = { x: cx, y: cy, r: 22, h: 66, seed: 77 };
      this.firs.push(f);
      this.strands.push(strand(firBulbs(f, MULTI, 6, 90), 'multi', -1, 2));
      this.stars.push({ x: cx, y: cy, z: f.h + 3, big: true });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.39;
        const bulbs: Bulb[] = [];
        line(bulbs, k % 2 ? THEME_COLS.warm : MULTI, cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, f.h - 2, cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, 4, 5, 3);
        this.strands.push(strand(bulbs, k % 2 ? 'warm' : 'multi', -1, 1));
      }
      this.pools.push({ x: cx, y: cy, r: 120, rgb: '255,200,140', a: 0.5 });
    }
  }

  private haloOf(col: string): HTMLCanvasElement {
    let c = this.halo.get(col);
    if (c) return c;
    const [cv, g] = canvas(11, 11);
    const n = parseInt(col.slice(1), 16);
    const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
    const gr = g.createRadialGradient(5.5, 5.5, 0, 5.5, 5.5, 5.5);
    gr.addColorStop(0, `rgba(${rgb},0.9)`);
    gr.addColorStop(0.4, `rgba(${rgb},0.35)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 11, 11);
    this.halo.set(col, cv);
    return cv;
  }

  /** Colour on the snow round the lights at night, into the light map (world px; the map is set up for it). */
  light(L: Ctx, glow: Glow, dark: number, inView: (x: number, y: number, w: number, h: number) => boolean) {
    if (dark < 0.2) return;
    for (const p of this.pools) if (inView(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)) glow(L, p.x, p.y, p.r, p.rgb, p.a * dark);
  }

  /**
   * The bulbs over everything (after the night shading): lit from dusk, a dull bead of colour by day.
   * `v`: the relief view (null flat); `hidden`: a building whose roof is not drawn (he is inside it).
   */
  draw(S: Ctx, v: View | null, vx: number, vy: number, sw: number, sh: number, t: number, dark: number, hidden: (b: number) => boolean) {
    const P = (x: number, y: number, z: number): [number, number] => (v ? lift(v, x, y, z) : [x - vx, y - vy]);
    const lit = dark > 0.2;
    const M = 70;
    for (const s of this.strands) {
      if (s.x1 < vx - M || s.y1 < vy - M || s.x0 > vx + sw + M || s.y0 > vy + sh + M) continue;
      if (s.hide >= 0 && hidden(s.hide)) continue;
      // Hung on a wall: seen only while that wall faces the camera (and the flat map has no walls).
      if (s.wall && (!v || (s.wall.face === 'S' ? v.vy + v.cy < s.wall.e : v.vy + v.cy > s.wall.e))) continue;
      // Icicles first, under the eave bulbs: on a wall the camera sees (relief only).
      if (lit && v && s.icicles) this.icicles(S, v, s, t);
      for (const b of s.bulbs) {
        const [x, y] = P(b.x, b.y, b.z);
        if (x < -6 || y < -6 || x > sw + 6 || y > sh + 6) continue;
        let k = 1;
        if (s.theme === 'multi') k = (b.i + Math.floor(t * 2.5)) % 5 === 0 ? 0.25 : 1;
        else if (s.theme === 'warm') k = 0.7 + 0.3 * Math.sin(t * 2.2 + b.i * 1.9);
        else if (s.theme === 'icy') k = Math.sin(t * 4 + b.i * 2.7) > 0.85 ? 1 : 0.65;
        else k = Math.floor(t * 1.5 + b.i * 0.5) % 2 ? 1 : 0.55;
        const X = Math.round(x), Y = Math.round(y);
        if (!lit) { S.fillStyle = shade(b.c, -0.45); S.fillRect(X, Y, 1, 1); continue; }
        S.globalCompositeOperation = 'lighter';
        S.globalAlpha = Math.min(1, k * dark * (s.size === 2 ? 0.85 : 0.45));
        S.drawImage(this.haloOf(b.c), X - 5, Y - 5);
        S.globalAlpha = 1;
        S.globalCompositeOperation = 'source-over';
        S.fillStyle = k < 0.5 ? shade(b.c, -0.3) : b.c;
        S.fillRect(X, Y, s.size, s.size);
        if (k > 0.9 && s.size === 2) { S.fillStyle = '#ffffff'; S.fillRect(X, Y, 1, 1); }
      }
    }
    for (const st of this.stars) {
      if (st.x < vx - M || st.y < vy - M || st.x > vx + sw + M || st.y > vy + sh + M) continue;
      const [x, y] = P(st.x, st.y, st.z);
      const X = Math.round(x), Y = Math.round(y);
      const r = st.big ? 3 : 1;
      if (lit) {
        S.globalCompositeOperation = 'lighter';
        S.globalAlpha = dark * (0.8 + 0.2 * Math.sin(t * 3));
        const h = this.haloOf('#ffd860');
        S.drawImage(h, X - 5 * (st.big ? 3 : 1.5), Y - 5 * (st.big ? 3 : 1.5), 11 * (st.big ? 3 : 1.5), 11 * (st.big ? 3 : 1.5));
        S.globalAlpha = 1;
        S.globalCompositeOperation = 'source-over';
      }
      S.fillStyle = lit ? '#ffe070' : '#b89a40';
      S.fillRect(X - r, Y, 2 * r + 1, 1);
      S.fillRect(X, Y - r, 1, 2 * r + 1);
      if (st.big) { S.fillRect(X - 1, Y - 1, 3, 3); S.fillStyle = lit ? '#fff8d0' : '#d8c070'; S.fillRect(X, Y, 1, 1); S.fillStyle = lit ? '#ffe070' : '#b89a40'; S.fillRect(X - 2, Y - 2, 1, 1); S.fillRect(X + 2, Y - 2, 1, 1); S.fillRect(X - 2, Y + 2, 1, 1); S.fillRect(X + 2, Y + 2, 1, 1); }
    }
  }

  /** Icicle lights down the top of a house's wall that faces the camera: short strands of cold white. */
  private icicles(S: Ctx, v: View, s: Strand, t: number) {
    const ic = s.icicles!;
    const wx = v.vx + v.cx, wy = v.vy + v.cy;
    const facing = ic.face === 'N' ? wy < ic.e : ic.face === 'S' ? wy > ic.e : ic.face === 'W' ? wx < ic.e : wx > ic.e;
    if (!facing) return;
    for (let a = ic.a0 + 2, n = 0; a < ic.a1 - 1; a += 3, n++) {
      const len = 2 + ((n * 7) % 3);
      const k = Math.sin(t * 3 + n * 1.3) > 0.6 ? 1 : 0.7;
      for (let z = 1; z <= len; z++) {
        const [x, y] = ic.face === 'N' || ic.face === 'S' ? lift(v, a, ic.e, ic.z - z) : lift(v, ic.e, a, ic.z - z);
        S.fillStyle = z === len ? (k > 0.9 ? '#ffffff' : '#d8ecff') : 'rgba(200,225,255,0.75)';
        S.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
  }
}

/** Bulbs wound round a fir from its foot to its top, `turns` times. */
function firBulbs(f: Fir, cols: string[], turns: number, n: number): Bulb[] {
  const out: Bulb[] = [];
  for (let k = 0; k < n; k++) {
    const q = k / n;
    const a = q * Math.PI * 2 * turns + f.seed;
    const z = 4 + q * (f.h - 6);
    const rr = f.r * (1 - q * 0.88) * 0.95;
    out.push({ x: f.x + Math.cos(a) * rr, y: f.y + Math.sin(a) * rr, z, c: cols[k % cols.length], i: k });
  }
  return out;
}

/** A fir from above: tiers of boughs narrowing as they rise, snow along each tier's moonlit rim. */
export function drawFir(S: Ctx, v: View, f: Fir) {
  // Its shadow on the snow.
  const [gx, gy] = lift(v, f.x, f.y, 0);
  disc(S, 'rgba(20,26,60,0.28)', Math.round(gx + f.r * 0.35), Math.round(gy + f.r * 0.35), f.r);
  for (let z = 0; z <= 4; z++) { const [x, y] = lift(v, f.x, f.y, z); S.fillStyle = '#3a2a1e'; S.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); }
  const tiers = Math.max(4, Math.round(f.h / 5));
  for (let i = 0; i < tiers; i++) {
    const q = i / (tiers - 1);
    const z = 4 + q * (f.h - 6);
    const sc = 1 + z * v.k;
    const r = Math.max(1, Math.round(f.r * (1 - q * 0.88) * sc));
    const [px, py] = lift(v, f.x, f.y, z);
    const X = Math.round(px), Y = Math.round(py);
    disc(S, '#0c1e14', X, Y, r);
    disc(S, i % 2 ? '#1a3c26' : '#16341f', X - (r > 3 ? 1 : 0), Y - (r > 3 ? 1 : 0), Math.max(1, r - 1));
    if (r < 2) continue;
    // Snow lies on the tier's edge facing the moon (north-west), a clump here and there round the rest.
    for (let a = 3.3; a <= 4.6; a += 0.9 / r) rect(S, SNOW, X + Math.cos(a) * (r - 1), Y + Math.sin(a) * (r - 1), 1, 1);
    for (let k = 0; k < 3; k++) {
      const h = hash(f.seed, i, k);
      const a = (h % 628) / 100;
      rect(S, k ? SNOW_LO : SNOW_HI, X + Math.cos(a) * (r - 1.5), Y + Math.sin(a) * (r - 1.5), 1, 1);
    }
  }
}

/** A snowman from above: three balls stacked (the lean of the view parts them), coal eyes, a carrot, a scarf, a hat. */
export function drawSnowman(S: Ctx, v: View, m: Snowman) {
  const [gx, gy] = lift(v, m.x, m.y, 0);
  disc(S, 'rgba(20,26,60,0.3)', Math.round(gx + 3), Math.round(gy + 3), 7);
  const balls: [number, number][] = [[4, 7], [12, 5], [19, 4]];
  balls.forEach(([z, r0], i) => {
    const [x, y] = lift(v, m.x, m.y, z);
    const r = Math.round(r0 * (1 + z * v.k));
    const X = Math.round(x), Y = Math.round(y);
    // A grey rim so it stands off the snow it is made of.
    disc(S, '#7a809a', X, Y, r + 1);
    disc(S, SNOW_SH, X, Y, r);
    disc(S, SNOW, X - 1, Y - 1, Math.max(1, r - 1));
    rect(S, SNOW_HI, X - r + 1, Y - 1, 2, 1);
    if (i === 1) {
      // The scarf round its neck, an end hanging; coal buttons down the front.
      rect(S, m.scarf, X - r + 1, Y - r + 1, 2 * r - 1, 2);
      rect(S, m.scarf, X + r - 2, Y - r + 2, 2, 3);
      rect(S, '#1a1a20', X + m.dx * 3, Y + m.dy * 3, 1, 1);
      rect(S, '#1a1a20', X + m.dx * 1, Y + m.dy * 1, 1, 1);
    }
    if (i === 2) {
      // Coal eyes and the carrot nose, looking at the street.
      rect(S, '#141418', X + m.dx * 2 - m.dy, Y + m.dy * 2 - m.dx, 1, 1);
      rect(S, '#141418', X + m.dx * 2 + m.dy, Y + m.dy * 2 + m.dx, 1, 1);
      rect(S, '#f07a20', X + m.dx * 3 - (m.dx ? 0 : 1), Y + m.dy * 3 - (m.dy ? 0 : 1), m.dx ? 3 : 2, m.dy ? 3 : 2);
    }
  });
  // A bucket for a hat, pushed back off its face.
  const [hx, hy] = lift(v, m.x - m.dx, m.y - m.dy, 21);
  disc(S, '#2a2a34', Math.round(hx), Math.round(hy), 3);
  disc(S, '#141418', Math.round(hx), Math.round(hy), 2);
  rect(S, SNOW_HI, Math.round(hx) - 1, Math.round(hy) - 2, 2, 1);
}

// ---- the snowfall ----------------------------------------------------------------------------------

interface Flake { x: number; y: number; z: number; ph: number }

/**
 * The flakes live in a field of a fixed size, laid side by side over the view, however large it is.
 * Never wrap them by the view itself: a small view gathers them all, and when it grows (zoom, a larger
 * window) they stay in a clump.
 */
const FIELD_W = 1300, FIELD_H = 800;
/** Flakes per scene px at the heaviest: as thick at any zoom. */
const FLAKE_DENSITY = 0.0024;

export class Snowfall {
  private flakes: Flake[] = Array.from({ length: Math.round(FIELD_W * FIELD_H * FLAKE_DENSITY) }, (_, i) => ({
    x: ((i * 0.7548777) % 1) * FIELD_W, y: ((i * 0.5698403) % 1) * FIELD_H, z: 0.35 + ((i * 0.6180340) % 1) * 0.9, ph: (i * 2.39) % 6.28,
  }));
  private lvx = NaN;
  private lvy = NaN;
  private t = 0;

  /** Flakes over the scene (scene px). They keep to the world as the view slides, the near ones more. */
  draw(S: Ctx, dt: number, vx: number, vy: number, sw: number, sh: number, amount: number, dark: number, skip: (wx: number, wy: number) => boolean) {
    this.t += dt;
    const mx = Number.isNaN(this.lvx) ? 0 : vx - this.lvx, my = Number.isNaN(this.lvy) ? 0 : vy - this.lvy;
    this.lvx = vx; this.lvy = vy;
    const jump = Math.abs(mx) > 200 || Math.abs(my) > 200;
    const n = Math.round(this.flakes.length * Math.min(1, amount));
    // A gust now and then pushes the flakes sideways.
    const wind = 6 + 10 * Math.sin(this.t * 0.23) + 6 * Math.sin(this.t * 0.61);
    const col = dark > 0.5 ? '205,214,240' : '240,244,250';
    for (let i = 0; i < n; i++) {
      const f = this.flakes[i];
      f.y += (10 + 22 * f.z) * dt - (jump ? 0 : my * f.z);
      f.x += (wind * f.z + Math.sin(this.t * (0.8 + f.z) + f.ph) * 9 * f.z) * dt - (jump ? 0 : mx * f.z);
      f.y = ((f.y % FIELD_H) + FIELD_H) % FIELD_H;
      f.x = ((f.x % FIELD_W) + FIELD_W) % FIELD_W;
      const size = f.z > 1.15 ? 2 : 1;
      for (let sy = Math.round(f.y); sy < sh; sy += FIELD_H) {
        for (let sx = Math.round(f.x); sx < sw; sx += FIELD_W) {
          if (skip(sx + vx, sy + vy)) continue;
          S.fillStyle = `rgba(${col},${Math.min(0.95, 0.4 + f.z * 0.45)})`;
          S.fillRect(sx, sy, size, size);
        }
      }
    }
  }
}

/** The plow's beacon and a tractor's: an amber lamp going round, its flash. */
export function beaconOn(t: number, ph: number) { return Math.sin((t + ph) * 7) > 0.35; }
