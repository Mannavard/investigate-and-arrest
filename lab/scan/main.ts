/**
 * Lab: the evening's recordings gone through, on the game itself (nothing of the game is changed). The street is the
 * game's own; what the camera does not see is dark. The tape has a clock of its own, wound both ways and stopped; whoever
 * comes towards the camera can have his face taken (with the upgrade, `auto`, everyone is taken as the tape runs over
 * them). The faces lie on the side to be sorted: put aside by hand or by signs, sent to the notes, or searched for — on this tape and, camera by camera, all the way
 * home. It only looks: the player's own game is put back.
 */
import { CaseUI } from '../../src/city/caseui';
import { camLook, inCone } from '../../src/city/cams';
import { onPlate, P, unit } from '../../src/city/frame';
import { drawDog, drawPerson } from '../../src/city/paint';
import { faceAt, lookAt, LIGHT_CYCLE, MH, MW, signalAt, T, type Person } from '../../src/city/gen';
import { capCanvas, hintCap, hintMouse } from '../../src/city/keyhints';
import { paintMap } from '../../src/city/mappaint';
import { locate } from '../../src/city/move';
import { cap, he, hhmm } from '../../src/city/words';
import { describe, faceCanvas, FACE_PALETTES } from '../../src/render/faceGen';
import { backdrop, unknownFace } from '../../src/render/portrait/backdrop';
import { faceOf } from '../../src/render/portrait/faces';
import type { Traffic } from '../../src/city/core/traffic';
import manifest from '../../src/render/portrait/manifest.json';
import { drawLane, hours, LOOKS, SINGLE, WAVE, type Lane, type Mark } from './lanes';
import { CSS } from './look';
import { drawMesh, type Marks } from './mesh';
import { clothOptions, eyes, facing, FIELDS, fromCase, headOf, passes, T0, T1, TOWARDS, type Eye, type Field, type Pass } from './passes';

/** The camera by the flower shop «Флора», a little before the killer comes by. */
const CAM = 12, FIRST_LOOK = 77_370;
const url = new URL(location.href);
for (const [k, v] of Object.entries({ seed: '12', kind: 'stranger', case: '1', intro: '0', time: String(FIRST_LOOK / 3600), at: '130,66', zoom: '3' })) url.searchParams.set(k, v);
url.hash = '';
history.replaceState(null, '', url);

const KEEP = ['city.game', 'city.case.meta', 'city.garage'], kept = KEEP.map((k) => localStorage.getItem(k));
try { const f = JSON.parse(localStorage.getItem('city.now') ?? 'null'); if (f?.world) KEEP.forEach((k, i) => { kept[i] = i ? f.keys[k] ?? null : String(f.world.seed); }); } catch { /* a broken save: as they were */ }
addEventListener('pagehide', () => KEEP.forEach((k, i) => { const v = kept[i]; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }));

// ---- keys: the recording's own, none of them reach the town ----
let press: (code: string) => void = () => {};
const held = new Set<string>();
for (const type of ['keydown', 'keyup'] as const) addEventListener(type, (e) => {
  // A time being typed in: Enter or Esc is the end of it.
  if (e.target instanceof HTMLInputElement) { e.stopImmediatePropagation(); if (type === 'keydown' && (e.key === 'Enter' || e.key === 'Escape')) e.target.blur(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (type === 'keyup') { held.delete(e.code); return; }
  held.add(e.code);
  if (!e.repeat) press(e.code);
}, true);
addEventListener('blur', () => held.clear());

/** The wide key: the caps' font has no P, so the word is put on it here. */
function spaceCap(): HTMLCanvasElement {
  const c = capCanvas('', 2, false, 2), g = c.getContext('2d')!;
  c.style.cssText = 'display:block;flex:none;image-rendering:pixelated';
  g.fillStyle = '#0c0a14';
  [['.###', '#...', '.##.', '...#', '###.'], ['###.', '#..#', '###.', '#...', '#...'], ['.##.', '#..#', '####', '#..#', '#..#'], ['.###', '#...', '#...', '#...', '.###'], ['####', '#...', '###.', '#...', '####']]
    .forEach((rows, n) => rows.forEach((row, y) => [...row].forEach((b, x) => { if (b === '#') g.fillRect(6 + n * 5 + x, 6 + y, 1, 1); })));
  return c;
}

/** Z: nor has the font that. */
function zCap(): HTMLCanvasElement {
  const c = capCanvas('', 1, false, 2), g = c.getContext('2d')!;
  c.style.cssText = 'display:block;flex:none;image-rendering:pixelated';
  g.fillStyle = '#0c0a14';
  ['####', '...#', '.##.', '#...', '####'].forEach((row, y) => [...row].forEach((b, x) => { if (b === '#') g.fillRect(6 + x, 6 + y, 1, 1); }));
  return c;
}

/** What Space does now: two bars, or a triangle when the tape stands. */
function playIcon(): { box: HTMLCanvasElement; show(still: boolean): void } {
  const box = document.createElement('canvas'), g = box.getContext('2d')!;
  box.className = 'play'; box.width = box.height = 7;
  let last: boolean | null = null;
  return { box, show(still) {
    if (still === last) return;
    last = still;
    g.clearRect(0, 0, 7, 7); g.fillStyle = P.glow;
    if (still) for (let x = 0; x < 4; x++) g.fillRect(1 + x, x, 1, 7 - 2 * x);
    else { g.fillRect(1, 0, 2, 7); g.fillRect(4, 0, 2, 7); }
  } };
}

let ui: CaseUI | null = null, stale = true;
const was = CaseUI.prototype.tick;
CaseUI.prototype.tick = function (covered) { was.call(this, covered); stale = false; if (!ui && 'traffic' in window) { ui = this; start(this); } };
// The wheel sizes the town: here only the recording does.
document.addEventListener('wheel', (e) => e.stopPropagation(), { capture: true, passive: true });
await import('../../src/city/main');

function start(ui: CaseUI) {
  const { h } = ui, { city } = h, u = () => unit(), K = ui.k.killer;
  (ui as unknown as { calls: unknown[] }).calls.length = 0;
  (ui as unknown as { dlg: { close(): void } }).dlg.close();
  const cams = eyes(city), passed = passes(city, cams);
  clothOptions(FACE_PALETTES.CLOTH);
  let here = CAM, cam: Eye = cams[CAM], rows: Pass[] = passed(CAM), folk: Person[] = [];
  const opened = new Set<number>();
  /** The upgrade: the camera takes everyone the tape runs over. */
  let auto = false;

  // ---- the recording's clock ----
  /** Where the tape stands; the town's own clock goes on by itself and nobody looks at it. */
  let at = FIRST_LOOK, paused = false, wind = 0, from = T0, till = T1;
  let shot: Shot | null = null;
  /** Another camera is being put on: snow on the screen while the view goes there. */
  let settle = performance.now() + 900, late = settle + 1500;
  // A window of another size, a stopped tape that has been moved: the town is drawn once more, then waits again.
  const refresh = () => { stale = true; };
  addEventListener('resize', () => { settle = performance.now() + 500; late = settle + 1500; refresh(); });
  Object.defineProperty(ui, 'boardOpen', { configurable: true, get: () => (!!shot || (paused && !wind)) && !stale && performance.now() > settle });
  Object.defineProperty(ui, 'busy', { configurable: true, get: () => true });
  const go = (t: number) => { at = Math.max(T0, Math.min(T1, t)); if (at < from || at > till) cut(T0, T1); refresh(); };

  // ---- who and what is on it ----
  const town = window as unknown as { traffic: Traffic; garage: object; plows: { tick(): void }; tractors: { all: unknown[] }; animals: unknown[] };
  // The detective was not there; the snow machines and the strays would go by the town's clock.
  Object.defineProperty(town.garage, 'hidesDet', { configurable: true, get: () => true });
  town.plows.tick = () => {};
  town.tractors.all.length = town.animals.length = 0;
  // Of the townspeople the game draws only those indoors, for the light in the windows; those outside are the tape's.
  let indoors: Person[] = [], checked = -1e9;
  city.people[Symbol.iterator] = function () {
    if (h.now() - checked > 60) { checked = h.now(); indoors = Array.prototype.filter.call(this, (p: Person) => !!p.segs && locate(city, p, checked).b >= 0) as Person[]; }
    return indoors.values() as ArrayIterator<Person>;
  };
  const figures = ui.forensics.figures.bind(ui.forensics);
  ui.forensics.figures = (inside, seen, vx, vy, now, top) => {
    const out = figures(inside, seen, vx, vy, now, top);
    if (inside) return out;
    for (const p of folk) {
      if (p.appears > at + 1) continue;
      const w = locate(city, p, at);
      if (w.b >= 0 || w.car || w.place?.k === 'edge') continue;
      const x = w.x * T - vx, y = w.y * T - vy, look = lookAt(p, at), ph = at * 6 + p.id, faint = away(p, true);
      // A corner is taken in a curve, the same one both ways.
      let dx = w.dx, dy = w.dy;
      if (w.moving) for (const d of [-0.5, 0.5]) { const q = locate(city, p, at + d); if (q.moving) { dx += q.dx; dy += q.dy; } }
      out.push((g) => {
        g.save();
        // Whoever has been put aside is no more than a shade.
        if (faint) g.globalAlpha *= 0.3;
        if (p.dog && top(g)) { const n = Math.hypot(dx, dy) || 1; drawDog(g, x - (dx / n) * 10 + 5, y - (dy / n) * 10 + 4, dx, dy, ph); }
        drawPerson(g, x, y, look, dx, dy, ph, w.moving);
        g.restore();
      });
    }
    return out;
  };

  // The cars are driven once, ten turns of the lights, a little each frame; from then on that is played round and round, either way.
  type Ride = ReturnType<Traffic['each']> extends Generator<infer R> ? R : never;
  const { traffic } = town, drive = traffic.step.bind(traffic), each = traffic.each.bind(traffic), STEP = 0.07, reel: Ride[][] = [];
  const LOOP = LIGHT_CYCLE * 10, SLOT = 4 * STEP, NEED = Math.ceil(LOOP / SLOT);
  /** Driven from a little before the first look on: what is being watched is always there already. */
  const DAWN = FIRST_LOOK - 60;
  const ahead = (ms: number) => {
    const till = performance.now() + ms;
    while (reel.length < NEED && performance.now() < till) {
      const t = DAWN + reel.length * SLOT;
      reel.push([...each()]);
      for (const d of [0, SLOT / 2]) drive(STEP, (horiz) => signalAt(horiz, t + d));
    }
  };
  while (reel.length * SLOT < LIGHT_CYCLE + 60) ahead(50);
  traffic.step = () => {};
  traffic.each = function* () {
    // Wound to where they have not been driven yet: the first turn of the lights stands in, never the last car's place run after.
    let s = (((at - DAWN) % LOOP) + LOOP) % LOOP;
    if (reel.length < NEED && s > (reel.length - 2) * SLOT) s %= LIGHT_CYCLE;
    const f = s / SLOT, i = Math.max(0, Math.min(reel.length - 2, Math.floor(f))), k = Math.min(1, f - i);
    for (const c of reel[i]) {
      if (Math.abs(c.x / T - cam.x) > 45 || Math.abs(c.y / T - cam.y) > 32) continue;
      const n = reel[i + 1].find((q) => q.car === c.car);
      if (!n || Math.hypot(n.x - c.x, n.y - c.y) > 60) { yield c; continue; }
      const turn = Math.atan2(Math.sin(n.a - c.a), Math.cos(n.a - c.a));
      yield { ...c, x: c.x + (n.x - c.x) * k, y: c.y + (n.y - c.y) * k, a: c.a + turn * k };
    }
  };

  // ---- the windows ----
  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.append(css);
  const div = (id: string, html = '') => { const d = document.createElement('div'); d.id = id; d.className = 'scan'; d.innerHTML = html; document.body.append(d); return d; };
  const id = <E extends HTMLElement>(n: string) => document.getElementById(n) as E;
  const el = (cls: string, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const tape = document.createElement('canvas'), g = tape.getContext('2d')!;
  tape.id = 'tape';
  document.body.append(tape);
  const key = (caps: HTMLElement[], text: string, act?: () => void) => {
    const d = document.createElement('div');
    d.append(...caps, text);
    if (act) { d.className = 'press'; d.addEventListener('mousedown', (e) => { e.stopPropagation(); e.preventDefault(); act(); }); }
    return d;
  };
  const bar = div('bar', '<div class="top am" id="clk"></div><canvas class="rule" id="rule"></canvas><div class="row"><input id="from" maxlength="5" spellcheck="false"><canvas id="lane"></canvas><input id="till" maxlength="5" spellcheck="false"></div><div class="ft"></div>');
  const icon = playIcon();
  const all = key([hintCap('ESC')], 'Весь вечер', () => cut(T0, T1));
  bar.querySelector('.ft')!.append(all, key([hintCap('A')], 'Назад'), key([hintCap('S')], 'Снять лицо', () => on(true)), key([hintCap('D')], 'Вперёд'), key([spaceCap(), icon.box], '', () => press('Space')));
  const side = div('side', '<div id="name"></div><canvas id="eyes"></canvas><div id="signs"></div><div id="goal"></div><div id="tabs"></div><div id="list"></div><div id="under"></div><div class="ft"></div>');
  const feet = [key([hintCap('Q')], 'Убрать', () => put('out')), key([hintCap('E')], 'В заметки', () => put('note')), key([hintCap('F')], 'Следить', () => seek()), key([hintCap('F')], 'Закончить слежку', () => seek())];
  side.querySelector('.ft')!.append(...feet);
  const tip = div('tip'), win = div('win'), sign = div('sign');
  tip.hidden = win.hidden = sign.hidden = true;
  onPlate(bar); onPlate(side);
  const plateTip = onPlate(tip), plateWin = onPlate(win), plateSign = onPlate(sign);
  const says = (box: HTMLElement, html: string, plate: () => void) => { if (box.dataset.says !== html) { box.dataset.says = html; box.innerHTML = html; plate(); } };
  Object.defineProperty(ui, 'panel', { configurable: true, get: () => side.offsetWidth + 5 * u() });
  Object.defineProperty(ui, 'low', { configurable: true, get: () => bar.offsetHeight + 5 * u() });
  const fit = () => { bar.style.width = `${innerWidth - side.offsetWidth - 15 * u()}px`; };
  addEventListener('resize', () => { fit(); dirty = true; requestAnimationFrame(() => zoomTo()); });
  fit();

  // ---- the view goes to the camera ----
  const screen = id<HTMLCanvasElement>('screen');
  let shiftX = 0, shiftY = 0;
  const raw = (x: number, y: number) => h.onScreen!({ x, y })!;
  const zoomNow = () => Math.round((raw(1, 0).x - raw(0, 0).x) / T);
  const spot = (x: number, y: number) => { const s = raw(x, y); return { x: s.x + shiftX, y: s.y + shiftY }; };
  const free = () => ({ w: innerWidth - ui.panel, h: innerHeight - ui.low });
  (town.garage as { lookAhead(): { x: number; y: number } }).lookAhead = () => {
    // The town's view follows the detective, slowly: here it is told to look where the camera hangs, and to hurry.
    const z = zoomNow(), f = free(), o = raw(0, 0), x = (f.w / 2 - o.x) / z, y = (f.h / 2 - o.y) / z, gx = cam.mid.x * T, gy = cam.mid.y * T, k = performance.now() < settle ? 3 : 0;
    return { x: gx + (gx - x) * k - h.det.x * T, y: gy + (gy - y) * k - h.det.y * T };
  };
  /** At the town's edge the view cannot go far enough: the picture itself is moved the rest. */
  const align = () => {
    const f = free(), s = raw(cam.mid.x, cam.mid.y), o = raw(0, 0), e = raw(MW, MH);
    const x = Math.round(f.w / 2 - s.x), y = Math.round(f.h / 2 - s.y);
    // Which way it cannot: the town's own edge is at the window's.
    const nx = (x > 6 && o.x > -8) || (x < -6 && e.x < innerWidth + 16) ? x : 0, ny = (y > 6 && o.y > -8) || (y < -6 && e.y < innerHeight + 16) ? y : 0;
    if (nx !== shiftX || ny !== shiftY) { shiftX = nx; shiftY = ny; screen.style.transform = nx || ny ? `translate(${nx}px, ${ny}px)` : ''; }
    // Not there yet: the snow stays a little longer.
    const now = performance.now();
    if (now >= settle && now < late && (Math.abs(x - nx) > 6 || Math.abs(y - ny) > 6)) settle = now + 60;
  };
  const zoomTo = () => {
    const f = free();
    let z = 4;
    while (z > 2 && (cam.half.x * 2 * T * z > f.w || cam.half.y * 2 * T * z > f.h + 8)) z--;
    for (let n = zoomNow(); n !== z; n += Math.sign(z - n)) dispatchEvent(new WheelEvent('wheel', { deltaY: z > n ? -1 : 1 }));
  };
  const put_on = (i: number, t = at) => {
    if (i === here && opened.has(i)) { if (t !== at) go(t); return; }
    here = i; cam = cams[i]; rows = passed(i); opened.add(i);
    folk = [...new Set(rows.map((r) => r.p))];
    addHere();
    if (t !== at) { at = t; if (at < from || at > till) cut(T0, T1); }
    id('name').textContent = cam.short;
    shiftX = shiftY = 0; screen.style.transform = '';
    settle = performance.now() + 450; late = settle + 1500; zoomTo();
    lost = null; hover = null; dirty = true; refresh();
    overWay = -1;
    h.sfx?.('ui-click');
  };
  let overWay = -1;
  const W0 = Math.cos(0.95);
  /** The camera that would have him next, gone from `p` that way: the nearest one ahead. */
  const next = (p: { x: number; y: number }, dx: number, dy: number): number => {
    let best = -1, d = 48;
    const n = Math.hypot(dx, dy) || 1;
    cams.forEach((c, i) => {
      if (i === here) return;
      const x = c.mid.x - p.x, y = c.mid.y - p.y, r = Math.hypot(x, y), cos = (x * dx + y * dy) / ((r || 1) * n);
      if (r < 3 || cos < W0) return;
      const s = r * (2 - cos);
      if (s < d) { d = s; best = i; }
    });
    return best;
  };

  /**
   * On whose recording he is next (`k` −1: was before), gone out of this one at `t`: people cut through the yards, where
   * nobody films, so it is the face that is looked for, on every camera round about. Of several, the one that has him longest.
   */
  const trail = (p: Person, t: number, k: number, but?: Pass): { cam: number; r: Pass } | null => {
    // Time spent under a roof does not count: he comes out in the end.
    for (let s = 1, out = 0; out < 300; s++) {
      const now = t + s * k;
      if (now < T0 || now > T1) return null;
      const w = locate(city, p, now);
      if (w.b >= 0) continue;
      out++;
      if (w.car) continue;
      const on_ = (i: number, q: number) => { const v = locate(city, p, q); return v.b < 0 && !v.car && inCone(city, cams[i], v.x, v.y); };
      let best = -1, most = 0;
      cams.forEach((c, i) => {
        if (!inCone(city, c, w.x, w.y)) return;
        let n = 0;
        while (n < 60 && on_(i, now + n * k)) n++;
        if (n > most) { most = n; best = i; }
      });
      if (best < 0 || most <= 2) continue;
      const r = passed(best).find((q) => q.p === p && q !== but && now + k >= q.a - 2 && now + k <= q.b + 2);
      if (r) return { cam: best, r };
    }
    return null;
  };

  // ---- the faces ----
  /** One who was taken: his face, or only his back. `state`: not sorted yet, in the notes, put aside. */
  interface Sub { key: string; p: Person; face: boolean; hits: { cam: number; t: number }[]; state: 'new' | 'note' | 'out'; pic: HTMLCanvasElement; /** Until the face is laid over it: the dark figure he was. */ was?: HTMLCanvasElement }
  const subs = new Map<string, Sub>(), undo: [Sub, Sub['state']][][] = [];
  let dirty = true, hover: Sub | null = null, tab: 'new' | 'note' | 'out' | 'seek' = 'new';
  const arts = new Map<number, HTMLCanvasElement>();
  const artOf = (p: Person, t: number) => {
    let a = arts.get(p.id);
    if (!a) arts.set(p.id, (a = make((x) => { x.drawImage(backdrop(), 0, 0); x.drawImage(faceCanvas(faceAt(p, t)), 0, 0, N, N); })));
    return a;
  };
  /** What of the portrait a card shows: the face, every px of it. */
  const CROP = { x: 32, y: 26, w: 64 };
  const small = (art: HTMLCanvasElement) => { const c = document.createElement('canvas'); c.width = c.height = 64; c.className = 'pic'; c.getContext('2d')!.drawImage(art, CROP.x, CROP.y, CROP.w, CROP.w, 0, 0, 64, 64); return c; };
  const copy = (c: HTMLCanvasElement) => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.className = 'pic'; n.getContext('2d')!.drawImage(c, 0, 0); return n; };
  const darkPic = small(unknownFace());
  const keyOf = (p: Person, face: boolean) => (face ? `${p.id}` : `b${p.id}`);
  const subFor = (r: { p: Person; face: boolean; t: number }): Sub => {
    const k = keyOf(r.p, r.face);
    let s = subs.get(k);
    // Only his back was known: the same card gets the face.
    const blind = !s && r.face ? subs.get(`b${r.p.id}`) : undefined;
    if (blind) { subs.delete(blind.key); s = Object.assign(blind, { key: k, face: true, pic: small(artOf(r.p, r.t)) }); subs.set(k, s); }
    if (!s) subs.set(k, (s = { key: k, p: r.p, face: r.face, hits: [], state: 'new', pic: r.face ? small(artOf(r.p, r.t)) : darkPic }));
    if (!s.hits.some((q) => q.cam === here && Math.abs(q.t - r.t) < 30)) { s.hits.push({ cam: here, t: r.t }); s.hits.sort((a, b) => a.t - b.t); dirty = true; }
    return s;
  };

  // ---- the signs ----
  const chosen: Partial<Record<Field, string>> = {}, known = fromCase(K);
  let twice = false;
  const fits = (p: Person, face: boolean) => FIELDS.every((f) => chosen[f.id] === undefined || f.options.find((o) => o.id === chosen[f.id])!.fits(p, face)) && (!twice || rows.filter((r) => r.p === p && r.t >= from && r.t <= till).length > 1);
  /** Put aside, by hand or by the signs. */
  const away = (p: Person, face: boolean) => {
    if (goal?.p === p) return false;
    const s = (face && subs.get(keyOf(p, true))) || subs.get(keyOf(p, false));
    return s?.state === 'out' || (s?.state !== 'note' && !fits(p, face));
  };

  // ---- the one searched for ----
  let goal: { p: Person; name: string | null; pic: HTMLCanvasElement } | null = null;
  /** Where he was last seen going out of view: the way on. */
  let lost: { x: number; y: number; dx: number; dy: number; k: number; into: number | null; t: number } | null = null;
  /** His way: the recordings he has been found on. */
  interface Step { cam: number; r: Pass }
  const route: Step[] = [], ends = new Set<string>();
  /** Between which of them he was followed: elsewhere the way has a gap. */
  let joined: [Pass, Pass][] = [];
  const addStep = (c: number, r: Pass) => { if (!route.some((q) => q.r === r)) { route.push({ cam: c, r }); route.sort((a, b) => a.r.a - b.r.a); } };
  const addHere = () => { if (goal) for (const r of rows) if (r.p === goal.p && r.face) addStep(here, r); };
  const seekFor = (p: Person, name: string | null, t = at) => { goal = { p, name, pic: small(artOf(p, t)) }; route.length = 0; joined = []; ends.clear(); addHere(); lost = null; hover = null; dirty = true; h.sfx?.('ui-click'); };
  const letGo = () => { goal = null; lost = null; dirty = true; h.sfx?.('ui-click'); };
  /** The recording of him that is being watched, or the one nearest in time. */
  const stepNow = (): Step | null => {
    const far = (q: Step) => Math.max(0, q.r.a - at, at - q.r.b) + (q.cam === here ? 0 : 5);
    return [...route].sort((a, b) => far(a) - far(b))[0] ?? null;
  };
  /** The recording that has him next (`k` −1: had him before): put on, and added to the way. */
  const follow = (k: number) => {
    if (!goal || shot) return;
    const s = stepNow(), q = trail(goal.p, s ? (k > 0 ? s.r.b : s.r.a) : at, k, s?.r);
    if (!q) { ends.add(`${s?.r.a}${k}`); dirty = true; h.sfx?.('ui-click'); return; }
    addStep(q.cam, q.r);
    if (s) joined.push(k > 0 ? [s.r, q.r] : [q.r, s.r]);
    if (q.cam === here) go(q.r.t); else put_on(q.cam, q.r.t);
  };
  const known_ = [ui.k.victim, ...ui.k.suspects.map((s) => s.p)].filter((p, i, a) => a.indexOf(p) === i);

  /** What Q, E and F are about: the face in the window, the card under the pointer, or whoever is pointed at on the tape. */
  const subject = (): Sub | null => {
    if (shot) return shot.sub;
    if (hover) return hover;
    // Not taken yet: it is the figure in the coat that is meant, his face stays unknown.
    const s = target(inView(at));
    return s ? subs.get(`${s.p.id}`) ?? subFor({ p: s.p, face: false, t: at }) : null;
  };
  const set = (list: Sub[], to: Sub['state']) => {
    const back = list.filter((s) => s.state !== to).map((s): [Sub, Sub['state']] => [s, s.state]);
    if (!back.length) return;
    undo.push(back);
    for (const [s] of back) s.state = to;
    dirty = true; refresh();
    h.sfx?.(to === 'note' ? 'paper' : 'ui-click');
  };
  const put = (to: 'out' | 'note') => {
    const s = subject();
    if (!s) return;
    const line = shot?.line, i = line ? line.indexOf(s) : -1;
    set([s], s.state === to ? 'new' : to);
    if (!shot) return;
    // Gone through one after another: the next of them comes by itself.
    const more = line?.slice(i + 1).find((q) => q.state === s.state || q.state === 'new');
    close();
    if (more) open(more, line);
  };
  const seek = () => {
    if (goal && !shot) { letGo(); return; }
    const s = subject();
    if (!s) return;
    if (!s.face) { if (!shot) on(); return; }
    if (shot) close();
    if (goal?.p === s.p) { letGo(); return; }
    const q = s.hits.find((k) => k.cam === here) ?? s.hits[0];
    if (q && q.cam !== here) put_on(q.cam, q.t);
    seekFor(s.p, null, q?.t ?? at);
  };
  const back = () => { for (const [s, was] of undo.pop() ?? []) s.state = was; dirty = true; refresh(); };

  // ---- the panel ----
  /** Portraits on their way to the panel, and the one that has just come. */
  const coming = new Set<string>(), FLIGHT = 720, HOLD = 900;
  let landed = '';
  /** Still being made out in the window: nothing else shows him yet. */
  const scanned = (s: Sub) => !(shot?.fresh && shot.sub === s);
  const list = id('list'), goalEl = id('goal'), signs = id('signs'), under = id('under'), tabs = id('tabs');
  /** Taken in the piece of the evening chosen; a face from another camera stays in sight here too. */
  const inCut = (s: Sub) => !s.hits.some((q) => q.cam === here) || s.hits.some((q) => q.cam === here && q.t >= from && q.t <= till);
  const shown = (): Sub[] => {
    const all = [...subs.values()].filter((s) => scanned(s) || s.was), first = (s: Sub) => s.hits[0].t;
    if (tab === 'new') return all.filter((s) => s.state === 'new' && inCut(s) && fits(s.p, s.face)).sort((a, b) => first(a) - first(b));
    if (tab === 'note') return all.filter((s) => s.state === 'note');
    return all.filter((s) => s.state === 'out' || (s.state === 'new' && inCut(s) && !fits(s.p, s.face)));
  };
  const words = (p: Person, face: boolean, t: number) => {
    const d = describe(faceAt(p, t)).filter((w) => !/^волосы/.test(w));
    return face ? [d[0], `${p.coatName}, ${headOf(p)}`] : ['лица не видно', `${p.coatName}, ${headOf(p)}`];
  };
  const pickFor = (f: (typeof FIELDS)[number], box: HTMLElement) => {
    const old = id('pick'), same = old?.dataset.f === f.id;
    old?.remove(); signs.querySelectorAll('.open').forEach((e) => e.classList.remove('open'));
    if (same) return;
    const m = el('');
    m.id = 'pick'; m.dataset.f = f.id;
    const add = (label: string, act: () => void, colour?: string, src?: string) => {
      const d = el('', `${colour ? `<i style="background:${colour}"></i>` : ''}${label}${src ? `<span>${src}</span>` : ''}`);
      d.addEventListener('mousedown', (e) => { e.stopPropagation(); act(); m.remove(); dirty = true; refresh(); });
      m.append(d);
    };
    add(f.any, () => { delete chosen[f.id]; });
    for (const o of f.options) add(o.label, () => { chosen[f.id] = o.id; }, o.colour, known[f.id].id === o.id ? known[f.id].src : undefined);
    m.style.top = `${box.offsetTop + box.offsetHeight + u()}px`;
    box.classList.add('open'); signs.append(m);
  };
  const byCase = () => FIELDS.every((f) => chosen[f.id] === known[f.id].id);
  let stepOn: Step | null = null;
  const render = () => {
    dirty = false;
    // Signs.
    signs.replaceChildren();
    for (const f of FIELDS) {
      const on = f.options.find((o) => o.id === chosen[f.id]), box = el(`f${on ? ' on' : ''}`, `${f.name}: <b>${on?.label ?? f.any}</b>`);
      box.addEventListener('mousedown', () => pickFor(f, box));
      signs.append(box);
    }
    const any = twice || FIELDS.some((f) => chosen[f.id] !== undefined), wide = el('wide'), mk = (text: string, on: boolean, act: () => void) => { const s = document.createElement('span'); s.className = `press${on ? ' am' : ''}`; s.textContent = text; s.addEventListener('mousedown', () => { act(); dirty = true; refresh(); }); wide.append(s); };
    mk('По приметам дела', byCase(), () => { const on = byCase(); for (const f of FIELDS) if (on) delete chosen[f.id]; else chosen[f.id] = known[f.id].id; });
    mk('Был дважды', twice, () => { twice = !twice; });
    if (any) mk('Сбросить', false, () => { twice = false; for (const f of FIELDS) delete chosen[f.id]; });
    signs.append(wide);
    // The one searched for.
    goalEl.hidden = !goal;
    if (goal) {
      const mine = rows.filter((r) => r.p === goal!.p), faces = mine.filter((r) => r.face);
      const like = faces.length ? [] : rows.filter((r) => !r.face && r.p.coat === goal!.p.coat && Math.abs(r.p.height - goal!.p.height) < 8);
      const P_ = goal.p, title = el('t', `<span class="am">${goal.name ?? he(P_, 'Незнакомец', 'Незнакомка')}</span><br><span class="ash">Путь по камерам</span>`), x = el('x press', '×'), pic = copy(goal.pic), head = el('who');
      x.addEventListener('mousedown', letGo);
      pic.style.width = pic.style.height = `${16 * u()}px`;
      head.append(pic, title, x);
      // Back and on from the recording being watched.
      const now = stepNow(), turn = el('turn');
      for (const [k, cap_, text] of [[-1, 'R', `Откуда ${he(P_, 'пришёл', 'пришла')}`], [1, 'W', `Куда ${he(P_, 'пошёл', 'пошла')}`]] as const)
        turn.append(ends.has(`${now?.r.a}${k}`) ? el('ash', k > 0 ? 'Дальше не видно' : 'Раньше не видно') : key([hintCap(cap_)], text, () => follow(k)));
      const steps = el('steps');
      if (!faces.length && !route.some((q) => q.cam === here)) {
        const no = el('ash', like.length ? 'Здесь лица нет, похожи со спины: ' : 'На этой камере этого лица нет.');
        for (const r of like) { const a = document.createElement('a'); a.textContent = hhmm(r.t); a.addEventListener('mousedown', () => { paused = true; go(r.t); }); no.append(a); }
        steps.append(no);
      }
      route.forEach((q, i) => {
        if (i && !joined.some(([a, b]) => a === route[i - 1].r && b === q.r)) steps.append(el('step ash', '<b>· · ·</b>'));
        // By a door: which way he went through it says it all.
        const doors_ = [[q.r.from, he(P_, 'вышел', 'вышла')], [q.r.into, he(P_, 'вошёл', 'вошла')]].filter(([b]) => b !== null) as [number, string][];
        const place = cams[q.cam].short, lines = doors_.map(([b, w]) => `${cap(w)} · ${city.buildings[b].address}`);
        if (!doors_.some(([b]) => city.buildings[b].address === place)) lines.unshift(cap(place));
        const l = el(`step press${q === now ? ' on' : ''}`, `<b>${hhmm(q.r.t)}</b><span>${lines.join('<br>')}</span>`);
        l.addEventListener('mousedown', () => { if (shot) return; if (q.cam === here) go(q.r.t); else put_on(q.cam, q.r.t); });
        steps.append(l);
      });
      goalEl.replaceChildren(head, turn, steps);
      steps.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
      stepOn = now;
    }
    // Following is all the panel is about, as long as it lasts.
    for (const e of [signs, tabs, list, under]) e.hidden = !!goal;
    feet.forEach((f, i) => { f.hidden = goal ? i !== 3 : i === 3; });
    // Tabs.
    const n = (k: typeof tab) => { const was = tab; tab = k; const c = shown().length; tab = was; return c; };
    tabs.replaceChildren(...([['new', `Новые ${n('new')}`], ['note', `Заметки ${n('note')}`], ['out', `Убраны ${n('out')}`], ['seek', 'Найти']] as const).map(([k, text]) => { const s = document.createElement('span'); s.textContent = text; if (k === tab) s.className = 'on'; s.addEventListener('mousedown', () => { tab = k; hover = null; dirty = true; list.scrollTop = 0; }); return s; }));
    // Faces.
    const cards = tab === 'seek' ? [] : shown(), top = list.scrollTop;
    list.replaceChildren();
    const point = (e: HTMLElement, s: Sub) => {
      e.addEventListener('mouseenter', () => { hover = s; });
      e.addEventListener('mouseleave', () => { if (hover === s) hover = null; });
      e.addEventListener('mousedown', (ev) => { if (ev.button === 0) open(s, cards); });
    };
    if (tab === 'seek') {
      list.append(el('empty', 'Был ли здесь тот, чьё лицо уже известно?'));
      const grid = el('grid');
      grid.style.marginTop = `${3 * u()}px`;
      for (const p of known_) {
        const c = el(`card${goal?.p === p ? ' on' : ''}`);
        c.append(small(artOf(p, at)), p.name.split(' ')[0]);
        c.addEventListener('mousedown', () => seekFor(p, p.name));
        grid.append(c);
      }
      list.append(grid);
    } else if (!cards.length) list.append(el('empty', { new: auto ? 'Крути запись: камера сама снимет каждого, кто пройдёт.' : 'Крути запись. Кто идёт к камере, того можно снять: наведи и щёлкни или нажми S.', note: 'Сюда попадут лица, которые нужны делу. Из заметок их можно вынести на доску.', out: 'Здесь будут те, кого ты убрал, и те, кто не подходит по приметам.' }[tab]));
    else if (tab === 'note') for (const s of cards) {
      const l = el('line'), t = el('', `<b>${s.face ? he(s.p, 'Незнакомец', 'Незнакомка') : 'Лица не видно'}</b><br>${cap(s.p.coatName)}<br>${s.hits.map((q) => `${hhmm(q.t)} ${cams[q.cam].short}`).slice(0, 4).join('<br>')}`);
      l.dataset.key = s.key; l.append(copy(s.was ?? s.pic), t); point(l, s); list.append(l);
    } else {
      const grid = el('grid');
      for (const s of cards) { const c = el(`card${tab === 'out' ? ' off' : ''}${coming.has(s.key) && !s.was ? ' wait' : landed === s.key ? ' landed' : ''}`); c.dataset.key = s.key; c.append(copy(s.was ?? s.pic), hhmm(s.hits[0].t)); point(c, s); grid.append(c); }
      list.append(grid);
    }
    list.scrollTop = top;
    // Under them.
    under.replaceChildren();
    const small_ = (text: string, act: () => void) => { const s = document.createElement('span'); s.className = 'press'; s.textContent = text; s.addEventListener('mousedown', act); under.append(s); };
    if (tab === 'new' && cards.length) small_('Убрать всех', () => set(cards, 'out'));
    if (tab === 'out' && cards.some((s) => s.state === 'out')) small_('Вернуть всех', () => set(cards.filter((s) => s.state === 'out'), 'new'));
    if (undo.length) { const z = key([zCap()], 'Отменить', back); z.style.cssText = 'display:flex;align-items:center;gap:calc(var(--u) * 2);margin-left:auto'; under.append(z); }
    groups = null; laned = null; drawMap();
  };

  // ---- the map of cameras ----
  const mapEl = id<HTMLCanvasElement>('eyes'), town_ = paintMap(city), MZ = 2;
  let mapAt = { x: 0, y: 0 };
  const drawMap = () => {
    const w = Math.round(108 * u() / MZ), hh = Math.round(40 * u() / MZ), m = mapEl.getContext('2d')!;
    mapEl.width = w * MZ; mapEl.height = hh * MZ; mapEl.style.width = `${w * MZ}px`; mapEl.style.height = `${hh * MZ}px`;
    mapAt = { x: Math.round(Math.max(0, Math.min(town_.width - w, cam.mid.x - w / 2))), y: Math.round(Math.max(0, Math.min(town_.height - hh, cam.mid.y - hh / 2))) };
    m.imageSmoothingEnabled = false;
    m.drawImage(town_, mapAt.x, mapAt.y, w, hh, 0, 0, w * MZ, hh * MZ);
    const X = (x: number) => Math.round((x - mapAt.x) * MZ), Y = (y: number) => Math.round((y - mapAt.y) * MZ);
    m.fillStyle = 'rgba(247,203,124,.25)'; m.beginPath(); cam.poly.forEach((p, i) => (i ? m.lineTo(X(p.x), Y(p.y)) : m.moveTo(X(p.x), Y(p.y)))); m.fill();
    // His way, from camera to camera in the order of the clock.
    const way = goal ? route : [];
    m.strokeStyle = P.alarm; m.lineWidth = 2; m.setLineDash([4, 3]); m.beginPath();
    way.forEach(({ cam: c }, i) => (i ? m.lineTo(X(cams[c].x), Y(cams[c].y)) : m.moveTo(X(cams[c].x), Y(cams[c].y)))); m.stroke(); m.setLineDash([]);
    cams.forEach((c, i) => {
      const r = i === here ? 5 : 3, seen = way.some((q) => q.cam === i), x = X(c.x), y = Y(c.y);
      m.fillStyle = P.ink; m.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2);
      m.fillStyle = i === here ? P.glow : seen ? P.alarm : opened.has(i) ? P.bone : P.steel; m.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  };
  const onMap = (e: MouseEvent) => {
    const r = mapEl.getBoundingClientRect(), x = (e.clientX - r.left) / MZ + mapAt.x, y = (e.clientY - r.top) / MZ + mapAt.y;
    let best = -1, d = 8;
    cams.forEach((c, i) => { const n = Math.hypot(c.x - x, c.y - y); if (n < d) { d = n; best = i; } });
    return best;
  };
  let overMap = -1, mapMouse = { x: 0, y: 0 };
  mapEl.addEventListener('mousemove', (e) => { overMap = onMap(e); mapMouse = { x: e.clientX, y: e.clientY }; });
  mapEl.addEventListener('mouseleave', () => { overMap = -1; });
  mapEl.addEventListener('mousedown', (e) => { const i = onMap(e); if (i >= 0 && !shot) put_on(i); });

  // ---- the time: the whole evening on a ruler, and below it those who passed in the piece chosen ----
  const rule = id<HTMLCanvasElement>('rule'), lane = id<HTMLCanvasElement>('lane'), inA = id<HTMLInputElement>('from'), inB = id<HTMLInputElement>('till');
  const isWhole = () => from === T0 && till === T1;
  function cut(a: number, b: number) {
    a = Math.max(T0, Math.min(T1 - 60, a)); b = Math.max(a + 60, Math.min(T1, b));
    from = a; till = b;
    if (at < from || at > till) { at = from; refresh(); }
    inA.value = hhmm(from); inB.value = hhmm(till);
    all.style.display = isWhole() ? 'none' : '';
    dirty = true;
  }
  const typed = (e: HTMLInputElement, was: number) => { const m = /^(\d{1,2})\D?(\d{2})$/.exec(e.value.trim()); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 3600 + +m[2] * 60 : was; };
  inA.addEventListener('change', () => { const a = typed(inA, from); cut(a, till > a ? till : a + 600); });
  inB.addEventListener('change', () => { const b = typed(inB, till); cut(from < b ? from : b - 600, b); });
  for (const i of [inA, inB]) i.addEventListener('focus', () => { held.clear(); i.select(); });
  /** Being drawn now, not cut yet. */
  let draft: [number, number] | null = null;
  const min = (t: number) => Math.round(t / 60) * 60;
  // Drawn across: a piece is cut out. On the ruler its edges and itself can be taken hold of; a plain press goes to that moment.
  const byHand = (c: HTMLCanvasElement, span: () => [number, number], over: boolean) => {
    const pad = () => (over ? 7 * u() : 0);
    const time = (x: number, [a, b]: [number, number]) => { const r = c.getBoundingClientRect(); return a + Math.max(0, Math.min(1, (x - r.left - pad()) / (r.width - 2 * pad()))) * (b - a); };
    const grip = (x: number): 'new' | 'move' | 'a' | 'b' => {
      if (!over || isWhole()) return 'new';
      const t = time(x, span()), e = ((T1 - T0) / c.getBoundingClientRect().width) * 8;
      return Math.abs(t - from) < e ? 'a' : Math.abs(t - till) < e ? 'b' : t > from && t < till ? 'move' : 'new';
    };
    c.addEventListener('pointermove', (e) => { if (!e.buttons) c.style.cursor = !over && groupAt(e.clientX) ? 'pointer' : { new: 'crosshair', move: 'grab', a: 'ew-resize', b: 'ew-resize' }[grip(e.clientX)]; });
    c.addEventListener('pointerdown', (e) => {
      if (shot || e.button) return;
      e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur();
      const s = span(), how = grip(e.clientX), t0 = time(e.clientX, s), a0 = from, b0 = till;
      let moved = false;
      const move = (m: PointerEvent) => {
        if (m.pointerId !== e.pointerId || (!moved && Math.abs(m.clientX - e.clientX) < 5)) return;
        moved = true;
        const t = time(m.clientX, s);
        if (how === 'a') cut(Math.min(min(t), b0 - 60), b0);
        else if (how === 'b') cut(a0, Math.max(min(t), a0 + 60));
        else if (how === 'move') { const d = Math.max(T0 - a0, Math.min(T1 - b0, min(t - t0))); cut(a0 + d, b0 + d); }
        else draft = [Math.min(t0, t), Math.max(t0, t)];
      };
      const up = () => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (draft) { const [a, b] = draft; draft = null; cut(Math.floor(a / 60) * 60, Math.ceil(b / 60) * 60); at = from; refresh(); return; }
        if (moved) return;
        const q = over ? null : groupAt(e.clientX);
        // One of them: he is shown; several: the time between them is opened out.
        if (q && (q.list.length === 1 || till - from <= 120)) { paused = true; go(q.list[0].t); }
        else if (q) cut(Math.floor((q.list[0].t - 5) / 60) * 60, Math.ceil((q.list[q.list.length - 1].t + 5) / 60) * 60);
        else go(t0);
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  };
  byHand(rule, () => [T0, T1], true);
  byHand(lane, () => [from, till], false);
  /** Those of the piece who are still to be thought about, side by side as they passed; too close together — a number. */
  let groups: { x: number; list: Pass[] }[] | null = null;
  const cell = () => 13 * u();
  /** The line's look: the wave was chosen; the other takes can be tried on again with `?line` in the address. */
  const trying = url.searchParams.has('line');
  let look: number = WAVE, marks: Mark[] = [], overLane = -1;
  const laneRows = () => rows.filter((r) => r.t >= from && r.t <= till && (goal ? r.p === goal.p : !away(r.p, r.face)));
  let laned: Pass[] | null = null;
  lane.addEventListener('mousemove', (e) => { overLane = e.clientX; });
  lane.addEventListener('mouseleave', () => { overLane = -1; });
  const takes = div('takes', '<span class="ash">Линия:</span>');
  LOOKS.forEach((name, i) => { const b = document.createElement('span'); b.className = 'press'; b.textContent = `${i + 1} ${name}`; b.addEventListener('mousedown', () => wear(i)); takes.append(b); });
  onPlate(takes);
  takes.hidden = !trying;
  const wear = (i: number) => {
    look = i; laned = null; marks = [];
    [...takes.querySelectorAll('.press')].forEach((b, k) => b.classList.toggle('am', k === i));
    rule.hidden = i === SINGLE; lane.classList.toggle('tall', i === SINGLE);
    settle = performance.now() + 60; late = settle + 1500; zoomTo(); dirty = true;
  };
  const markAt = (x: number) => { const l = x - lane.getBoundingClientRect().left; return marks.filter((m) => Math.abs(m.x - l) < m.w / 2).sort((a, b) => b.w - a.w || Math.abs(a.x - l) - Math.abs(b.x - l))[0] ?? null; };
  const groupAt = (x: number) => { if (look) { const m = markAt(x); return m && { x: m.x, list: [m.r] }; } const l = x - lane.getBoundingClientRect().left; return groups?.find((q) => Math.abs(q.x - l) < cell() / 2) ?? null; };
  const makeGroups = () => {
    const w = lane.clientWidth, c = cell(), out: { x: number; list: Pass[] }[] = [];
    for (const r of rows) {
      if (r.t < from || r.t > till || (goal ? r.p !== goal.p : away(r.p, r.face))) continue;
      const x = Math.max(c / 2, Math.min(w - c / 2, ((r.t - from) / (till - from)) * w)), q = out[out.length - 1];
      if (q && x - q.x < c) q.list.push(r); else out.push({ x, list: [r] });
    }
    return out;
  };
  const size = (c: HTMLCanvasElement, w: number, hh: number) => {
    const d = devicePixelRatio || 1, x = c.getContext('2d')!;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(hh * d)) { c.width = Math.round(w * d); c.height = Math.round(hh * d); }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, hh);
    return x;
  };
  const drawTime = () => {
    const n = u(), w = bar.clientWidth, H = 15 * n, pad = 7 * n, r = size(rule, w, H), X = (t: number) => Math.round(pad + ((t - T0) / (T1 - T0)) * (w - 2 * pad));
    rule.style.cssText += `;width:${w}px;height:${H}px;padding:0`;
    const line = 9 * n, th = 4 * n;
    r.fillStyle = P.ink; r.fillRect(X(T0), line, X(T1) - X(T0), th);
    const [a, b] = draft ?? [from, till];
    r.fillStyle = isWhole() && !draft ? P.slate : P.copper; r.fillRect(X(a), line, X(b) - X(a), th);
    if (!isWhole() || draft) for (const t of [a, b]) { r.fillStyle = P.ink; r.fillRect(X(t) - 2 * n, line - 2 * n, 4 * n, th + 4 * n); r.fillStyle = P.glow; r.fillRect(X(t) - n, line - n, 2 * n, th + 2 * n); }
    r.font = `${3.1 * n}px Head`; r.textBaseline = 'alphabetic';
    for (let t = T0; t <= T1; t += 600) {
      const big = t % 1800 === 0;
      r.fillStyle = big ? P.steel : P.slate; r.fillRect(X(t), line - (big ? 2 : 1) * n, 1, (big ? 2 : 1) * n);
      if (big) { r.fillStyle = P.ash; r.textAlign = t === T0 ? 'left' : 'center'; r.fillText(hhmm(t), X(t), 5.5 * n); }
    }
    r.fillStyle = '#fff6dc'; r.fillRect(X(at) - n / 2, line - 2 * n, n, th + 4 * n);

    const lw = lane.clientWidth, lh = 13 * n, l = size(lane, lw, look === SINGLE ? 21 * n : lh), f = 12 * n;
    l.fillStyle = P.ink; l.fillRect(0, 0, lw, lh);
    if (look) {
      const o: Lane = {
        w: lw, h: lh, n, from, till, rows: (laned ??= laneRows()), dark: darkPic,
        face: (r) => { const s = subs.get(keyOf(r.p, r.face)); return s?.face && scanned(s) && s.hits.some((k) => k.cam === here) ? s.pic : goal?.p === r.p ? goal.pic : null; },
        frame: (r) => (hover?.p === r.p ? '#fff6dc' : goal?.p === r.p || subs.get(keyOf(r.p, r.face))?.state === 'note' ? P.glow : null),
      };
      marks = drawLane(look, l, o);
      if (look === SINGLE) hours(l, o);
    } else groups ??= makeGroups();
    const px = ((at - from) / (till - from)) * lw;
    for (const q of look ? [] : groups!) {
      const x = Math.round(q.x - f / 2), y = Math.round((lh - f) / 2);
      if (q.list.length === 1) {
        const [r0] = q.list, s = subs.get(keyOf(r0.p, r0.face)), hot = (hover && hover.p === r0.p) || s?.state === 'note' || goal?.p === r0.p;
        l.imageSmoothingEnabled = true; l.imageSmoothingQuality = 'high';
        l.drawImage((s && scanned(s) && s.hits.some((k) => k.cam === here) ? s.pic : goal?.p === r0.p ? goal.pic : darkPic), x, y, f, f);
        if (hot) { l.strokeStyle = hover?.p === r0.p ? '#fff6dc' : P.glow; l.lineWidth = n; l.strokeRect(x + n / 2, y + n / 2, f - n, f - n); }
      } else {
        l.fillStyle = P.dusk; l.fillRect(x, y, f, f);
        l.fillStyle = P.bone; l.font = `${4.2 * n}px Head`; l.textAlign = 'center'; l.textBaseline = 'middle'; l.fillText(String(q.list.length), x + f / 2, y + f / 2 - 2 * n);
        l.fillStyle = P.ash; l.font = `${2.6 * n}px Head`; l.fillText('чел.', x + f / 2, y + f / 2 + 2.6 * n);
      }
    }
    if (draft) { const L = (t: number) => ((t - from) / (till - from)) * lw; l.fillStyle = 'rgba(247,203,124,.25)'; l.fillRect(L(draft[0]), 0, L(draft[1]) - L(draft[0]), lh); }
    l.fillStyle = '#fff6dc'; l.fillRect(Math.round(Math.min(lw - n / 2, px)) - n / 2, 0, n, lh);
  };

  // ---- who is in view ----
  /** `at`: the spot in tiles. */
  interface Seen { p: Person; x: number; y: number; at: { x: number; y: number }; face: boolean }
  const inView = (now: number): Seen[] => {
    const out: Seen[] = [];
    for (const p of folk) {
      if (p.appears > now + 1) continue;
      const w = locate(city, p, now);
      if (w.b >= 0 || w.car || !inCone(city, cam, w.x, w.y)) continue;
      out.push({ p, ...spot(w.x, w.y), at: { x: w.x, y: w.y }, face: facing(cam, w) > TOWARDS });
    }
    return out;
  };

  // ---- a face looked at closely ----
  interface Shot { sub: Sub; line?: Sub[]; s: { p: Person; at: { x: number; y: number } | null; face: boolean }; t0: number; pic: CanvasRenderingContext2D; art: HTMLCanvasElement; dark: HTMLCanvasElement; amber: HTMLCanvasElement; marks: Marks; words: string[]; lines: HTMLElement[]; done: boolean; fresh: boolean }
  const N = 128, BAND = 8;
  const make = (f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; f(x); return c; };
  /** The features only, in the lamp's tones, a px of it four of the portrait's: what the first pass finds. */
  const rough = (face: HTMLCanvasElement) => make((x) => {
    const s = document.createElement('canvas'); s.width = s.height = N / 4;
    const y = s.getContext('2d')!; y.drawImage(face, 0, 0, N / 4, N / 4);
    const d = y.getImageData(0, 0, N / 4, N / 4), ramp = [P.night, P.soot, P.rust, P.brown, P.copper, P.amber].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    for (let i = 0; i < d.data.length; i += 4) {
      const l = (d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) / 255, c = ramp[Math.min(5, Math.floor(l * 8))];
      d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2];
    }
    y.putImageData(d, 0, 0);
    x.drawImage(s, 0, 0, N, N);
  });

  /** The window stands over the bar, on whichever side of him there is more room. */
  const place = (o: { x: number; y: number }) => {
    const W = win.offsetWidth, room = innerWidth - ui.panel, gap = 30 * u(), top = Math.max(2 * u(), (bar.getBoundingClientRect().top - win.offsetHeight) / 2), left = o.x > room / 2;
    (win.firstElementChild as HTMLElement).style.flexDirection = left ? 'row-reverse' : 'row';
    win.style.left = `${Math.round(left ? Math.max(2 * u(), o.x - gap - W) : Math.min(room - W, o.x + gap))}px`; win.style.top = `${Math.round(top)}px`;
  };
  const take = (sub: Sub, face: boolean, line?: Sub[], fresh = false) => {
    const w = locate(city, sub.p, at), spotAt = w.b < 0 && inCone(city, cam, w.x, w.y) ? { x: w.x, y: w.y } : null;
    const genome = faceAt(sub.p, at), art = artOf(sub.p, at), heads = manifest.heads as Record<string, Marks>;
    const coat = `${cap(sub.p.coatName)}, ${headOf(sub.p)}`, times = [...new Set(sub.hits.map((q) => hhmm(q.t)))].slice(-4).join(', ');
    const words = face
      ? [he(sub.p, 'Незнакомец', 'Незнакомка'), ...describe(genome).filter((w) => !/^волосы/.test(w)).slice(0, 3).map(cap), coat, `Снят${he(sub.p, '', 'а')}: ${times}`]
      : ['Лица не видно', `${he(sub.p, 'Шёл', 'Шла')} от камеры.`, coat, cap(camLook(sub.p, cam).split(',')[0])];
    const big = innerHeight >= 860 && innerWidth >= 1300 ? 3 : 2;
    win.replaceChildren();
    const c = document.createElement('canvas'), box = el('words'), two = el('two'), ft = el('ft');
    c.className = 'pic'; c.width = c.height = N; c.style.width = c.style.height = `${N * big}px`;
    const lines = words.map((w, i) => { const p = document.createElement('p'); p.textContent = w; p.style.visibility = 'hidden'; if (!i) p.className = 'nm'; return p; });
    box.append(...lines); two.append(c, box);
    ft.append(key([hintCap('Q')], sub.state === 'out' ? 'Вернуть' : 'Убрать', () => put('out')), key([hintCap('E')], sub.state === 'note' ? 'Из заметок' : 'В заметки', () => put('note')));
    if (face) ft.append(key([hintCap('F')], goal?.p === sub.p ? 'Не следить' : 'Следить', () => seek()));
    ft.append(key([hintMouse()], 'Дальше', () => on()));
    win.append(two, ft);
    win.hidden = false; tip.hidden = true;
    place(spotAt ? spot(spotAt.x, spotAt.y) : { x: 0, y: 0 });
    win.style.visibility = 'hidden';
    plateWin();
    shot = { sub, line, s: { p: sub.p, at: spotAt, face }, t0: performance.now(), pic: c.getContext('2d')!, art, dark: unknownFace(), amber: rough(art), marks: heads[faceOf(genome).id], words, lines, done: false, fresh };
    if (fresh) dirty = true;
    h.sfx?.('ui-click');
  };
  /** From its card: where he was taken, the face there at once. */
  const open = (s: Sub, line?: Sub[]) => {
    const q = s.hits.find((k) => k.cam === here && k.t >= from && k.t <= till) ?? s.hits.find((k) => k.cam === here) ?? s.hits[0];
    if (q.cam !== here) put_on(q.cam, q.t); else if (at !== q.t) go(q.t);
    take(s, s.face, line);
    shot!.t0 -= END;
  };
  const close = () => {
    const q = shot, a = q?.pic.canvas.getBoundingClientRect();
    shot = null; win.hidden = true; hover = null; dirty = true;
    if (q?.fresh && q.done && a) fly(q, a); else if (q) delete q.sub.was;
  };
  /** Taken: the portrait goes from the window to its card, or to the tab it now belongs to. */
  const fly = (q: Shot, a: DOMRect) => {
    const { sub } = q, k = sub.key;
    coming.add(k);
    render();
    const card = [...list.querySelectorAll<HTMLElement>('[data-key]')].find((c) => c.dataset.key === k);
    card?.scrollIntoView({ block: 'nearest' });
    const to = card?.querySelector('canvas') ?? tabs.children[sub.state === 'note' ? 1 : sub.state === 'out' || !fits(sub.p, sub.face) ? 2 : 0], b = to.getBoundingClientRect();
    const w = card ? b.width : 10 * u(), x = b.left + b.width / 2 - w / 2, y = b.top + b.height / 2 - w / 2, art = copy(q.pic.canvas), c = document.createElement('canvas'), t0 = performance.now();
    c.className = 'fly';
    const land = () => { c.remove(); coming.delete(k); delete sub.was; landed = k; dirty = true; h.sfx?.('ui-click'); setTimeout(() => { if (landed === k) landed = ''; }, 700); };
    // On the way the view closes in on the face, so that what comes down is the card itself.
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / FLIGHT), m = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
      const mid = (from: number, to: number) => from + (to - from) * m, size = mid(a.width, w), px = Math.max(1, Math.round(size * (devicePixelRatio || 1))), crop = mid(N, CROP.w), g = c.getContext('2d')!;
      c.width = c.height = px;
      g.imageSmoothingEnabled = false;
      g.drawImage(art, mid(0, CROP.x), mid(0, CROP.y), crop, crop, 0, 0, px, px);
      c.style.cssText = `left:${mid(a.left, x)}px;top:${mid(a.top, y) - Math.sin(Math.PI * m) * 10 * u()}px;width:${size}px;height:${size}px;opacity:${card ? 1 : Math.min(1, (1 - m) * 3)}`;
      if (p < 1) requestAnimationFrame(step); else land();
    };
    step();
    document.body.append(c);
    h.sfx?.('paper');
  };

  /** 0 to 1 between two moments of the shot, ms. */
  const part = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const [LOCK, FLY, FIRST, SECOND, END] = [260, 620, 1500, 2900, 3100];
  const drawFace = (q: Shot, t: number) => {
    const x = q.pic, { face } = q.s;
    if (face && t >= END - 40) { x.drawImage(q.art, 0, 0); return; }
    x.drawImage(q.dark, 0, 0);
    // Down: strip after strip the rough of him.
    const a = part(t, FLY, FIRST) * N, line = (y: number) => { x.fillStyle = 'rgba(247,203,124,.28)'; x.fillRect(0, y - 3, N, 6); x.fillStyle = '#fff6dc'; x.fillRect(0, y, N, 1); };
    if (face) for (let y = 0; y < a; y += BAND) {
      const n = Math.min(BAND, a - y), age = (a - y) / N, off = Math.round(Math.max(0, 1 - age * 5) * (((y / BAND) % 2) * 2 - 1) * 14);
      x.drawImage(q.amber, 0, y, N, n, off, y, N, n);
    }
    // Between the two passes the face is measured: its outline and features, corner by corner.
    const b = part(t, FIRST + 560, SECOND) * N;
    if (face && t < SECOND) drawMesh(x, q.marks, 0, Math.min(a, N - b));
    // Up again: strip after strip he himself.
    if (face) for (let y = N - BAND; y + BAND > N - b; y -= BAND) {
      const age = (b - (N - y - BAND)) / N;
      if (age <= 0) continue;
      const off = Math.round(Math.max(0, 1 - age * 6) * (((y / BAND) % 2) * 2 - 1) * 10);
      x.drawImage(q.art, 0, y, N, BAND, off, y, N, BAND);
    }
    if (a > 0 && a < N) line(Math.floor(a));
    if (b > 0 && b < N) line(Math.floor(N - b));
  };

  const on = (byKey = false) => {
    if (!shot) {
      const s = target(inView(at), true) ?? (byKey ? nearest(inView(at)) : null);
      if (!s) return;
      const had = subs.get(`${s.p.id}`), seen = had ?? (s.face ? undefined : subs.get(`b${s.p.id}`));
      // Taken before: nothing to make out, he is simply shown.
      if (seen) { take(seen, seen.face); shot!.t0 -= END; return; }
      const back = subs.has(`b${s.p.id}`), sub = subFor({ p: s.p, face: s.face, t: at });
      if (back) { sub.was = darkPic; if (sub.state === 'out') sub.state = 'new'; }
      take(sub, sub.face, undefined, true);
      return;
    }
    // The first press hurries it, the next lets him be.
    if (!shot.done) { shot.t0 = performance.now() - END; return; }
    close();
  };

  // ---- the camera takes them itself, as the tape runs over them ----
  const flashes: { p: Person; t0: number; face: boolean }[] = [];
  const catchAll = (a: number, b: number) => {
    const [lo, hi] = a < b ? [a, b] : [b, a];
    for (const r of rows) {
      if (r.t <= lo || r.t > hi) continue;
      const k = keyOf(r.p, r.face), fresh = !subs.get(k)?.hits.some((q) => q.cam === here);
      // His face is known: the back of him says nothing new.
      if (!r.face && subs.has(`${r.p.id}`)) continue;
      subFor(r);
      if (fresh && !away(r.p, r.face)) flashes.push({ p: r.p, t0: performance.now(), face: r.face });
    }
  };

  // ---- pointing ----
  let mouse = { x: -1e4, y: -1e4 };
  tape.addEventListener('mousemove', (e) => { mouse = { x: e.clientX, y: e.clientY }; });
  tape.addEventListener('mouseleave', () => { mouse = { x: -1e4, y: -1e4 }; });
  for (const e of [tape, win] as HTMLElement[]) e.addEventListener('mousedown', (ev) => { id('pick')?.remove(); if (ev.button === 0) { if (e === tape) mouse = { x: ev.clientX, y: ev.clientY }; on(); } });
  const target = (seen: Seen[], press = false): Seen | null => {
    let best: Seen | null = null, d = press ? 60 : 48;
    for (const s of seen) { const n = Math.hypot(s.x - mouse.x, s.y - mouse.y); if (n < d) { d = n; best = s; } }
    return best;
  };
  /** Pointed at nobody: the one nearest the camera with his face to it, not taken yet. */
  const nearest = (seen: Seen[]) => seen.filter((s) => s.face && !subs.has(`${s.p.id}`) && !away(s.p, true)).sort((a, b) => Math.hypot(a.at.x - cam.x, a.at.y - cam.y) - Math.hypot(b.at.x - cam.x, b.at.y - cam.y))[0] ?? null;
  press = (code) => {
    if (code === 'Space' && !shot) { paused = !paused; if (!paused && at >= till) at = from; }
    if (code === 'Escape') { if (shot) close(); else if (id('pick')) id('pick').remove(); else cut(T0, T1); }
    if (trying && /^Digit[1-5]$/.test(code)) wear(+code[5] - 1);
    if (code === 'KeyQ') put('out');
    if (code === 'KeyE') put('note');
    if (code === 'KeyF') seek();
    if (code === 'KeyZ' && !shot) back();
    if (code === 'KeyW') follow(1);
    if (code === 'KeyR') follow(-1);
    if (code === 'Enter' || code === 'KeyS' || (code === 'Space' && shot)) on(true);
  };

  // ---- to the cameras round this one ----
  const WAYS = [['↑', 0, -1], ['→', 1, 0], ['↓', 0, 1], ['←', -1, 0]] as const;
  const ways = WAYS.map(([, dx, dy]) => {
    const b = div(`way${dx}${dy}`);
    b.classList.add('way');
    const plate = onPlate(b);
    b.addEventListener('mousedown', () => { const i = next(cam.mid, dx, dy); if (i >= 0 && !shot) put_on(i); });
    return { b, dx, dy, plate };
  });
  const arrow = (dx: number, dy: number) => {
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    c.width = c.height = 7;
    x.fillStyle = 'currentColor';
    x.fillStyle = P.glow;
    for (let i = 0; i < 4; i++) { const w = 1 + 2 * i, o = 3 - i; if (dy) x.fillRect(o, dy < 0 ? i + 1 : 5 - i, w, 1); else x.fillRect(dx < 0 ? i + 1 : 5 - i, o, 1, w); }
    c.style.cssText = 'width:calc(var(--u) * 7);height:calc(var(--u) * 7)';
    return c;
  };
  const placeWays = () => {
    const f = free(), z = zoomNow(), hx = Math.min(f.w / 2 - 12 * u(), cam.half.x * T * z + 10 * u()), hy = Math.min(f.h / 2 - 8 * u(), cam.half.y * T * z + 9 * u());
    for (const w of ways) {
      const i = next(cam.mid, w.dx, w.dy), lit = !!lost && lost.into === null && !sign.hidden && w.dx * lost.dx + w.dy * lost.dy > 0.7 * Math.hypot(lost.dx, lost.dy);
      w.b.hidden = i < 0 || !!shot || performance.now() < settle;
      if (w.b.hidden) continue;
      if (w.b.dataset.i !== `${i}${lit}`) {
        w.b.dataset.i = `${i}${lit}`; w.b.classList.toggle('lit', lit);
        w.b.replaceChildren(arrow(w.dx, w.dy));
        w.b.style.display = 'flex'; w.b.style.alignItems = 'center'; w.b.style.gap = 'calc(var(--u) * 2)'; w.b.style.height = 'calc(var(--u) * 11)';
        w.plate();
      }
      w.b.style.left = `${Math.round(f.w / 2 + w.dx * hx - w.b.offsetWidth / 2)}px`; w.b.style.top = `${Math.round(f.h / 2 + w.dy * hy - w.b.offsetHeight / 2)}px`;
    }
  };
  ways.forEach((w, n) => { w.b.addEventListener('mouseenter', () => { overWay = n; }); w.b.addEventListener('mouseleave', () => { if (overWay === n) overWay = -1; }); });

  // ---- every frame ----
  const brackets = (x: number, y: number, r: number, c: string) => {
    const n = u(), a = Math.round(r * 0.45);
    g.fillStyle = c;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const cx = Math.round(x + sx * r), cy = Math.round(y + sy * r);
      g.fillRect(sx < 0 ? cx : cx - a, cy - (sy > 0 ? n : 0), a, n); g.fillRect(cx - (sx > 0 ? n : 0), sy < 0 ? cy : cy - a, n, a);
    }
  };
  let last = performance.now();
  /** Wound slowly at first, a step at a time if tapped, then faster and faster. */
  let winding = 0;
  const run = () => {
    const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000), was = at;
    last = now;
    ahead(reel.length < NEED ? (shot || paused ? 12 : 8) : 0);
    if (now < settle) return;
    wind = shot ? 0 : (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
    // Let go: the frame it stopped on is the one drawn.
    if (!wind && winding) stale = true;
    winding = wind ? winding + dt : 0;
    const pace = shot ? 0 : wind ? wind * Math.min(110, 8 + winding * winding * 40) : paused ? 0 : 2;
    if (!pace) return;
    at += pace * dt;
    // On somebody's trail the piece grows with him; else it holds.
    if (goal && wind && (at < from || at > till)) cut(at < from ? Math.floor(at / 60) * 60 : from, at > till ? Math.ceil(at / 60) * 60 : till);
    at = Math.max(from, Math.min(till, at));
    if (auto) catchAll(was, at);
    // A piece cut out is played round; the whole tape stops at its end.
    if (at >= till && !wind) { if (isWhole()) paused = true; else at = from; }
  };
  const snow = () => {
    const f = free(), n = 2 * u();
    g.fillStyle = '#100d1e'; g.fillRect(0, 0, innerWidth, innerHeight);
    for (let y = 0; y < f.h; y += n) for (let k = 0; k < 9; k++) { const w = n * (1 + Math.floor(Math.random() * 6)); g.fillStyle = ['#1c1830', '#2b2743', '#4a4768', '#837f9c'][Math.floor(Math.random() ** 2 * 4)]; g.fillRect(Math.floor((Math.random() * f.w) / n) * n, y, w, n); }
  };
  /** The one searched for: held in brackets while seen; when he goes out of view, which way. */
  const watch = (seen: Seen[]) => {
    if (!goal) { sign.hidden = true; return; }
    const s = seen.find((q) => q.p === goal!.p);
    if (s) { const w = locate(city, goal.p, at), k = wind < 0 ? -1 : 1;  lost = { x: s.at.x, y: s.at.y, dx: w.dx * k || (s.at.x - cam.mid.x) / 99, dy: w.dy * k || (s.at.y - cam.mid.y) / 99, k, into: null, t: at }; }
    const out = lost && !s ? lost : null;
    // Wound the other way since: it is where he came from that matters.
    if (out && Math.sign(at - out.t) !== out.k && at !== out.t) { out.k = -out.k; out.into = null; }
    if (out && out.into === null) {
      const r = rows.find((q) => q.p === goal!.p && Math.abs((out.k > 0 ? q.b : q.a) - out.t) < 12);
      out.into = (r && (out.k > 0 ? r.into : r.from)) ?? null;
    }
    sign.hidden = !out || !!shot;
    if (out && !sign.hidden) {
      const o = spot(out.x, out.y), way = `${out.into}${out.k}`;
      if (sign.dataset.way !== way) {
        sign.dataset.way = way;
        sign.style.cssText += ';display:flex;align-items:center;gap:calc(var(--u) * 3);line-height:calc(var(--u) * 17)';
        const t = document.createElement('span');
        t.innerHTML = out.into === null ? (out.k > 0 ? he(goal.p, 'Куда пошёл', 'Куда пошла') : he(goal.p, 'Откуда пришёл', 'Откуда пришла')) : `<span class="am">${out.k > 0 ? he(goal.p, 'Вошёл', 'Вошла') : he(goal.p, 'Вышел', 'Вышла')}</span> · ${city.buildings[out.into].address}`;
        sign.replaceChildren(...(out.into === null ? [hintCap(out.k > 0 ? 'W' : 'R')] : []), t);
        plateSign();
      }
      const f = free();
      sign.style.left = `${Math.round(Math.max(3 * u(), Math.min(f.w - sign.offsetWidth - 3 * u(), o.x - sign.offsetWidth / 2)))}px`; sign.style.top = `${Math.round(Math.max(3 * u(), Math.min(f.h - sign.offsetHeight - 3 * u(), o.y - 24 - 14 * u())))}px`;
    }
  };
  const frame = () => {
    requestAnimationFrame(frame);
    run(); align();
    if (goal && stepNow() !== stepOn) dirty = true;
    if (dirty) render();
    const dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr), now = at;
    if (tape.width !== W || tape.height !== H) { tape.width = W; tape.height = H; tape.style.width = `${innerWidth}px`; tape.style.height = `${innerHeight}px`; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    clk.textContent = `${hhmm(now)}:${String(Math.floor(now % 60)).padStart(2, '0')}`;
    icon.show(paused);
    drawTime(); placeWays();
    if (performance.now() < settle) { snow(); sign.hidden = true; tip.hidden = true; if (shot) win.style.visibility = 'hidden'; return; }
    const cone = cam.poly.map((p) => spot(p.x, p.y)), path = () => { cone.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); };
    g.fillStyle = 'rgba(14,11,30,.8)';
    g.beginPath(); g.rect(0, 0, innerWidth, innerHeight); path(); g.fill('evenodd');
    g.beginPath(); path(); g.strokeStyle = 'rgba(247,203,124,.75)'; g.lineWidth = u(); g.stroke();

    if (shot) {
      const q = shot, t = performance.now() - q.t0, o = q.s.at && spot(q.s.at.x, q.s.at.y);
      sign.hidden = true;
      if (o) {
        const { x, y } = o;
        g.save(); g.beginPath(); path(); g.clip();
        g.fillStyle = `rgba(14,11,30,${0.5 * part(t, 0, LOCK)})`;
        g.beginPath(); path(); g.arc(x, y, 34, 0, Math.PI * 2, true); g.fill('evenodd');
        g.restore();
        brackets(x, y, 24 + 40 * (1 - part(t, 0, LOCK)), P.glow);
        place(o);
      }
      const r = win.getBoundingClientRect(), pic = q.pic.canvas.getBoundingClientRect();
      if (t > LOCK) {
        win.style.visibility = '';
        // From his head to the window, a line for each strip it will be read by.
        const lines = o ? 9 : 0, x = o?.x ?? 0, y = o?.y ?? 0, left = r.left + r.width / 2 < x;
        for (let i = 0; i < lines; i++) {
          const f = part(t, LOCK + i * 22, FLY + i * 22), tx = left ? r.right : r.left, ty = pic.top + ((i + 0.5) / lines) * pic.height, fade = q.done ? 0.22 : 0.5;
          if (!f) continue;
          const e = 1 - (1 - f) ** 3, x1 = x + (left ? -26 : 26), ex = x1 + (tx - x1) * e, ey = y + (ty - y) * e;
          g.strokeStyle = `rgba(247,203,124,${fade})`; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(x1, y); g.lineTo(ex, ey); g.stroke();
          // Something runs along it while he is being read.
          if (!q.done) { const k = f < 1 ? 1 : (t / 420 + i * 0.37) % 1; g.fillStyle = '#fff6dc'; g.fillRect(Math.round(x1 + (ex - x1) * k) - 2, Math.round(y + (ey - y) * k) - 2, 4, 4); }
        }
        drawFace(q, t);
        const seen = q.s.face ? part(t, FIRST, SECOND) : part(t, FIRST - 300, FIRST);
        q.lines.forEach((l, i) => { if (seen > (i + 0.5) / q.lines.length) l.style.visibility = ''; });
        if (t >= (q.s.face ? END : FIRST + 100) && !q.done) { q.done = true; q.lines.forEach((l) => { l.style.visibility = ''; }); h.sfx?.('ui-click'); }
        // Made out, looked at for a moment, and off to the panel.
        else if (q.fresh && t >= (q.s.face ? END : FIRST + 100) + HOLD) close();
      }
      return;
    }

    const seen = inView(now);
    if (wind) {
      g.save(); g.beginPath(); path(); g.clip(); g.fillStyle = 'rgba(247,203,124,.10)';
      const off = Math.floor(performance.now() / 4) % 34;
      for (let y = wind > 0 ? off : 34 - off; y < innerHeight; y += 34) g.fillRect(0, y, innerWidth, 5);
      g.restore();
    }
    // Just taken: a quick lock, and strips to the side where the faces lie.
    for (let i = flashes.length - 1; i >= 0; i--) {
      const q = flashes[i], k = (performance.now() - q.t0) / 520, s = seen.find((z) => z.p === q.p);
      if (k >= 1 || !s) { flashes.splice(i, 1); continue; }
      const tx = side.getBoundingClientRect().left, ty = list.getBoundingClientRect().top + 14 * u(), e = 1 - (1 - Math.min(1, k * 1.8)) ** 3;
      brackets(s.x, s.y, 14 + 16 * (1 - e), P.glow);
      if (q.face) for (let n = -2; n <= 2; n++) { g.strokeStyle = `rgba(247,203,124,${0.55 * (1 - k)})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s.x + 14, s.y); g.lineTo(s.x + 14 + (tx - s.x - 14) * e, s.y + (ty + n * 12 - s.y) * e); g.stroke(); }
    }
    watch(seen);
    // Whoever's card is pointed at, the one searched for, those in the notes.
    for (const s of seen) {
      if (goal?.p === s.p) brackets(s.x, s.y, 24, P.alarm);
      else if (hover?.p === s.p) brackets(s.x, s.y, 24, P.glow);
      else if (subs.get(`${s.p.id}`)?.state === 'note') { g.fillStyle = P.ink; g.fillRect(s.x - 4, s.y - 30, 9, 9); g.fillStyle = P.glow; g.fillRect(s.x - 2, s.y - 28, 5, 5); }
    }
    if (!target(seen)) { const n = nearest(seen); if (n) brackets(n.x, n.y, 20, 'rgba(247,203,124,.45)'); }
    const s = target(seen), over = overMap >= 0 ? cams[overMap] : overWay >= 0 ? cams[next(cam.mid, ways[overWay].dx, ways[overWay].dy)] : null;
    const box = lane.getBoundingClientRect(), when = look && overLane >= 0 && !shot ? from + ((overLane - box.left) / box.width) * (till - from) : -1;
    tip.hidden = !s && !over && !hover && when < 0;
    if (over) {
      const r = overWay >= 0 && overMap < 0 ? ways[overWay].b.getBoundingClientRect() : { left: mapMouse.x, bottom: mapMouse.y + 6 * u(), width: 0 };
      says(tip, cap(over.name), plateTip);
      tip.style.left = `${Math.round(Math.max(4, Math.min(innerWidth - tip.offsetWidth - 4, r.left + r.width / 2 - tip.offsetWidth / 2)))}px`; tip.style.top = `${Math.round(Math.min(innerHeight - 16 * u(), r.bottom + 3 * u()))}px`;
    } else if (when >= 0) {
      // The number is there for whoever asks: how many went by about then.
      const m = markAt(overLane), near = ((6 * u()) / box.width) * (till - from), k = (laned ?? []).filter((q) => Math.abs(q.t - when) < near).length;
      says(tip, `<span class="am">${hhmm(m ? m.r.t : when)}</span>${!m && k ? ` · ${k} чел.` : ''}`, plateTip);
      tip.style.left = `${Math.round(overLane - tip.offsetWidth / 2)}px`; tip.style.top = `${Math.round(box.top - 14 * u())}px`;
    } else if (hover) {
      const r = side.getBoundingClientRect(), [a, b] = words(hover.p, hover.face, at);
      says(tip, `<span class="am">${cap(a)}</span> · ${b}`, plateTip);
      tip.style.left = `${Math.round(r.left - tip.offsetWidth - 4 * u())}px`; tip.style.top = `${Math.round(list.getBoundingClientRect().top)}px`;
    } else if (s) {
      if (goal?.p !== s.p) brackets(s.x, s.y, 24, P.glow);
      says(tip, `<span class="am">${cap(s.p.coatName)}</span> · ${subs.has(`${s.p.id}`) ? 'открыть лицо' : s.face ? 'снять лицо' : 'со спины'}`, plateTip);
      tip.style.left = `${Math.round(s.x - tip.offsetWidth / 2)}px`; tip.style.top = `${Math.round(s.y - 24 - 14 * u())}px`;
    }
  };
  const clk = id('clk');
  cut(T0, T1);
  put_on(CAM);
  wear(look);
  frame();
  Object.assign(window, { lab: { wear, follow: (k: number) => follow(k), route, ui, cams, passed, subs, now: () => at, go, cut, range: () => [from, till], reel, paused: () => paused, inView, put_on, here: () => here, rows: () => rows, press: (c: string) => press(c), held, auto: (on: boolean) => { auto = on; dirty = true; refresh(); }, shot: () => shot, goal: () => goal, lost: () => lost, seekFor, zoomNow, spot, K, chosen, next } });
}
