/**
 * Lab: a mock-up of a murder out in the street (step 5 of docs/roadmap-cases.md). The town, the light, the people and
 * the cars are the game's own; the body, the tape, the cases and the tracks are only drawn here.
 * ?seed=2|13|15; ?show=found (the patrol alone), work (the technicians), trail (where he ran), crowd (those who saw).
 */
import type { CaseUI } from '../../src/city/caseui';
import { Ending } from '../../src/city/ending';
import { GD, MW, T, lookAt, type City } from '../../src/city/gen';
import { drawBusy, drawCorpse, drawPerson, type Look } from '../../src/city/paint';
import { MODELS } from '../../src/city/core/models';
import { stayAt } from '../../src/city/move';

type Ctx = CanvasRenderingContext2D;
const url = new URL(location.href), q = url.searchParams, SEED = q.get('seed') ?? '2', show = q.get('show') ?? 'found';
const HOUR: Record<string, string> = { 2: '22.4', 13: '22.3', 15: '22.6' };
for (const [k, v] of Object.entries({ seed: SEED, intro: '0', case: '2', kind: 'known', start: 'police', time: HOUR[SEED] ?? '22.5' })) q.set(k, v);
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
group('Место', 'seed', [['2', 'Город 2'], ['13', 'Город 13'], ['15', 'Город 15']], SEED);
group('Показать', 'show', [['found', 'Как застали'], ['work', 'Криминалисты'], ['trail', 'Куда бежал'], ['crowd', 'Кто видел']], show);

let frames = 0;
const was = Ending.prototype.tick;
Ending.prototype.tick = function () {
  was.call(this);
  if (++frames === 5) setUp((this as unknown as { ui: CaseUI }).ui);
};
await import('../../src/city/main');

const COP: Look = { coat: '#1e2a4a', hair: '#2a1c14', skin: '#d9a884', hat: 'cap', hatColor: '#141c34', umbrella: null };
const LAB: Look = { coat: '#e4e8ec', hair: '#2a1c14', skin: '#e3b08c', hat: 'hood', hatColor: '#d0d6dc', umbrella: null };

function setUp(ui: CaseUI) {
  const { h } = ui, { city, det } = h, w = window as unknown as { garage: { scene(b: unknown): void; light: (...a: unknown[]) => void }; taxi: { draw: (g: Ctx, vx: number, vy: number) => void } };
  const now = h.now(), P = city.people, there = (g: City['gangs'][number]) => g.members.map((i) => P[i]).filter((p) => stayAt(city, p, now)?.what.startsWith('с компанией'));
  const gang = city.gangs.filter((g) => city.buildings[g.turf].front === 'S').sort((a, b) => there(b).length - there(a).length)[0] ?? city.gangs[0];
  const b = city.buildings[gang.turf], X = b.door.x + 0.5, Y = b.door.y + 1;
  const all = gang.members.map((i) => P[i]), dead = there(gang).find((p) => p.id !== gang.boss) ?? all[2], mates = all.filter((p) => p !== dead).slice(0, 4);
  // The real ones out of the way: the mock-up stands them where it wants.
  for (const p of all) { p.stays = [{ place: { k: 'out', x: 3, y: 3, what: 'гуляет' }, until: Infinity }]; p.segs = null; }
  const at = (x: number, y: number) => city.ground[Math.floor(y) * MW + Math.floor(x)];
  let kerb = Y; while (at(X, kerb) === GD.WALK) kerb++;
  const body = { x: X + 2.4, y: Y + 1.7 }, gun = { x: X + 8.6, y: kerb - 0.7 };
  const cases = [{ x: gun.x, y: gun.y }, { x: gun.x + 0.7, y: gun.y - 0.6 }, { x: gun.x - 0.5, y: gun.y - 1.1 }];
  // He ran along the pavement away from them, and off it where the cars have worn the snow away.
  const track: [number, number][] = [[gun.x + 0.6, gun.y], [gun.x + 5, gun.y - 0.9], [gun.x + 11, gun.y - 0.6], [gun.x + 14, kerb + 0.4]];
  const box = { x0: X - 3.4, x1: X + 11.6, y0: Y + 0.1, y1: kerb - 0.12 };
  w.garage.scene(b);
  // No free kerb within reach: the first gap there is, as the game would have to look for it.
  const yard = w.garage as unknown as { patrol: unknown[]; park(m: unknown, c: string, at: { x: number; y: number; a: number }): [unknown] };
  for (let i = 0; i < 40 && !yard.patrol.length; i++) {
    const x = (X + (i % 2 ? 1 : -1) * i * 0.5) * T, y = (kerb + 1) * T;
    if (at(x / T - 2, kerb + 0.5) !== GD.PARK || at(x / T + 2, kerb + 0.5) !== GD.PARK || city.parked.some((c) => Math.abs(c.x - x) < 58 && Math.abs(c.y - y) < 24)) continue;
    yard.patrol.push(yard.park(MODELS.police, MODELS.police.service!.color, { x, y, a: 0 })[0]);
  }
  Object.assign(det, show === 'trail' ? { x: gun.x + 5.5, y: gun.y + 0.1, dx: 1, dy: 0, torch: true } : show === 'crowd' ? { x: X - 7.2, y: Y + 1.1, dx: 1, dy: 0 } : { x: body.x + 2.1, y: body.y + 0.3, dx: -1, dy: 0 }, { b: -1, f: 0, half: false });
  const inside = ui as unknown as { calls: unknown[]; dlg: { close(): void } };
  inside.calls.length = 0; inside.dlg.close();

  let vx = 0, vy = 0;
  const px = (g: Ctx, c: string, x: number, y: number, ww: number, hh: number) => { g.fillStyle = c; g.fillRect(Math.round(x * T - vx), Math.round(y * T - vy), ww, hh); };
  const soles = (g: Ctx) => {
    let side = 1, left = 0;
    for (let i = 1; i < track.length; i++) {
      const [ax, ay] = track[i - 1], [bx, by] = track[i], n = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / n, uy = (by - ay) / n;
      for (; left < n; left += 0.95) {
        const x = ax + ux * left - uy * 0.16 * side, y = ay + uy * left + ux * 0.16 * side;
        // The forefoot dug in, the heel hardly there: he ran.
        px(g, '#343b58', x, y, 4, 2); px(g, '#1c2138', x + ux * 0.12, y, 3, 1); px(g, '#4a5272', x - ux * 0.28, y, 2, 2);
        side = -side;
      }
      left -= n;
    }
  };
  /** Tape from one stand to the next: it sags, and stirs in the wind. */
  const tape = (g: Ctx, ax: number, ay: number, bx: number, by: number, t: number) => {
    const n = Math.round(Math.hypot(bx - ax, by - ay) * T);
    for (let i = 0; i < n; i++) {
      const u = i / n, sag = Math.sin(u * Math.PI) * 2 + Math.sin(u * 9 + t * 2) * 0.6;
      g.fillStyle = Math.floor(i / 4) % 2 ? '#1c1a22' : '#f0c838';
      const x = Math.round((ax + (bx - ax) * u) * T - vx), y = Math.round((ay + (by - ay) * u) * T - vy - 7 + (ax === bx ? 0 : sag));
      if (ax === bx) g.fillRect(x + Math.round(sag / 2), y, 2, 1); else g.fillRect(x, y, 1, 2);
    }
  };
  const stand = (g: Ctx, x: number, y: number) => { px(g, 'rgba(0,0,0,.35)', x - 0.2, y, 6, 2); px(g, '#2a2c36', x, y - 0.6, 2, 8); px(g, '#c8502c', x, y - 0.5, 2, 2); };
  const DIGIT = [['010', '110', '010', '010', '111'], ['110', '001', '010', '100', '111'], ['110', '001', '010', '001', '110'], ['101', '101', '111', '001', '001'], ['111', '100', '110', '001', '110']];
  const card = (g: Ctx, x: number, y: number, n: number) => {
    const X0 = Math.round(x * T - vx) + 3, Y0 = Math.round(y * T - vy) - 8, r = (c: string, a: number, d: number, ww: number, hh: number) => { g.fillStyle = c; g.fillRect(X0 + a, Y0 + d, ww, hh); };
    r('rgba(0,0,0,.35)', 1, 7, 6, 2); r('#7a5a10', 0, 0, 6, 8); r('#f0c820', 0, 0, 5, 7);
    DIGIT[n - 1].forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') r('#181410', 1 + i, 1 + j, 1, 1); }));
  };

  const drawTaxi = w.taxi.draw;
  w.taxi.draw = function (g, x, y) {
    vx = x; vy = y;
    soles(g);
    // The shot that missed: glass out of the shop's window, on the pavement under it.
    for (let i = 0; i < 16; i++) px(g, i % 3 ? '#a8d0e0' : '#e8f6ff', X + 4.1 + ((i * 37) % 23) / 13, Y + 0.12 + ((i * 17) % 9) / 14, 1, 1);
    drawCorpse(g, body.x * T - vx, body.y * T - vy, 'W', lookAt(dead, now), 'sprawl', { seed: 77 });
    for (const c of cases) { px(g, '#7a86a4', c.x - 0.1, c.y - 0.08, 4, 3); px(g, '#e0b050', c.x, c.y, 2, 1); px(g, '#8a6420', c.x + 0.17, c.y, 1, 1); }
    if (show === 'work') { cases.forEach((c, i) => card(g, c.x, c.y, i + 1)); card(g, track[1][0] - 1, track[1][1], 4); card(g, X + 4.8, Y + 0.7, 5); }
    drawTaxi.call(this, g, x, y);
  };

  const figs: { x: number; y: number; dx: number; dy: number; look: Look; act?: string; job?: { act: string; t0: number }; n: number }[] = [];
  const put = (x: number, y: number, dx: number, dy: number, look: Look, act?: string) => figs.push({ x, y, dx, dy, look, act, n: figs.length });
  put(box.x1 - 0.9, Y + 1.1, 0, 1, COP); put(box.x0 + 0.8, Y + 1.2, -1, 0, COP);
  // His own company, by the tape: nobody has gone home, and nobody talks.
  mates.forEach((p, i) => put(box.x0 - 0.9 - (i >> 1) * 1.2 - (i % 2) * 0.3, Y + 0.55 + (i % 2) * 1, i === 2 ? -1 : 1, i === 2 ? 0.3 : 0, lookAt(p, now), i === 1 ? 'smoke' : undefined));
  // Others: someone going by, the one from behind the counter, two from the house across.
  const other = P.filter((p) => p.resident && p.gang === undefined && p.age > 24 && !p.gone).slice(5, 9);
  put(X, Y + 0.45, 1, 0.5, { ...lookAt(other[0], now), umbrella: null });
  put(box.x1 + 1.2, Y + 1.5, -1, 0, lookAt(other[1], now)); put(box.x1 + 2, Y + 0.7, -1, 0.3, lookAt(other[2], now));
  if (show === 'work') {
    const job = (act: string, x: number, y: number, dx: number, dy: number) => { put(x, y, dx, dy, LAB); figs[figs.length - 1].job = { act, t0: now }; };
    job('photo', body.x - 1.9, body.y + 0.2, 1, 0); job('mark', gun.x - 1.4, gun.y - 0.3, 1, 0); job('dust', track[1][0] + 0.2, track[1][1] - 1, 0, 1);
  }
  const F = ui.forensics as unknown as { figures: (...a: unknown[]) => ((g: Ctx) => void)[]; tool(g: Ctx, x: number, y: number, p: unknown, now: number): void; flashes(now: number): unknown[] };
  const own = F.figures, flash = F.flashes;
  let top: (g: Ctx) => boolean = () => true;
  F.figures = function (...a) {
    const out = own.apply(this, a);
    if (a[0]) return out;
    top = a[5] as typeof top;
    const t = a[4] as number;
    for (const f of figs.slice().sort((c, d) => c.y - d.y)) out.push((g) => {
      const x = f.x * T - vx, y = f.y * T - vy;
      if (f.act) drawBusy(g, x, y, f.look, f.dx, f.dy, f.act, 'stand', t, f.n); else drawPerson(g, x, y, f.look, f.dx, f.dy, 0, false);
      if (f.job && top(g)) F.tool(g, x, y, f, t);
    });
    out.push((g) => {
      if (!top(g)) return;
      const c: [number, number][] = [[box.x0, box.y0], [box.x0, box.y1], [(box.x0 + box.x1) / 2, box.y1], [box.x1, box.y1], [box.x1, box.y0]];
      for (let i = 1; i < c.length; i++) tape(g, ...c[i - 1], ...c[i], t);
      for (const [x, y] of c.slice(1, 4)) stand(g, x, y);
    });
    return out;
  };
  F.flashes = function (n) { return flash.call(this, n); };
  const light = w.garage.light;
  w.garage.light = function (L, glow, dark, flashes) {
    light.call(this, L, glow, dark, flashes);
    // The technicians' lamp on its stand.
    if (show === 'work') { (glow as (...a: unknown[]) => void)(L, body.x * T, body.y * T, 84, '235,240,255', 0.5); (glow as (...a: unknown[]) => void)(L, gun.x * T, gun.y * T, 56, '235,240,255', 0.4); }
  };
  Object.assign(window, { lab: { ui, det, b, gang, dead, body, gun, box } });
  document.body.dataset.ready = '1';
}
