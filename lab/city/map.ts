/**
 * The city map: a small one in the corner that turns with nothing (north is up), and the whole district
 * on Tab. While the whole map is open the town stands still. A click on it sets a mark the route dots
 * lead to (a house: to its street door); a click on the mark, or the right button, takes it away.
 * Both are drawn from one picture of the district, a pixel per tile.
 */
import { GD, MH, MW, NX, NY, roadWX, roadWY, roadX, roadY, streetLabel, type Building, type City, type Kind } from './gen';
import { findPath } from './move';
import type { CaseUI } from './caseui';
import { WINTER } from './season';

interface Host {
  city: City;
  det: { x: number; y: number; b: number; dx: number; dy: number };
  kase: () => CaseUI | null;
}

// ---- the picture ----------------------------------------------------------------------------------

const GROUND: Partial<Record<number, string>> = {
  [GD.ROAD]: '#5a5574', [GD.INTER]: '#5a5574', [GD.CROSS]: '#5a5574', [GD.PARK]: '#4e4a66',
  [GD.WALK]: '#36324c', [GD.YARD]: '#25223a', [GD.LOT]: '#2b2842', [GD.DRIVE]: '#2b2842',
  [GD.GRASS]: '#22392d', [GD.LAWN]: '#22392d', [GD.OUTER]: '#151327', [GD.WALL]: '#7a7684',
};
// In winter the lawns and the park lie under snow.
if (WINTER) GROUND[GD.GRASS] = GROUND[GD.LAWN] = '#8a8ca8';

/** By what a house is for: homes plum, work blue-grey, trade warm, the city's own houses each their own. */
function fillOf(k: Kind): string {
  switch (k) {
    case 'flat': return '#4d4462';
    case 'house': return '#5a4a5e';
    case 'office': return '#3f4864';
    case 'police': return '#2e5088';
    case 'court': return '#76602e';
    case 'prison': return '#55545e';
    case 'hospital': return '#7a3c4a';
    default: return '#74533a';
  }
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function paintMap(city: City): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MW;
  c.height = MH;
  const g = c.getContext('2d')!;
  const img = g.createImageData(MW, MH);
  const fills = city.buildings.map((b) => rgb(fillOf(b.kind)));
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      const bi = city.bidx[i];
      let px: number[];
      if (bi >= 0) {
        // A darker rim, so houses side by side still read as two.
        const rim = (nx: number, ny: number) => nx < 0 || ny < 0 || nx >= MW || ny >= MH || city.bidx[ny * MW + nx] !== bi;
        const edge = rim(x - 1, y) || rim(x + 1, y) || rim(x, y - 1) || rim(x, y + 1);
        px = edge ? fills[bi].map((v) => v * 0.62) : fills[bi];
      } else px = rgb(GROUND[city.ground[i]] ?? '#151327');
      img.data.set([px[0], px[1], px[2], 255], i * 4);
    }
  g.putImageData(img, 0, 0);
  // The town beyond the district: dim blocks.
  for (const o of city.outer) {
    g.fillStyle = '#100e20';
    g.fillRect(o.x, o.y, o.w, o.h);
    g.fillStyle = '#1d1a31';
    g.fillRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
  }
  return c;
}

/** Short names for the places one goes to on purpose. */
const PLACE: Partial<Record<Kind, string>> = {
  police: 'Участок', court: 'Суд', prison: 'Тюрьма', hospital: 'Больница', mall: 'Торговый центр', market: 'Рынок', bus: 'Автовокзал',
};

const pedOk = (v: number) => v === GD.WALK || v === GD.CROSS || v === GD.YARD || v === GD.GRASS || v === GD.LOT || v === GD.DRIVE;

// ---- the maps -------------------------------------------------------------------------------------

const MINI = 176;
/** Screen px per tile on the small map. */
const MZ = 2;
const BRASS = '#ffd678';
const CREAM = '#ffe2a8';
const RED = '#ff5050';

export class CityMap {
  readonly base: HTMLCanvasElement;
  open = false;
  private mini: HTMLCanvasElement;
  private mg: CanvasRenderingContext2D;
  private wrap: HTMLDivElement;
  private big: HTMLCanvasElement;
  private bg: CanvasRenderingContext2D;
  /** The big map's place on screen: offset and px per tile. */
  private at = { ox: 0, oy: 0, s: 4 };
  private hover: { x: number; y: number } | null = null;

  constructor(private h: Host) {
    this.base = paintMap(h.city);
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
    k.renderBanner();
    k.renderBoard();
  }

  private unmark() {
    const k = this.h.kase();
    if (!k?.route || k.route.label !== 'mark') return;
    k.route = null;
    k.renderBanner();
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

  /** Places worth a mark of their own: where the body lies, his home. */
  private pins(): { x: number; y: number; color: string; label: string }[] {
    const k = this.h.kase();
    if (!k) return [];
    const out = [];
    if (!k.closed) out.push({ x: k.k.b.x + k.k.b.w / 2, y: k.k.b.y + k.k.b.h / 2, color: RED, label: 'Убийство' });
    if (k.home) out.push({ x: k.home.b.x + k.home.b.w / 2, y: k.home.b.y + k.home.b.h / 2, color: CREAM, label: 'Дом' });
    return out;
  }

  // ---- drawing ----

  /** The detective: an arrow the way he faces. Centre (x, y) in canvas px. */
  private arrow(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
    const d = this.h.det;
    const a = Math.atan2(d.dy, d.dx);
    const p = (ang: number, len: number) => [x + Math.cos(a + ang) * len, y + Math.sin(a + ang) * len];
    g.beginPath();
    const pts = [p(0, r), p(2.5, r * 0.85), p(Math.PI, r * 0.35), p(-2.5, r * 0.85)];
    pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.closePath();
    g.fillStyle = CREAM;
    g.strokeStyle = '#120f22';
    g.lineWidth = 1.5;
    g.fill();
    g.stroke();
  }

  private diamond(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    g.beginPath();
    g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y);
    g.closePath();
    g.fillStyle = color;
    g.strokeStyle = '#120f22';
    g.lineWidth = 1.5;
    g.fill();
    g.stroke();
  }

  /** Every frame the town runs: the corner map, centred on him. */
  drawMini(t: number) {
    const dpr = devicePixelRatio || 1;
    const size = Math.round(MINI * dpr);
    if (this.mini.width !== size) { this.mini.width = size; this.mini.height = size; }
    const g = this.mg;
    const d = this.h.det;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0d0b1c';
    g.fillRect(0, 0, size, size);
    g.imageSmoothingEnabled = false;
    const z = MZ * dpr;
    const ox = Math.round(size / 2 - d.x * z);
    const oy = Math.round(size / 2 - d.y * z);
    g.drawImage(this.base, ox, oy, MW * z, MH * z);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (tx: number) => (ox + tx * z) / dpr;
    const Y = (ty: number) => (oy + ty * z) / dpr;
    const c = MINI / 2;
    // The route: dots every other tile, running toward the end.
    const path = this.routePath();
    const ph = Math.floor(t * 4) % 2;
    if (path) {
      g.fillStyle = BRASS;
      for (let i = 1; i < path.length; i++) {
        if ((i + ph) % 2) continue;
        const x = X((path[i] % MW) + 0.5), y = Y(Math.floor(path[i] / MW) + 0.5);
        if (x > -2 && y > -2 && x < MINI + 2 && y < MINI + 2) g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
      }
    }
    // Pins off the map sit on its rim, a tick pointing out toward them.
    const edge = (tx: number, ty: number, color: string, ring: boolean) => {
      let x = X(tx), y = Y(ty);
      const m = 9;
      const out = x < m || y < m || x > MINI - m || y > MINI - m;
      if (out) {
        const vx = x - c, vy = y - c;
        const k = (c - m) / Math.max(Math.abs(vx), Math.abs(vy));
        x = c + vx * k; y = c + vy * k;
        const a = Math.atan2(vy, vx);
        g.beginPath();
        g.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
        g.lineTo(x + Math.cos(a + 2.2) * 4, y + Math.sin(a + 2.2) * 4);
        g.lineTo(x + Math.cos(a - 2.2) * 4, y + Math.sin(a - 2.2) * 4);
        g.closePath();
        g.fillStyle = color;
        g.fill();
      }
      if (ring && !out) {
        g.strokeStyle = color;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x, y, 4 + (Math.sin(t * 4) + 1) * 1.5, 0, Math.PI * 2);
        g.stroke();
      } else this.diamond(g, x, y, 4, color);
    };
    for (const p of this.pins()) edge(p.x, p.y, p.color, false);
    const r = this.h.kase()?.route;
    if (r) edge(r.x + 0.5, r.y + 0.5, BRASS, true);
    this.arrow(g, c, c, 7);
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
    g.drawImage(this.base, ox, oy, MW * s, MH * s);
    g.strokeStyle = '#5a4a2e';
    g.lineWidth = 1;
    g.strokeRect(ox - 0.5, oy - 0.5, MW * s + 1, MH * s + 1);
    const X = (tx: number) => ox + tx * s;
    const Y = (ty: number) => oy + ty * s;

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
    for (const p of pins) taken.push({ x0: X(p.x) - 7, y0: Y(p.y) - 6, x1: X(p.x) + 7, y1: Y(p.y) + 7 });
    for (const p of pins) label(p.label, Math.round(X(p.x)), Math.round(Y(p.y)) - 17, p.color, true);
    for (const b of city.buildings) {
      const name = PLACE[b.kind];
      if (name) label(name, X(b.x + b.w / 2), Y(b.y + b.h / 2), CREAM, true);
    }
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
    for (const p of pins) this.diamond(g, X(p.x), Y(p.y), 6, p.color);
    const d = this.h.det;
    g.strokeStyle = 'rgba(255,226,168,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(X(d.x), Y(d.y), 10 + (t * 12) % 8, 0, Math.PI * 2);
    g.stroke();
    this.arrow(g, X(d.x), Y(d.y), 9);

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
