/**
 * Doors of the city lab: every door tile of every floor gets a live state (open, shut, locked, broken),
 * and its leaf is drawn live over the floor plan (paint.ts paints the doorway itself: floor, jambs, sill).
 * Shared by the district (main.ts) and the doors lab (lab/doors.html).
 */
import { FT, T, type Building, type City } from './gen';

/**
 * front — the street door; unit — into a flat/office/business; room — between rooms of one home.
 * lock: 0 none, 1 simple, 2 good. hours — a business front door, locked outside opening hours until
 * someone forces or keys it (then `locked` rules).
 */
export interface Door {
  id: string; b: number; f: number; x: number; y: number; gx: number; gy: number;
  horiz: boolean; swing: 1 | -1; kind: 'front' | 'unit' | 'room'; unit: number;
  lock: 0 | 1 | 2; locked: boolean; hours: boolean; open: boolean; broken: boolean;
  /** A public door (shop, bar, café): swings open for whoever walks up, shuts behind them. */
  auto: boolean;
  /** Where the leaf is on its swing, 0 shut … 1 open; follows `open` (stepDoorSwing). */
  ang: number;
}

export const dkey = (b: number, f: number, x: number, y: number) => `${b}:${f}:${x}:${y}`;

/**
 * Which way a doorway runs and which way its leaf swings, from the plan alone (paint.ts needs it for the
 * floor, makeDoors for the leaf). horiz: in a wall that runs left-right (one walks through it up/down).
 * swing 1: the leaf opens down (horiz) / right; -1: up / left. As in life: a street door opens into the
 * house, a flat's door into the flat, a room's door into the room, away from the corridor.
 */
export function doorGeom(b: Building, f: number, x: number, y: number): { horiz: boolean; swing: 1 | -1; outer: boolean } {
  const fl = b.floors[f];
  const t = (xx: number, yy: number) => (xx < 0 || yy < 0 || xx >= b.w || yy >= b.h ? FT.VOID : fl.t[yy * b.w + xx]);
  const wallish = (v: number) => v === FT.WALL || v === FT.WIN;
  const horiz = wallish(t(x - 1, y)) || wallish(t(x + 1, y));
  const outer = x === 0 || y === 0 || x === b.w - 1 || y === b.h - 1;
  const roomAt = (xx: number, yy: number) => { const ri = xx < 0 || yy < 0 || xx >= b.w || yy >= b.h ? -1 : fl.room[yy * b.w + xx]; return ri >= 0 ? fl.rooms[ri] : null; };
  const [ra, rb] = horiz ? [roomAt(x, y - 1), roomAt(x, y + 1)] : [roomAt(x - 1, y), roomAt(x + 1, y)];
  const ua = ra?.unit ?? -1;
  const ub = rb?.unit ?? -1;
  let swing: 1 | -1;
  if (outer) swing = horiz ? (y === 0 ? 1 : -1) : x === 0 ? 1 : -1;
  else if (ua !== ub) swing = ua >= 0 && ub < 0 ? -1 : 1;
  else if (ra?.type === 'hall' && rb && rb.type !== 'hall') swing = 1;
  else if (rb?.type === 'hall' && ra && ra.type !== 'hall') swing = -1;
  else swing = rb ? 1 : -1;
  return { horiz, swing, outer };
}

export function makeDoors(city: City, seed: number): { doors: Map<string, Door>; doorsOf: Map<string, Door[]> } {
  const doors = new Map<string, Door>();
  const doorsOf = new Map<string, Door[]>();
  const dhash = (a: number, b: number, c: number) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791) ^ seed; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) % 1000; };
  for (const b of city.buildings)
    b.floors.forEach((fl, f) => {
      const list: Door[] = [];
      for (let y = 0; y < b.h; y++)
        for (let x = 0; x < b.w; x++) {
          if (fl.t[y * b.w + x] !== FT.DOOR) continue;
          const { horiz, swing, outer } = doorGeom(b, f, x, y);
          const roomAt = (xx: number, yy: number) => { const ri = xx < 0 || yy < 0 || xx >= b.w || yy >= b.h ? -1 : fl.room[yy * b.w + xx]; return ri >= 0 ? fl.rooms[ri] : null; };
          const [ra, rb] = horiz ? [roomAt(x, y - 1), roomAt(x, y + 1)] : [roomAt(x - 1, y), roomAt(x + 1, y)];
          const ua = ra?.unit ?? -1;
          const ub = rb?.unit ?? -1;
          const h = dhash(b.id, f * 100 + x, y);
          let kind: Door['kind'] = 'room';
          let unit = ua;
          if (outer) { kind = 'front'; unit = -1; }
          else if (ua !== ub) { kind = 'unit'; unit = ua >= 0 && ub < 0 ? ua : ub; }
          const biz = !!b.open;
          const shopUnit = b.kind === 'mall' && kind === 'unit' && (ua < 0 || ub < 0) && city.units[unit]?.kind === 'biz';
          // Locks are where they are in life: the street door, a flat's or an office's own door, a shop
          // front in the mall after hours. Toilets, storerooms, the way to the stairs — no lock.
          const own = kind === 'unit' && (city.units[unit]?.kind === 'flat' || city.units[unit]?.kind === 'office');
          const inner = kind === 'room' || (kind === 'unit' && !own && !shopUnit);
          const d: Door = {
            id: dkey(b.id, f, x, y), b: b.id, f, x, y, gx: b.x + x, gy: b.y + y, horiz, swing, kind, unit,
            lock: inner ? 0 : kind === 'front' ? (biz ? 1 : 2) : shopUnit ? 1 : h % 3 === 0 ? 2 : 1,
            locked: own ? h % 7 !== 0 : kind === 'front' && !biz,
            hours: (kind === 'front' && biz) || shopUnit,
            auto: (kind === 'front' && biz) || shopUnit,
            open: inner ? h % 10 < 7 : false,
            broken: false,
            ang: 0,
          };
          d.ang = d.open ? 1 : 0;
          doors.set(d.id, d);
          list.push(d);
        }
      doorsOf.set(`${b.id}:${f}`, list);
    });
  return { doors, doorsOf };
}

// ---- saves ----

const bitsOf = (d: Door, open = d.open) => (open ? 1 : 0) | (d.locked ? 2 : 0) | (d.hours ? 4 : 0) | (d.broken ? 8 : 0);
/** How every door stands, by its number (the order they are made in). */
export const doorBits = (doors: Map<string, Door>) => Uint8Array.from([...doors.values()], (d) => bitsOf(d));
/** The doors that stand otherwise than at the `start`: [number, state, …]. `passing`: open only for someone walking through. */
export function saveDoors(doors: Map<string, Door>, start: Uint8Array, passing: Set<Door>): number[] {
  const out: number[] = [];
  let i = 0;
  for (const d of doors.values()) {
    // A public door is open while someone is by it, and shuts by itself.
    const v = bitsOf(d, d.auto && !d.broken ? !!(start[i] & 1) : d.open && !passing.has(d));
    if (v !== start[i]) out.push(i, v);
    i++;
  }
  return out;
}
export function loadDoors(doors: Map<string, Door>, saved: number[]) {
  const all = [...doors.values()];
  for (let i = 0; i < saved.length; i += 2) {
    const d = all[saved[i]], v = saved[i + 1];
    d.open = !!(v & 1); d.locked = !!(v & 2); d.hours = !!(v & 4); d.broken = !!(v & 8);
    d.ang = d.open ? 1 : 0;
  }
}

const LEAF = { front: '#6d3c1b', unit: '#7a4620', room: '#8a5a2e' };
const BROKEN = '#4a2c16';
const KNOB = '#c9a24a';
const SWEEP = 'rgba(201,162,74,0.2)';
const lighten = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.round(Math.max(0, Math.min(255, ((n >> s) & 255) + 255 * k))).toString(16).padStart(2, '0');
  return `#${c(16)}${c(8)}${c(0)}`;
};

/** How long a leaf is: the opening between the jambs (paint.ts JAMB) and a pixel into each. */
const LEAF_L = T - 2;
/** The jambs' depth along the wall, as paint.ts draws them. */
export const JAMB = 2;

/**
 * Pixels of one door in its canonical frame — a wall running across, the leaf opening down into the room
 * below, hinged on the left jamb — mapped onto the real door: u along the wall, v through it (0 the side
 * it opens from, T the face it opens to). Integer in, integer out, so the pixels stay crisp.
 */
function frame(S: CanvasRenderingContext2D, d: Door, px: number, py: number) {
  const at = (u: number, v: number): [number, number] => {
    const vv = d.swing > 0 ? v : T - v;
    return d.horiz ? [px + u, py + vv] : [px + vv, py + u];
  };
  return {
    rect(c: string, u: number, v: number, w: number, h: number) {
      const [x0, y0] = at(u, v);
      const [x1, y1] = at(u + w, v + h);
      S.fillStyle = c;
      S.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    },
    dot(c: string, u: number, v: number) { this.rect(c, Math.floor(u), Math.floor(v), 1, 1); },
  };
}

/**
 * The leaf of one door, its tile's top left corner at (px, py) on S. Shut, it stands at the face of the
 * wall it opens to (so from the other side one sees the doorway's depth, from this side a door flush
 * with the wall); open, it stands square to the wall at its hinge, inside the room, with the way it
 * swept dotted on the floor as on a plan — the doorway itself is left clear. Broken: hanging off its
 * hinge askew, splinters on the floor.
 */
/** A leaf takes this long to swing all the way, seconds. */
const SWING_S = 0.2;

/** Moves the leaf along its swing toward where `open` says it should be. */
export function stepDoorSwing(d: Door, dt: number): void {
  const to = d.open ? 1 : 0;
  if (d.ang === to) return;
  const k = dt / SWING_S;
  d.ang = d.ang < to ? Math.min(to, d.ang + k) : Math.max(to, d.ang - k);
}

export function drawDoorLeaf(S: CanvasRenderingContext2D, d: Door, px: number, py: number): void {
  const F = frame(S, d, px, py);
  const col = d.broken ? BROKEN : LEAF[d.kind];
  const lit = lighten(col, 0.16);
  const dark = lighten(col, -0.14);
  const u0 = JAMB - 1;
  // A broken door hangs open whatever its state says; a whole one is where its swing has got to,
  // eased so it starts quick and settles against the stop.
  const ang = d.broken ? 1 : d.ang ?? (d.open ? 1 : 0);
  const e = 1 - (1 - ang) * (1 - ang);
  if (ang < 1) {
    // Shut, no light comes through: the depth of the doorway lies in shadow, darkest by the leaf; it
    // lifts as the leaf swings away.
    S.globalAlpha = 1 - e;
    F.rect('rgba(6,5,14,0.28)', JAMB, 0, T - 2 * JAMB, T - 3);
    F.rect('rgba(6,5,14,0.22)', JAMB, T - 6, T - 2 * JAMB, 3);
    S.globalAlpha = 1;
  }
  if (ang <= 0) {
    // Three pixels thick at the face: the lit side toward the doorway, the dark one toward the room,
    // the knob on both sides near its free end.
    F.rect(col, u0, T - 3, LEAF_L, 3);
    F.rect(lit, u0, T - 3, LEAF_L, 1);
    F.rect(dark, u0, T - 1, LEAF_L, 1);
    F.dot(KNOB, u0 + LEAF_L - 2, T - 3);
    F.dot(KNOB, u0 + LEAF_L - 2, T - 1);
    return;
  }
  // The hinge: the corner of the left jamb at the face. The leaf turns about it into the room.
  const hu = u0;
  const hv = T;
  if (!d.broken && ang >= 1) {
    // The way the free end swept, one faint pixel line on the floor as on a plan.
    for (const [u, v] of arcPixels(LEAF_L - 1)) F.dot(SWEEP, hu + 1 + u, hv + v);
    F.rect(col, hu, hv, 3, LEAF_L);
    F.rect(lit, hu + 2, hv, 1, LEAF_L);
    F.rect(dark, hu, hv, 1, LEAF_L);
    F.dot(KNOB, hu + 1, hv + LEAF_L - 2);
    return;
  }
  // On its way (or broken: torn half off, hanging at a slant, split along its edge, chips on the floor).
  // Turned by θ about the hinge: along the leaf (cos, sin), its thickness (sin, −cos) — at θ = 0 that is
  // the shut leaf, at θ = 90° the open one.
  const th = d.broken ? 1.07 : e * (Math.PI / 2);
  const cos = Math.cos(th), sin = Math.sin(th);
  // Pixel centres: the hinge corner + t along + k across; the far side (k near 3) is the lit one, as when shut.
  for (let i = 0; i <= (LEAF_L - 1) * 3; i++) {
    const t = i / 3 + 0.5;
    // Half-pixel steps across too, so a slanted leaf has no holes.
    for (let j = 0; j < 6; j++) {
      const k = (j + 0.5) / 2;
      const c = d.broken ? (j >= 4 && i % 7 < 3 ? lighten(col, 0.28) : col) : j >= 4 ? lit : j <= 1 ? dark : col;
      F.dot(c, hu + cos * t + sin * k, hv + sin * t - cos * k);
    }
  }
  if (!d.broken) { F.dot(KNOB, hu + cos * (LEAF_L - 1.5) + sin * 1.5, hv + sin * (LEAF_L - 1.5) - cos * 1.5); return; }
  for (const [u, v] of [[T - 3, T - 1], [T - 2, T + 2], [5, T + 5], [9, T + 3], [T - 2, T - 4], [3, T + 8]] as const) F.dot('#b08a5a', u, v);
}

/** The pixels of a quarter circle of radius r (from along the wall to square to it), each once. */
const arcCache = new Map<number, [number, number][]>();
function arcPixels(r: number): [number, number][] {
  let hit = arcCache.get(r);
  if (hit) return hit;
  const seen = new Set<string>();
  hit = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * (Math.PI / 2);
    const u = Math.round(Math.cos(a) * r);
    const v = Math.round(Math.sin(a) * r);
    if (v < 1 || u < 1 || seen.has(`${u},${v}`)) continue;
    seen.add(`${u},${v}`);
    hit.push([u, v]);
  }
  arcCache.set(r, hit);
  return hit;
}

/** Every leaf on one floor of a building, the building's corner at (ox, oy) on S. */
export function drawFloorDoors(S: CanvasRenderingContext2D, list: readonly Door[], b: Building, ox: number, oy: number): void {
  for (const d of list) drawDoorLeaf(S, d, ox + (d.gx - b.x) * T, oy + (d.gy - b.y) * T);
}
