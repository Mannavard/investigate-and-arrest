/**
 * Lab (dev only): static images of the generated district — ground, roofs, interiors per floor,
 * tree canopies — and the small moving sprites (people, dogs, cars). Everything drawn in code.
 */
import { paintFurniture } from '../../src/render/furniture';
import { FT, GD, MH, MW, O, ROAD, T, inHRoad, inVRoad, roadX, roadY, NX, NY, type Building, type City, type RoomType } from './gen';

type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

const hash = (x: number, y: number, s = 0) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0);

export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

const rect = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

/** Filled pixel disc (no anti-aliasing). */
export function disc(g: Ctx, c: string, cx: number, cy: number, r: number) {
  g.fillStyle = c;
  const X = Math.round(cx);
  const Y = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6));
    g.fillRect(X - half, Y + dy, half * 2 + 1, 1);
  }
}

// ---- ground ---------------------------------------------------------------------------------------

const ASPHALT = '#26272e';
const PAVE = '#45454d';

export function paintGround(city: City): HTMLCanvasElement {
  const [c, g] = canvas(MW * T, MH * T);
  const G = city.ground;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= MW || y >= MH ? GD.OUTER : G[y * MW + x]);
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const v = G[y * MW + x];
      const px = x * T;
      const py = y * T;
      const h = hash(x, y);
      if (v === GD.ROAD || v === GD.INTER || v === GD.PARK || v === GD.CROSS) {
        rect(g, v === GD.PARK ? '#2a2b32' : ASPHALT, px, py, T, T);
        rect(g, '#2e2f37', px + (h % 11), py + ((h >>> 4) % 11), 1, 1);
        rect(g, '#1f2026', px + ((h >>> 8) % 11), py + ((h >>> 12) % 11), 1, 1);
        rect(g, '#2c2d34', px + ((h >>> 16) % 10), py + ((h >>> 20) % 10), 2, 1);
        if (v === GD.CROSS) {
          const acrossV = inVRoad(x);
          for (const o of [1, 7]) {
            if (acrossV) rect(g, '#86868c', px + o, py + 1, 3, T - 2);
            else rect(g, '#86868c', px + 1, py + o, T - 2, 3);
          }
          rect(g, ASPHALT, px + (h % 9), py + ((h >>> 3) % 9), 2, 1);
        }
      } else if (v === GD.WALK) {
        rect(g, PAVE, px, py, T, T);
        rect(g, '#3b3b43', px + T - 1, py, 1, T);
        rect(g, '#3b3b43', px, py + T - 1, T, 1);
        if (h % 7 === 0) { rect(g, '#393941', px + 3, py + 5, 4, 1); rect(g, '#393941', px + 6, py + 6, 3, 1); }
        rect(g, '#4b4b53', px + (h % 10), py + ((h >>> 5) % 10), 1, 1);
        const road = (n: number) => n === GD.ROAD || n === GD.PARK || n === GD.CROSS || n === GD.INTER;
        if (road(at(x, y - 1))) rect(g, '#64646c', px, py, T, 2);
        if (road(at(x, y + 1))) rect(g, '#64646c', px, py + T - 2, T, 2);
        if (road(at(x - 1, y))) rect(g, '#64646c', px, py, 2, T);
        if (road(at(x + 1, y))) rect(g, '#64646c', px + T - 2, py, 2, T);
      } else if (v === GD.YARD) {
        rect(g, '#302e2b', px, py, T, T);
        for (let k = 0; k < 4; k++) rect(g, k % 2 ? '#3a3733' : '#272523', px + ((h >>> (k * 4)) % 12), py + ((h >>> (k * 4 + 2)) % 12), 1, 1);
      } else if (v === GD.GRASS) {
        rect(g, '#1c3022', px, py, T, T);
        for (let k = 0; k < 5; k++) rect(g, k % 2 ? '#24402b' : '#16281b', px + ((h >>> (k * 3)) % 12), py + ((h >>> (k * 3 + 1)) % 11), 1, 2);
      } else if (v === GD.LOT) {
        rect(g, '#2a2b31', px, py, T, T);
        rect(g, '#30313a', px + (h % 11), py + ((h >>> 4) % 11), 1, 1);
      } else {
        rect(g, '#16161c', px, py, T, T);
      }
    }
  // Lane lines: a worn dashed centre line, thin edge lines by the parking.
  for (let i = 0; i <= NX; i++) {
    const x0 = roadX(i);
    for (let y = 0; y < MH; y++) {
      if (inHRoad(y) || at(x0 + 4, y) === GD.CROSS) continue;
      if (y % 2 === 0) rect(g, '#7a6a34', (x0 + 4) * T - 1, y * T + 2, 2, 7);
      rect(g, '#34353d', (x0 + 2) * T, y * T, 1, T);
      rect(g, '#34353d', (x0 + 6) * T - 1, y * T, 1, T);
    }
  }
  for (let j = 0; j <= NY; j++) {
    const y0 = roadY(j);
    for (let x = 0; x < MW; x++) {
      if (inVRoad(x) || at(x, y0 + 4) === GD.CROSS) continue;
      if (x % 2 === 0) rect(g, '#7a6a34', x * T + 2, (y0 + 4) * T - 1, 7, 2);
      rect(g, '#34353d', x * T, (y0 + 2) * T, T, 1);
      rect(g, '#34353d', x * T, (y0 + 6) * T - 1, T, 1);
    }
  }
  // Parking lots: stall lines.
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++)
      if (G[y * MW + x] === GD.LOT && x % 3 === 0) rect(g, '#5a5a60', x * T, y * T, 1, T);

  // Shadows of the buildings (moonlight from the north-west): taller, longer.
  g.fillStyle = 'rgba(0,0,0,0.38)';
  const shadow = (x: number, y: number, w: number, h: number, d: number) => {
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + d, y + d); g.lineTo(x + w + d, y + h + d); g.lineTo(x + d, y + h + d); g.lineTo(x, y + h);
    g.closePath();
    g.fill();
  };
  for (const r of city.outer) shadow(r.x * T, r.y * T, r.w * T, r.h * T, 12);
  for (const b of city.buildings) shadow(b.x * T, b.y * T, b.w * T, b.h * T, 4 + b.floors.length * 3);

  for (const p of city.puddles) {
    g.fillStyle = 'rgba(70,90,140,0.22)';
    g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(140,160,210,0.18)';
    g.fillRect(Math.round(p.x - p.rx / 2), Math.round(p.y - p.ry / 2), Math.round(p.rx * 0.6), 1);
  }
  for (const d of city.decor) {
    if (d.kind === 'manhole') { disc(g, '#1c1d22', d.x, d.y, 5); disc(g, '#2e2f36', d.x, d.y, 4); rect(g, '#1c1d22', d.x - 3, d.y, 7, 1); rect(g, '#1c1d22', d.x, d.y - 3, 1, 7); }
    else if (d.kind === 'hydrant') { disc(g, '#5a1418', d.x, d.y, 3); disc(g, '#a8283a', d.x, d.y, 2); rect(g, '#d8d0c0', d.x, d.y - 1, 1, 1); }
    else if (d.kind === 'bin') { disc(g, '#1a1c1e', d.x, d.y, 4); disc(g, '#3a4a3e', d.x, d.y, 3); rect(g, '#22282a', d.x - 2, d.y, 5, 1); }
    else if (d.kind === 'dumpster') { rect(g, '#1a2a22', d.x - 11, d.y - 6, 22, 12); rect(g, '#2a4a36', d.x - 10, d.y - 5, 20, 10); rect(g, '#1f3a2a', d.x - 10, d.y - 1, 20, 1); }
  }
  for (const b of city.benches) {
    if (b.horiz) { rect(g, '#2a1c12', b.x - 10, b.y - 3, 20, 6); rect(g, '#6a4a2a', b.x - 9, b.y - 2, 18, 1); rect(g, '#6a4a2a', b.x - 9, b.y + 1, 18, 1); }
    else { rect(g, '#2a1c12', b.x - 3, b.y - 10, 6, 20); rect(g, '#6a4a2a', b.x - 2, b.y - 9, 1, 18); rect(g, '#6a4a2a', b.x + 1, b.y - 9, 1, 18); }
  }
  for (const l of city.lamps) { disc(g, '#111116', l.x, l.y, 2); rect(g, '#3a3a42', l.x - 1, l.y - 1, 2, 2); }
  for (const p of city.parked) drawCar(g, p.x, p.y, p.horiz, 1, p.color);
  // Traffic light poles on the corners.
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NY; j++)
      for (const [cx, cy] of corners(i, j)) { disc(g, '#111116', cx, cy, 2); }
  return c;
}

/** Pixel positions of the four traffic-light poles around intersection (i, j). */
export function corners(i: number, j: number): [number, number][] {
  const x0 = roadX(i) * T;
  const y0 = roadY(j) * T;
  const L = ROAD * T;
  return [[x0 - 5, y0 - 5], [x0 + L + 5, y0 - 5], [x0 - 5, y0 + L + 5], [x0 + L + 5, y0 + L + 5]];
}

// ---- roofs ----------------------------------------------------------------------------------------

function roof(g: Ctx, x: number, y: number, w: number, h: number, base: string, s: number, detail: boolean, floors: number) {
  const col = shade(base, Math.min(0.18, floors * 0.035));
  rect(g, shade(col, -0.35), x, y, w, h);
  rect(g, shade(col, 0.22), x + 1, y + 1, w - 2, h - 2);
  rect(g, col, x + 3, y + 3, w - 6, h - 6);
  rect(g, shade(col, -0.25), x + 3, y + 3, w - 6, 1);
  rect(g, shade(col, -0.25), x + 3, y + 3, 1, h - 6);
  for (let k = 0; k < (w * h) / 40; k++) {
    const hh = hash(k, s, 3);
    rect(g, hh % 2 ? shade(col, 0.07) : shade(col, -0.08), x + 4 + (hh % Math.max(1, w - 8)), y + 4 + ((hh >>> 8) % Math.max(1, h - 8)), 1, 1);
  }
  // Tar seams.
  for (let k = 0; k < 2; k++) {
    const hh = hash(k, s, 9);
    rect(g, shade(col, -0.12), x + 4, y + 8 + ((hh >>> 3) % Math.max(1, h - 16)), w - 8, 1);
  }
  if (!detail) return;
  const n = 1 + (s % 3);
  for (let k = 0; k < n; k++) {
    const hh = hash(k, s, 5);
    const ax = x + 6 + (hh % Math.max(1, w - 20));
    const ay = y + 6 + ((hh >>> 7) % Math.max(1, h - 20));
    rect(g, 'rgba(0,0,0,0.35)', ax + 2, ay + 2, 11, 9);
    rect(g, '#5e6066', ax, ay, 11, 9);
    rect(g, '#74767c', ax, ay, 11, 1);
    disc(g, '#34363a', ax + 5, ay + 4, 3);
    rect(g, '#5e6066', ax + 5, ay + 1, 1, 7);
    rect(g, '#5e6066', ax + 2, ay + 4, 7, 1);
  }
  for (let k = 0; k < 3; k++) {
    const hh = hash(k, s, 7);
    disc(g, '#2a2a30', x + 6 + (hh % Math.max(1, w - 12)), y + 6 + ((hh >>> 9) % Math.max(1, h - 12)), 2);
  }
}

export function paintRoofs(city: City): HTMLCanvasElement {
  const [c, g] = canvas(MW * T, MH * T);
  city.outer.forEach((r, i) => roof(g, r.x * T, r.y * T, r.w * T, r.h * T, r.roof, i + 999, i % 2 === 0, 4));
  for (const b of city.buildings) {
    const x = b.x * T;
    const y = b.y * T;
    roof(g, x, y, b.w * T, b.h * T, b.roof, b.id, true, b.floors.length);
    if (b.floors.length > 1 && b.stairs.length) {
      // The stairwell comes up through the roof as a little box with a door.
      const sx = Math.min(...b.stairs.map((s) => s.x));
      const sy = Math.min(...b.stairs.map((s) => s.y));
      const bx = x + (sx - 0.5) * T;
      const by = y + (sy - 0.5) * T;
      rect(g, 'rgba(0,0,0,0.4)', bx + 3, by + 3, T * 2, T * 3);
      rect(g, '#4d4c58', bx, by, T * 2, T * 3);
      rect(g, '#5d5c6a', bx + 1, by + 1, T * 2 - 2, T * 3 - 2);
      rect(g, '#4d4c58', bx + 2, by + 2, T * 2 - 4, 1);
    }
    if (b.floors.length >= 4) {
      const tx = x + b.w * T - 16;
      const ty = y + 14;
      disc(g, 'rgba(0,0,0,0.4)', tx + 3, ty + 3, 8);
      disc(g, '#3e2e22', tx, ty, 8);
      disc(g, '#5a4430', tx, ty, 7);
      disc(g, '#4a3626', tx, ty, 4);
      rect(g, '#6a5038', tx - 1, ty - 6, 2, 1);
    }
    if (b.sign) {
      const tw = b.sign.text.length * 4 + 3;
      const sx = Math.round((b.door.x + 0.5) * T - tw / 2);
      const sy = b.front === 'S' ? y + b.h * T - 9 : y + 2;
      rect(g, '#121216', sx, sy, tw, 7);
      rect(g, '#26262c', sx, sy, tw, 1);
    }
  }
  return c;
}

/** Where a building's sign letters go (top-left), in world px. */
export function signAt(b: Building): { x: number; y: number } {
  const tw = b.sign!.text.length * 4 + 3;
  const sx = Math.round((b.door.x + 0.5) * T - tw / 2);
  const sy = b.front === 'S' ? b.y * T + b.h * T - 9 : b.y * T + 2;
  return { x: sx + 2, y: sy + 1 };
}

// ---- interiors ------------------------------------------------------------------------------------

type Pattern = 'plank' | 'check' | 'carpet' | 'plain';
const FLOORS: Record<RoomType, [string, string, Pattern]> = {
  living: ['#3a2a26', '#2c1f1e', 'plank'],
  hall: ['#2f2a2c', '#252024', 'plank'],
  bedroom: ['#2b2340', '#3a3054', 'carpet'],
  kitchen: ['#31333f', '#262833', 'check'],
  bathroom: ['#283a46', '#20303b', 'check'],
  storage: ['#1d1b26', '#26232f', 'plain'],
  studio: ['#3a2e28', '#2c221e', 'plank'],
  office: ['#2a3038', '#323a44', 'carpet'],
  bar: ['#3a2420', '#2a1a18', 'plank'],
  shop: ['#3a3d46', '#30333b', 'check'],
  laundry: ['#2a3a48', '#22303c', 'check'],
  cafe: ['#3a3026', '#2e261e', 'check'],
};
const WALL = { base: '#4a4566', top: '#6d6794', shade: '#2a2640' };

export function paintFloor(b: Building, fi: number): HTMLCanvasElement {
  const f = b.floors[fi];
  const { w, h } = b;
  const [c, g] = canvas(w * T, h * T);
  const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? FT.VOID : f.t[y * w + x]);
  const isWall = (v: number) => v === FT.WALL || v === FT.WIN;
  const roomAt = (x: number, y: number) => {
    for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const ri = x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h ? f.room[(y + dy) * w + x + dx] : -1;
      if (ri >= 0) return f.rooms[ri];
    }
    return null;
  };
  const floorTile = (x: number, y: number, type: RoomType) => {
    const [base, accent, pattern] = FLOORS[type];
    const px = x * T;
    const py = y * T;
    rect(g, base, px, py, T, T);
    g.fillStyle = accent;
    const hh = hash(x, y, b.id);
    if (pattern === 'plank') { rect(g, accent, px, py + 3, T, 1); rect(g, accent, px, py + 9, T, 1); rect(g, accent, px + (hh % T), py, 1, 3); rect(g, accent, px + ((hh >>> 4) % T), py + 4, 1, 5); }
    else if (pattern === 'check') { if ((x + y) % 2) rect(g, accent, px, py, T, T); rect(g, 'rgba(0,0,0,.25)', px, py, T, 1); rect(g, 'rgba(0,0,0,.25)', px, py, 1, T); }
    else if (pattern === 'carpet') { rect(g, accent, px + 2, py + 2, 2, 2); rect(g, accent, px + 8, py + 8, 2, 2); }
    else rect(g, accent, px + (hh % 10), py + ((hh >>> 5) % 10), 2, 1);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = f.t[y * w + x];
      const px = x * T;
      const py = y * T;
      const ri = f.room[y * w + x];
      if (v === FT.FLOOR) floorTile(x, y, ri >= 0 ? f.rooms[ri].type : 'hall');
      else if (v === FT.STAIRS) {
        rect(g, '#3e3a4c', px, py, T, T);
        for (let k = 0; k < 4; k++) { rect(g, '#5a5468', px + 1, py + k * 3, T - 2, 2); rect(g, '#2a2636', px + 1, py + k * 3 + 2, T - 2, 1); }
      } else if (v === FT.DOOR) {
        const r = roomAt(x, y);
        floorTile(x, y, r?.type ?? 'hall');
        const horiz = isWall(tile(x - 1, y)) || isWall(tile(x + 1, y));
        const outer = x === 0 || y === 0 || x === w - 1 || y === h - 1;
        const leaf = outer ? '#6a3e22' : '#7a4e2a';
        if (horiz) { rect(g, WALL.shade, px, py, 1, T); rect(g, WALL.shade, px + T - 1, py, 1, T); rect(g, leaf, px + 1, py + (outer ? 5 : 1), 2, outer ? 2 : T - 2); rect(g, leaf, px + 1, py + 5, T - 2, outer ? 2 : 0); }
        else { rect(g, WALL.shade, px, py, T, 1); rect(g, WALL.shade, px, py + T - 1, T, 1); rect(g, leaf, px + 1, py + 1, T - 2, 2); }
      } else if (v === FT.WALL || v === FT.WIN) {
        rect(g, WALL.base, px, py, T, T);
        if (!isWall(tile(x, y - 1))) rect(g, WALL.top, px, py, T, 2);
        if (!isWall(tile(x, y + 1)) && tile(x, y + 1) !== FT.VOID) rect(g, WALL.shade, px, py + T - 2, T, 2);
        if (v === FT.WIN) {
          const horiz = isWall(tile(x - 1, y)) && isWall(tile(x + 1, y));
          if (horiz) { rect(g, '#2a3a4e', px, py + 4, T, 4); rect(g, '#6f9cc0', px, py + 5, T, 1); rect(g, WALL.top, px + T / 2, py + 4, 1, 4); }
          else { rect(g, '#2a3a4e', px + 4, py, 4, T); rect(g, '#6f9cc0', px + 5, py, 1, T); rect(g, WALL.top, px + 4, py + T / 2, 4, 1); }
        }
      }
    }
  for (const p of f.furn) paintFurniture(g, p.kind, p.x * T, p.y * T, p.w * T, p.h * T, p.side);
  return c;
}

// ---- overlay: what's above the people (tree canopies, awnings) ----------------------------------------

export function paintOverlay(city: City): HTMLCanvasElement {
  const [c, g] = canvas(MW * T, MH * T);
  for (const b of city.buildings) {
    if (!b.sign) continue;
    const x = (b.door.x - 1) * T;
    const y = b.front === 'S' ? (b.y + b.h) * T : (b.y - 1) * T + 2;
    const col = shade(b.sign.color, -0.6);
    for (let k = 0; k < 3 * T; k += 4) rect(g, k % 8 ? col : shade(col, -0.4), x + k, y, 4, T - 2);
    rect(g, shade(col, -0.55), x, b.front === 'S' ? y + T - 3 : y, 3 * T, 1);
  }
  for (const t of city.trees) {
    disc(g, 'rgba(0,0,0,0.35)', t.x + 4, t.y + 4, t.r);
    disc(g, '#12241a', t.x, t.y, t.r);
    disc(g, '#18301e', t.x - 1, t.y - 1, t.r - 2);
    for (let k = 0; k < 5; k++) {
      const hh = hash(k, Math.round(t.x), Math.round(t.y));
      disc(g, k % 2 ? '#1f3a26' : '#152a1c', t.x - t.r / 2 + (hh % t.r), t.y - t.r / 2 + ((hh >>> 6) % t.r), Math.max(2, Math.floor(t.r / 3)));
    }
  }
  void O;
  return c;
}

// ---- sprites --------------------------------------------------------------------------------------

export interface Look { coat: string; hair: string; skin: string; bald?: boolean; hat: 'hat' | 'hood' | 'cap' | null; hatColor: string; umbrella: string | null }

/*
 * A figure from above, drawn facing south on a 9×9 grid and turned for the other three sides,
 * so every side has the same shape. Shoulders 9 px, head 5 px a little forward, the face a
 * sliver of skin at the front; feet only while walking, one ahead and one behind.
 */
const BODY = ['..........', '..........', '..........', '..dddddd..', '.dccccccd.', 'dccccccccd', 'dccccccccd', '.llllllll.', '..........', '..........'];
/** Heads, 4 or 6 wide, centred on the shoulders; the bottom row is what faces forward. */
const HEADS: Record<string, { at: [number, number]; rows: string[] }> = {
  hair: { at: [3, 4], rows: ['.hh.', 'hhhh', 'hHhh', '.ss.'] },
  bald: { at: [3, 4], rows: ['.ss.', 'ssss', 'sSss', '.ss.'] },
  hood: { at: [3, 4], rows: ['dddd', 'dccd', 'dccd', '.ss.'] },
  cap: { at: [3, 4], rows: ['.qq.', 'qqqq', 'qQqq', '.vv.'] },
  hat: { at: [2, 3], rows: ['.BBBB.', 'BqqqqB', 'BqQqqB', 'BqqqqB', 'BqqqqB', '.BBBB.'] },
};
const FEET: number[][][] = [[], [[3, 8], [4, 8], [5, 2], [6, 2]], [[5, 8], [6, 8], [3, 2], [4, 2]]];
const spriteCache = new Map<string, HTMLCanvasElement>();

function sprite(p: Look, facing: 'N' | 'S' | 'E' | 'W', frame: number): HTMLCanvasElement {
  const head = p.hat === 'hat' ? 'hat' : p.hat === 'hood' ? 'hood' : p.hat === 'cap' ? 'cap' : p.bald ? 'bald' : 'hair';
  const key = `${p.coat}${p.hair}${p.skin}${head}${p.hatColor}${facing}${frame}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const N = 10;
  const grid: (string | null)[][] = Array.from({ length: N }, () => Array(N).fill(null));
  const col: Record<string, string> = {
    d: shade(p.coat, -0.35), c: p.coat, l: shade(p.coat, 0.16), h: p.hair, H: shade(p.hair, 0.22), s: p.skin, S: shade(p.skin, 0.15),
    B: shade(p.hatColor, -0.25), q: p.hatColor, Q: shade(p.hatColor, 0.18), v: shade(p.hatColor, -0.35), f: '#24222c',
  };
  for (const [x, y] of FEET[frame]) grid[y][x] = col.f;
  BODY.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') grid[y][x] = col[ch]; }));
  const hd = HEADS[head];
  const isHead: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));
  hd.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { grid[y + hd.at[1]][x + hd.at[0]] = col[ch]; isHead[y + hd.at[1]][x + hd.at[0]] = true; } }));
  // A dark collar round the head, so grey hair on a grey coat still reads.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (!isHead[y][x] && grid[y][x] && grid[y][x] !== col.f && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isHead[y + dy]?.[x + dx])) grid[y][x] = shade(p.coat, -0.55);
  const [c, g] = canvas(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const v = grid[y][x];
      if (!v) continue;
      // Turn about the grid's centre (4.5, 4.5): every side gets the same shape.
      const u = x - 4.5;
      const w = y - 4.5;
      const [ru, rw] = facing === 'S' ? [u, w] : facing === 'N' ? [-u, -w] : facing === 'E' ? [w, -u] : [-w, u];
      g.fillStyle = v;
      g.fillRect(ru + 4.5, rw + 4.5, 1, 1);
    }
  spriteCache.set(key, c);
  return c;
}

/** A person from above. (dx, dy) is where he faces; `phase` swings the feet. */
export function drawPerson(g: Ctx, px: number, py: number, p: Look, dx: number, dy: number, phase: number, moving: boolean) {
  const X = Math.round(px);
  const Y = Math.round(py);
  const facing = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 'N' : 'S') : dx < 0 ? 'W' : 'E';
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(X - 4, Y - 2, 10, 6);
  g.fillRect(X - 3, Y - 3, 8, 8);
  g.drawImage(sprite(p, facing, moving ? (Math.sin(phase) > 0 ? 1 : 2) : 0), X - 5, Y - 5);
  if (p.umbrella) {
    disc(g, shade(p.umbrella, -0.4), X, Y, 6);
    disc(g, p.umbrella, X, Y, 5);
    g.fillStyle = shade(p.umbrella, 0.18);
    g.fillRect(X - 5, Y, 11, 1);
    g.fillRect(X, Y - 5, 1, 11);
    rect(g, shade(p.umbrella, -0.15), X + 1, Y + 1, 3, 3);
    rect(g, '#d8d4c8', X, Y, 1, 1);
  }
}

/** Asleep in bed: head on the pillow by the wall (`side`), the blanket over the rest. */
export function drawLying(g: Ctx, px: number, py: number, p: Look, side: 'N' | 'S' | 'W' | 'E') {
  const X = Math.round(px);
  const Y = Math.round(py);
  const [ux, uy] = side === 'N' ? [0, -1] : side === 'S' ? [0, 1] : side === 'W' ? [-1, 0] : [1, 0];
  const cx = X - ux * 2;
  const cy = Y - uy * 2;
  const vert = uy !== 0;
  rect(g, '#4a4a66', vert ? cx - 4 : cx - 5, vert ? cy - 5 : cy - 4, vert ? 9 : 11, vert ? 11 : 9);
  rect(g, '#5e5e80', vert ? cx - 3 : cx - 4, vert ? cy - 4 : cy - 3, vert ? 7 : 9, vert ? 9 : 7);
  const hx = X + ux * 6;
  const hy = Y + uy * 6;
  rect(g, p.bald ? p.skin : p.hair, hx - 2, hy - 2, 5, 5);
  rect(g, shade(p.bald ? p.skin : p.hair, 0.2), hx - 1, hy - 1, 2, 1);
}

export function drawDog(g: Ctx, px: number, py: number, dx: number, dy: number, phase: number) {
  const X = Math.round(px);
  const Y = Math.round(py);
  const vert = Math.abs(dy) >= Math.abs(dx);
  const fwd = vert ? (dy < 0 ? -1 : 1) : dx < 0 ? -1 : 1;
  const wag = Math.sin(phase * 3) > 0 ? 1 : 0;
  if (vert) { rect(g, '#5a3e22', X - 1, Y - 3, 3, 6); rect(g, '#6e4c2a', X - 1, Y + fwd * 3 - 1, 3, 2); rect(g, '#2a1c10', X + wag - 1, Y - fwd * 4, 1, 1); }
  else { rect(g, '#5a3e22', X - 3, Y - 1, 6, 3); rect(g, '#6e4c2a', X + fwd * 3 - 1, Y - 1, 2, 3); rect(g, '#2a1c10', X - fwd * 4, Y + wag - 1, 1, 1); }
}

/** A car from above, 44×20 px, centred on (cx, cy); `dir` +1 = east/south. */
export function drawCar(g: Ctx, cx: number, cy: number, horiz: boolean, dir: number, color: string) {
  g.save();
  g.translate(Math.round(cx), Math.round(cy));
  g.rotate(horiz ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  rect(g, 'rgba(0,0,0,0.4)', -21, -8, 46, 20);
  rect(g, shade(color, -0.45), -22, -10, 44, 20);
  rect(g, color, -21, -9, 42, 18);
  rect(g, shade(color, 0.12), -20, -9, 40, 1);
  rect(g, shade(color, -0.2), 6, -9, 1, 18);
  rect(g, '#141a24', 9, -8, 4, 16);
  rect(g, '#3a4a60', 10, -7, 1, 5);
  rect(g, '#141a24', -14, -8, 3, 16);
  rect(g, shade(color, 0.06), -11, -8, 20, 16);
  rect(g, shade(color, 0.16), -10, -7, 18, 1);
  rect(g, '#141a24', -11, -9, 20, 1);
  rect(g, '#141a24', -11, 8, 20, 1);
  rect(g, '#cfc8a8', 20, -8, 2, 3);
  rect(g, '#cfc8a8', 20, 5, 2, 3);
  rect(g, '#6a1a1a', -22, -8, 1, 3);
  rect(g, '#6a1a1a', -22, 5, 1, 3);
  if (color === '#c8a030') { rect(g, '#141414', -4, -2, 5, 4); rect(g, '#e8d070', -3, -1, 3, 2); }
  g.restore();
}
