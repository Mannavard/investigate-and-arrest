/**
 * The city map: a small one in the corner that turns with nothing (north is up), and the whole district
 * on Tab, in a window like the game's others. While the whole map is open the town stands still. No names are
 * written on it: icons and a legend, whose rows light their places up; what the pointer is on is named in the
 * window's head. A click sets a mark the route dots lead to (a house: to its street door); a click on the mark,
 * or the right button, takes it away. Both maps are one picture (mappaint.ts), a pixel per tile.
 */
import { lieOf } from './moved';
import '../styles/fonts.css';
import { blockAt, blockRole, GD, MH, MW, NX, NY, roadWX, roadWY, roadX, roadY, streetLabel, type Building, type City, type Role } from './gen';
import { findPath } from './move';
import type { CaseUI } from './caseui';
import { onPlate, P, unit } from './frame';
import { he } from './words';
import { hintCap, hintMouse, mouseCanvas } from './keyhints';
import { iconOf, MAJOR, MARK_COLOR, MINOR, OUT, paintMap, putMark, putPlace, type IconId, type MarkId } from './mappaint';

interface Host {
  city: City;
  det: { x: number; y: number; b: number; dx: number; dy: number };
  kase: () => CaseUI | null;
}

/** What a block is called, for the window's head. */
const DISTRICT: Record<Role, string> = {
  core: 'Торговая улица', flats: 'Жилые кварталы', office: 'Деловой квартал', suburb: 'Частный сектор',
  rich: 'Особняки', industry: 'Промзона', towers: 'Новостройки', prison: 'Промзона',
  police: 'Центр', court: 'Центр', civic: 'Центр', mall: 'Центр', park: 'Парк', woods: 'Лес',
};

const pedOk = (v: number) => v === GD.WALK || v === GD.CROSS || v === GD.YARD || v === GD.GRASS || v === GD.LOT || v === GD.DRIVE;
/** Screen px to a tile on the corner map. */
const CELL = 2;

const U = (n: number) => `calc(var(--u) * ${n})`;
const CSS = `
#map { cursor: default; background: rgba(7,6,26,.72); font: ${U(3.6)}/${U(8)} 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
body.map-open #hud, body.map-open #bannerWrap, body.map-open #keys, body.map-open #toast, body.map-open #dlg, body.map-open #doorplate { visibility: hidden; }
#map .win { position: absolute; isolation: isolate; display: flex; flex-direction: column; }
#map .bh { display: flex; justify-content: space-between; gap: ${U(8)}; margin: ${U(1)} ${U(1)} 0; padding: 0 ${U(8)}; border-bottom: var(--u) solid #37324f; line-height: ${U(13)}; color: #f7cb7c; white-space: nowrap; }
#map .at { color: #f4e6c8; overflow: hidden; text-overflow: ellipsis; }
#map .mid { display: flex; flex: 1; margin: ${U(2)} ${U(1)} ${U(2)} ${U(3)}; }
#map .view { flex: none; align-self: flex-start; image-rendering: pixelated; cursor: crosshair; }
#map .side { flex: 1; min-width: 0; box-sizing: border-box; padding: ${U(3)} ${U(4)} 0 ${U(5)}; font-size: ${U(3.1)}; line-height: ${U(9)}; color: #cfc8c4; }
#map .side hr { border: 0; border-top: var(--u) solid #37324f; margin: ${U(3)} 0; }
#map .row { display: flex; align-items: center; gap: ${U(3)}; padding: 0 ${U(1)}; }
#map .row.on { background: #55303a; color: #f4e6c8; }
#map .row canvas { flex: none; image-rendering: pixelated; }
#map .row span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#map .ft { display: flex; justify-content: flex-end; flex: none; gap: ${U(8)}; margin: 0 ${U(1)} ${U(1)}; padding: 0 ${U(8)}; background: #17142a; color: #aaa5b4; font-size: ${U(3.4)}; line-height: var(--keys); white-space: nowrap; }
#map .ft div { display: flex; align-items: center; gap: ${U(3)}; }
#map .ft .k { cursor: pointer; }
#map .ft .k:hover { color: #f7cb7c; }
`;
const el = (cls: string, ...inner: (Node | string)[]) => { const d = document.createElement('div'); d.className = cls; d.append(...inner); return d; };

interface Pin { x: number; y: number; /** Null: not at a house. */ b: Building | null; id: MarkId; label: string }
/** What is lit: a place's kind or a mark, from the legend; one house, under the pointer. */
type Lit = { icon?: IconId | null; mark?: MarkId; b?: Building } | null;

export class CityMap {
  readonly base: HTMLCanvasElement;
  open = false;
  private mini = document.getElementById('mini') as HTMLCanvasElement;
  private mg = this.mini.getContext('2d')!;
  private wrap = document.getElementById('map') as HTMLDivElement;
  private view = document.createElement('canvas');
  private vg: CanvasRenderingContext2D;
  private where = el('at');
  private side = el('side');
  private win: HTMLDivElement;
  private rows: { el: HTMLElement; icon?: IconId; mark?: MarkId }[] = [];
  private lit: Lit = null;

  constructor(private h: Host) {
    this.base = paintMap(h.city);
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    const view = this.view;
    view.className = 'view';
    view.width = MW; view.height = MH;
    this.vg = view.getContext('2d')!;
    const right = mouseCanvas(false, 2);
    right.style.cssText = 'display:block;flex:none;image-rendering:pixelated;transform:scaleX(-1)';
    const shut = el('k', hintCap('TAB'), 'Закрыть');
    shut.addEventListener('click', () => this.close());
    this.win = el('win', el('bh', el('', 'Карта города'), this.where), el('mid', view, this.side),
      el('ft', el('', hintMouse(), 'Поставить метку'), el('', right, 'Убрать метку'), shut));
    this.wrap.append(this.win);
    onPlate(this.win);
    view.addEventListener('mousemove', (e) => this.point(this.tileAt(e.clientX, e.clientY)));
    view.addEventListener('mouseleave', () => this.point(null));
    view.addEventListener('click', (e) => { const t = this.tileAt(e.clientX, e.clientY); if (t) this.mark(t.x, t.y); });
    this.wrap.addEventListener('contextmenu', (e) => { e.preventDefault(); this.unmark(); });
    addEventListener('resize', () => { if (this.open) this.lay(); });
  }

  toggle() { this.open ? this.close() : this.show(); }
  show() {
    this.open = true;
    this.wrap.hidden = false; this.mini.hidden = true;
    document.body.classList.add('map-open');
    this.lay();
  }
  close() {
    this.open = false;
    this.wrap.hidden = true; this.mini.hidden = false;
    document.body.classList.remove('map-open');
    this.point(null);
  }

  /** The window at the screen's size: whole device px to a tile, as many as fit, and whole art px round it. */
  private lay() {
    const u = unit(), dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight, { style } = this.win;
    const s = Math.max(1, Math.floor(Math.min((H - 23 * u - 56) / MH, (W - 82 * u) / MW) * dpr)) / dpr;
    this.view.style.width = `${MW * s}px`;
    this.view.style.height = `${MH * s}px`;
    this.legend(u);
    style.height = '';
    style.width = `${Math.ceil((MW * s) / u + 74) * u}px`;
    style.height = `${Math.ceil(this.win.offsetHeight / u) * u}px`;
    const snap = (v: number) => Math.round(Math.max(0, v) * dpr) / dpr;
    style.left = `${snap((W - this.win.offsetWidth) / 2)}px`;
    style.top = `${snap((H - this.win.offsetHeight) / 2)}px`;
  }

  /** The legend: tonight's marks, the places, the small trade. */
  private legend(u: number) {
    this.rows = [];
    const row = (name: string, o: { icon?: IconId; mark?: MarkId }) => {
      const c = document.createElement('canvas'), g = c.getContext('2d')!, k = Math.max(1, Math.round(u * 0.75));
      c.width = c.height = 15;
      c.style.width = c.style.height = `${15 * k}px`;
      if (o.mark) putMark(g, o.mark, 7.5, 7.5); else putPlace(g, o.icon!, 7.5, 7.5);
      const words = document.createElement('span');
      words.textContent = name;
      const r = el('row', c, words);
      r.addEventListener('mouseenter', () => { this.lit = o; });
      r.addEventListener('mouseleave', () => { this.lit = null; });
      this.rows.push({ el: r, ...o });
      return r;
    };
    const parts = [this.pins().map((p) => row(p.label, { mark: p.id })), MAJOR.map(([icon, n]) => row(n, { icon })), MINOR.map(([icon, n]) => row(n, { icon }))];
    this.side.replaceChildren(...parts.filter((p) => p.length).flatMap((p, i) => (i ? [document.createElement('hr'), ...p] : p)));
  }

  /** The pointer on a tile: its house is lit, and named in the head; else the street, else the block. */
  private point(t: { x: number; y: number } | null) {
    const { city } = this.h, b = t ? city.buildings[city.bidx[t.y * MW + t.x]] : undefined;
    this.lit = b ? { b, icon: iconOf(b.kind), mark: this.pins().find((p) => p.b === b)?.id } : null;
    this.where.textContent = !t ? '' : b ? this.nameOf(b) : this.placeAt(t.x, t.y);
  }
  private nameOf(b: Building): string {
    const jail = this.pins().find((p) => p.id === 'jail' && p.b === b);
    const name = b.name === b.address ? b.address : `${b.name.charAt(0).toUpperCase()}${b.name.slice(1)}, ${b.address}`;
    return jail ? `${name} · ${jail.label}` : name;
  }
  private placeAt(x: number, y: number): string {
    const { city } = this.h;
    for (let j = 0; j <= NY; j++) if (y >= roadY(j) && y < roadY(j) + roadWY(j)) return streetLabel(city.streetsH[j]);
    for (let i = 0; i <= NX; i++) if (x >= roadX(i) && x < roadX(i) + roadWX(i)) return streetLabel(city.streetsV[i]);
    const k = blockAt(x, y);
    return k ? DISTRICT[blockRole(k.bx, k.by)] : '';
  }

  // ---- marks ----

  private tileAt(cx: number, cy: number) {
    const r = this.view.getBoundingClientRect();
    const x = Math.floor(((cx - r.left) / r.width) * MW);
    const y = Math.floor(((cy - r.top) / r.height) * MH);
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
  private pins(): Pin[] {
    const k = this.h.kase();
    if (!k) return [];
    const out: Pin[] = [], { city } = this.h;
    const pin = (b: Building, id: MarkId, label: string) => out.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, b, id, label });
    const { moved } = k.k, lies = k.k.lost && lieOf(k.k);
    if (lies && !k.closed) out.push({ x: lies.x, y: lies.y, b: null, id: 'crime', label: 'Тело' });
    if (moved && !k.closed) out.push({ x: moved.x, y: moved.y, b: null, id: 'crime', label: 'Тело' });
    if (!k.closed && (k.k.lost ? k.search.begun : !moved || k.trace.known)) pin(k.k.b, k.k.lost ? 'home' : 'crime', k.k.lost ? `Дом ${he(k.k.victim, 'пропавшего', 'пропавшей')}` : k.ruling.open ? 'Смерть' : 'Убийство');
    if (k.home) pin(k.home.b, 'home', 'Дом');
    const his = k.convicts(), jail = his.length ? city.buildings.find((b) => b.kind === 'prison') : null;
    if (jail) pin(jail, 'jail', his.length > 1 ? `Осуждённых: ${his.length}` : city.people[his[0].killer].name);
    return out;
  }

  // ---- drawing ----

  /** The detective: a pixel arrow the way he faces, its middle at (x, y). */
  private arrow(g: CanvasRenderingContext2D, x: number, y: number) {
    const { dx, dy } = this.h.det, n = Math.hypot(dx, dy) || 1, c = dx / n, v = dy / n;
    // Along the way he faces (a) and across it (b): a dart with a notch at the back.
    const inside = (i: number, j: number) => { const a = i * c + j * v, b = Math.abs(j * c - i * v); return a > -4.4 + Math.max(0, 2.6 - b) && a < 5.6 - b * 2.1 && b < 4.4; };
    for (let pass = 0; pass < 2; pass++) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
      const on = inside(i, j);
      if (pass ? !on : on || !(inside(i - 1, j) || inside(i + 1, j) || inside(i, j - 1) || inside(i, j + 1) || inside(i - 1, j - 1) || inside(i + 1, j + 1) || inside(i + 1, j - 1) || inside(i - 1, j + 1))) continue;
      g.fillStyle = pass ? '#fff6dc' : P.ink;
      g.fillRect(x + i, y + j, 1, 1);
    }
  }

  /** The way: a dark bed, dashes running along it to the end. */
  private way(g: CanvasRenderingContext2D, ox: number, oy: number, t: number) {
    const path = this.routePath();
    if (!path) return;
    const at = (i: number) => [ox + (path[i] % MW), oy + Math.floor(path[i] / MW)];
    g.fillStyle = P.ink;
    for (let i = 1; i < path.length; i++) { const [x, y] = at(i); g.fillRect(x - 1, y - 1, 3, 3); }
    g.fillStyle = P.glow;
    const run = Math.floor(t * 6);
    for (let i = 1; i < path.length; i++) if ((((i - run) % 4) + 4) % 4 < 3) { const [x, y] = at(i); g.fillRect(x, y, 1, 1); }
  }
  /** The marks, each put by `put`, the body's last, over the rest; the one the way leads to bobs. On the way to the scene its own mark is the end. */
  private marks(t: number, put: (x: number, y: number, id: MarkId, bob: number) => void) {
    const r = this.h.kase()?.route, bob = Math.floor(t * 3) % 2;
    for (const p of this.pins().reverse()) put(p.x, p.y, p.id, p.id === 'crime' && (r?.label === 'flat' ? p.b : r?.label === 'scene' && (!p.b || !this.h.kase()?.k.moved)) ? bob : 0);
    // The flag's foot stands on the spot.
    if (r && r.label !== 'scene') put(r.x + 4.5, r.y - 3, 'flag', bob);
  }

  /** Every frame the town runs: the corner map, centred on him, a px to a tile, all of it in whole px. */
  drawMini(t: number) {
    const N = Math.round((42 * unit()) / CELL), g = this.mg, d = this.h.det;
    if (this.mini.width !== N) { this.mini.width = N; this.mini.height = N; }
    g.fillStyle = OUT;
    g.fillRect(0, 0, N, N);
    const c = N >> 1, ox = c - Math.floor(d.x), oy = c - Math.floor(d.y);
    g.drawImage(this.base, ox, oy);
    this.way(g, ox, oy, t);
    this.arrow(g, c, c);
    // A mark past the edge waits at it, a tick beside it pointing out.
    this.marks(t, (tx, ty, id, bob) => {
      const x = ox + tx, y = oy + ty, pad = id === 'jail' ? 11 : 9;
      const X = Math.max(pad, Math.min(N - pad, x)), Y = Math.max(pad, Math.min(N - pad, y));
      if (x < 0 || y < 0 || x >= N || y >= N) {
        const mx = Math.round(X), my = Math.round(Y), side = Math.abs(x - c) > Math.abs(y - c);
        g.fillStyle = MARK_COLOR[id];
        for (let i = 0; i < 3; i++) {
          if (side) g.fillRect(x < c ? i : N - 1 - i, my - i, 1, 2 * i + 1);
          else g.fillRect(mx - i, y < c ? i : N - 1 - i, 2 * i + 1, 1);
        }
      }
      putMark(g, id, X, Y - bob);
    });
  }

  /** While open, instead of the town: the whole district. */
  drawBig(t: number) {
    const g = this.vg, { city, det } = this.h, lit = this.lit;
    g.drawImage(this.base, 0, 0);
    if (lit) {
      const pins = this.pins();
      const mine = lit.b ? [lit.b] : lit.mark ? pins.filter((p) => p.id === lit.mark).flatMap((p) => p.b ?? []) : city.buildings.filter((b) => iconOf(b.kind) === lit.icon);
      // From the legend: the rest of the town steps back.
      if (!lit.b) {
        g.fillStyle = 'rgba(16,13,26,.62)';
        g.fillRect(0, 0, MW, MH);
        for (const b of mine) g.drawImage(this.base, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
      }
      g.strokeStyle = P.glow;
      g.lineWidth = 1;
      for (const b of mine) g.strokeRect(b.x - 0.5, b.y - 0.5, b.w + 1, b.h + 1);
    }
    for (const r of this.rows) r.el.classList.toggle('on', !!lit && ((!!r.icon && r.icon === lit.icon) || (!!r.mark && r.mark === lit.mark)));
    this.way(g, 0, 0, t);
    this.marks(t, (x, y, id, bob) => putMark(g, id, x, y - bob));
    this.arrow(g, Math.floor(det.x), Math.floor(det.y));
  }
}
