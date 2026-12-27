/**
 * Lab (dev only): static images of the generated district — ground, roofs, interiors per floor,
 * tree canopies — and the small moving sprites (people, dogs, cars). Everything drawn in code.
 */
import { canvas, hash, rect, type Ctx } from './engine/draw';
import { Lru } from './engine/lru';
import { paintFurniture } from '../render/furniture';
import { toneFor } from './things';
import { paintVenue } from './venue';
import { FT, GD, MH, MW, O, T, aveX, aveY, inHRoad, inVRoad, litAt, roadWX, roadWY, roadX, roadY, NX, NY, type Building, type City, type RoomType } from './gen';
import { CRIME_VAN, SWAT_VAN, MODELS, type ModelId } from './core/models';
import { JAMB, doorGeom } from './doors';
import { SNOW, SNOW_HI, SNOW_LO, SNOW_SH, WINTER, snowRect } from './season';




export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}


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

/**
 * The ground. `part`: 'all' in one picture (the rain); in winter 'base' is what the snow lies on (paving,
 * road, lines; the lawns already white) and 'top' what stands over the snow (shadows, kerb furniture,
 * fences, parked cars), each its own picture with the live snow drawn between them.
 */
export function paintGround(city: City, part: 'all' | 'base' | 'top' = 'all'): HTMLCanvasElement {
  const [c, g] = canvas(MW * T, MH * T);
  if (part !== 'top') groundBase(g, city);
  if (part !== 'base') groundTop(g, city);
  return c;
}

function groundBase(g: Ctx, city: City) {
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
      } else if (WINTER && (v === GD.GRASS || v === GD.LAWN)) {
        // Under snow: a rough field drifts, a dry stalk pokes through; a lawn lies even; a kerb stone shows.
        snowRect(g, px, py, T, T, h);
        if (v === GD.GRASS && h % 3 === 0) { rect(g, '#6a6450', px + (h % 10), py + ((h >>> 6) % 9), 1, 2); rect(g, '#7a7258', px + (h % 10) + 1, py + ((h >>> 6) % 9) - 1, 1, 2); }
        if (v === GD.GRASS && h % 4 === 1) rect(g, SNOW_LO, px + ((h >>> 3) % 8), py + ((h >>> 11) % 10), 4, 1);
        if (v === GD.LAWN) {
          const road = (n: number) => n === GD.ROAD || n === GD.CROSS || n === GD.INTER || n === GD.PARK;
          if (road(at(x, y - 1))) rect(g, SNOW_LO, px, py, T, 1);
          if (road(at(x, y + 1))) rect(g, SNOW_SH, px, py + T - 1, T, 1);
          if (road(at(x - 1, y))) rect(g, SNOW_LO, px, py, 1, T);
          if (road(at(x + 1, y))) rect(g, SNOW_SH, px + T - 1, py, 1, T);
        }
      } else if (v === GD.GRASS) {
        rect(g, '#1c3022', px, py, T, T);
        for (let k = 0; k < 5; k++) rect(g, k % 2 ? '#24402b' : '#16281b', px + ((h >>> (k * 3)) % 12), py + ((h >>> (k * 3 + 1)) % 11), 1, 2);
      } else if (v === GD.LOT) {
        rect(g, '#2a2b31', px, py, T, T);
        rect(g, '#30313a', px + (h % 11), py + ((h >>> 4) % 11), 1, 1);
      } else if (v === GD.LAWN) {
        // A mown lawn: even, the mower's stripes across it, a darker blade here and there.
        rect(g, Math.floor(y / 2) % 2 ? '#1f3a26' : '#223f29', px, py, T, T);
        for (let k = 0; k < 4; k++) rect(g, k % 2 ? '#284a30' : '#1a3220', px + ((h >>> (k * 3)) % 12), py + ((h >>> (k * 3 + 1)) % 11), 1, 1);
        // A median's kerb stone against the road.
        const road = (n: number) => n === GD.ROAD || n === GD.CROSS || n === GD.INTER;
        if (road(at(x, y - 1))) rect(g, '#64646c', px, py, T, 2);
        if (road(at(x, y + 1))) rect(g, '#64646c', px, py + T - 2, T, 2);
        if (road(at(x - 1, y))) rect(g, '#64646c', px, py, 2, T);
        if (road(at(x + 1, y))) rect(g, '#64646c', px + T - 2, py, 2, T);
      } else if (v === GD.DRIVE) {
        // Poured concrete in slabs, a joint every two tiles; tyre stains down the drive.
        rect(g, '#55555a', px, py, T, T);
        if (x % 2 === 0) rect(g, '#46464c', px, py, 1, T);
        if (y % 2 === 0) rect(g, '#46464c', px, py, T, 1);
        rect(g, '#4c4c52', px + (h % 10), py + ((h >>> 5) % 10), 2, 1);
        const edge = (n: number) => n === GD.LAWN || n === GD.GRASS;
        if (edge(at(x - 1, y))) rect(g, '#3e3e44', px, py, 1, T);
        if (edge(at(x + 1, y))) rect(g, '#3e3e44', px + T - 1, py, 1, T);
      } else if (v === GD.WALL) {
        rect(g, '#5e5c60', px, py, T, T);
      } else {
        rect(g, '#16161c', px, py, T, T);
      }
    }
  // The car parks' bay lines.
  for (const st of city.stripes) rect(g, '#8e8e8a', st.x, st.y, st.w, st.h);
  // Lane lines. A street: a worn dashed centre line, thin edge lines by the parking. An avenue: a dashed
  // white line between its two lanes each way (the median and the kerbs need none).
  const marks = (w: number, ave: boolean, along: (o: number, k: number, len: number, wide: number, col: string) => void, k: number) => {
    if (ave) {
      if (k % 3 === 0) { along(4 * T - 1, k, 8, 2, '#8a8a88'); along((w - 4) * T - 1, k, 8, 2, '#8a8a88'); }
      return;
    }
    if (k % 2 === 0) along((w / 2) * T - 1, k, 7, 2, '#7a6a34');
    along(2 * T, k, T, 1, '#34353d');
    along((w - 2) * T - 1, k, T, 1, '#34353d');
  };
  for (let i = 0; i <= NX; i++) {
    const x0 = roadX(i), w = roadWX(i);
    for (let y = 0; y < MH; y++) {
      if (inHRoad(y) || at(x0 + 4, y) === GD.CROSS) continue;
      marks(w, aveX(i), (o, k, len, wide, col) => rect(g, col, x0 * T + o, k * T + (len < T ? 2 : 0), wide, len), y);
    }
  }
  for (let j = 0; j <= NY; j++) {
    const y0 = roadY(j), h = roadWY(j);
    for (let x = 0; x < MW; x++) {
      if (inVRoad(x) || at(x, y0 + 4) === GD.CROSS) continue;
      marks(h, aveY(j), (o, k, len, wide, col) => rect(g, col, k * T + (len < T ? 2 : 0), y0 * T + o, len, wide), x);
    }
  }
  // Stop bars: a white line across each way's lanes where the cars wait for the light, short of the crosswalk.
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NY; j++) {
      const ax = roadX(i), ay = roadY(j), w = roadWX(i), h = roadWY(j);
      // Over the lanes of its way: two tiles a lane (an avenue's two, a street's one).
      const nx = aveX(i) ? 4 : 2, ny = aveY(j) ? 4 : 2;
      rect(g, '#b8b8b4', (ax + 2) * T, (ay - 3) * T - 3, nx * T, 2);                 // southbound
      rect(g, '#b8b8b4', (ax + w - 2 - nx) * T, (ay + h + 3) * T + 1, nx * T, 2);   // northbound
      rect(g, '#b8b8b4', (ax - 3) * T - 3, (ay + h - 2 - ny) * T, 2, ny * T);       // eastbound
      rect(g, '#b8b8b4', (ax + w + 3) * T + 1, (ay + 2) * T, 2, ny * T);            // westbound
    }
}

/** A white cap over a thing on the street: a rect of snow a pixel in from its edges. */
const cap = (g: Ctx, x: number, y: number, w: number, h: number) => { if (WINTER) { rect(g, SNOW, x, y, w, h); rect(g, SNOW_HI, x, y, w, 1); } };

function groundTop(g: Ctx, city: City) {
  // Shadows of the buildings (moonlight from the north-west): taller, longer. On snow they go blue.
  g.fillStyle = WINTER ? 'rgba(30,40,90,0.3)' : 'rgba(0,0,0,0.38)';
  const shadow = (x: number, y: number, w: number, h: number, d: number) => {
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w + d, y + d); g.lineTo(x + w + d, y + h + d); g.lineTo(x + d, y + h + d); g.lineTo(x, y + h);
    g.closePath();
    g.fill();
  };
  for (const r of city.outer) shadow(r.x * T, r.y * T, r.w * T, r.h * T, 12);
  for (const b of city.buildings) shadow(b.x * T, b.y * T, b.w * T, b.h * T, 4 + b.floors.length * 3);
  for (const wl of city.walls) shadow(wl.x * T, wl.y * T, wl.w * T, wl.h * T, wl.tower ? 9 : 5);

  for (const p of WINTER ? [] : city.puddles) {
    g.fillStyle = 'rgba(70,90,140,0.22)';
    g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(140,160,210,0.18)';
    g.fillRect(Math.round(p.x - p.rx / 2), Math.round(p.y - p.ry / 2), Math.round(p.rx * 0.6), 1);
  }
  for (const d of city.decor) {
    if (d.kind === 'manhole') { disc(g, '#1c1d22', d.x, d.y, 5); disc(g, '#2e2f36', d.x, d.y, 4); rect(g, '#1c1d22', d.x - 3, d.y, 7, 1); rect(g, '#1c1d22', d.x, d.y - 3, 1, 7); }
    else if (d.kind === 'hydrant') { disc(g, '#5a1418', d.x, d.y, 3); disc(g, '#a8283a', d.x, d.y, 2); rect(g, '#d8d0c0', d.x, d.y - 1, 1, 1); if (WINTER) disc(g, SNOW_HI, d.x, d.y - 1, 1); }
    else if (d.kind === 'bin') { disc(g, '#1a1c1e', d.x, d.y, 4); disc(g, '#3a4a3e', d.x, d.y, 3); rect(g, '#22282a', d.x - 2, d.y, 5, 1); if (WINTER) { disc(g, SNOW, d.x - 1, d.y - 1, 2); rect(g, SNOW_HI, d.x - 2, d.y - 2, 2, 1); } }
    else if (d.kind === 'mailbox') { rect(g, '#2a2420', d.x, d.y - 1, 1, 5); rect(g, '#1a1a1e', d.x - 3, d.y - 3, 7, 4); rect(g, '#3a4a6a', d.x - 2, d.y - 2, 5, 2); cap(g, d.x - 3, d.y - 3, 7, 2); rect(g, '#c03030', d.x + 3, d.y - 4, 1, 2); }
    else if (d.kind === 'shelter') {
      // A bus shelter: a glass box open to the kerb, its roof, the stop's pole beside it.
      const [w, h] = d.horiz ? [26, 8] : [8, 26];
      rect(g, '#1a1c22', d.x - w / 2 - 1, d.y - h / 2 - 1, w + 2, h + 2);
      rect(g, '#3a4a5a', d.x - w / 2, d.y - h / 2, w, h);
      rect(g, '#5a7088', d.x - w / 2 + 1, d.y - h / 2 + 1, w - 2, 1);
      cap(g, d.x - w / 2 + 1, d.y - h / 2 + 1, w - 3, h - 3);
      const [px, py] = d.horiz ? [d.x + w / 2 + 4, d.y] : [d.x, d.y + h / 2 + 4];
      disc(g, '#2a2a30', px, py, 2); rect(g, '#d8c040', px - 1, py - 1, 3, 2);
    }
    else if (d.kind === 'flag') { disc(g, '#2a2a30', d.x, d.y, 2); rect(g, '#9a9aa0', d.x, d.y - 1, 1, 1); }
    else if (d.kind === 'hoop') {
      // The half court: a painted key and the free-throw circle, the post and board at the end.
      g.strokeStyle = '#8a8478'; g.lineWidth = 1;
      g.strokeRect(d.x - 18 + 0.5, d.y - 12 + 0.5, 36, 40);
      g.strokeRect(d.x - 7 + 0.5, d.y - 12 + 0.5, 14, 20);
      g.beginPath(); g.arc(d.x + 0.5, d.y + 8.5, 7, 0, Math.PI); g.stroke();
      rect(g, '#2a2a2e', d.x - 1, d.y - 14, 2, 3); rect(g, '#d8d8d0', d.x - 5, d.y - 11, 10, 1); rect(g, '#c05a2a', d.x - 2, d.y - 10, 4, 2);
    }
    else if (d.kind === 'pool') {
      // A garden pool, 6 × 2 m: a stone kerb round the water (in winter under its cover), the steps at one end.
      const w = 60, h = 22, x = Math.round(d.x - w / 2), y = Math.round(d.y - h / 2);
      rect(g, '#9a968c', x - 2, y - 2, w + 4, h + 4);
      rect(g, '#c8c2b4', x - 1, y - 1, w + 2, 1);
      if (WINTER) { rect(g, '#2e4256', x, y, w, h); for (let k = 6; k < w; k += 8) rect(g, '#26384a', x + k, y, 1, h); }
      else {
        rect(g, '#2a7aa8', x, y, w, h);
        rect(g, '#3a96c4', x + 2, y + 2, w - 4, h - 6);
        for (let k = 4; k < w - 6; k += 11) rect(g, '#7ac8e8', x + k, y + 5 + (k % 3) * 6, 6, 1);
        for (let k = 0; k < 3; k++) rect(g, '#d8e8f0', x + 3, y + 6 + k * 6, 6, 1);
      }
    }
    else if (d.kind === 'dumpster') { rect(g, '#1a2a22', d.x - 11, d.y - 6, 22, 12); rect(g, '#2a4a36', d.x - 10, d.y - 5, 20, 10); rect(g, '#1f3a2a', d.x - 10, d.y - 1, 20, 1); cap(g, d.x - 9, d.y - 5, 18, 3); }
  }
  // Garden fences: boards with a post every tile; a white picket fence lower and lighter.
  for (const f of city.fences) {
    const horiz = f.y0 === f.y1;
    const len = horiz ? f.x1 - f.x0 : f.y1 - f.y0;
    const [col, post, top] = f.kind === 'picket' ? ['#b8b4a8', '#d8d4c8', '#e8e4d8'] : f.kind === 'wire' ? ['#4a4a50', '#5a5a60', '#5a5a60'] : ['#4a3626', '#5a4430', '#6a5038'];
    // In winter the rail carries a line of snow, the posts a cap each.
    const rail = WINTER && f.kind !== 'wire' ? SNOW_HI : top;
    if (horiz) { rect(g, 'rgba(0,0,0,0.3)', f.x0, f.y0, len, 2); rect(g, col, f.x0, f.y0 - 1, len, 2); rect(g, rail, f.x0, f.y0 - 1, len, 1); }
    else { rect(g, 'rgba(0,0,0,0.3)', f.x0 + 1, f.y0, 2, len); rect(g, col, f.x0 - 1, f.y0, 2, len); rect(g, rail, f.x0 - 1, f.y0, 1, len); }
    for (let k = 0; k <= len; k += T) { const px = horiz ? f.x0 + k : f.x0; const py = horiz ? f.y0 : f.y0 + k; rect(g, post, px - 1, py - 2, 3, 3); if (WINTER) rect(g, SNOW_HI, px - 1, py - 2, 3, 1); }
  }
  for (const b of city.benches) {
    if (b.horiz) { rect(g, '#2a1c12', b.x - 10, b.y - 3, 20, 6); rect(g, '#6a4a2a', b.x - 9, b.y - 2, 18, 1); rect(g, '#6a4a2a', b.x - 9, b.y + 1, 18, 1); cap(g, b.x - 8, b.y - 2, 14, 2); }
    else { rect(g, '#2a1c12', b.x - 3, b.y - 10, 6, 20); rect(g, '#6a4a2a', b.x - 2, b.y - 9, 1, 18); rect(g, '#6a4a2a', b.x + 1, b.y - 9, 1, 18); cap(g, b.x - 2, b.y - 8, 2, 14); }
  }
  for (const l of city.lamps) { disc(g, '#111116', l.x, l.y, 2); rect(g, '#3a3a42', l.x - 1, l.y - 1, 2, 2); }
  for (const p of city.parked) if (!p.live) {
    const a = p.a ?? (p.horiz ? 0 : Math.PI / 2);
    drawCarAt(g, p.x, p.y, a, p.color, p.model);
    // A car that has stood out all night under the snow: a white blanket, the wipers' arcs cleared on the glass now and then.
    if (WINTER) snowOnCar(g, p.x, p.y, a, p.model ?? 'sedan', hash(Math.round(p.x), Math.round(p.y)));
  }
  // Traffic light poles on the corners; where two streets meet, a stop sign on each, for the cars
  // coming up on its side (right-hand traffic: the sign stands at the near right corner).
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NY; j++)
      for (const [cx, cy] of corners(i, j)) {
        if (litAt(i, j)) { disc(g, '#111116', cx, cy, 2); continue; }
        rect(g, '#2a2a30', cx - 1, cy - 1, 2, 2);
        disc(g, '#e8e4dc', cx, cy - 5, 4);
        disc(g, '#a82230', cx, cy - 5, 3);
        rect(g, '#e8e4dc', cx - 2, cy - 5, 4, 1);
      }
}

/** Snow lying on a parked car: over the roof, bonnet and boot, thinner on the glass; its edge a little ragged. */
export function snowOnCar(g: Ctx, cx: number, cy: number, a: number, model: ModelId, n: number) {
  const { hl, hw } = MODELS[model];
  g.save();
  g.translate(Math.round(cx), Math.round(cy));
  g.rotate(a);
  rect(g, SNOW_LO, -hl + 2, -hw + 2, 2 * hl - 4, 2 * hw - 4);
  rect(g, SNOW, -hl + 3, -hw + 2, 2 * hl - 6, 2 * hw - 5);
  rect(g, SNOW_HI, -hl + 3, -hw + 2, 2 * hl - 6, 1);
  for (let k = 0; k < 6; k++) { const h = hash(k, n); rect(g, SNOW_LO, -hl + 3 + (h % (2 * hl - 6)), -hw + 3 + ((h >>> 8) % (2 * hw - 6)), 2, 1); }
  // The glass under it shows as a dip: the windscreen and the rear window, the roof between them.
  rect(g, SNOW_SH, hl - 11, -hw + 3, 1, 2 * hw - 6);
  rect(g, SNOW_LO, hl - 10, -hw + 3, 2, 2 * hw - 6);
  rect(g, SNOW_SH, -hl + 7, -hw + 3, 1, 2 * hw - 6);
  rect(g, SNOW_LO, -hl + 8, -hw + 3, 1, 2 * hw - 6);
  // Someone swept the windscreen this morning.
  if (n % 3 === 0) rect(g, 'rgba(20,26,36,0.75)', hl - 12, -hw + 4, 3, 2 * hw - 8);
  g.restore();
}

/** Pixel positions of the four traffic-light poles around intersection (i, j). */
export function corners(i: number, j: number): [number, number][] {
  // An avenue's pavement reaches out over its strips: the poles stand at its corners.
  const sx = aveX(i) ? 2 : 0, sy = aveY(j) ? 2 : 0;
  const x0 = (roadX(i) + sx) * T;
  const y0 = (roadY(j) + sy) * T;
  const W = (roadWX(i) - 2 * sx) * T, H = (roadWY(j) - 2 * sy) * T;
  return [[x0 - 5, y0 - 5], [x0 + W + 5, y0 - 5], [x0 - 5, y0 + H + 5], [x0 + W + 5, y0 + H + 5]];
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
  if (WINTER) {
    // Snow inside the parapet, a drift in the shade along its south and east sides; the coping stays dark.
    snowRect(g, x + 3, y + 3, w - 6, h - 6, s);
    // The wind lays it in long low drifts across the roof.
    for (let ry = y + 8; ry < y + h - 6; ry += 7) {
      for (let rx = x + 5; rx < x + w - 8;) {
        const hh = hash(rx, ry, s);
        const len = 5 + (hh % 18);
        const dy = (hh >>> 8) % 3;
        rect(g, SNOW_LO, rx, ry + dy, Math.min(len, x + w - 6 - rx), 1);
        rect(g, SNOW_HI, rx + 1, ry + dy - 1, Math.max(0, Math.min(len - 2, x + w - 7 - rx)), 1);
        rx += len + 4 + ((hh >>> 12) % 14);
      }
    }
    rect(g, SNOW_HI, x + 3, y + 3, w - 6, 1);
    rect(g, SNOW_HI, x + 3, y + 3, 1, h - 6);
    rect(g, SNOW_LO, x + 3, y + h - 5, w - 6, 2);
    rect(g, SNOW_LO, x + w - 5, y + 3, 2, h - 6);
    rect(g, SNOW_HI, x + 1, y + 1, w - 2, 1);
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
    // The fan blows its own housing clear; snow on the casing round it.
    if (WINTER) { rect(g, SNOW, ax, ay, 11, 2); rect(g, SNOW_HI, ax, ay, 11, 1); rect(g, SNOW, ax, ay + 7, 11, 2); }
  }
  for (let k = 0; k < 3; k++) {
    const hh = hash(k, s, 7);
    const vx = x + 6 + (hh % Math.max(1, w - 12)), vy = y + 6 + ((hh >>> 9) % Math.max(1, h - 12));
    // A vent: warm air melts a dark ring round it.
    if (WINTER) disc(g, SNOW_SH, vx, vy, 3);
    disc(g, '#2a2a30', vx, vy, 2);
  }
}

/**
 * A house's pitched roof from above: the ridge along the longer side, the slope toward the moon (north-west)
 * lighter, rows of shingles, a capped ridge, a brick chimney near one gable.
 */
function gableRoof(g: Ctx, x: number, y: number, w: number, h: number, base: string, s: number) {
  const along = w >= h;
  rect(g, shade(base, -0.45), x, y, w, h);
  const half = along ? Math.floor(h / 2) : Math.floor(w / 2);
  // Under snow the slopes go white (the moonlit one brighter), the shingle courses only a faint ripple.
  const lit = WINTER ? SNOW_HI : shade(base, 0.14);
  const dark = WINTER ? SNOW_LO : shade(base, -0.18);
  if (along) { rect(g, lit, x + 1, y + 1, w - 2, half - 1); rect(g, dark, x + 1, y + half, w - 2, h - half - 1); }
  else { rect(g, lit, x + 1, y + 1, half - 1, h - 2); rect(g, dark, x + half, y + 1, w - half - 1, h - 2); }
  // Shingle courses parallel to the ridge, the butts staggered.
  for (let k = 3; k < half - 1; k += 3)
    for (const side of [-1, 1]) {
      const off = side < 0 ? half - k : half + k - 1;
      const col = side < 0 ? shade(lit, WINTER ? -0.05 : -0.12) : shade(dark, WINTER ? -0.06 : -0.14);
      if (WINTER && k % 2) continue;
      if (along) { rect(g, col, x + 1, y + off, w - 2, 1); for (let i = (k % 2) * 3 + 1; i < w - 1; i += 6) rect(g, col, x + i, y + off + (side < 0 ? -2 : 1), 1, 2); }
      else { rect(g, col, x + off, y + 1, 1, h - 2); for (let i = (k % 2) * 3 + 1; i < h - 1; i += 6) rect(g, col, x + off + (side < 0 ? -2 : 1), y + i, 2, 1); }
    }
  if (along) { rect(g, WINTER ? SNOW_SH : shade(base, -0.3), x + 1, y + half, w - 2, 1); rect(g, WINTER ? '#ffffff' : shade(base, 0.3), x + 1, y + half - 1, w - 2, 1); }
  else { rect(g, WINTER ? SNOW_SH : shade(base, -0.3), x + half, y + 1, 1, h - 2); rect(g, WINTER ? '#ffffff' : shade(base, 0.3), x + half - 1, y + 1, 1, h - 2); }
  // The eaves: the roof's own colour shows in a thin line where the snow stops short of the edge.
  if (WINTER) {
    rect(g, shade(base, -0.1), x + 1, y + h - 2, w - 2, 1);
    rect(g, shade(base, -0.1), x + w - 2, y + 1, 1, h - 2);
  }
  const hh = hash(s, 3, 11);
  const cx = along ? x + (hh % 2 ? 8 : w - 16) : x + half + 3;
  const cy = along ? y + half + 3 : y + (hh % 2 ? 8 : h - 16);
  rect(g, 'rgba(0,0,0,0.4)', cx + 2, cy + 2, 7, 7);
  rect(g, '#5a3226', cx, cy, 7, 7);
  rect(g, '#6e4030', cx, cy, 7, 1);
  rect(g, '#1c1414', cx + 2, cy + 2, 3, 3);
  if (WINTER) { rect(g, SNOW_HI, cx, cy, 7, 1); rect(g, SNOW_HI, cx, cy, 1, 7); }
}

/** The jail's wall from above: a concrete coping with coils of razor wire; a tower's flat roof and its lamp. */
function wallTop(g: Ctx, x: number, y: number, w: number, h: number, tower: boolean) {
  if (tower) {
    rect(g, '#3a3a40', x, y, w, h);
    rect(g, '#5a5a62', x + 1, y + 1, w - 2, h - 2);
    rect(g, '#4a4a52', x + 3, y + 3, w - 6, h - 6);
    if (WINTER) snowRect(g, x + 3, y + 3, w - 6, h - 6, x + y);
    disc(g, '#e8e0b0', x + w / 2, y + h / 2, 2);
    return;
  }
  rect(g, '#7a787c', x, y, w, h);
  rect(g, '#8c8a8e', x, y, w, 1);
  rect(g, '#5a585c', x, y + h - 1, w, 1);
  if (WINTER) { rect(g, SNOW_LO, x, y, w, h); rect(g, SNOW_HI, x, y, w, 1); }
  const horiz = w > h;
  for (let k = 2; k < (horiz ? w : h) - 2; k += 4) {
    const px = horiz ? x + k : x + w / 2 - 1;
    const py = horiz ? y + h / 2 - 1 : y + k;
    rect(g, '#b0b0b8', px, py, 3, 1); rect(g, '#b0b0b8', px, py + 2, 3, 1); rect(g, '#9a9aa2', px, py, 1, 3); rect(g, '#9a9aa2', px + 2, py, 1, 3);
  }
}

/** `signs`: the dark sign boards along the roof edge (the flat view); the relief view hangs them on the wall. */
export function paintRoofs(city: City, signs = true): HTMLCanvasElement {
  const [c, g] = canvas(MW * T, MH * T);
  city.outer.forEach((r, i) => roof(g, r.x * T, r.y * T, r.w * T, r.h * T, r.roof, i + 999, i % 2 === 0, 4));
  for (const b of city.buildings) {
    const x = b.x * T;
    const y = b.y * T;
    if (b.kind === 'house') { gableRoof(g, x, y, b.w * T, b.h * T, b.roof, b.id); continue; }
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
      if (WINTER) snowRect(g, bx + 1, by + 1, T * 2 - 3, T * 3 - 3, b.id);
    }
    if (b.floors.length >= 4) {
      const tx = x + b.w * T - 16;
      const ty = y + 14;
      disc(g, 'rgba(0,0,0,0.4)', tx + 3, ty + 3, 8);
      disc(g, '#3e2e22', tx, ty, 8);
      disc(g, '#5a4430', tx, ty, 7);
      disc(g, '#4a3626', tx, ty, 4);
      if (WINTER) { disc(g, SNOW, tx, ty, 6); disc(g, SNOW_HI, tx - 1, ty - 1, 3); }
      rect(g, '#6a5038', tx - 1, ty - 6, 2, 1);
    }
    if (b.sign && signs) {
      const tw = b.sign.text.length * 4 + 3;
      const sx = Math.round((b.door.x + 0.5) * T - tw / 2);
      const sy = b.front === 'S' ? y + b.h * T - 9 : y + 2;
      rect(g, '#121216', sx, sy, tw, 7);
      rect(g, '#26262c', sx, sy, tw, 1);
    }
  }
  for (const wl of city.walls) wallTop(g, wl.x * T, wl.y * T, wl.w * T, wl.h * T, wl.tower);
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

type Pattern = 'plank' | 'check' | 'carpet' | 'plain' | 'vinyl' | 'smalltile';
/** A block of flats' stairwell: big grey stone tiles. */
const STAIRWELL: [string, string, Pattern] = ['#46454c', '#3a3940', 'vinyl'];
const FLOORS: Record<RoomType, [string, string, Pattern]> = {
  living: ['#3a2a26', '#2c1f1e', 'plank'],
  dining: ['#3a2a26', '#2c1f1e', 'plank'],
  study: ['#2a2f3a', '#343a46', 'carpet'],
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
  // Burgundy carpet with a small figure; black-and-cream diner tiles.
  restaurant: ['#3e1c26', '#52283a', 'carpet'],
  diner: ['#3c3a40', '#222026', 'check'],
  mall: ['#3a3844', '#44424e', 'check'],
  market: ['#34302a', '#2c2822', 'plain'],
  station: ['#34363c', '#2c2e34', 'check'],
  reception: ['#2c3a3e', '#344448', 'check'],
  ward: ['#2e3a40', '#283238', 'plain'],
  precinct: ['#353946', '#2c303a', 'vinyl'],
  cells: ['#2e2e32', '#38383c', 'plain'],
  interview: ['#30323a', '#282a31', 'vinyl'],
  lobby: ['#3a3630', '#2e2a26', 'check'],
  courtroom: ['#3a2a22', '#2e2018', 'plank'],
  wc: ['#3a4650', '#2e3a44', 'smalltile'],
  // The jail: bare painted concrete in the cells, polished concrete on the tier, vinyl in visiting.
  cell: ['#34363a', '#2c2e32', 'plain'],
  tier: ['#3c3e44', '#33353a', 'vinyl'],
  visit: ['#30343c', '#282c34', 'vinyl'],
  garage: ['#46464a', '#3c3c40', 'plain'],
  // The bank: polished marble squares in the hall, bare steel-grey in the vault.
  bank: ['#4a4650', '#3c3842', 'check'],
  vault: ['#3a3c42', '#32343a', 'plain'],
  // The station upstairs: carpet for the detectives, sheet vinyl in the laboratories, bare concrete behind bars.
  bureau: ['#2e3644', '#36404f', 'carpet'],
  chief: ['#3a2a22', '#2e2018', 'plank'],
  briefing: ['#30384a', '#28303f', 'carpet'],
  observe: ['#22242c', '#1c1e25', 'carpet'],
  evidence: ['#3a3c40', '#323438', 'plain'],
  crimelab: ['#46525a', '#3c474f', 'vinyl'],
  ballistics: ['#3f474c', '#363d42', 'vinyl'],
  armoury: ['#34383a', '#2c3032', 'plain'],
  locker: ['#34424a', '#2c3840', 'smalltile'],
  breakroom: ['#3a3a40', '#303036', 'check'],
};
const WALL = { base: '#4a4566', top: '#6d6794', shade: '#2a2640' };

export function paintFloor(b: Building, fi: number): HTMLCanvasElement {
  const f = b.floors[fi];
  const { w, h } = b;
  const [c, g] = canvas(w * T, h * T);
  const tile = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? FT.VOID : f.t[y * w + x]);
  const isWall = (v: number) => v === FT.WALL || v === FT.WIN;
  /** For a wall's lit top and shaded foot a doorway is still wall: its jambs carry the wall on. */
  const wallFace = (v: number) => isWall(v) || v === FT.DOOR;
  const roomAt = (x: number, y: number) => {
    for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const ri = x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h ? f.room[(y + dy) * w + x + dx] : -1;
      if (ri >= 0) return f.rooms[ri];
    }
    return null;
  };
  const isCommon = (ri: number) => (b.kind === 'flat' || b.kind === 'office') && ri >= 0 && f.rooms[ri].type === 'hall' && f.rooms[ri].unit === -1;
  // Public buildings: the corridors are stone-tiled like the rest, not a home's boards.
  const publicHall = b.kind === 'prison' || b.kind !== 'flat' && b.kind !== 'office' && b.kind !== 'house' && !!b.floors[0].rooms.find((r) => r.type === 'precinct' || r.type === 'reception' || r.type === 'lobby' || r.type === 'courtroom' || r.type === 'station');
  const floorTile = (x: number, y: number, type: RoomType, common = false) => {
    // The stairwell of a block of flats (nobody's: unit -1): worn grey stone tiles, not a home's boards.
    const [base, accent, pattern] = common ? STAIRWELL : type === 'hall' && publicHall ? FLOORS.precinct : FLOORS[type];
    const px = x * T;
    const py = y * T;
    rect(g, base, px, py, T, T);
    g.fillStyle = accent;
    const hh = hash(x, y, b.id);
    if (pattern === 'plank') {
      // Boards 4 px wide running along the room; a butt joint now and then, never in a brick bond.
      for (let k = 0; k < 3; k++) {
        rect(g, accent, px, py + k * 4 + 3, T, 1);
        if (((hh >>> (k * 5)) & 7) === 0) rect(g, accent, px + ((hh >>> (k * 3 + 2)) % T), py + k * 4, 1, 3);
      }
    }
    else if (pattern === 'vinyl') {
      // Big vinyl tiles: two tiles of ours to one of theirs, faint joints, a scuff here and there.
      if (x % 2 === 0) rect(g, accent, px, py, 1, T);
      if (y % 2 === 0) rect(g, accent, px, py, T, 1);
      if ((hh & 15) === 0) rect(g, accent, px + 3 + (hh >>> 4) % 6, py + 4 + (hh >>> 8) % 5, 2, 1);
    }
    else if (pattern === 'smalltile') { for (let k = 0; k < T; k += 4) { rect(g, accent, px + k, py, 1, T); rect(g, accent, px, py + k, T, 1); } }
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
      if (v === FT.FLOOR) floorTile(x, y, ri >= 0 ? f.rooms[ri].type : 'hall', isCommon(ri));
      else if (v === FT.STAIRS) paintStairTile(g, b, x, y); else if (v === FT.DOOR) {
        // The doorway: the floor of the room one comes from runs through the wall to the leaf's face (the
        // leaf itself is drawn live — open, shut, broken: doors.ts); the jambs are the wall's own ends,
        // lit and shaded exactly as the wall beside them, so the wall reads as one with a gap in it.
        const { horiz, swing } = doorGeom(b, fi, x, y);
        const [fx, fy] = horiz ? [x, y - swing] : [x - swing, y];
        const ri = fx >= 0 && fy >= 0 && fx < w && fy < h ? f.room[fy * w + fx] : -1;
        floorTile(x, y, ri >= 0 ? f.rooms[ri].type : roomAt(x, y)?.type ?? 'hall', isCommon(ri));
        const J = JAMB;
        const topLit = !wallFace(tile(x, y - 1));
        const footShade = !wallFace(tile(x, y + 1)) && tile(x, y + 1) !== FT.VOID;
        if (horiz) {
          for (const jx of [px, px + T - J]) {
            rect(g, WALL.base, jx, py, J, T);
            if (topLit) rect(g, WALL.top, jx, py, J, 2);
            if (footShade) rect(g, WALL.shade, jx, py + T - 2, J, 2);
          }
          // Light from the top left: the left jamb throws a sliver of shadow on the passage floor.
          rect(g, 'rgba(0,0,0,0.22)', px + J, py, 1, T);
        } else {
          rect(g, WALL.base, px, py, T, J);
          if (topLit) rect(g, WALL.top, px, py, T, 1);
          rect(g, WALL.shade, px, py + J - 1, T, 1);
          rect(g, WALL.base, px, py + T - J, T, J);
          rect(g, WALL.top, px, py + T - J, T, 1);
          if (footShade) rect(g, WALL.shade, px, py + T - 1, T, 1);
          // Under the top jamb the floor is in its shadow.
          rect(g, 'rgba(0,0,0,0.22)', px, py + J, T, 1);
        }
      } else if (v === FT.WALL && b.stair && x === b.stair.a && b.stair.rows.includes(y) && fi === b.floors.length - 1) {
        paintStairWell(g, b, x, y);
      } else if (v === FT.WALL || v === FT.WIN) {
        rect(g, WALL.base, px, py, T, T);
        if (!wallFace(tile(x, y - 1))) rect(g, WALL.top, px, py, T, 2);
        if (!wallFace(tile(x, y + 1)) && tile(x, y + 1) !== FT.VOID) rect(g, WALL.shade, px, py + T - 2, T, 2);
        if (v === FT.WIN) {
          // A window from above: a pane set in the wall's thickness, its frame muted, a short glint on the
          // glass (not a stripe the length of it), the sill on the room's side and now and then a curtain
          // gathered at an end. Windows side by side read as one long window: posts only at its ends.
          const horiz = isWall(tile(x - 1, y)) && isWall(tile(x + 1, y));
          const FRAME = '#4e4a52', GLASS = '#34485c', GLINT = '#7e9cb4', SILL = '#9a8e80', POST = '#2a2830';
          const inRoom = (xx: number, yy: number) => tile(xx, yy) === FT.FLOOR || tile(xx, yy) === FT.DOOR;
          const k = hash(b.id * 131 + x, y, 7);
          const curtain = ['#7a3a3a', '#3a5a4a', '#8a7a5a', '#4a4a6a'][k % 4];
          const drape = k % 7 < 2;
          if (horiz) {
            const roomBelow = inRoom(x, y + 1);
            rect(g, FRAME, px, py + 4, T, 4);
            rect(g, GLASS, px, py + 5, T, 2);
            if (k % 3 === 0) rect(g, GLINT, px + 3, py + 5, 3, 1);
            if (tile(x - 1, y) !== FT.WIN) rect(g, POST, px, py + 4, 1, 4);
            if (tile(x + 1, y) !== FT.WIN) rect(g, POST, px + T - 1, py + 4, 1, 4);
            rect(g, SILL, px, roomBelow ? py + 8 : py + 3, T, 1);
            const cy = roomBelow ? py + 9 : py;
            if (drape && tile(x - 1, y) !== FT.WIN) rect(g, curtain, px, cy, 3, 3);
            if (drape && tile(x + 1, y) !== FT.WIN) rect(g, curtain, px + T - 3, cy, 3, 3);
          } else {
            const roomRight = inRoom(x + 1, y);
            rect(g, FRAME, px + 4, py, 4, T);
            rect(g, GLASS, px + 5, py, 2, T);
            if (k % 3 === 0) rect(g, GLINT, px + 5, py + 3, 1, 3);
            if (tile(x, y - 1) !== FT.WIN) rect(g, POST, px + 4, py, 4, 1);
            if (tile(x, y + 1) !== FT.WIN) rect(g, POST, px + 4, py + T - 1, 4, 1);
            rect(g, SILL, roomRight ? px + 8 : px + 3, py, 1, T);
            const cx = roomRight ? px + 9 : px;
            if (drape && tile(x, y - 1) !== FT.WIN) rect(g, curtain, cx, py, 3, 3);
            if (drape && tile(x, y + 1) !== FT.WIN) rect(g, curtain, cx, py + T - 3, 3, 3);
          }
        }
      }
    }
  // The overhead door from inside: its panels across the front wall, the rail and the opener over it.
  if (b.garage && fi === 0) {
    const y = b.front === 'S' ? (b.h - 1) * T : 0;
    const x0 = b.garage.x0 * T, x1 = (b.garage.x1 + 1) * T;
    rect(g, '#8a8680', x0, y + 3, x1 - x0, 6);
    for (let x = x0; x < x1; x += 6) rect(g, '#6e6a64', x, y + 3, 1, 6);
    rect(g, '#b4b0a8', x0, b.front === 'S' ? y + 3 : y + 8, x1 - x0, 1);
  }
  // Each home furnished to its own taste (see toneFor); a piece's own seed picks its small things.
  for (const p of f.furn) {
    const ri = f.room[p.y * w + p.x];
    const unit = ri >= 0 ? f.rooms[ri].unit : -1;
    const tone = b.kind === 'flat' && unit >= 0 ? { ...toneFor(unit * 31 + b.id), seed: (unit * 7 + p.x * 13 + p.y * 17) % 97 } : undefined;
    if (paintGarageThing(g, p.kind, p.x * T, p.y * T, p.w * T, p.h * T, p.side)) continue;
    if (!paintVenue(g, p.look ?? p.kind, p.x * T, p.y * T, p.w * T, p.h * T, p.side, tone, p.kind === 'cot' && p.flip)) paintFurniture(g, p.kind, p.x * T, p.y * T, p.w * T, p.h * T, p.side, false, tone);
  }
  return c;
}

/** Things in a garage, from above; `side` is the wall a piece stands against (a car's: the door it faces). */
function paintGarageThing(g: Ctx, kind: string, x: number, y: number, w: number, h: number, side: string): boolean {
  const wallTop = side === 'N';
  switch (kind) {
    case 'gcar': {
      const cols = ['#5a2a2a', '#26344e', '#38383e', '#6a6a62', '#2a4a3a', '#7a7468', '#4a3a2a', '#8a8a90'];
      drawCar(g, x + w / 2, y + h / 2, false, side === 'S' ? 1 : -1, cols[hash(x, y, 4) % cols.length]);
      return true;
    }
    case 'gpatrol':
      drawCarAt(g, x + w / 2, y + h / 2, side === 'S' ? Math.PI / 2 : -Math.PI / 2, MODELS.police.service!.color, 'police');
      return true;
    case 'glift': {
      // Up on a two-post lift: its shadow far off to the side, the arms under the sills, the yellow posts.
      const cx = x + w / 2, cy = y + h / 2;
      rect(g, 'rgba(0,0,0,0.4)', x + 6, y + 6, w - 3, h - 3);
      rect(g, '#3a3c42', x - 1, cy - 1, w + 2, 3);
      drawCarAt(g, cx, cy, side === 'S' ? Math.PI / 2 : -Math.PI / 2, MODELS.police.service!.color, 'police');
      for (const px of [x - 2, x + w - 2]) { rect(g, '#2a2410', px, cy - 5, 4, 10); rect(g, '#e8b828', px, cy - 5, 4, 8); rect(g, '#fbe08a', px, cy - 5, 4, 1); rect(g, '#1a1a1e', px, cy - 1, 4, 1); }
      return true;
    }
    case 'gopen': {
      // The bonnet up: the engine bare, one front wheel off and lying by the wing.
      const nose = side === 'S' ? 1 : -1;
      drawCarAt(g, x + w / 2, y + h / 2, nose * Math.PI / 2, '#3a4a6a');
      const ey = nose < 0 ? y + 4 : y + h - 13;
      rect(g, '#15161a', x + 5, ey, w - 10, 9); rect(g, '#6a6e78', x + 8, ey + 2, 8, 5); rect(g, '#9aa0a8', x + 9, ey + 3, 6, 1); rect(g, '#c83a2a', x + 6, ey + 6, 2, 2); rect(g, '#d8b040', x + 16, ey + 1, 2, 2);
      rect(g, '#5a6c92', x + 4, nose < 0 ? ey + 9 : ey - 3, w - 8, 3); rect(g, '#8a9cc0', x + 4, nose < 0 ? ey + 9 : ey - 3, w - 8, 1);
      disc(g, '#121214', x + 1, y + h / 2, 4); disc(g, '#8a8e96', x + 1, y + h / 2, 2); disc(g, '#2a2a2e', x + 1, y + h / 2, 1);
      return true;
    }
    case 'oilstain':
      g.fillStyle = 'rgba(14,14,18,0.45)';
      g.beginPath(); g.ellipse(x + w / 2, y + h / 2 + 2, 7, 5, 0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(14,14,18,0.3)';
      g.beginPath(); g.ellipse(x + w / 2 - 6, y + h / 2 - 5, 3, 2, 0, 0, Math.PI * 2); g.fill();
      return true;
    case 'workbench': {
      const by = wallTop ? y + 1 : y + 2;
      rect(g, 'rgba(0,0,0,0.35)', x + 1, by + 1, w - 1, 9);
      rect(g, '#4a3220', x, by, w, 9);
      rect(g, '#7a5634', x + 1, by + 1, w - 2, 7);
      for (let k = 6; k < w - 2; k += 6) rect(g, '#6a4a2c', x + k, by + 1, 1, 7);
      rect(g, '#5a5c64', x + 3, by + 2, 5, 4); rect(g, '#7a7c84', x + 4, by + 3, 3, 1);   // the vise
      rect(g, '#a82a22', x + w - 12, by + 2, 7, 4); rect(g, '#c8c0a8', x + w - 10, by + 2, 3, 1); // toolbox
      rect(g, '#8a7a3a', x + w / 2, by + 3, 3, 3);                                          // a can of nails
      return true;
    }
    case 'toolwall': {
      // Pegboard on the wall, the hammer, saw, spanners hung on it.
      const py = wallTop ? y : y + h - 2;
      rect(g, '#8a7254', x + 1, py, w - 2, 2);
      for (let k = 3; k < w - 3; k += 5) rect(g, k % 10 === 3 ? '#9aa0a8' : '#3a3a40', x + k, py, 2, 2);
      return true;
    }
    case 'gshelf':
      rect(g, 'rgba(0,0,0,0.35)', x + 2, y + 2, w - 2, h - 2);
      rect(g, '#5a5c64', x + 1, y + 1, w - 2, h - 2);
      for (let k = 2; k < h - 3; k += 5) {
        rect(g, '#8a7050', x + 2, y + k, w - 4, 4);        // boxes
        rect(g, '#6a5438', x + 2, y + k + 3, w - 4, 1);
      }
      rect(g, '#c8c8c0', x + 3, y + h - 5, 3, 3); rect(g, '#3a5a8a', x + 7, y + h - 5, 2, 3); // paint cans
      return true;
    case 'freezer':
      rect(g, 'rgba(0,0,0,0.35)', x + 2, y + 2, w - 2, h - 2);
      rect(g, '#b8b8b4', x + 1, y + 1, w - 2, h - 2);
      rect(g, '#d8d8d4', x + 2, y + 2, w - 4, h - 4);
      rect(g, '#8a8a88', x + 2, y + h / 2, w - 4, 1);
      return true;
    case 'wheater':
      disc(g, 'rgba(0,0,0,0.35)', x + w / 2 + 1, y + h / 2 + 1, 4);
      disc(g, '#9a9894', x + w / 2, y + h / 2, 4);
      disc(g, '#c4c2bc', x + w / 2 - 1, y + h / 2 - 1, 2);
      rect(g, '#b07a3a', x + w / 2, y, 1, 3);
      return true;
    case 'mower':
      rect(g, 'rgba(0,0,0,0.35)', x + 3, y + 4, 7, 7);
      rect(g, '#a82a22', x + 2, y + 3, 7, 6);
      disc(g, '#3a3a3e', x + 5, y + 6, 2);
      rect(g, '#2a2a2e', x + 5, y, 1, 3); rect(g, '#2a2a2e', x + 3, y, 5, 1);
      return true;
    case 'gbins':
      disc(g, '#1a1a1e', x + 3, y + 6, 3); disc(g, '#2a5a3a', x + 3, y + 6, 2);
      disc(g, '#1a1a1e', x + 8, y + 6, 3); disc(g, '#3a3a44', x + 8, y + 6, 2);
      return true;
    case 'bikes':
      // A bike on its stand, from above: the wheels are lines, the bars across.
      rect(g, '#1a1a1e', x + 5, y + 2, 2, 7); rect(g, '#1a1a1e', x + 5, y + h - 9, 2, 7);
      rect(g, '#2a6a9a', x + 5, y + 8, 2, h - 16);
      rect(g, '#3a3a40', x + 2, y + 5, 8, 1); rect(g, '#2a2420', x + 5, y + h / 2 + 2, 2, 2);
      return true;
  }
  return false;
}

/**
 * One tile of the dog-leg stair. Treads are lit by height: flight A climbs from this floor toward the
 * landing (lighter as it rises), flight B drops from this floor to the landing below (darker as it
 * sinks), so the plan reads which way each goes. A rail runs between them; the landing is plain.
 */
const STAIR_BASE = '#5a5468';
function paintStairTile(g: Ctx, b: Building, x: number, y: number) {
  const px = x * T;
  const py = y * T;
  const s = b.stair;
  if (!s) { rect(g, '#3e3a4c', px, py, T, T); return; }
  if (y === s.land) {
    rect(g, '#4a4658', px, py, T, T);
    rect(g, '#55516a', px + 1, py + 1, T - 2, T - 2);
    return;
  }
  const up = x === s.a;
  const n = s.rows.length * 4;
  const toLand = Math.sign(s.land - y);
  // Distance of the row from the entry end, 0 = first row walked onto from the corridor.
  const q = s.rows.length - 1 - s.rows.indexOf(y);
  rect(g, '#2a2636', px, py, T, T);
  for (let t = 0; t < 4; t++) {
    // Tread index from the corridor end: 0 … n-1 toward the landing.
    const kk = q * 4 + (toLand < 0 ? 3 - t : t);
    const h = (kk + 1) / n;
    const lift = up ? -0.08 + 0.3 * h : -0.08 - 0.4 * h;
    const ty = py + t * 3;
    rect(g, shade(STAIR_BASE, lift), px + 1, ty, T - 2, 2);
    // The riser faces down the slope: a dark lip on the lower side of each tread.
    rect(g, shade(STAIR_BASE, lift - 0.35), px + 1, toLand < 0 ? ty + 2 : ty, T - 2, 1);
  }
  // Rail between the flights, on A's side of the shared edge.
  const railX = s.a < s.b ? (s.a + 1) * T - 1 : s.a * T;
  if (up) { rect(g, '#2a2636', railX - (s.a < s.b ? 1 : -1), py, 1, T); rect(g, '#9a94b4', railX, py, 1, T); }
}

/**
 * Top floor: no flight up, so where it would be there is the open stairwell — a dark drop with the
 * flight from the floor below faint at the bottom, fenced by a balustrade toward the other flight and
 * the corridor. Open toward the landing: that is the way down, one walks from there onto the flight.
 */
function paintStairWell(g: Ctx, b: Building, x: number, y: number) {
  const s = b.stair!;
  const px = x * T;
  const py = y * T;
  rect(g, '#121019', px, py, T, T);
  const toLand = Math.sign(s.land - y);
  for (let t = 0; t < 4; t++) {
    const ty = py + t * 3;
    rect(g, shade(STAIR_BASE, -0.62), px + 2, ty, T - 4, 2);
  }
  // Shadow cast down into the well by its rims.
  rect(g, 'rgba(0,0,0,0.45)', px, py, T, 2);
  rect(g, 'rgba(0,0,0,0.45)', px, py, 2, T);
  const RAIL = '#9a94b4';
  const POST = '#c8c2dc';
  // Toward the other flight.
  const bx = s.b > s.a ? px + T - 2 : px;
  rect(g, '#2a2636', bx + (s.b > s.a ? -1 : 2), py, 1, T);
  rect(g, RAIL, bx, py, 2, T);
  // Toward the corridor (on the last row).
  if (y === s.rows[s.rows.length - 1]) {
    const ry = toLand > 0 ? py : py + T - 2;
    rect(g, '#2a2636', px, toLand > 0 ? ry + 2 : ry - 1, T, 1);
    rect(g, RAIL, px, ry, T, 2);
    rect(g, POST, px, ry, 2, 2);
    rect(g, POST, px + T - 2, ry, 2, 2);
  }
}

// ---- overlay: what's above the people (tree canopies, awnings) ----------------------------------------

/** A shop's awning over its door; `fold` 0 let down … 1 rolled up against the wall. */
export function drawAwning(g: Ctx, b: Building, vx: number, vy: number, fold: number) {
  if (!b.sign) return;
  const south = b.front === 'S';
  const x = (b.door.x - 1) * T - vx;
  const h = Math.round((T - 2) * (1 - fold) + 3 * fold);
  // It rolls toward the wall it hangs on.
  const y = (south ? (b.y + b.h) * T : b.y * T - h) - vy;
  const col = shade(b.sign.color, -0.6);
  for (let k = 0; k < 3 * T; k += 4) rect(g, k % 8 ? col : shade(col, -0.4), x + k, y, 4, h);
  rect(g, shade(col, -0.55), x, south ? y + h - 1 : y, 3 * T, 1);
  // Snow on the awning, the scalloped edge left bare.
  if (WINTER && h > 5) { rect(g, SNOW, x + 1, y + (south ? 0 : 2), 3 * T - 2, h - 3); rect(g, SNOW_HI, x + 1, y + (south ? 0 : 2), 3 * T - 2, 1); }
}

/** The flat view's trees (in relief they stand up as props instead). */
export function paintOverlay(city: City): HTMLCanvasElement {
  const [c, g] = canvas(MW * T, MH * T);
  for (const t of city.trees) {
    disc(g, 'rgba(0,0,0,0.35)', t.x + 4, t.y + 4, t.r);
    disc(g, '#12241a', t.x, t.y, t.r);
    disc(g, '#18301e', t.x - 1, t.y - 1, t.r - 2);
    for (let k = 0; k < 5; k++) {
      const hh = hash(k, Math.round(t.x), Math.round(t.y));
      disc(g, k % 2 ? '#1f3a26' : '#152a1c', t.x - t.r / 2 + (hh % t.r), t.y - t.r / 2 + ((hh >>> 6) % t.r), Math.max(2, Math.floor(t.r / 3)));
    }
    if (WINTER) snowCrown(g, t.x, t.y, t.r, Math.round(t.x) * 3 + Math.round(t.y));
  }
  void O;
  return c;
}

/** Snow caught in a crown: clumps on the boughs, more on the side the moon is on (north-west). */
export function snowCrown(g: Ctx, x: number, y: number, r: number, seed: number) {
  const n = Math.max(4, Math.round(r * 0.8));
  for (let k = 0; k < n; k++) {
    const hh = hash(k, seed, 7);
    const a = ((hh % 360) / 180) * Math.PI;
    const d = ((hh >>> 9) % 100) / 100 * (r - 2);
    const px = x + Math.cos(a) * d - r * 0.18;
    const py = y + Math.sin(a) * d - r * 0.18;
    const sz = 1 + ((hh >>> 17) % 2);
    disc(g, k % 3 ? SNOW : SNOW_LO, px, py, sz);
    if (sz > 1) rect(g, SNOW_HI, px - 1, py - 1, 2, 1);
  }
}

// ---- sprites --------------------------------------------------------------------------------------

export interface Look { coat: string; hair: string; skin: string; bald?: boolean; hat: 'hat' | 'hood' | 'cap' | 'beanie' | null; hatColor: string; umbrella: string | null }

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
  // A knitted cap from above: the round crown, a pompom on top, the turned-up band over the brow.
  beanie: { at: [3, 4], rows: ['.qq.', 'qPqq', 'qqqq', '.vv.'] },
};
/** Walk cycle: frame 0 stands, frames 1–8 are one full stride (left foot forward at 3, right at 7). */
export const WALK_FRAMES = 8;
/** Sprite grid: the 10×10 figure with a 2 px margin so feet and swinging arms fit outside it. */
const N = 14;
const M = 2;
/** One look has hundreds of frames, and a night's walk shows him thousands of looks: only the latest are kept. */
const spriteCache = new Lru<string, HTMLCanvasElement>(3000);
const shadowCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/** How the figure holds itself: standing, or sitting with the knees ahead; `hands` brings both hands in front. */
export type Body = 'stand' | 'sit';
/**
 * Turned freely, as the old top-down city games did: one figure drawn facing south and rotated to any
 * heading, cached in TURNS steps (11.25°). Heading θ: 0 is south, θ = atan2(-dx, dy).
 */
export const TURNS = 32;
export const headingOf = (dx: number, dy: number) => (!dx && !dy ? 0 : Math.atan2(-dx, dy));
export function octant(dx: number, dy: number): number { return turnStep(headingOf(dx, dy)); }
export function turnStep(th: number): number {
  return ((Math.round(th / ((Math.PI * 2) / TURNS)) % TURNS) + TURNS) % TURNS;
}
const stepAngle = (k: number) => (k * Math.PI * 2) / TURNS;
function sprite(p: Look, facing: number, frame: number, body: Body = 'stand', hands = false): HTMLCanvasElement {
  const head = p.hat === 'hat' ? 'hat' : p.hat === 'hood' ? 'hood' : p.hat === 'cap' ? 'cap' : p.hat === 'beanie' ? 'beanie' : p.bald ? 'bald' : 'hair';
  const hold = !!p.umbrella;
  const key = `${p.coat}${p.hair}${p.skin}${head}${p.hatColor}${facing}${frame}${hold}${body}${hands}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const grid: (string | null)[][] = Array.from({ length: N }, () => Array(N).fill(null));
  const col: Record<string, string> = {
    d: shade(p.coat, -0.35), c: p.coat, l: shade(p.coat, 0.16), h: p.hair, H: shade(p.hair, 0.22), s: p.skin, S: shade(p.skin, 0.15),
    B: shade(p.hatColor, -0.25), q: p.hatColor, Q: shade(p.hatColor, 0.18), v: shade(p.hatColor, -0.35), P: shade(p.hatColor, 0.6), f: '#24222c', t: '#34323e',
  };
  const put = (x: number, y: number, c: string) => { if (x + M >= 0 && y + M >= 0 && x + M < N && y + M < N) grid[y + M][x + M] = c; };
  // Drawn facing south (+y is forward). s: -1…1, how far the left leg is ahead.
  const s = frame === 0 ? 0 : Math.sin(((frame - 1) * Math.PI * 2) / WALK_FRAMES);
  const leg = Math.round(s * 3);
  if (body === 'sit') {
    // Thighs out in front of the coat, the knees a shade lighter, shoe tips past them.
    for (const x0 of [3, 5]) {
      for (const y of [8, 9]) { put(x0, y, col.t); put(x0 + 1, y, col.t); }
      put(x0, 10, col.f); put(x0 + 1, 10, col.f);
    }
  } else for (const [x0, d] of [[3, leg], [5, -leg]] as const) {
    // Trouser leg from the hips to the foot, then the shoe (only what sticks out of the coat shows).
    const fy = 4 + d;
    for (let y = Math.min(4, fy); y <= Math.max(5, fy + 1); y++) { put(x0, y, col.t); put(x0 + 1, y, col.t); }
    const toe = d >= 0 ? fy + 1 : fy;
    put(x0, toe, col.f); put(x0 + 1, toe, col.f);
  }
  BODY.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') put(x, y, col[ch]); }));
  // Arms hang along the coat's sides (seen from above they hide in its outline) and swing against
  // the legs: when the left foot is ahead the left hand goes back. Only the swung part shows past the
  // front or back of the coat: a sleeve, then the hand at its end.
  const arm = (x: number, a: number) => {
    if (a === 0) return;
    const dir = Math.sign(a);
    for (let k = 1; k <= Math.abs(a); k++) put(x, dir > 0 ? 7 + k : 3 - k, k === Math.abs(a) ? col.s : col.d);
  };
  const swing = Math.round(s * 2);
  if (hands) {
    // Forearms brought in over the lap: sleeve, then the hand.
    put(1, 8, col.d); put(2, 9, col.s);
    put(8, 8, col.d); put(7, 9, col.s);
  } else arm(0, -swing);
  if (hands) { /* both hands already placed */ } else if (hold) {
    // Umbrella hand: forearm up and forward, the fist under the canopy just ahead of the shoulder.
    put(9, 8, col.d);
    put(8, 8, col.s);
  } else arm(9, swing);
  const hd = HEADS[head];
  const isHead: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));
  hd.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { grid[y + hd.at[1] + M][x + hd.at[0] + M] = col[ch]; isHead[y + hd.at[1] + M][x + hd.at[0] + M] = true; } }));
  // A dark collar round the head, so grey hair on a grey coat still reads.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (!isHead[y][x] && grid[y][x] && grid[y][x] !== col.f && grid[y][x] !== col.t && grid[y][x] !== col.s && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isHead[y + dy]?.[x + dx])) grid[y][x] = shade(p.coat, -0.55);
  const [c, g] = canvas(N, N);
  const mid = (N - 1) / 2;
  // Turn about the grid's centre, eight ways: each screen pixel takes the body pixel it came from, so
  // the four straight sides are exact turns and the diagonals the nearest pixels of a 45° one.
  const th = stepAngle(facing);
  const cs = Math.round(Math.cos(th) * 1e6) / 1e6;
  const sn = Math.round(Math.sin(th) * 1e6) / 1e6;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const ru = x - mid;
      const rw = y - mid;
      const sx = Math.round(ru * cs + rw * sn + mid + 0.001);
      const sy = Math.round(-ru * sn + rw * cs + mid);
      const v = grid[sy]?.[sx];
      if (!v) continue;
      g.fillStyle = v;
      g.fillRect(x, y, 1, 1);
    }
  spriteCache.set(key, c);
  return c;
}

/** The same figure as a flat dark silhouette: its shadow moves its legs and arms with it. */
function shadowOf(sp: HTMLCanvasElement): HTMLCanvasElement {
  let sh = shadowCache.get(sp);
  if (!sh) {
    const [c, g] = canvas(N, N);
    g.drawImage(sp, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    shadowCache.set(sp, (sh = c));
  }
  return sh;
}

/**
 * A crowd is drawn in three passes so neighbours don't spoil each other: every shadow first, onto one
 * layer laid down once (two shadows overlapping don't darken twice, and none falls on a canopy), then
 * the bodies, then the umbrellas over all heads. 'all' draws one figure whole, for a lone one.
 */
export type FigurePass = 'all' | 'shadow' | 'body' | 'top';
let pass: FigurePass = 'all';
export function figurePass(p: FigurePass) { pass = p; }
/** How dark a figure's shadow is; the shadow pass draws solid and the layer is laid at this. */
export const SHADOW_ALPHA = 0.35;
function shadowAt(g: Ctx, img: HTMLCanvasElement, x: number, y: number, a: number) {
  if (pass === 'shadow') { g.drawImage(img, x, y); return; }
  if (pass !== 'all') return;
  const prev = g.globalAlpha;
  g.globalAlpha = prev * a;
  g.drawImage(img, x, y);
  g.globalAlpha = prev;
}

/** A person from above. (dx, dy) is where he faces; `phase` swings the feet. */
export function drawPerson(g: Ctx, px: number, py: number, p: Look, dx: number, dy: number, phase: number, moving: boolean, heading?: number) {
  const X = Math.round(px);
  const Y = Math.round(py);
  const facing = heading === undefined ? octant(dx, dy) : turnStep(heading);
  // phase: 2π per full stride.
  const frame = moving ? 1 + (((Math.floor((phase / (Math.PI * 2)) * WALK_FRAMES) % WALK_FRAMES) + WALK_FRAMES) % WALK_FRAMES) : 0;
  const sp = sprite(p, facing, frame);
  const prev = g.globalAlpha;
  shadowAt(g, shadowOf(sp), X - 7 + 2, Y - 7 + 2, SHADOW_ALPHA);
  if (pass === 'all' || pass === 'body') g.drawImage(sp, X - 7, Y - 7);
  if (p.umbrella && pass !== 'body') {
    // Held in the right hand: the canopy sits a little to that side and ahead, not on the head.
    const [ou, ow] = [1.5, 1];
    const th = stepAngle(facing);
    const [ox, oy] = [ou * Math.cos(th) - ow * Math.sin(th), ou * Math.sin(th) + ow * Math.cos(th)];
    const ux = Math.round(X + ox);
    const uy = Math.round(Y + oy);
    const um = umbrellaImg(p.umbrella);
    const R = UMB_R;
    shadowAt(g, umbrellaShadow(p.umbrella), ux - R + 3, uy - R + 3, 0.3);
    if (pass === 'all' || pass === 'top') g.drawImage(um, ux - R, uy - R);
  }
  g.globalAlpha = prev;
}

/** How far a sitter at a computer is drawn pulled in from his chair's middle toward the desk, px. */
const DESK_IN = 5;
/** What a monitor shows: a document, a form, a dark table, a photo — another every so often, lines scrolling. */
const SCREENS: { bg: string; ink: string }[] = [
  { bg: '#d8dce4', ink: '#6a7080' },
  { bg: '#6ab0ff', ink: '#e8f2ff' },
  { bg: '#24303e', ink: '#7ad08a' },
  { bg: '#e8e0c8', ink: '#8a7454' },
];
function screenAt(dot: (x: number, y: number, c: string, a?: number) => void, t: number, n: number) {
  // The monitor's lit face (as workdesk/odesk draw it): grid row 14 from where he sits pulled in, columns 2–7.
  const kind = SCREENS[(Math.floor((t + n * 5.3) / 9) + n) % SCREENS.length];
  const line = Math.floor(t * 1.5 + n);
  for (let x = 2; x <= 7; x++) {
    const h = ((x * 73856093) ^ ((line + x) * 19349663) ^ (n * 83492791)) >>> 0;
    dot(x, 14, h % 3 ? kind.bg : kind.ink);
  }
}

/**
 * Someone at something: sitting or standing still, with what they're doing in their hands — a book, a
 * plate, a glass, a pan, a cigarette, a phone at the ear, the shower running. `t` is real seconds (for
 * the little loops: a page turned, a glass raised, steam), `n` staggers people.
 */
export function drawBusy(g: Ctx, px: number, py: number, p: Look, dx: number, dy: number, act: string | undefined, body: Body, t: number, n: number, heading?: number, desk: [number, number] | null = null) {
  const facing = heading === undefined ? octant(dx, dy) : turnStep(heading);
  const handsActs = ['read', 'pc', 'eat', 'cook', 'chores', 'wash', 'serve', 'toilet', 'tv'];
  const hands = handsActs.includes(act ?? '');
  const lift = (period: number, len: number) => ((t + n * 1.37) % period) < len;
  let X = Math.round(px);
  let Y = Math.round(py);
  // At a desk he sits pulled in to it, the keyboard under his hands (`desk`: the way to it).
  if (desk) { X += desk[0] * DESK_IN; Y += desk[1] * DESK_IN; }
  // Headphones: the head nods to the beat.
  if (act === 'music' && Math.floor(t * 2.2 + n) % 2) { X += Math.round(-Math.sin(stepAngle(facing))); Y += Math.round(Math.cos(stepAngle(facing))); }
  const look = act === 'bath' ? { ...p, coat: shade(p.skin, -0.08), hat: null, umbrella: null } : { ...p, umbrella: null };
  const sp = sprite(look, facing, 0, body, hands);
  const prev = g.globalAlpha;
  shadowAt(g, shadowOf(sp), X - 7 + 2, Y - 7 + 2, SHADOW_ALPHA);
  if (pass !== 'all' && pass !== 'body') return;
  g.drawImage(sp, X - 7, Y - 7);
  // Body-grid point (south-facing, +y ahead) to the screen, turned like the sprite.
  const at = (x: number, y: number): [number, number] => {
    const u = x + M - (N - 1) / 2;
    const w = y + M - (N - 1) / 2;
    const th = stepAngle(facing);
    const [ru, rw] = [u * Math.cos(th) - w * Math.sin(th), u * Math.sin(th) + w * Math.cos(th)];
    return [Math.round(X - 7 + (N - 1) / 2 + ru), Math.round(Y - 7 + (N - 1) / 2 + rw)];
  };
  const dot = (x: number, y: number, c: string, a = 1) => { const [sx, sy] = at(x, y); g.globalAlpha = prev * a; rect(g, c, sx, sy, 1, 1); g.globalAlpha = prev; };
  const box = (x0: number, y0: number, x1: number, y1: number, c: string, a = 1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dot(x, y, c, a); };
  switch (act) {
    case 'read': {
      box(3, 9, 6, 10, '#d9d0b6');
      dot(4, 9, '#9a8f74'); dot(4, 10, '#9a8f74');
      if (lift(9, 0.4)) box(5, 9, 6, 10, '#f2ead4');
      break;
    }
    case 'pc': {
      if (!desk) {
        // A laptop on the lap: the hands take turns, the screen's light on the knees.
        if (Math.floor(t * 7 + n) % 2) dot(2, 10, p.skin); else dot(7, 10, p.skin);
        box(2, 11, 7, 11, '#8fc4ff', 0.25 + 0.1 * Math.sin(t * 5 + n));
        break;
      }
      // At the desk: sleeves out to the keyboard, the fingers on the keys — now one hand, now the other,
      // now and then a pause to read; the right hand goes to the mouse a while.
      const sleeve = shade(p.coat, -0.2);
      const beat = Math.floor(t * 6 + n * 3);
      const reading = (t + n * 2.3) % 7 < 1.6;
      const mouse = (t + n * 1.1) % 11 < 2.2;
      dot(2, 10, sleeve); dot(7, 10, sleeve); dot(2, 11, sleeve); dot(7, 11, sleeve);
      dot(3, 12, p.skin); dot(mouse ? 8 : 6, 12, p.skin);
      if (!reading && beat % 2) dot(3, 13, p.skin);
      if (!reading && !mouse && !(beat % 2)) dot(6, 13, p.skin);
      // The screen, on the desk beyond the keyboard: what is on it changes as he works.
      screenAt(dot, t, n);
      break;
    }
    case 'tv': dot(7, 9, '#1c1b22'); break;
    case 'eat': {
      box(3, 10, 6, 11, '#e8e4da');
      dot(4, 10, '#b5653a'); dot(5, 11, '#7a9a4a');
      // Now and then a forkful to the mouth.
      if (lift(4, 0.7)) { dot(7, 9, p.skin, 0); dot(6, 7, p.skin); dot(7, 8, shade(p.coat, -0.35)); }
      break;
    }
    case 'drink': {
      const up = lift(6, 1.2);
      const [gx, gy] = up ? [6, 7] : [7, 10];
      if (up) { dot(7, 8, shade(p.coat, -0.35)); }
      else { dot(8, 9, shade(p.coat, -0.35)); dot(7, 9, p.skin); }
      dot(gx, gy, '#d49a3a'); dot(gx, gy - 1 + (up ? 0 : 0), '#f3e3b0', 0.8);
      break;
    }
    case 'cook': {
      box(3, 10, 6, 12, '#2a2a30'); box(4, 11, 5, 11, '#6b5a40');
      dot(Math.floor(t * 3 + n) % 2 ? 4 : 5, 11, '#c9b089');
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.6 + k / 3 + n * 0.1) % 1;
        dot(4 + ((k * 2) % 3) - 1 + Math.round(ph * 2), 10 - Math.round(ph * 4), '#d8d8e0', 0.5 * (1 - ph));
      }
      break;
    }
    case 'chores': case 'wash': case 'serve': {
      // A cloth going to and fro.
      const k = Math.round(Math.sin(t * 2.4 + n) * 2);
      dot(4 + k, 10, '#e9e6dc'); dot(5 + k, 10, '#c9c6bc');
      break;
    }
    case 'toilet': {
      box(4, 9, 5, 9, '#202028');
      dot(4, 9, '#9fd0ff', 0.6 + 0.3 * Math.sin(t * 2 + n));
      break;
    }
    case 'phone': {
      dot(8, 5, shade(p.coat, -0.35)); dot(7, 5, p.skin); dot(7, 4, '#202028');
      if (lift(3, 1.5)) dot(7, 4, '#9fd0ff', 0.5);
      break;
    }
    case 'music': dot(2, 5, '#202028'); dot(7, 5, '#202028'); dot(3, 3, '#202028'); dot(4, 3, '#202028'); dot(5, 3, '#202028'); dot(6, 3, '#202028'); break;
    case 'smoke': {
      const up = lift(7, 1.5);
      const [ex, ey] = up ? [6, 7] : [8, 9];
      dot(up ? 7 : 8, 8, p.skin);
      dot(ex, ey, '#ff8a3a', up ? 1 : 0.5 + 0.3 * Math.sin(t * 4 + n));
      for (let k = 0; k < 4; k++) {
        const ph = (t * 0.35 + k / 4 + n * 0.13) % 1;
        dot(ex + Math.round(Math.sin(ph * 6 + k) * 1.5) - Math.round(ph * 3), ey - Math.round(ph * 6), '#c9c9d4', 0.45 * (1 - ph));
      }
      break;
    }
    case 'shop': if (lift(5, 1)) { dot(8, 8, shade(p.coat, -0.35)); dot(8, 9, p.skin); } break;
    case 'bath': {
      // Shower running: drops round him, a haze of steam.
      g.globalAlpha = prev * 0.18;
      disc(g, '#dfe8f0', X, Y, 7);
      g.globalAlpha = prev;
      for (let k = 0; k < 10; k++) {
        const h1 = Math.sin(k * 12.9898 + Math.floor(t * 8) * 78.233 + n) * 43758.5453;
        const r = h1 - Math.floor(h1);
        const h2 = Math.sin(k * 4.1 + Math.floor(t * 8) * 9.7 + n) * 9631.3;
        const q = h2 - Math.floor(h2);
        rect(g, '#bfe0ff', X - 6 + Math.floor(r * 13), Y - 6 + Math.floor(q * 13), 1, 1);
      }
      break;
    }
  }
}

/** Umbrella canopy seen from above: eight panels in two shades, a scalloped rim between the rib
 *  tips, light from the upper left, the ferrule in the middle. */
const UMB_R = 7;
const umbrellaCache = new Map<string, HTMLCanvasElement>();
function umbrellaImg(color: string): HTMLCanvasElement {
  let c = umbrellaCache.get(color);
  if (c) return c;
  const S = UMB_R * 2 + 1;
  const [cv, g] = canvas(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x - UMB_R;
      const dy = y - UMB_R;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      // Ribs every 45°; the rim reaches out at the rib tips and dips between them.
      const rim = UMB_R + 0.4 - 0.9 * (1 - Math.abs(Math.cos(a * 4)));
      if (r > rim) continue;
      const panel = Math.floor((a + Math.PI * 2) / (Math.PI / 4)) % 2;
      // Dome: lit toward the upper left, darker toward the rim.
      const lightK = (-(dx + dy) / (UMB_R * 2)) * 0.25 - (r / UMB_R) * 0.18 + (panel ? 0.06 : -0.06);
      // The edge: wet and catching the light on the lit side, in shade on the far one; a dark canopy
      // gets a brighter glint so it never melts into a dark wall or slush.
      const n = parseInt(color.slice(1), 16), lum = (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
      const edge = dx + dy < 0 ? shade(color, lum < 0.35 ? 0.55 : 0.3) : shade(color, lum < 0.35 ? 0.25 : -0.35);
      g.fillStyle = r > rim - 1 ? edge : shade(color, lightK);
      g.fillRect(x, y, 1, 1);
    }
  g.fillStyle = '#cfcab8';
  g.fillRect(UMB_R, UMB_R, 1, 1);
  umbrellaCache.set(color, cv);
  return cv;
}
const umbrellaShadowCache = new Map<string, HTMLCanvasElement>();
function umbrellaShadow(color: string): HTMLCanvasElement {
  let c = umbrellaShadowCache.get(color);
  if (c) return c;
  const src = umbrellaImg(color);
  const [cv, g] = canvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);
  umbrellaShadowCache.set(color, cv);
  return cv;
}

/**
 * How a sleeper lies under the cover, as rows from the shoulders to the feet, each [from, to] across the
 * bed (+ is the side he is turned to): on his back; on his side with the knees bent; curled up.
 */
const ASLEEP: [number, number][][] = [
  [[-3, 3], [-4, 4], [-4, 4], [-3, 3], [-3, 3], [-3, 3], [-3, 3], [-3, 3], [-3, 3], [-2, 2], [-2, 2], [-2, 2], [-2, 2], [-3, 3], [-3, 3]],
  [[-2, 2], [-3, 3], [-3, 3], [-3, 2], [-3, 2], [-4, 2], [-4, 3], [-3, 5], [-2, 5], [-2, 5], [-3, 3], [-4, 1], [-4, 0], [-4, 0]],
  [[-2, 2], [-3, 3], [-4, 3], [-4, 3], [-4, 4], [-4, 5], [-3, 5], [-3, 5], [-4, 3], [-4, 1]],
];
/**
 * Asleep in a bed: the head on the pillow at `side` (toward the headboard), a shoulder and an arm out of
 * the cover, the body a shape under it no longer than he is, whatever the bed. The shape is light and
 * shade laid over the bed as drawn, so it takes the blanket's own colour; `throwOver` is a blanket of his
 * own, for a sofa. `span` is the bed's length in tiles, (px, py) the middle of his place on it. The coat's
 * colour is what he sleeps in. Every half minute or so he turns over.
 */
export function drawLying(g: Ctx, px: number, py: number, p: Look, side: 'N' | 'S' | 'W' | 'E', t = 0, n = 0, span = 3, throwOver: string | null = null) {
  if (pass !== 'all' && pass !== 'body') return;
  const X = Math.round(px);
  const Y = Math.round(py);
  // (ux, uy): toward the head; (vx, vy): across the bed.
  const [ux, uy] = side === 'N' ? [0, -1] : side === 'S' ? [0, 1] : side === 'W' ? [-1, 0] : [1, 0];
  const [vx, vy] = [-uy, ux];
  const prev = g.globalAlpha;
  const turn = Math.floor((t + n * 7.3) / 30) % 5; // 0 on the back, 1 / 2 on either side, 3 / 4 curled up
  const lean = turn % 2 ? -1 : 1;
  const pose = (turn + 1) >> 1;
  // On a full-length bed he stretches out a little more: the same shape, drawn out at the legs and the waist.
  const rows = span >= 3 && !throwOver ? ASLEEP[pose].flatMap((r, i) => ([[8, 10, 11, 12], [4, 5, 8], [4, 6]][pose].includes(i) ? [r, r] : [r])) : ASLEEP[pose];
  /** A pixel at `a` along (toward the head, from the bed's middle) and `b` across, toward the side he is turned to. */
  const dot = (a: number, b: number, c: string, al = 1) => { g.globalAlpha = prev * al; rect(g, c, X + ux * a + vx * b * lean, Y + uy * a + vy * b * lean, 1, 1); g.globalAlpha = prev; };
  const area = (a0: number, a1: number, b0: number, b1: number, c: string, al = 1) => { for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) dot(a, b, c, al); };
  // The middle of the head, on the pillow; the edge of the cover, below the shoulders.
  const h = Math.round((span * T) / 2) - (span >= 3 ? 7 : 5);
  const top = h - 3;
  const edge = span >= 3 ? top - 3 : top - 2;
  const inBody = (a: number, b: number) => { const r = rows[top - a]; return !!r && b >= r[0] && b <= r[1]; };
  const shirt = p.coat, shirtLo = shade(p.coat, -0.3);
  if (throwOver) area(top - rows.length - 1, edge, -5, 5, throwOver);
  rows.forEach(([b0, b1], i) => {
    const a = top - i;
    for (let b = b0 - 1; b <= b1 + 1; b++) {
      // Lit from the upper left of the screen: which edge of the shape this pixel is on.
      const at = (sx: number, sy: number) => inBody(a + sx * ux + sy * uy, b + (sx * vx + sy * vy) * lean);
      if (!inBody(a, b)) { if (Math.abs(b) <= 5 && (at(-1, 0) || at(0, -1))) dot(a, b, '#000', 0.3); continue; }
      const lo = !at(1, 0) || !at(0, 1), hi = !at(-1, 0) || !at(0, -1);
      if (a > edge) dot(a, b, lo ? shirtLo : shirt);
      else dot(a, b, lo ? '#000' : '#fff', lo ? 0.34 : hi ? 0.3 : 0.13);
    }
  });
  // The chest rises and falls.
  if (Math.sin(t * 1.4 + n) > 0) area(edge - 3, edge - 2, -1, 1, '#fff', 0.1);
  // The cover's turned-down edge.
  for (let b = -5; b <= 5; b++) { dot(edge, b, '#fff', 0.35); dot(edge - 1, b, '#000', 0.2); }
  const skinLo = shade(p.skin, -0.2);
  if (turn === 0) {
    // An arm out over the cover, the hand on the chest.
    area(edge - 1, edge, 3, 4, shirt); area(edge - 2, edge - 2, 2, 4, shirt); area(edge - 3, edge - 3, 2, 3, shirtLo);
    area(edge - 3, edge - 2, 0, 1, p.skin); dot(edge - 3, 0, skinLo);
  } else {
    // The arm bent in front of him, the hand by the face.
    area(top - 1, top, 3, 4, shirtLo); dot(top + 1, 4, p.skin); dot(top + 1, 3, skinLo);
  }
  // The head: a dent in the pillow, hair, the face up or to the side.
  const hair = p.bald ? shade(p.skin, -0.05) : p.hair;
  area(h - 2, h + 2, -3, 3, '#000', 0.14);
  area(h - 2, h + 2, -1, 1, hair); area(h - 1, h + 1, -2, 2, hair);
  dot(h + 1, 0, shade(hair, 0.22)); dot(h + 1, -1, shade(hair, 0.22));
  if (turn === 0) {
    area(h - 2, h, -1, 1, p.skin);
    dot(h, -1, shade(p.skin, -0.4)); dot(h, 1, shade(p.skin, -0.4)); dot(h - 2, 0, skinLo);
  } else {
    area(h - 1, h + 1, 2, 2, p.skin); dot(h - 1, 1, p.skin); dot(h - 2, 1, p.skin);
    dot(h, 2, shade(p.skin, -0.4));
  }
}

/** A body on the floor, lying across: arms flung out, a dark pool spreading from the head. */
export type CorpsePose = 'sprawl' | 'back' | 'face' | 'curled' | 'slumped';
type Dir = 'N' | 'S' | 'W' | 'E';
const DIRS: Record<Dir, [number, number]> = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };

/**
 * How a body can lie on a tile so nothing of it goes into a wall or under furniture: `free(dx, dy)` says
 * whether the tile that far off is open floor. `side` is toward the head (for `slumped`, toward the wall
 * he sits against). Each pose takes the tiles it reaches into: flung out (sprawl) the head and feet
 * tiles and both sides; on the back or face down the head and feet tiles; curled up, one of them;
 * slumped against a wall, the wall behind and open floor before. Null: no pose fits there.
 */
export function fitCorpse(free: (dx: number, dy: number) => boolean, pick: <T>(xs: readonly T[]) => T): { side: Dir; pose: CorpsePose } | null {
  const fits: { side: Dir; pose: CorpsePose }[] = [];
  for (const side of ['N', 'S', 'W', 'E'] as Dir[]) {
    const [ux, uy] = DIRS[side];
    const [vx, vy] = [-uy, ux];
    const head = free(ux, uy), feet = free(-ux, -uy), l = free(vx, vy), r = free(-vx, -vy);
    if (head && feet && l && r) fits.push({ side, pose: 'sprawl' });
    if (head && feet) fits.push({ side, pose: 'back' }, { side, pose: 'face' });
    if (head) fits.push({ side, pose: 'curled' });
    if (!head && feet) fits.push({ side, pose: 'slumped' });
  }
  return fits.length ? pick(fits) : null;
}

/** A body on the floor of tile (px, py) in one of the poses above; a dark pool spreading from the head. */
export function drawCorpse(g: Ctx, px: number, py: number, side: Dir, p: { coat: string; skin: string; hair: string; bald?: boolean }, pose: CorpsePose = 'sprawl',
  /** `seed` shapes the blood (each body its own); `free` (as fitCorpse's) keeps it to open floor. */
  opt: { seed?: number; free?: (dx: number, dy: number) => boolean; /** The body gone: only what it left on the floor. */ gone?: boolean; /** No blood: strangled. */ dry?: boolean } = {}) {
  const X = Math.round(px);
  const Y = Math.round(py);
  // (ux, uy) toward the head, (wx, wy) across the body.
  const [ux, uy] = DIRS[side];
  const [wx, wy] = [-uy, ux];
  const dot = (a: number, b: number, c: string) => { if (opt.gone) return; g.fillStyle = c; g.fillRect(X + ux * a + wx * b, Y + uy * a + wy * b, 1, 1); };
  const area = (a0: number, a1: number, b0: number, b1: number, c: string) => { for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) dot(a, b, c); };
  let st = ((opt.seed ?? 1) * 2654435761) >>> 0;
  const rnd = () => { st = (Math.imul(st ^ (st >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return st / 4294967296; };
  const blob = (a: number, b: number, ra: number, rb: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(X + ux * a + wx * b, Y + uy * a + wy * b, Math.max(0.8, uy ? rb : ra), Math.max(0.8, uy ? ra : rb), 0, 0, Math.PI * 2);
    g.fill();
  };
  /**
   * The blood about (a, b), roughly `ra` along by `rb` across, never twice the same: a pool of a few
   * run-together blobs, its size anything from a stain to a wide pool, darker where it has gathered;
   * sometimes a smear where he slid or was moved, a scatter of drops. Only on open floor (opt.free).
   */
  const pool = (a: number, b: number, ra: number, rb: number) => {
    if (opt.dry) return;
    g.save();
    if (opt.free) {
      g.beginPath();
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if ((dx === 0 && dy === 0) || opt.free(dx, dy)) g.rect(X - T / 2 + dx * T, Y - T / 2 + dy * T, T, T);
      g.clip();
    }
    const k = 0.7 + rnd() * 0.9;
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const da = (rnd() - 0.5) * ra * 0.9, db = (rnd() - 0.5) * rb * 0.9;
      blob(a + da, b + db, ra * k * (0.5 + rnd() * 0.5), rb * k * (0.5 + rnd() * 0.5), '#3a0408');
    }
    blob(a, b, ra * k * 0.45, rb * k * 0.45, '#2a0206');
    blob(a + (rnd() - 0.5) * 2, b + (rnd() - 0.5) * 2, ra * k * 0.25, rb * k * 0.2, '#5a0a10');
    if (rnd() < 0.35) {
      // A smear away from the pool.
      const dir = rnd() < 0.5 ? -1 : 1, len = 4 + Math.floor(rnd() * 6);
      for (let i = 0; i < len; i++) blob(a - i * 0.8, b + dir * (rb * k + i * 0.5), 1.1, 0.8, i % 3 ? '#3a0408' : '#4a0610');
    }
    const drops = Math.floor(rnd() * 7);
    for (let i = 0; i < drops; i++) {
      const ang = rnd() * Math.PI * 2, r = ra * k + 2 + rnd() * 6;
      g.fillStyle = rnd() < 0.5 ? '#3a0408' : '#5a0a10';
      g.fillRect(Math.round(X + ux * (a + Math.cos(ang) * r) + wx * (b + Math.sin(ang) * r)), Math.round(Y + uy * (a + Math.cos(ang) * r) + wy * (b + Math.sin(ang) * r)), 1, 1);
    }
    g.restore();
  };
  const shadow = (a0: number, a1: number, b0: number, b1: number) => {
    if (opt.gone) return;
    const xs = [X + ux * a0 + wx * b0, X + ux * a1 + wx * b1], ys = [Y + uy * a0 + wy * b0, Y + uy * a1 + wy * b1];
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(Math.min(...xs), Math.min(...ys), Math.abs(xs[1] - xs[0]) + 1, Math.abs(ys[1] - ys[0]) + 1);
  };
  const coat = p.coat;
  const dark = shade(coat, -0.4);
  const fold = shade(coat, -0.15);
  const trousers = '#23202a';
  const shoe = '#141014';
  const hair = p.bald ? shade(p.skin, -0.05) : p.hair;
  switch (pose) {
    case 'sprawl':
      // Flung out: legs apart, one bent, an arm up past the head and one out to the side.
      pool(8, 2, 8, 6);
      shadow(-10, 9, -3, 3);
      area(-9, -3, 1, 2, trousers); area(-9, -6, -2, -1, trousers); area(-5, -3, -3, -2, trousers);
      area(-10, -10, 1, 2, shoe); area(-7, -7, -3, -2, shoe);
      area(-3, 4, -3, 3, coat); area(-3, 4, 3, 3, dark); area(0, 0, -3, 3, fold);
      area(3, 4, -6, -4, coat); area(5, 7, -7, -6, coat); dot(8, -7, p.skin); dot(8, -8, p.skin);
      area(1, 2, 4, 6, coat); area(-1, 0, 7, 7, coat); dot(-2, 7, p.skin);
      area(5, 8, -2, 2, hair); area(6, 7, 2, 2, shade(p.skin, -0.1)); dot(5, 2, p.skin); area(9, 9, -1, 1, shade(hair, -0.3));
      break;
    case 'back':
      // On his back, straight, arms by his sides, the face up; the pool under the head.
      pool(7, 0, 6, 4);
      shadow(-11, 9, -4, 4);
      area(-10, -3, -2, -1, trousers); area(-10, -3, 1, 2, trousers);
      area(-11, -11, -2, -1, shoe); area(-11, -11, 1, 2, shoe);
      area(-3, 4, -3, 3, coat); area(-3, 4, 3, 3, dark); area(1, 1, -3, 3, fold);
      area(-2, 3, -4, -4, coat); area(-2, 3, 4, 4, dark); dot(-3, -4, p.skin); dot(-3, 4, p.skin);
      area(5, 8, -2, 2, p.skin); area(8, 9, -2, 2, hair); area(5, 8, -2, -2, hair); area(5, 8, 2, 2, hair);
      dot(6, -1, shade(p.skin, -0.35)); dot(6, 1, shade(p.skin, -0.35));
      break;
    case 'face':
      // Face down, arms up over the head as he fell; only hair shows.
      pool(6, -3, 5, 4);
      shadow(-11, 11, -4, 4);
      area(-10, -3, -2, -1, trousers); area(-9, -3, 1, 2, trousers);
      area(-11, -11, -2, -1, shoe); area(-10, -10, 1, 2, shoe);
      area(-3, 4, -3, 3, coat); area(-3, 4, -3, -3, dark); area(0, 0, -3, 3, fold);
      area(4, 9, -4, -3, coat); area(4, 8, 3, 4, coat); dot(10, -3, p.skin); dot(9, 4, p.skin);
      area(5, 8, -2, 2, hair); area(5, 5, -2, 2, shade(hair, -0.3));
      break;
    case 'curled':
      // On his side, knees drawn up: small, all on his own tile but the head.
      pool(7, 2, 4, 4);
      shadow(-6, 8, -4, 5); // all inside its own tile but the head
      area(-2, 4, -3, 1, coat); area(-2, 4, -3, -3, dark); area(1, 1, -3, 1, fold);
      area(-5, -3, -2, 3, trousers); area(-6, -5, 2, 4, trousers); area(-6, -6, 4, 5, shoe);
      area(1, 3, 2, 3, coat); dot(1, 4, p.skin);
      area(5, 7, -2, 1, hair); area(6, 7, 1, 1, shade(p.skin, -0.1)); dot(5, 1, p.skin);
      break;
    case 'slumped':
      // Sat against the wall behind him (the head's side), chin on the chest, legs out across the floor.
      pool(-3, 4, 3, 4);
      shadow(-11, 5, -4, 4);
      area(-10, -1, -2, -1, trousers); area(-9, -1, 1, 2, trousers);
      area(-11, -11, -2, -1, shoe); area(-10, -10, 1, 2, shoe);
      area(0, 4, -3, 3, coat); area(0, 4, 3, 3, dark); area(2, 2, -3, 3, fold);
      area(-1, 2, -4, -4, coat); area(-1, 2, 4, 4, dark); dot(-1, -1, p.skin); dot(-1, 1, p.skin);
      area(2, 5, -1, 3, hair); area(2, 2, 0, 2, shade(p.skin, -0.1));
      break;
  }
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
const carSprites = new Map<string, HTMLCanvasElement>();
/**
 * A car of this model and colour seen from above, nose to +x: a picture 56×28 with its middle at (28, 14).
 * Painted once per model and colour, then only turned.
 */
function carSprite(model: ModelId, color: string): HTMLCanvasElement {
  const key = `${model}:${color}`;
  let c = carSprites.get(key);
  if (c) return c;
  const [cv, g] = canvas(56, 28);
  const C = color;
  const { hl, hw } = MODELS[model];
  const r = (col: string, x: number, y: number, w: number, h: number) => rect(g, col, x + 28, y + 14, w, h);
  const GLASS = '#141a24';
  const glass = (x0: number, x1: number, col = GLASS) => r(col, x0, -hw + 2, x1 - x0, 2 * hw - 4);
  const roof = (x0: number, x1: number, col = C) => {
    r(shade(col, 0.06), x0, -hw + 2, x1 - x0, 2 * hw - 4);
    r(shade(col, 0.16), x0 + 1, -hw + 3, x1 - x0 - 2, 1);
    // The side windows along its edges.
    r(GLASS, x0, -hw + 1, x1 - x0, 1);
    r(GLASS, x0, hw - 2, x1 - x0, 1);
  };
  const seam = (x: number) => r(shade(C, -0.2), x, -hw + 1, 1, 2 * hw - 2);
  const rails = (x0: number, x1: number) => { r('#2a2a30', x0, -hw + 3, x1 - x0, 1); r('#2a2a30', x0, hw - 4, x1 - x0, 1); };
  const mirrors = (x: number) => { r(shade(C, -0.4), x, -hw - 1, 2, 1); r(shade(C, -0.4), x, hw, 2, 1); };
  // Shadow, sill, body, the light along its top edge; lamps at both ends.
  if (model === 'hyper' || model === 'roadster') {
    paintDream(r, model, C, hl, hw);
    carSprites.set(key, cv);
    return cv;
  }
  if (model === 'plow') {
    paintPlow(r, C, hl, hw);
    carSprites.set(key, cv);
    return cv;
  }
  r('rgba(0,0,0,0.4)', -hl + 1, -hw + 2, 2 * hl + 2, 2 * hw);
  r(shade(C, -0.45), -hl, -hw, 2 * hl, 2 * hw);
  r(C, -hl + 1, -hw + 1, 2 * hl - 2, 2 * hw - 2);
  r(model === 'luxury' ? '#a8a49c' : shade(C, 0.12), -hl + 2, -hw + 1, 2 * hl - 4, 1);
  switch (model) {
    case 'compact':
      seam(3); glass(6, 10); r('#3a4a60', 7, -hw + 3, 1, 4); roof(-13, 6); glass(-16, -13);
      mirrors(5);
      break;
    case 'sedan':
      seam(6); glass(9, 13); r('#3a4a60', 10, -7, 1, 5); roof(-11, 9); glass(-14, -11);
      if (C === '#c8a030') { r('#141414', -4, -2, 5, 4); r('#e8d070', -3, -1, 3, 2); }
      break;
    case 'wagon':
      seam(4); glass(10, 14); r('#3a4a60', 11, -7, 1, 5); roof(-20, 10); glass(-22, -20); rails(-19, 9);
      mirrors(9);
      break;
    case 'van':
      // A short nose, the glass right behind it, and the long box of the body under a ribbed roof.
      r(shade(C, 0.1), -hl + 1, -hw + 1, 36, 2 * hw - 2);
      for (let x = -18; x < 12; x += 6) r(shade(C, -0.1), x, -hw + 2, 1, 2 * hw - 4);
      r(shade(C, -0.3), -hl, -1, 1, 2);
      // The technicians' own: a blue band down each side of the roof.
      if (C === CRIME_VAN) for (const y of [-hw + 2, hw - 4]) r('#2a4a8a', -hl + 2, y, 34, 2);
      // The armed squad's: a white word's worth of dashes along the roof, the light bar over the glass.
      if (C === SWAT_VAN) { for (let i = 0; i < 4; i++) r('#c8ced8', -14 + i * 5, -2, 3, 4); r('#5a1a1a', 11, -6, 2, 6); r('#1a2a5a', 11, 0, 2, 6); }
      glass(14, 18); r('#3a4a60', 15, -7, 1, 5);
      r(GLASS, 8, -hw + 1, 6, 1); r(GLASS, 8, hw - 2, 6, 1);
      mirrors(16);
      break;
    case 'pickup':
      seam(6); glass(10, 14); r('#3a4a60', 11, -7, 1, 5); roof(3, 10); glass(1, 3);
      // The open bed: its floor, the ribs, the tailgate.
      r(shade(C, -0.55), -hl + 2, -hw + 2, 21, 2 * hw - 4);
      for (const x of [-17, -12, -7, -2]) r(shade(C, -0.4), x, -hw + 3, 1, 2 * hw - 6);
      r(shade(C, -0.2), -hl + 1, -hw + 1, 1, 2 * hw - 2);
      mirrors(9);
      break;
    case 'suv':
      seam(2); glass(7, 11); r('#3a4a60', 8, -7, 1, 5); roof(-18, 7); glass(-20, -18); rails(-17, 6);
      // The spare wheel on the back door.
      r('#141418', -hl - 1, -3, 2, 6); r('#2a2a30', -hl - 1, -2, 1, 4);
      mirrors(6);
      break;
    case 'coupe': {
      // A long bonnet, the cabin set back, a fastback; two stripes nose to tail; a lip spoiler.
      const stripe = (x0: number, x1: number) => { r(shade(C, 0.4), x0, -2, x1 - x0, 1); r(shade(C, 0.4), x0, 1, x1 - x0, 1); };
      seam(-3); glass(1, 5); r('#3a4a60', 2, -6, 1, 4); roof(-8, 1); glass(-14, -8, '#1c2430');
      stripe(5, hl - 1); stripe(-8, 1); stripe(-hl + 1, -14);
      r(shade(C, -0.55), -hl + 1, -hw + 1, 1, 2 * hw - 2);
      mirrors(0);
      break;
    }
    case 'truck': {
      // A small cab up front in the firm's colour, a cream box behind it with its ribs and rear doors.
      const BOX = '#d8d4c8';
      glass(15, 19); r('#3a4a60', 16, -7, 1, 5); roof(9, 15);
      r(shade(BOX, -0.45), -hl, -hw, 33, 2 * hw);
      r(BOX, -hl + 1, -hw + 1, 31, 2 * hw - 2);
      r(shade(BOX, 0.3), -hl + 2, -hw + 1, 29, 1);
      for (let x = -19; x < 6; x += 5) r(shade(BOX, -0.12), x, -hw + 2, 1, 2 * hw - 4);
      r(shade(BOX, -0.35), -hl, -1, 1, 2);
      r('#141418', 8, -hw, 1, 2 * hw);
      mirrors(17);
      break;
    }
    case 'ambulance': {
      // A white box van: red bands along both sides, a red cross on the roof, the light bar up front.
      const RED = '#b82828';
      r(shade(C, 0.04), -hl + 1, -hw + 1, 38, 2 * hw - 2);
      r(RED, -hl + 1, -hw + 1, 2 * hl - 2, 1);
      r(RED, -hl + 1, hw - 2, 2 * hl - 2, 1);
      r(RED, -8, -1, 8, 2);
      r(RED, -5, -4, 2, 8);
      glass(15, 19); r('#3a4a60', 16, -7, 1, 5);
      r('#2a2a30', 11, -7, 3, 14); r('#6a1a1a', 12, -6, 1, 6); r('#1a2a6a', 12, 0, 1, 6);
      mirrors(17);
      break;
    }
    case 'police':
      // Navy with a white roof and white doors' tops, the light bar across the roof.
      seam(6); glass(9, 13); r('#3a4a60', 10, -7, 1, 5); roof(-11, 9, '#d8d8dc'); glass(-14, -11);
      r('#2a2a30', -1, -8, 3, 16); r('#6a1a1a', 0, -7, 1, 7); r('#1a2a6a', 0, 0, 1, 7);
      break;
    case 'luxury':
      seam(1); glass(8, 12); r('#3a4a60', 9, -7, 1, 5); roof(-14, 8); glass(-17, -14);
      r(shade(C, -0.1), -3, -hw + 2, 1, 2 * hw - 4);
      r('#b8b4a8', hl - 1, -4, 1, 8);
      r('#d8d4c8', hl - 3, 0, 1, 1);
      mirrors(7);
      break;
  }
  r('#cfc8a8', hl - 2, -hw + 2, 2, 3);
  r('#cfc8a8', hl - 2, hw - 5, 2, 3);
  r('#6a1a1a', -hl, -hw + 2, 1, 3);
  r('#6a1a1a', -hl, hw - 5, 1, 3);
  carSprites.set(key, cv);
  return cv;
}

type Px = (col: string, x: number, y: number, w: number, h: number) => void;
/**
 * The two dream cars, shaped rather than boxed: a body column by column, narrowing to the nose (and a
 * little at the tail), wide tyres showing at its sides, then each one's own make-up.
 */
function paintDream(r: Px, model: 'hyper' | 'roadster', C: string, hl: number, hw: number) {
  const nose = model === 'hyper' ? 6 : 3;
  const half = (x: number, grow: number) => {
    let cut = x > hl - nose - 1 ? Math.ceil((x - (hl - nose - 1)) * (model === 'hyper' ? 0.85 : 0.7)) : 0;
    if (x < -hl + (model === 'roadster' ? 2 : 1)) cut = Math.max(cut, 1);
    return hw + grow - cut;
  };
  const shape = (col: string, grow: number, dx = 0, dy = 0) => {
    for (let x = -hl - grow; x < hl + grow; x++) { const h = half(Math.max(-hl, Math.min(hl - 1, x)), grow); r(col, x + dx, -h + dy, 1, 2 * h); }
  };
  const TYRE = '#0c0c10';
  const RIM = '#9a9aa4';
  // The shadow on the road, the tyres (only their outer edge shows), the body with its dark sill.
  shape('rgba(0,0,0,0.45)', 0, 1, 2);
  const wheels = model === 'hyper' ? [[9, 6], [-17, 7]] : [[10, 5], [-15, 5]];
  for (const [x, w] of wheels) for (const sd of [-1, 1]) { r(TYRE, x, sd < 0 ? -hw - 1 : hw - 1, w, 2); r(RIM, x + 2, sd < 0 ? -hw - 1 : hw, 2, 1); }
  shape(shade(C, -0.5), 0);
  shape(C, -1);
  // The gloss: a hard light along the near edge, a softer one on the far side, a glint across.
  for (let x = -hl + 2; x < hl - nose; x++) r(shade(C, 0.3), x, -half(x, 0) + 1, 1, 1);
  r(shade(C, -0.15), -hl + 3, hw - 2, 2 * hl - nose - 4, 1);
  if (model === 'hyper') {
    // Bonnet: two creases running back from the nose, a twin vent.
    r(shade(C, 0.22), 9, -4, hl - 12, 1);
    r(shade(C, 0.22), 9, 3, hl - 12, 1);
    r(shade(C, -0.5), 13, -2, 4, 1);
    r(shade(C, -0.5), 13, 1, 4, 1);
    r(shade(C, 0.5), 15, -7, 3, 1);
    // The cockpit: a dark tinted canopy, narrower at its front, a black roof, streaks of light on the glass.
    r('#12161e', 3, -6, 6, 12);
    r('#12161e', 9, -4, 1, 8);
    r('#1a1c24', -4, -6, 7, 12);
    r('#3e4e6a', 5, -5, 1, 3);
    r('#3e4e6a', 7, -3, 1, 2);
    r('#2c3446', -2, -5, 4, 1);
    // Air intakes behind the doors.
    r(TYRE, -8, -hw + 1, 4, 2);
    r(TYRE, -8, hw - 3, 4, 2);
    // Louvres over the engine behind his back.
    for (let x = -16; x <= -6; x += 2) r(shade(C, -0.45), x, -5, 1, 10);
    // A wing on struts at the back, wider than the body; a lit bar across the tail.
    r('#16161a', -hl + 1, -hw - 1, 2, 2 * hw + 2);
    r(shade(C, -0.3), -hl + 1, -hw, 1, 2 * hw);
    r('#c01820', -hl, -hw + 3, 1, 2 * hw - 6);
    // Slim slanted lamps at the nose.
    for (const sd of [-1, 1]) { r('#e8f0ff', hl - 5, sd < 0 ? -hw + 2 : hw - 3, 3, 1); r('#e8f0ff', hl - 4, sd < 0 ? -hw + 3 : hw - 4, 2, 1); }
  } else {
    // A long bonnet with a raised middle and side louvres; round lamps.
    r(shade(C, 0.16), 6, -1, hl - 8, 2);
    for (const sd of [-1, 1]) { r(shade(C, -0.45), 12, sd < 0 ? -6 : 5, 4, 1); r('#ece6d0', hl - 3, sd < 0 ? -6 : 4, 2, 2); }
    // The windscreen in its chrome frame, then the open cockpit: cognac leather seats, the wheel.
    r('#d8d8d0', 3, -7, 1, 14);
    r('#2a3a50', 4, -6, 2, 12);
    r('#2a1a14', -8, -6, 11, 12);
    for (const y of [-5, 1]) { r('#a8703e', -7, y, 5, 4); r('#d09a5a', -7, y, 1, 4); r('#c88a4c', -3, y + 1, 1, 2); }
    r('#3a2a20', -6, -1, 6, 2);
    r('#141414', 0, -5, 1, 4);
    // Two humps behind the seats, a chrome strip on the boot, round tail lamps.
    for (const y of [-5, 1]) { r(shade(C, 0.18), -13, y, 5, 4); r(shade(C, 0.4), -13, y, 5, 1); }
    r('#d8d8d0', -hl + 2, -2, 2, 4);
    r('#c01820', -hl, -6, 1, 2);
    r('#c01820', -hl, 4, 1, 2);
  }
}

/**
 * The plow from above, nose to +x: the salt spreader's open bed behind (grey sand, a fan at the tail),
 * the orange cab with its windscreen and the beacon bar, the wide steel blade set at a slant in front.
 */
function paintPlow(r: Px, C: string, hl: number, hw: number) {
  r('rgba(0,0,0,0.4)', -hl + 1, -hw + 2, 2 * hl + 2, 2 * hw);
  // The bed: steel sides, the load of sand and salt, a little snow on it.
  r('#2e3036', -hl, -hw, 2 * hl - 13, 2 * hw);
  r('#5a5c64', -hl + 1, -hw + 1, 2 * hl - 15, 2 * hw - 2);
  r('#8a7a5a', -hl + 3, -hw + 3, 2 * hl - 19, 2 * hw - 6);
  for (let k = 0; k < 9; k++) r(k % 3 ? '#a8987a' : '#e4e6ec', -hl + 4 + ((k * 7) % (2 * hl - 21)), -hw + 4 + ((k * 5) % (2 * hw - 8)), 1, 1);
  // The spinner at the tail that throws the salt.
  r('#1e2026', -hl - 2, -3, 2, 6);
  r('#d8a030', -hl - 2, -1, 2, 2);
  // The cab.
  const cx0 = hl - 14;
  r(shade(C, -0.45), cx0, -hw, 12, 2 * hw);
  r(C, cx0 + 1, -hw + 1, 10, 2 * hw - 2);
  r(shade(C, 0.18), cx0 + 1, -hw + 1, 10, 1);
  r('#141a24', cx0 + 8, -hw + 2, 2, 2 * hw - 4);
  r('#2a3a4a', cx0 + 8, -hw + 2, 2, 1);
  // The beacon bar across the cab roof (lit in winter.ts).
  r('#2a2a30', cx0 + 3, -hw + 2, 2, 2 * hw - 4);
  r('#8a5a10', cx0 + 3, -hw + 3, 2, 2);
  r('#8a5a10', cx0 + 3, hw - 5, 2, 2);
  r(shade(C, -0.4), cx0 + 6, -hw - 1, 2, 1);
  r(shade(C, -0.4), cx0 + 6, hw, 2, 1);
  // The blade, slanted so the snow rolls off to the right (the kerb): a steel edge on its arms.
  r('#3a3c42', hl - 2, -3, 3, 6);
  for (let y = -hw - 3; y <= hw + 2; y++) {
    const x = hl + Math.floor((y + hw + 3) / 6);
    r('#2a2c32', x, y, 3, 1);
    r('#b8bcc4', x, y, 2, 1);
    r('#e8ecf2', x, y, 1, 1);
  }
  r('#e4e8f0', hl + 4, -hw - 2, 2, 2);
}

/** A car at any angle (world px centre on screen, radians, 0 = nose east). */
export function drawCarAt(g: Ctx, cx: number, cy: number, a: number, color: string, model: ModelId = 'sedan') {
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(Math.round(cx), Math.round(cy));
  g.rotate(a);
  g.drawImage(carSprite(model, color), -28, -14);
  g.restore();
}

/**
 * The light bar of a police car or an ambulance, lit: red and blue taking turns in quick double flashes.
 * Returns where the light is (for the glow) and its colour now, or null between flashes.
 */
export function drawFlash(g: Ctx, cx: number, cy: number, a: number, model: ModelId, t: number): { x: number; y: number; rgb: string } | null {
  const bar = model === 'police' ? 0 : 12;
  const ph = (t * 2.2) % 1;
  // Each half flashes twice, then the other.
  const red = ph < 0.5;
  const k = (ph % 0.5) / 0.5;
  if (!(k < 0.18 || (k > 0.3 && k < 0.48))) return null;
  const ca = Math.cos(a), sa = Math.sin(a);
  const ly = red ? -4 : 3;
  const x = cx + ca * bar - sa * ly, y = cy + sa * bar + ca * ly;
  g.fillStyle = red ? '#ff4a4a' : '#5a8aff';
  g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  return { x, y, rgb: red ? '255,60,60' : '80,120,255' };
}

/** A car square to the road (the traffic, the kerbs). */
export function drawCar(g: Ctx, cx: number, cy: number, horiz: boolean, dir: number, color: string, model: ModelId = 'sedan') {
  drawCarAt(g, cx, cy, horiz ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2, color, model);
}
