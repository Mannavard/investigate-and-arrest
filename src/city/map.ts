/**
 * The city map: a small one in the corner that turns with nothing (north is up), and the whole district
 * on Tab. While the whole map is open the town stands still. A click on it sets a mark the route dots
 * lead to (a house: to its street door); a click on the mark, or the right button, takes it away.
 * Both are drawn from one picture of the district, a pixel per tile.
 */
import { aveX, aveY, blockRole, GD, inHRoad, inVRoad, MH, MW, NX, NY, roadWX, roadWY, roadX, roadY, streetLabel, T, type Building, type City, type Kind, type Role } from './gen';
import { findPath } from './move';
import type { CaseUI } from './caseui';
import { P, sprite, unit, type Px } from './frame';

interface Host {
  city: City;
  det: { x: number; y: number; b: number; dx: number; dy: number };
  kase: () => CaseUI | null;
}

// ---- the picture ----------------------------------------------------------------------------------

/**
 * A map, not a photo: few flat colours, each meaning one thing. Everything a man walks on inside a
 * block (pavement, yard, car park, drive) is the block; the roads are one light grey, the avenues
 * lighter; green is green in any season.
 */
const BLOCK = '#24213a';
const ROADC = '#5c587c';
const AVEC = '#a9a2c8';
const GREEN = '#2f5b40';
const GROUND: Partial<Record<number, string>> = {
  [GD.ROAD]: ROADC, [GD.INTER]: ROADC, [GD.CROSS]: ROADC, [GD.PARK]: ROADC,
  // Concrete — car parks, works yards — a shade lighter than the blocks.
  [GD.WALK]: BLOCK, [GD.YARD]: BLOCK, [GD.LOT]: '#363349', [GD.DRIVE]: BLOCK,
  [GD.GRASS]: GREEN, [GD.LAWN]: GREEN, [GD.OUTER]: '#131126', [GD.WALL]: '#6a6874',
};
const ROADS = new Set<number>([GD.ROAD, GD.INTER, GD.CROSS, GD.PARK]);

/** What a house is for, in as few colours as the town needs; the city's own houses each their own. */
type Use = 'flat' | 'house' | 'trade' | 'office' | 'works';
const USE: Record<Use, { color: string; name: string }> = {
  flat: { color: '#584a70', name: 'Квартиры' },
  house: { color: '#a67c88', name: 'Частные дома' },
  trade: { color: '#9a6a3c', name: 'Магазины и еда' },
  office: { color: '#4a5a80', name: 'Конторы' },
  works: { color: '#7a7060', name: 'Склады' },
};
function fillOf(k: Kind): string {
  switch (k) {
    case 'flat': return USE.flat.color;
    case 'house': return USE.house.color;
    case 'office': return USE.office.color;
    case 'police': case 'depot': return '#3a66b4';
    case 'court': return '#ad8a2e';
    case 'prison': return '#6a6a76';
    case 'hospital': return '#b44a5e';
    case 'bus': return '#3e7e7a';
    case 'warehouse': return USE.works.color;
    default: return USE.trade.color;
  }
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The corner map's own colours, for a glance: light streets, dark houses, only the places that matter in colour. */
const QUIET: Partial<Record<Kind, string>> = { police: '#4a78c4', depot: '#4a78c4', court: '#c49a3c', hospital: '#c0566a', prison: '#77778a' };
const SMALL: Record<string, string> = { [BLOCK]: '#272240', [ROADC]: '#77729a', [AVEC]: '#9d97bb', [GREEN]: '#2c4a48', '#363349': '#322c4e' };

export function paintMap(city: City, small = false): HTMLCanvasElement {
  const hue = (c: string) => (small && SMALL[c]) || c;
  const c = document.createElement('canvas');
  c.width = MW;
  c.height = MH;
  const g = c.getContext('2d')!;
  const img = g.createImageData(MW, MH);
  const fills = city.buildings.map((b) => rgb(small ? QUIET[b.kind] ?? '#4b4469' : fillOf(b.kind)));
  // Which columns and rows the avenues run on.
  const aveCol = new Uint8Array(MW), aveRow = new Uint8Array(MH);
  for (let i = 0; i <= NX; i++) if (aveX(i)) for (let x = roadX(i); x < roadX(i) + roadWX(i); x++) aveCol[x] = 1;
  for (let j = 0; j <= NY; j++) if (aveY(j)) for (let y = roadY(j); y < roadY(j) + roadWY(j); y++) aveRow[y] = 1;
  const road = rgb(hue(ROADC)), ave = rgb(hue(AVEC));
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      const bi = city.bidx[i];
      const gd = city.ground[i];
      let px: number[];
      if (bi >= 0) {
        // A darker rim, so houses side by side still read as two.
        const rim = (nx: number, ny: number) => nx < 0 || ny < 0 || nx >= MW || ny >= MH || city.bidx[ny * MW + nx] !== bi;
        const edge = rim(x - 1, y) || rim(x + 1, y) || rim(x, y - 1) || rim(x, y + 1);
        px = edge ? fills[bi].map((v) => v * 0.6) : fills[bi];
      } else if (ROADS.has(gd)) px = aveCol[x] || aveRow[y] ? ave : road;
      else px = rgb(hue(GROUND[gd] ?? '#131126'));
      img.data.set([px[0], px[1], px[2], 255], i * 4);
    }
  g.putImageData(img, 0, 0);
  // The town beyond the district: dim blocks, no detail.
  for (const o of city.outer) {
    g.fillStyle = '#1c1930';
    g.fillRect(o.x, o.y, o.w, o.h);
  }
  return c;
}

/**
 * The whole map, drawn for the big view at `z` device px a tile (the corner map keeps the plain picture):
 * on the flat colours, the street's marks — a dashed middle line, zebras at the crossings — the trees
 * as dark crowns, the hedges, and the roofs with a lit edge to the north-west and a shadow to the
 * south-east, so a house stands up off the ground.
 */
export function paintDetail(city: City, base: HTMLCanvasElement, z: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MW * z;
  c.height = MH * z;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(base, 0, 0, MW * z, MH * z);
  const gr = city.ground;
  const u = Math.max(1, Math.round(z / 4));
  // Zebras: stripes across each crosswalk tile, along the way people walk.
  g.fillStyle = 'rgba(214,208,236,0.55)';
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      if (gr[y * MW + x] !== GD.CROSS) continue;
      // Across a north–south road the walkers go east–west: stripes run that way, set apart down the road.
      const acrossV = inVRoad(x) && !inHRoad(y);
      if (acrossV) { if (y % 2 === 0) g.fillRect(x * z, y * z + u, z, z - 2 * u); }
      else if (x % 2 === 0) g.fillRect(x * z + u, y * z, z - 2 * u, z);
    }
  // The middle line of a street, dashed, between the crossings (an avenue has its planted median).
  g.fillStyle = 'rgba(232,206,140,0.55)';
  const dash = (x: number, y: number) => { const v = gr[y * MW + x]; return v === GD.ROAD; };
  for (let i = 0; i <= NX; i++) {
    if (aveX(i)) continue;
    const mx = (roadX(i) + roadWX(i) / 2) * z - Math.ceil(u / 2);
    for (let y = 0; y < MH; y++) if (y % 3 !== 2 && dash(roadX(i) + (roadWX(i) >> 1), y) && dash(roadX(i) + (roadWX(i) >> 1) - 1, y)) g.fillRect(mx, y * z, u, z);
  }
  for (let j = 0; j <= NY; j++) {
    if (aveY(j)) continue;
    const my = (roadY(j) + roadWY(j) / 2) * z - Math.ceil(u / 2);
    for (let x = 0; x < MW; x++) if (x % 3 !== 2 && dash(x, roadY(j) + (roadWY(j) >> 1)) && dash(x, roadY(j) + (roadWY(j) >> 1) - 1)) g.fillRect(x * z, my, z, u);
  }
  // Roofs: a lit edge on the north and west, a shadow cast to the south and east.
  for (const b of city.buildings) {
    const x0 = b.x * z, y0 = b.y * z, w = b.w * z, h = b.h * z;
    g.fillStyle = 'rgba(8,6,18,0.45)';
    g.fillRect(x0 + w, y0 + u * 2, u * 2, h);
    g.fillRect(x0 + u * 2, y0 + h, w, u * 2);
    g.fillStyle = 'rgba(255,240,220,0.16)';
    g.fillRect(x0 + u, y0 + u, w - 2 * u, u);
    g.fillRect(x0 + u, y0 + u, u, h - 2 * u);
    // A ridge down the long side of a house; a parapet ring on the flat roofs of the rest.
    if (b.kind === 'house') {
      g.fillStyle = 'rgba(20,12,24,0.35)';
      if (w >= h) g.fillRect(x0 + 2 * u, y0 + Math.round(h / 2) - Math.floor(u / 2), w - 4 * u, u);
      else g.fillRect(x0 + Math.round(w / 2) - Math.floor(u / 2), y0 + 2 * u, u, h - 4 * u);
    } else if (b.w >= 6 && b.h >= 6) {
      g.strokeStyle = 'rgba(10,8,20,0.3)';
      g.lineWidth = u;
      g.strokeRect(x0 + 3 * u + u / 2, y0 + 3 * u + u / 2, w - 7 * u, h - 7 * u);
    }
  }
  // Garden pools, and the cars parked off the street (lorries in the yards, the cars in the drives).
  for (const d of city.decor) if (d.kind === 'pool') {
    g.fillStyle = '#b8b2a4'; g.fillRect(Math.round((d.x / T - 2.7) * z), Math.round((d.y / T - 1.45) * z), Math.round(5.4 * z), Math.round(2.9 * z));
    g.fillStyle = '#3a9ac8'; g.fillRect(Math.round((d.x / T - 2.5) * z), Math.round((d.y / T - 1.25) * z), Math.round(5 * z), Math.round(2.5 * z));
  }
  for (const p of city.parked) {
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    const v = gr[ty * MW + tx];
    if (v !== GD.DRIVE && v !== GD.LOT) continue;
    const truck = p.model === 'truck';
    const along = p.a !== undefined ? Math.abs(Math.cos(p.a)) > 0.5 : p.horiz;
    const [L, W] = [truck ? 6 : 3.6, truck ? 2 : 1.6];
    const [w, h] = along ? [L, W] : [W, L];
    g.fillStyle = '#100e1c';
    g.fillRect(Math.round((p.x / T - w / 2) * z), Math.round((p.y / T - h / 2) * z), Math.round(w * z), Math.round(h * z));
    g.fillStyle = p.color;
    g.fillRect(Math.round((p.x / T - w / 2) * z) + u, Math.round((p.y / T - h / 2) * z) + u, Math.round(w * z) - 2 * u, Math.round(h * z) - 2 * u);
  }
  // Hedges, then the trees: dark crowns with a lit side.
  g.fillStyle = '#244a33';
  for (const hd of city.hedges) g.fillRect(Math.round((hd.x0 / T) * z), Math.round((hd.y0 / T) * z), Math.max(u, Math.round(((hd.x1 - hd.x0) / T) * z)), Math.max(u, Math.round(((hd.y1 - hd.y0) / T) * z)));
  for (const t of city.trees) {
    const cx = (t.x / T) * z, cy = (t.y / T) * z, r = Math.max(2 * u, (t.r / T) * z * 0.8);
    g.fillStyle = '#1b3a28';
    g.beginPath(); g.arc(cx + u, cy + u, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3c7a4e';
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a9a66';
    g.beginPath(); g.arc(cx - r * 0.3, cy - r * 0.3, r * 0.45, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/** The districts, named across the big map as a town's map names them: role → name. */
const DISTRICT: Partial<Record<Role, string>> = {
  core: 'Торговая улица', flats: 'Жилые кварталы', office: 'Деловой квартал', suburb: 'Частный сектор',
  rich: 'Особняки', industry: 'Промзона', towers: 'Новостройки',
  police: 'Центр', court: 'Центр', civic: 'Центр', mall: 'Центр',
};

/** Short names for the places one goes to on purpose. */
const PLACE: Partial<Record<Kind, string>> = {
  police: 'Участок', court: 'Суд', prison: 'Тюрьма', hospital: 'Больница', mall: 'Торговый центр', market: 'Рынок', bus: 'Автовокзал',
};

const pedOk = (v: number) => v === GD.WALK || v === GD.CROSS || v === GD.YARD || v === GD.GRASS || v === GD.LOT || v === GD.DRIVE;

// ---- the maps -------------------------------------------------------------------------------------

/** The marks on the map, drawn over a dark edge; `at` is the px that stands on the spot. */
interface Mark { rows: string[]; at: [number, number]; c: Record<string, string> }
const MARKS = {
  crime: { rows: ['..#####..', '.#######.', '####o####', '####o####', '####o####', '#########', '.###o###.', '..#####..', '...###...', '....#....'], at: [4, 9], c: { '#': P.alarm, o: P.bone } },
  home: { rows: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.##o#oo#.', '.##o#oo#.', '.##o####.'], at: [4, 4], c: { '#': P.bone, o: P.brown } },
  jail: { rows: ['#########', '#o#o#o#o#', '#o#o#o#o#', '#o#o#o#o#', '#########', '#o#o#o#o#', '#o#o#o#o#', '#########'], at: [4, 4], c: { '#': '#e08a3c', o: P.ink } },
  flag: { rows: ['o###.....', 'o#####...', 'o########', 'o#####...', 'o###.....', 'o........', 'o........', 'o........'], at: [0, 7], c: { '#': P.glow, o: P.bone } },
  police: { rows: ['###.###', '#######', '###o###', '#ooooo#', '##ooo##', '.#o#o#.', '..###..', '...#...'], at: [3, 4], c: { '#': '#5f92e6', o: P.bone } },
} satisfies Record<string, Mark>;

/** A mark on the spot (x, y), `s` px to one of its own. */
function drawMark(g: CanvasRenderingContext2D, m: Mark, x: number, y: number, s: number) {
  const p: Px = (px, py, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x) + px * s, Math.round(y) + py * s, w * s, h * s); };
  const ink = Object.fromEntries(Object.keys(m.c).map((k) => [k, P.ink]));
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) sprite(p, dx - m.at[0], dy - m.at[1], m.rows, ink);
  sprite(p, -m.at[0], -m.at[1], m.rows, m.c);
}

const BRASS = '#ffd678';
const CREAM = '#ffe2a8';
const RED = '#ff5050';
/** Screen px to a tile (and to a px of the marks) on the corner map. */
const CELL = 2;

export class CityMap {
  readonly base: HTMLCanvasElement;
  private small: HTMLCanvasElement;
  open = false;
  private mini: HTMLCanvasElement;
  private mg: CanvasRenderingContext2D;
  private wrap: HTMLDivElement;
  private big: HTMLCanvasElement;
  private bg: CanvasRenderingContext2D;
  /** The big map's place on screen: offset and px per tile. */
  private at = { ox: 0, oy: 0, s: 4 };
  private hover: { x: number; y: number } | null = null;
  private detail: { z: number; c: HTMLCanvasElement } | null = null;

  constructor(private h: Host) {
    this.base = paintMap(h.city);
    this.small = paintMap(h.city, true);
    this.mini = document.getElementById('mini') as HTMLCanvasElement;
    this.mg = this.mini.getContext('2d')!;
    this.wrap = document.getElementById('map') as HTMLDivElement;
    this.big = document.createElement('canvas');
    this.wrap.append(this.big);
    this.bg = this.big.getContext('2d')!;
    this.big.addEventListener('mousemove', (e) => { this.hover = this.tileAt(e.clientX, e.clientY); });
    this.big.addEventListener('mouseleave', () => { this.hover = null; });
    this.big.addEventListener('click', (e) => { const t = this.tileAt(e.clientX, e.clientY); if (t) this.mark(t.x, t.y); });
    this.big.addEventListener('contextmenu', (e) => { e.preventDefault(); this.unmark(); });
  }

  toggle() { this.open ? this.close() : this.show(); }
  show() { this.open = true; this.wrap.hidden = false; this.mini.hidden = true; }
  close() { this.open = false; this.wrap.hidden = true; this.mini.hidden = false; this.hover = null; }

  // ---- marks ----

  private tileAt(cx: number, cy: number) {
    const { ox, oy, s } = this.at;
    const x = Math.floor((cx - ox) / s);
    const y = Math.floor((cy - oy) / s);
    return x >= 0 && y >= 0 && x < MW && y < MH ? { x, y } : null;
  }

  private mark(tx: number, ty: number) {
    const k = this.h.kase();
    if (!k) return;
    const r = k.route;
    if (r?.label === 'mark' && Math.abs(r.x - tx) <= 2 && Math.abs(r.y - ty) <= 2) { this.unmark(); return; }
    const { city } = this.h;
    const bi = city.bidx[ty * MW + tx];
    if (bi >= 0) {
      const b = city.buildings[bi];
      k.routeTo(b.door.x, b.door.y, 'mark');
    } else {
      // The nearest place a man can stand.
      let best: { x: number; y: number } | null = null;
      let bd = Infinity;
      for (let dy = -6; dy <= 6; dy++)
        for (let dx = -6; dx <= 6; dx++) {
          const x = tx + dx, y = ty + dy;
          if (x < 0 || y < 0 || x >= MW || y >= MH || city.bidx[y * MW + x] >= 0 || !pedOk(city.ground[y * MW + x])) continue;
          const d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = { x, y }; }
        }
      if (!best) return;
      k.routeTo(best.x, best.y, 'mark');
    }
    k.renderBoard();
  }

  private unmark() {
    const k = this.h.kase();
    if (!k?.route || k.route.label !== 'mark') return;
    k.route = null;
    k.renderBoard();
  }

  /** The street path of the route, as the dots run it (from his house's door when he is inside). */
  private routePath(): Int32Array | null {
    const k = this.h.kase();
    const r = k?.route;
    if (!r) return null;
    if (r.path) return r.path;
    const d = this.h.det;
    const B = d.b >= 0 ? this.h.city.buildings[d.b] : null;
    return findPath(this.h.city, B ? B.door : { x: Math.floor(d.x), y: Math.floor(d.y) }, { x: r.x, y: r.y });
  }

  /** Places worth a mark of their own: where the body lies, his home, the jail while someone he put away sits there. */
  private pins(): { x: number; y: number; color: string; label: string; mark: Mark }[] {
    const k = this.h.kase();
    if (!k) return [];
    const out = [];
    if (!k.closed) out.push({ x: k.k.b.x + k.k.b.w / 2, y: k.k.b.y + k.k.b.h / 2, color: RED, label: 'Убийство', mark: MARKS.crime });
    if (k.home) out.push({ x: k.home.b.x + k.home.b.w / 2, y: k.home.b.y + k.home.b.h / 2, color: CREAM, label: 'Дом', mark: MARKS.home });
    const { city } = this.h, his = k.convicts(), jail = his.length ? city.buildings.find((b) => b.kind === 'prison') : null;
    if (jail) out.push({ x: jail.x + jail.w / 2, y: jail.y + jail.h / 2, color: '#f0a860', label: his.length > 1 ? `Осуждённых: ${his.length}` : city.people[his[0].killer].name, mark: MARKS.jail });
    return out;
  }

  // ---- drawing ----

  /** The detective: a pixel arrow the way he faces, its middle at (x, y), `s` px to one of its own. */
  private arrow(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
    const { dx, dy } = this.h.det, n = Math.hypot(dx, dy) || 1, c = dx / n, v = dy / n;
    // Along the way he faces (a) and across it (b): a dart with a notch at the back.
    const inside = (i: number, j: number) => { const a = i * c + j * v, b = Math.abs(j * c - i * v); return a > -4.4 + Math.max(0, 2.6 - b) && a < 5.6 - b * 2.1 && b < 4.4; };
    for (let pass = 0; pass < 2; pass++) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
      const on = inside(i, j);
      if (pass ? !on : on || !(inside(i - 1, j) || inside(i + 1, j) || inside(i, j - 1) || inside(i, j + 1) || inside(i - 1, j - 1) || inside(i + 1, j + 1) || inside(i + 1, j - 1) || inside(i - 1, j + 1))) continue;
      g.fillStyle = pass ? '#fff6dc' : P.ink;
      g.fillRect(Math.round(x) + i * s, Math.round(y) + j * s, s, s);
    }
  }

  /** Every frame the town runs: the corner map, centred on him, a px to a tile, all of it in whole px. */
  drawMini(t: number) {
    const N = Math.round((42 * unit()) / CELL), g = this.mg, d = this.h.det, k = this.h.kase();
    if (this.mini.width !== N) { this.mini.width = N; this.mini.height = N; }
    g.fillStyle = '#131126';
    g.fillRect(0, 0, N, N);
    const c = N >> 1, ox = c - Math.floor(d.x), oy = c - Math.floor(d.y);
    g.drawImage(this.small, ox, oy);
    // The way: a dark bed, dashes running along it to the end.
    const path = this.routePath();
    if (path) {
      const at = (i: number) => [ox + (path[i] % MW), oy + Math.floor(path[i] / MW)];
      g.fillStyle = P.ink;
      for (let i = 1; i < path.length; i++) { const [x, y] = at(i); g.fillRect(x - 1, y - 1, 3, 3); }
      g.fillStyle = P.glow;
      const run = Math.floor(t * 6);
      for (let i = 1; i < path.length; i++) if ((((i - run) % 4) + 4) % 4 < 3) { const [x, y] = at(i); g.fillRect(x, y, 1, 1); }
    }
    // A mark past the edge waits at it, a tick beside it pointing out.
    const put = (tx: number, ty: number, m: Mark, bob = 0) => {
      const w = m.rows[0].length, h = m.rows.length, x = ox + Math.floor(tx), y = oy + Math.floor(ty);
      const lo = 4, X = Math.max(lo + m.at[0], Math.min(N - 1 - lo - (w - 1 - m.at[0]), x)), Y = Math.max(lo + m.at[1], Math.min(N - 1 - lo - (h - 1 - m.at[1]), y));
      if (x < 0 || y < 0 || x >= N || y >= N) {
        const mx = X - m.at[0] + (w >> 1), my = Y - m.at[1] + (h >> 1), side = Math.abs(x - c) > Math.abs(y - c);
        g.fillStyle = m.c['#'];
        for (let i = 0; i < 3; i++) {
          if (side) g.fillRect(x < c ? i : N - 1 - i, my - i, 1, 2 * i + 1);
          else g.fillRect(mx - i, y < c ? i : N - 1 - i, 2 * i + 1, 1);
        }
      }
      drawMark(g, m, X, Y - bob, 1);
    };
    for (const b of this.h.city.buildings) {
      if (b.kind !== 'police') continue;
      const x = ox + b.x + (b.w >> 1), y = oy + b.y + (b.h >> 1);
      if (x > 6 && y > 6 && x < N - 6 && y < N - 6) drawMark(g, MARKS.police, x, y, 1);
    }
    const r = k?.route, bob = Math.floor(t * 3) % 2;
    this.arrow(g, c, c, 1);
    for (const p of this.pins()) put(p.x, p.y, p.mark, r?.label === 'scene' && p.mark === MARKS.crime ? bob : 0);
    // On the way to the scene its own mark is the end.
    if (r && r.label !== 'scene') put(r.x, r.y, MARKS.flag, bob);
  }

  /** While open, instead of the town: the whole district. */
  drawBig(t: number) {
    const dpr = devicePixelRatio || 1;
    const W = innerWidth;
    const H = innerHeight;
    if (this.big.width !== Math.round(W * dpr) || this.big.height !== Math.round(H * dpr)) {
      this.big.width = Math.round(W * dpr);
      this.big.height = Math.round(H * dpr);
      this.big.style.width = `${W}px`;
      this.big.style.height = `${H}px`;
    }
    // Whole device px per tile, as large as fits.
    const sd = Math.max(1, Math.floor(Math.min((W - 64) / MW, (H - 110) / MH) * dpr));
    const s = sd / dpr;
    const ox = Math.round(((W - MW * s) / 2) * dpr) / dpr;
    const oy = Math.round(Math.max(24, (H - 40 - MH * s) / 2) * dpr) / dpr;
    this.at = { ox, oy, s };
    const g = this.bg;
    const { city } = this.h;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(6,5,14,0.88)';
    g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    if (this.detail?.z !== sd) this.detail = { z: sd, c: paintDetail(city, this.base, sd) };
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.detail.c, Math.round(ox * dpr), Math.round(oy * dpr));
    g.restore();
    g.strokeStyle = '#5a4a2e';
    g.lineWidth = 1;
    g.strokeRect(ox - 0.5, oy - 0.5, MW * s + 1, MH * s + 1);
    const X = (tx: number) => ox + tx * s;
    const Y = (ty: number) => oy + ty * s;

    // The districts' names, large and faint over their blocks, under everything else (GTA's way): one
    // name over each run of neighbouring blocks of a kind.
    const named: { x0: number; y0: number; x1: number; y1: number }[] = [];
    {
      const seen = new Set<number>();
      g.font = `bold ${Math.max(14, Math.round(s * 5))}px 'IBM Plex Mono', monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let by = 0; by < NY; by++)
        for (let bx = 0; bx < NX; bx++) {
          const name = DISTRICT[blockRole(bx, by)];
          if (!name || seen.has(by * NX + bx)) continue;
          const run: [number, number][] = [];
          const stack: [number, number][] = [[bx, by]];
          seen.add(by * NX + bx);
          while (stack.length) {
            const [x, y] = stack.pop()!;
            run.push([x, y]);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = x + dx, ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= NX || ny >= NY || seen.has(ny * NX + nx) || DISTRICT[blockRole(nx, ny)] !== name) continue;
              seen.add(ny * NX + nx);
              stack.push([nx, ny]);
            }
          }
          if (run.length < 2) continue;
          // Along the run's longer side, across its middle, as large as fits in it.
          const bx0 = Math.min(...run.map(([x]) => x)), bx1 = Math.max(...run.map(([x]) => x));
          const by0 = Math.min(...run.map(([, y]) => y)), by1 = Math.max(...run.map(([, y]) => y));
          const x0 = X(roadX(bx0) + roadWX(bx0)), x1 = X(roadX(bx1 + 1));
          const y0 = Y(roadY(by0) + roadWY(by0)), y1 = Y(roadY(by1 + 1));
          const vertical = y1 - y0 > x1 - x0;
          const room = (vertical ? y1 - y0 : x1 - x0) * 0.92;
          const text = name.toUpperCase().split('').join(' ');
          let px = Math.max(14, Math.round(s * 5));
          g.font = `bold ${px}px 'IBM Plex Mono', monospace`;
          while (px > 10 && g.measureText(text).width > room) { px--; g.font = `bold ${px}px 'IBM Plex Mono', monospace`; }
          // Over the blocks, never along a street (its own name goes there): across the run's fullest
          // column or row, in that line's middle.
          const count = (k: number, col: boolean) => run.filter(([x, y]) => (col ? x : y) === k).length;
          let line = vertical ? bx0 : by0;
          for (let k = vertical ? bx0 : by0; k <= (vertical ? bx1 : by1); k++) if (count(k, vertical) > count(line, vertical)) line = k;
          const cx = vertical ? X((roadX(line) + roadWX(line) + roadX(line + 1)) / 2) : (x0 + x1) / 2;
          const cy = vertical ? (y0 + y1) / 2 : Y((roadY(line) + roadWY(line) + roadY(line + 1)) / 2);
          const tw = g.measureText(text).width / 2 + 4, th = px / 2 + 2;
          named.push(vertical ? { x0: cx - th, y0: cy - tw, x1: cx + th, y1: cy + tw } : { x0: cx - tw, y0: cy - th, x1: cx + tw, y1: cy + th });
          g.save();
          g.translate(Math.round(cx), Math.round(cy));
          if (vertical) g.rotate(-Math.PI / 2);
          g.lineWidth = 4;
          g.strokeStyle = 'rgba(10,8,22,0.55)';
          g.strokeText(text, 0, 0);
          g.fillStyle = 'rgba(236,226,255,0.5)';
          g.fillText(text, 0, 0);
          g.restore();
        }
    }

    // The house under the pointer, outlined; its name under the map.
    const hb: Building | null = this.hover && city.bidx[this.hover.y * MW + this.hover.x] >= 0 ? city.buildings[city.bidx[this.hover.y * MW + this.hover.x]] : null;
    if (hb) {
      g.strokeStyle = CREAM;
      g.lineWidth = 1.5;
      g.strokeRect(X(hb.x) - 0.75, Y(hb.y) - 0.75, hb.w * s + 1.5, hb.h * s + 1.5);
    }

    // Labels: places first, then the streets where there is room; none over another.
    const taken: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const free = (x0: number, y0: number, x1: number, y1: number) => !taken.some((r) => x0 < r.x1 && x1 > r.x0 && y0 < r.y1 && y1 > r.y0);
    const label = (text: string, cx: number, cy: number, color: string, plate: boolean) => {
      g.font = `11px 'IBM Plex Mono', monospace`;
      const w = Math.ceil(g.measureText(text).width) + 8;
      const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - 9);
      if (!free(x0, y0, x0 + w, y0 + 18)) return false;
      taken.push({ x0, y0, x1: x0 + w, y1: y0 + 18 });
      if (plate) { g.fillStyle = 'rgba(10,9,22,0.86)'; g.fillRect(x0, y0 + 1, w, 16); }
      g.fillStyle = color;
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.fillText(text, cx, cy + 1);
      return true;
    };
    const pins = this.pins();
    for (const p of pins) taken.push({ x0: X(p.x) - 11, y0: Y(p.y) - 20, x1: X(p.x) + 11, y1: Y(p.y) + 10 });
    for (const p of pins) label(p.label, Math.round(X(p.x)), Math.round(Y(p.y)) - 31, p.color, true);
    for (const b of city.buildings) {
      const name = PLACE[b.kind];
      // On the house, else just above or below it.
      if (name) label(name, X(b.x + b.w / 2), Y(b.y + b.h / 2), CREAM, true)
        || label(name, X(b.x + b.w / 2), Y(b.y) - 10, CREAM, true)
        || label(name, X(b.x + b.w / 2), Y(b.y + b.h) + 10, CREAM, true);
    }
    // The districts' names keep the streets' names off them (the places' plates sit over them).
    taken.push(...named);
    g.font = `11px 'IBM Plex Mono', monospace`;
    const street = (text: string, cx: number, cy: number, vertical: boolean) => {
      const w = g.measureText(text).width + 6;
      const [hw, hh] = vertical ? [8, w / 2] : [w / 2, 8];
      if (cx - hw < X(0) || cy - hh < Y(0) || cx + hw > X(MW) || cy + hh > Y(MH) || !free(cx - hw, cy - hh, cx + hw, cy + hh)) return false;
      taken.push({ x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh });
      g.save();
      g.translate(Math.round(cx), Math.round(cy));
      if (vertical) g.rotate(-Math.PI / 2);
      g.fillStyle = '#c9c4de';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 0, 1);
      g.restore();
      return true;
    };
    // Each street once, mid-way between two crossings: first on a stretch staggered from its
    // neighbours', else on the next stretch that is free.
    for (let j = 0; j <= NY; j++)
      for (let n = 0; n < NX; n++) {
        const i = (j * 2 + 1 + n) % NX;
        const x0 = roadX(i) + roadWX(i), x1 = roadX(i + 1);
        if (street(streetLabel(city.streetsH[j]), X((x0 + x1) / 2), Y(roadY(j) + roadWY(j) / 2), false)) break;
      }
    for (let i = 0; i <= NX; i++)
      for (let n = 0; n < NY; n++) {
        const j = (i + 1 + n) % NY;
        const y0 = roadY(j) + roadWY(j), y1 = roadY(j + 1);
        if (street(streetLabel(city.streetsV[i]), X(roadX(i) + roadWX(i) / 2), Y((y0 + y1) / 2), true)) break;
      }

    // The route and its end.
    const path = this.routePath();
    const r = this.h.kase()?.route;
    if (path) {
      g.fillStyle = BRASS;
      const ph = Math.floor(t * 4) % 2;
      for (let i = 1; i < path.length; i++) {
        if ((i + ph) % 2) continue;
        g.fillRect(Math.round(X((path[i] % MW) + 0.5)) - 1, Math.round(Y(Math.floor(path[i] / MW) + 0.5)) - 1, 2, 2);
      }
    }
    if (r) {
      g.strokeStyle = BRASS;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(X(r.x + 0.5), Y(r.y + 0.5), 6 + (Math.sin(t * 4) + 1) * 2, 0, Math.PI * 2);
      g.stroke();
    }
    for (const p of pins) drawMark(g, p.mark, X(p.x), Y(p.y), 2);
    const d = this.h.det;
    g.strokeStyle = 'rgba(255,226,168,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(X(d.x), Y(d.y), 10 + (t * 12) % 8, 0, Math.PI * 2);
    g.stroke();
    this.arrow(g, X(d.x), Y(d.y), 2);

    // Under the map, a legend of what the colours mean.
    {
      const items = [...Object.values(USE), { color: GREEN, name: 'Сквер, газон' }, { color: AVEC, name: 'Проспект' }];
      g.font = `11px 'IBM Plex Mono', monospace`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const gap = 22;
      const widths = items.map((it) => 14 + Math.ceil(g.measureText(it.name).width));
      let x = Math.round(W / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1)) / 2);
      const y = Math.round(Y(MH) + 40);
      items.forEach((it, i) => {
        g.fillStyle = '#0a0916';
        g.fillRect(x - 1, y - 6, 12, 12);
        g.fillStyle = it.color;
        g.fillRect(x, y - 5, 10, 10);
        g.fillStyle = '#c9c4de';
        g.fillText(it.name, x + 14, y + 1);
        x += widths[i] + gap;
      });
    }

    // Under the map: the house the pointer is on.
    if (hb) {
      const name = hb.name.charAt(0).toUpperCase() + hb.name.slice(1);
      const text = hb.name === hb.address ? hb.address : `${name} · ${hb.address}`;
      g.font = `13px 'IBM Plex Mono', monospace`;
      g.fillStyle = CREAM;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(text, W / 2, Y(MH) + 12);
    }
  }
}
