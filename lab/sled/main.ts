/**
 * Lab: a mock-up of a body brought to a park on a sled (step 7 of docs/roadmap-cases.md). The town, the case's people
 * and the way from her door are the game's own; the body, the runners' tracks and the sled are only drawn here.
 * ?seed=…; ?show=found (the patrol by the body), trail (the tracks at the road), way (how it was brought).
 */
import type { CaseUI } from '../../src/city/caseui';
import { Ending } from '../../src/city/ending';
import { GD, MH, MW, T, lookAt } from '../../src/city/gen';
import { drawCorpse, drawPerson, type Look } from '../../src/city/paint';
import { findPath } from '../../src/city/move';

type Ctx = CanvasRenderingContext2D;
interface Pt { x: number; y: number }
const url = new URL(location.href), q = url.searchParams, SEED = q.get('seed') ?? '4', show = q.get('show') ?? 'found';
for (const [k, v] of Object.entries({ seed: SEED, intro: '0', case: '2', kind: 'known', start: 'police', time: '23.4' })) q.set(k, v);
history.replaceState(null, '', url);
const KEEP = ['city.game', 'city.case.meta', 'city.garage', `city.world.${SEED}`], kept = KEEP.map((k) => localStorage.getItem(k));
addEventListener('pagehide', () => KEEP.forEach((k, i) => { const v = kept[i]; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }));
localStorage.removeItem(`city.world.${SEED}`);

const bar = document.getElementById('mock')!;
const group = (label: string, key: string, opts: [string, string][], now: string) => {
  const d = document.createElement('div');
  d.append(label);
  for (const [v, text] of opts) {
    const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', String(v === now));
    b.addEventListener('click', () => { const u = new URL(location.pathname, location.origin); for (const [a, x] of Object.entries({ seed: SEED, show, [key]: v })) u.searchParams.set(a, x); location.href = u.href; });
    d.append(b);
  }
  bar.append(d);
};
group('Место', 'seed', [['4', 'Город 4'], ['9', 'Город 9'], ['12', 'Город 12']], SEED);
group('Показать', 'show', [['found', 'Как нашли'], ['trail', 'Куда ведёт след'], ['way', 'Как везли']], show);

let frames = 0;
const was = Ending.prototype.tick;
Ending.prototype.tick = function () {
  was.call(this);
  if (++frames === 5) setUp((this as unknown as { ui: CaseUI }).ui);
};
await import('../../src/city/main');

function setUp(ui: CaseUI) {
  const { h, k } = ui, { city, det } = h, w = window as unknown as { taxi: { draw: (g: Ctx, vx: number, vy: number) => void } };
  const now = h.now(), door = k.b.door, ground = (x: number, y: number) => city.ground[Math.floor(y) * MW + Math.floor(x)];
  // Under a tree, off the paths, near her door.
  const near: (Pt & { d: number })[] = [];
  for (let y = 4; y < MH - 4; y++) for (let x = 4; x < MW - 4; x++) {
    const d = Math.abs(x - door.x) + Math.abs(y - door.y);
    let ok = d < 130;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -2; dx <= 2 && ok; dx++) ok = ground(x + dx, y + dy) === GD.GRASS;
    const off = Math.min(...city.trees.map((t) => Math.hypot(t.x / T - x - 0.5, t.y / T - y - 0.5)));
    if (ok && off > 1.7 && off < 3.2) near.push({ x, y, d });
  }
  const spot = near.sort((a, b) => a.d - b.d)[Math.min(near.length - 1, 12)];
  const way: Pt[] = [...findPath(city, door, spot)].map((c) => ({ x: (c % MW) + 0.5, y: Math.floor(c / MW) + 0.5 }));
  // The runners do not turn at every tile: rounded off.
  const line = way.map((_, i) => { const s = way.slice(Math.max(0, i - 2), i + 3); return { x: s.reduce((a, p) => a + p.x, 0) / s.length, y: s.reduce((a, p) => a + p.y, 0) / s.length }; });
  const snowy = (p: Pt) => { const g = ground(p.x, p.y); return g === GD.GRASS || g === GD.YARD || g === GD.WALK || g === GD.LOT; };
  // From the body back to where the cars have worn the snow away.
  let start = line.length - 1;
  while (start > 0 && snowy(line[start])) start--;
  const body = { x: spot.x + 0.5, y: spot.y + 0.5 }, track = [...line.slice(start + 1), { x: body.x - 0.9, y: body.y - 0.45 }], edge = track[0], mid = line[Math.floor(line.length * 0.62)];

  const eye = show === 'trail' ? edge : show === 'way' ? mid : body;
  Object.assign(det, show === 'way' ? { x: mid.x + 5, y: mid.y + 4 } : { x: eye.x + 0.4, y: eye.y + (show === 'trail' ? 2.4 : 3.1), dx: 0, dy: -1, torch: true }, { b: -1, f: 0, half: false });
  const inside = ui as unknown as { calls: unknown[]; dlg: { close(): void } };
  inside.calls.length = 0; inside.dlg.close();

  let vx = 0, vy = 0;
  const px = (g: Ctx, c: string, x: number, y: number, ww: number, hh: number) => { g.fillStyle = c; g.fillRect(Math.round(x * T - vx), Math.round(y * T - vy), ww, hh); };
  const runners = (g: Ctx, pts: Pt[]) => {
    let left = 0, side = 1;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.hypot(b.x - a.x, b.y - a.y); if (!n) continue;
      const ux = (b.x - a.x) / n, uy = (b.y - a.y) / n;
      for (let s = 0; s < n; s += 0.06) for (const o of [-0.34, 0.34]) { const x = a.x + ux * s - uy * o, y = a.y + uy * s + ux * o; px(g, '#7580a0', x, y, 1, 1); px(g, '#4a5272', x, y + 0.06, 1, 1); }
      // His own steps between them.
      for (; left < n; left += 0.62) { const x = a.x + ux * left - uy * 0.12 * side, y = a.y + uy * left + ux * 0.12 * side; px(g, '#39415f', x, y, Math.abs(ux) > Math.abs(uy) ? 3 : 2, Math.abs(ux) > Math.abs(uy) ? 2 : 3); side = -side; }
      left -= n;
    }
  };
  // Dressed for home: no coat over it.
  const indoor = { ...lookAt(k.victim, now), coat: '#b8a8c4' };
  const cop: Look = { coat: '#1e2a4a', hair: '#2a1c14', skin: '#d9a884', hat: 'cap', hatColor: '#141c34', umbrella: null };
  const drawTaxi = w.taxi.draw;
  w.taxi.draw = function (g, x, y) {
    vx = x; vy = y;
    if (show === 'way') {
      const at = Math.floor(line.length * 0.62), a = line[at], b = line[Math.min(line.length - 1, at + 2)], n = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / n, uy = (b.y - a.y) / n;
      runners(g, line.slice(0, at).filter(snowy));
      const s = { x: a.x - ux * 1.7, y: a.y - uy * 1.7 }, flat = Math.abs(ux) >= Math.abs(uy), L = 22, H = 9, [ww, hh] = flat ? [L, H] : [H, L];
      const X = s.x - ww / T / 2, Y = s.y - hh / T / 2;
      px(g, 'rgba(0,0,0,.35)', X + 0.1, Y + 0.14, ww, hh); px(g, '#7a4a24', X, Y, ww, hh); px(g, '#3a4a5c', X + 0.06, Y + 0.06, ww - 2, hh - 2); px(g, '#4c6076', X + 0.12, Y + 0.12, ww - 5, hh - 6);
      for (let i = 1; i < 3; i++) if (flat) px(g, '#c8b48a', X + (ww * i) / 3 / T, Y, 1, hh); else px(g, '#c8b48a', X, Y + (hh * i) / 3 / T, ww, 1);
      for (let i = 0; i < 9; i++) px(g, '#c8b48a', s.x + ux * (0.75 + i * 0.11), s.y + uy * (0.75 + i * 0.11), 1, 1);
      drawPerson(g, a.x * T - vx, a.y * T - vy, lookAt(k.killer, now), ux, uy, 1.2, true);
    } else {
      runners(g, track);
      drawCorpse(g, body.x * T - vx, body.y * T - vy, 'W', indoor, 'back', { seed: 31, dry: true });
      px(g, '#7a2020', body.x - 0.35, body.y - 0.12, 2, 1);
      if (show === 'found') drawPerson(g, (body.x + 2.6) * T - vx, (body.y + 0.4) * T - vy, cop, -1, 0, 0, false);
    }
    drawTaxi.call(this, g, x, y);
  };
  document.body.dataset.ready = '1';
  document.body.dataset.info = JSON.stringify({ path: way.length, track: track.length, victim: k.victim.name, home: k.address });
}
