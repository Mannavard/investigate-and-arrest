/**
 * The recordings looked through, over the whole screen. The street is the town's own, drawn as it was at that hour
 * (main.ts: Booth); what the camera does not see is dark. The tape has a clock of its own, wound both ways and stopped;
 * whoever comes towards the camera can have his face taken. The faces lie on the side to be sorted: put aside by hand or
 * by signs, sent to the notes, or followed from camera to camera. Upgrades do the dull part: `auto` takes everyone the
 * tape runs over, `trace` finds the next camera.
 */
import { drawBag, loaded } from '../loot';
import { callAt, drawSled, sledOf } from '../moved';
import type { CaseUI, Host } from '../caseui';
import { camLook, inCone } from '../cams';
import { Traffic } from '../core/traffic';
import type { Ctx } from '../engine/draw';
import { World } from '../engine/world';
import { onPlate, P, unit } from '../frame';
import { drawDog, drawPerson } from '../paint';
import { faceAt, lookAt, LIGHT_CYCLE, signalAt, T, wornOn, type Person } from '../gen';
import { capCanvas, hintCap, hintMouse } from '../keyhints';
import { paintMap } from '../mappaint';
import { locateThen as locate } from '../move';
import { addCss } from '../ui/dom';
import { COLOUR_WORDS } from '../wear';
import { cap, he, hhmm } from '../words';
import { describe, faceCanvas, FACE_PALETTES } from '../../render/faceGen';
import { backdrop, unknownFace } from '../../render/portrait/backdrop';
import { faceOf } from '../../render/portrait/faces';
import manifest from '../../render/portrait/manifest.json';
import type { Hit, Sub, Tapes } from './box';
import { drawLane, type Lane, type Mark } from './lane';
import { CSS } from './look';
import { drawMesh, type Marks } from './mesh';
import { doorsOn, facing, fieldsOf, headOf, TOWARDS, type Eye, type Field, type Pass } from './passes';

export type Ride = { car: { color: string }; x: number; y: number; a: number; signal: number } & ReturnType<Traffic['each']> extends Generator<infer R> ? R : never;
/** The town at `t`, its corner (vx, vy) world px at the window's. */
export interface Shown { t: number; vx: number; vy: number; zoom: number; dt: number; cars(): Iterable<Ride>; figs(vx: number, vy: number): ((g: Ctx) => void)[] }
/** Whoever can draw the town as it was. */
export interface Booth { draw(o: Shown): void; close(): void }
export interface Viewer { readonly up: boolean; open(at?: { cam: number; t?: number }): void; frame(dt: number): void; key(e: KeyboardEvent, down: boolean): void }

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

/** The keys that go to the cameras round this one. */
function arrowCap(dx: number, dy: number): HTMLCanvasElement {
  const c = capCanvas('', 1, false, 2), g = c.getContext('2d')!;
  c.style.cssText = 'display:block;flex:none;image-rendering:pixelated';
  g.fillStyle = '#0c0a14';
  for (let i = 0; i < 3; i++) { const w = 1 + 2 * i, o = 2 - i, k = 1 + i; if (dy) g.fillRect(6 + o, 6 + (dy < 0 ? k - 1 : 5 - k), w, 1); else g.fillRect(6 + (dx < 0 ? k - 1 : 5 - k), 6 + o, 1, w); }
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

export function makeViewer(tapes: Tapes, ui: CaseUI, h: Host, booth: Booth): Viewer {
  const { city } = tapes, u = () => unit(), { t0: T0, t1: T1, subs, opened, eyes: cams } = tapes;
  const passed = (i: number) => tapes.passed(i), FIELDS = fieldsOf(FACE_PALETTES.CLOTH);
  let up = false, stale = true;
  const held = new Set<string>();
  let here = -1, cam: Eye = cams[0], rows: Pass[] = [], folk: Person[] = [];
  /** The upgrade: the camera takes everyone the tape runs over. */
  const auto = () => ui.skill('auto');

  // ---- the recording's clock ----
  /** Where the tape stands; the town's own clock goes on by itself and nobody looks at it. */
  let at = T0, paused = false, wind = 0, from = T0, till = T1;
  let shot: Shot | null = null;
  /** Another camera is being put on: snow on the screen while the view goes there. */
  let settle = 0;
  // A window of another size, a stopped tape that has been moved: the town is drawn once more, then waits again.
  const refresh = () => { stale = true; };
  addEventListener('resize', () => { if (up) { settle = performance.now() + 60; fit(); zoomTo(); dirty = true; refresh(); } });
  const go = (t: number) => { at = Math.max(T0, Math.min(T1, t)); if (at < from || at > till) cut(T0, T1); refresh(); };

  // ---- who and what is on it ----
  const figs = (vx: number, vy: number) => {
    const out: ((g: Ctx) => void)[] = [];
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
        if (p.dog) { const n = Math.hypot(dx, dy) || 1; drawDog(g, x - (dx / n) * 10 + 5, y - (dy / n) * 10 + 4, dx, dy, ph); }
        if (loaded(ui.k, p, at)) drawBag(g, x, y, dx, dy);
        const sled = sledOf(ui.k, p, at);
        if (sled) drawSled(g, x, y, dx, dy, sled === 'full');
        drawPerson(g, x, y, look, dx, dy, ph, w.moving);
        g.restore();
      });
    }
    return out;
  };

  // The cars are driven once, ten turns of the lights, a little each frame; from then on that is played round and round, either way.
  let traffic: Traffic | null = null;
  const STEP = 0.07, reel: Ride[][] = [];
  const LOOP = LIGHT_CYCLE * 10, SLOT = 4 * STEP, NEED = Math.ceil(LOOP / SLOT);
  const ahead = (ms: number) => {
    const till = performance.now() + ms;
    traffic ??= new Traffic(new World(64), city);
    while (reel.length < NEED && performance.now() < till) {
      const t = T0 + reel.length * SLOT;
      reel.push([...traffic.each()]);
      for (const d of [0, SLOT / 2]) traffic.step(STEP, (horiz) => signalAt(horiz, t + d));
    }
  };
  const rolling = () => reel.length * SLOT >= LIGHT_CYCLE + 60;
  function* cars(): Generator<Ride> {
    // Wound to where they have not been driven yet: the first turn of the lights stands in, never the last car's place run after.
    let s = (((at - T0) % LOOP) + LOOP) % LOOP;
    if (reel.length < NEED && s > (reel.length - 2) * SLOT) s %= LIGHT_CYCLE;
    const f = s / SLOT, i = Math.max(0, Math.min(reel.length - 2, Math.floor(f))), k = Math.min(1, f - i);
    for (const c of reel[i]) {
      if (Math.abs(c.x / T - cam.mid.x) > 45 || Math.abs(c.y / T - cam.mid.y) > 32) continue;
      const n = reel[i + 1].find((q) => q.car === c.car);
      if (!n || Math.hypot(n.x - c.x, n.y - c.y) > 60) { yield c; continue; }
      const turn = Math.atan2(Math.sin(n.a - c.a), Math.cos(n.a - c.a));
      yield { ...c, x: c.x + (n.x - c.x) * k, y: c.y + (n.y - c.y) * k, a: c.a + turn * k };
    }
  }

  // ---- the windows ----
  addCss(CSS);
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
  const icon = playIcon(), clk = id('clk');
  const all = key([hintCap('ESC')], 'Весь вечер', () => cut(T0, T1)), shut = key([hintCap('ESC')], 'Закрыть', () => leave());
  bar.querySelector('.ft')!.append(all, shut, key([hintCap('A')], 'Назад'), key([hintCap('S')], 'Снять лицо', () => on(true)), key([hintCap('D')], 'Вперёд'), key([spaceCap(), icon.box], '', () => press('Space')));
  const side = div('side', '<div id="name"></div><canvas id="eyes"></canvas><div id="signs"></div><div id="goal"></div><div id="tabs"></div><div id="list"></div><div id="under"></div><div class="ft"></div>');
  const feet = [key([hintCap('Q')], 'Убрать', () => put('out')), key([hintCap('E')], 'В заметки', () => put('note')), key([hintCap('F')], 'Следить', () => seek()), key([hintCap('F')], 'Закончить слежку', () => seek())];
  side.querySelector('.ft')!.append(...feet);
  const tip = div('tip'), win = div('win'), sign = div('sign'), teach = div('teach');
  tip.hidden = win.hidden = sign.hidden = teach.hidden = true;
  onPlate(bar); onPlate(side);
  const plateTip = onPlate(tip), plateWin = onPlate(win), plateSign = onPlate(sign), plateTeach = onPlate(teach);
  const says = (box: HTMLElement, html: string, plate: () => void) => { if (box.dataset.says !== html) { box.dataset.says = html; box.innerHTML = html; plate(); } };
  const panel = () => side.offsetWidth + 5 * u(), low = () => bar.offsetHeight + 5 * u();
  const fit = () => { bar.style.width = `${innerWidth - side.offsetWidth - 15 * u()}px`; };

  // ---- the view goes to the camera ----
  let zoom = 3;
  const free = () => ({ w: innerWidth - panel(), h: innerHeight - low() });
  /** The town's corner at the window's, world px: the middle of what the camera sees in the middle of what the panels leave. */
  const corner = () => { const f = free(); return { x: Math.round(cam.mid.x * T - f.w / 2 / zoom), y: Math.round(cam.mid.y * T - f.h / 2 / zoom) }; };
  const spot = (x: number, y: number) => { const c = corner(); return { x: (x * T - c.x) * zoom, y: (y * T - c.y) * zoom }; };
  const zoomTo = () => {
    const f = free();
    zoom = 4;
    while (zoom > 2 && (cam.half.x * 2 * T * zoom > f.w || cam.half.y * 2 * T * zoom > f.h + 8)) zoom--;
  };
  const put_on = (i: number, t = at) => {
    if (i < 0 || !tapes.has(i)) return;
    if (i === here) { if (t !== at) go(t); return; }
    here = i; cam = cams[i]; rows = passed(i); opened.add(i);
    folk = [...new Set(rows.map((r) => r.p))];
    addHere();
    if (t !== at) { at = t; if (at < from || at > till) cut(T0, T1); }
    id('name').textContent = cam.short;
    settle = performance.now() + 380; zoomTo();
    if (goal && opened.size > 1) learn('go');
    lost = null; hover = null; dirty = true; refresh();
    overWay = -1;
    h.sfx?.('ui-click');
  };
  let overWay = -1;
  const W0 = Math.cos(0.95);
  /** The camera that would have him next, gone from `p` that way: the nearest one ahead. */
  const next = (p: { x: number; y: number }, dx: number, dy: number): number => {
    let best = -1, d = 80;
    const n = Math.hypot(dx, dy) || 1;
    cams.forEach((c, i) => {
      if (i === here || !tapes.has(i)) return;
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
        if (!tapes.has(i) || !inCone(city, c, w.x, w.y)) return;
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
  const undo: [Sub, Sub['state']][][] = [];
  /** A card's picture; `was`: until the face is laid over it, the dark figure he was. */
  const pics = new WeakMap<Sub, HTMLCanvasElement>(), was = new WeakSet<Sub>();
  const picOf = (s: Sub) => { if (was.has(s) || !s.face) return darkPic; let c = pics.get(s); if (!c) pics.set(s, (c = small(artOf(s.p, s.hits[0].t)))); return c; };
  let dirty = true, hover: Sub | null = null, tab: 'new' | 'note' | 'out' | 'seek' = 'new';
  const arts = new Map<number, HTMLCanvasElement>();
  const artOf = (p: Person, t: number) => {
    let a = arts.get(p.id);
    if (!a) arts.set(p.id, (a = make((x) => { x.drawImage(backdrop(), 0, 0); x.drawImage(faceCanvas(faceAt(p, t), undefined, false, wornOn(p, t)), 0, 0, N, N); })));
    return a;
  };
  /** What of the portrait a card shows: the face, every px of it. */
  const CROP = { x: 32, y: 15, w: 64 };
  const small = (art: HTMLCanvasElement) => { const c = document.createElement('canvas'); c.width = c.height = 64; c.className = 'pic'; c.getContext('2d')!.drawImage(art, CROP.x, CROP.y, CROP.w, CROP.w, 0, 0, 64, 64); return c; };
  const copy = (c: HTMLCanvasElement) => { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; n.className = 'pic'; n.getContext('2d')!.drawImage(c, 0, 0); return n; };
  const darkPic = small(unknownFace());
  const keyOf = (p: Person, face: boolean) => (face ? `${p.id}` : `b${p.id}`);
  const subFor = (r: { p: Person; face: boolean; t: number }): Sub => {
    const k = keyOf(r.p, r.face);
    let s = subs.get(k);
    // Only his back was known: the same card gets the face.
    const blind = !s && r.face ? subs.get(`b${r.p.id}`) : undefined;
    if (blind) { subs.delete(blind.key); s = Object.assign(blind, { key: k, face: true }); subs.set(k, s); }
    if (!s) subs.set(k, (s = { key: k, p: r.p, face: r.face, hits: [], state: 'new' }));
    addHit(s, here, r.t);
    return s;
  };
  const addHit = (s: Sub, c: number, t: number) => {
    if (s.hits.some((q) => q.cam === c && Math.abs(q.t - t) < 30)) return;
    s.hits.push({ cam: c, t }); s.hits.sort((a, b) => a.t - b.t); dirty = true;
  };
  const nameOf = (p: Person) => tapes.named(p) ? p.name : he(p, 'Незнакомец', 'Незнакомка');

  // ---- the signs ----
  const chosen: Partial<Record<Field, string>> = {};
  /** What he has marked of the killer on the board. */
  const known = (): Partial<Record<Field, string>> => { const s = ui.signs, c = COLOUR_WORDS.findIndex(([k]) => k === s.colour); return { ...(s.sex && { sex: s.sex }), ...(s.tall && { tall: s.tall }), ...(c >= 0 && { cloth: String(c) }) }; };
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
  /** His way: the recordings he has been found on, in the order of the clock. */
  interface Step { cam: number; r: Pass }
  let route: Step[] = [];
  /** His card: with the face, or his back alone. */
  const cardOf = (p: Person) => subs.get(`${p.id}`) ?? subs.get(`b${p.id}`);
  const retrace = () => {
    const s = goal && cardOf(goal.p), out: Step[] = [];
    for (const q of s?.hits ?? []) { const r = tapes.has(q.cam) && tapes.passOf(goal!.p, q); if (r && !out.some((o) => o.r === r)) out.push({ cam: q.cam, r }); }
    route = out;
  };
  const addHere = () => {
    if (!goal) return;
    const { p } = goal, s = cardOf(p);
    if (!s) return;
    // His back alone is nobody's, unless he was seen a moment before or after; and so is he while only his back is known.
    for (const face of [true, false]) for (const r of rows) {
      if (r.p !== p || r.face !== face || !((face && s.face) || route.some((q) => Math.abs(q.r.t - r.t) < 240))) continue;
      addHit(s, here, r.t);
      retrace();
    }
    s.way = true;
  };
  const seekFor = (p: Person) => {
    // Known to him already, never taken yet: the first time his face is looked for.
    if (!cardOf(p)) { const r = rows.find((q) => q.p === p && q.face); if (r) subFor(r); }
    const s = cardOf(p); goal = { p, name: s && !s.face ? 'Лица не видно' : nameOf(p), pic: s && !s.face ? darkPic : small(artOf(p, at)) };
    // Whom he follows he has an eye on: that one is in the notes.
    if (s?.state === 'new') s.state = 'note';
    tapes.goal = p; retrace(); addHere(); lost = null; hover = null; dirty = true; h.sfx?.('ui-click');
  };
  const letGo = () => { goal = null; tapes.goal = null; tapes.leads = []; route = []; lost = null; dirty = true; h.sfx?.('ui-click'); };
  /** The recording of him that is being watched, or the one nearest in time. */
  const stepNow = (): Step | null => {
    const far = (q: Step) => Math.max(0, q.r.a - at, at - q.r.b) + (q.cam === here ? 0 : 5);
    return [...route].sort((a, b) => far(a) - far(b))[0] ?? null;
  };
  /** The upgrade: the recording that has him next (`k` −1: had him before) is put on by itself. */
  const follow = (k: number) => {
    if (!goal || shot || !ui.skill('trace')) return;
    const s = stepNow(), q = trail(goal.p, s ? (k > 0 ? s.r.b : s.r.a) : at, k, s?.r);
    if (!q) { h.sfx?.('ui-click'); return; }
    const mine = cardOf(goal.p);
    if (mine) addHit(mine, q.cam, q.r.t);
    retrace();
    if (q.cam === here) go(q.r.t); else put_on(q.cam, q.r.t);
  };
  const doorsFrom = (s: Step, k: number) => doorsOn(city, cams, s.r, k, (i) => tapes.has(i));
  /** Whose face he knows. */
  const familiar = () => [...(ui.identified ? [city.people[ui.k.victim.id]] : []), ...[...ui.known].filter((i) => i !== ui.k.victim.id && city.people[i]).map((i) => city.people[i]).filter((p) => tapes.named(p))];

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
    dirty = true; refresh(); tapes.settle(); learn('sort');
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
  /** Whoever was looked at last: F means him if nobody is pointed at. */
  let latest: Sub | null = null;
  const seek = () => {
    if (goal && !shot) { letGo(); return; }
    const s = subject() ?? latest;
    if (!s) return;
    if (shot) close();
    if (goal?.p === s.p) { letGo(); return; }
    const q = s.hits.find((k) => k.cam === here) ?? s.hits[0];
    if (q && q.cam !== here) put_on(q.cam, q.t);
    learn('follow');
    seekFor(s.p);
  };
  const back = () => { for (const [s, had] of undo.pop() ?? []) s.state = had; tapes.settle(); dirty = true; refresh(); };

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
    const all = [...subs.values()].filter((s) => s.hits.length && (scanned(s) || was.has(s))), first = (s: Sub) => s.hits[0].t;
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
    for (const o of f.options) add(o.label, () => { chosen[f.id] = o.id; }, o.colour, known()[f.id] === o.id ? 'примета' : undefined);
    m.style.top = `${box.offsetTop + box.offsetHeight + u()}px`;
    box.classList.add('open'); signs.append(m);
  };
  const byCase = () => { const k = known(); return FIELDS.every((f) => chosen[f.id] === k[f.id]); };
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
    if (Object.keys(known()).length) mk('По приметам дела', byCase(), () => { const on = byCase(), k = known(); for (const f of FIELDS) if (on || k[f.id] === undefined) delete chosen[f.id]; else chosen[f.id] = k[f.id]; });
    mk('Был дважды', twice, () => { twice = !twice; });
    if (any) mk('Сбросить', false, () => { twice = false; for (const f of FIELDS) delete chosen[f.id]; });
    signs.append(wide);
    // The one searched for.
    goalEl.hidden = !goal;
    if (goal) {
      retrace();
      const P_ = goal.p, mine = rows.filter((r) => r.p === P_), faces = mine.filter((r) => r.face), now = stepNow();
      const like = mine.length ? [] : rows.filter((r) => !r.face && r.p.coat === P_.coat && Math.abs(r.p.height - P_.height) < 8);
      const title = el('t', `<span class="am">${goal.name}</span><br><span class="ash">Путь по камерам</span>`), x = el('x press', '×'), pic = copy(goal.pic), head = el('who'), steps = el('steps'), parts: HTMLElement[] = [head];
      x.addEventListener('mousedown', letGo);
      pic.style.width = pic.style.height = `${16 * u()}px`;
      head.append(pic, title, x);
      const ahead_ = now && trail(P_, now.r.b, 1, now.r), before = now && trail(P_, now.r.a, -1, now.r);
      // The upgrade: back and on from the recording being watched.
      if (ui.skill('trace')) {
        const turn = el('turn');
        for (const [k, cap_, text, on] of [[-1, 'R', `Откуда ${he(P_, 'пришёл', 'пришла')}`, before], [1, 'W', `Куда ${he(P_, 'пошёл', 'пошла')}`, ahead_]] as const)
          turn.append(on || !now ? key([hintCap(cap_)], text, () => follow(k)) : el('ash', k > 0 ? 'Дальше не видно' : 'Раньше не видно'));
        parts.push(turn);
      }
      if (!mine.length) {
        const no = el('ash none', like.length ? `Здесь ${he(P_, 'его', 'её')} лица нет, похожи со спины: ` : `На этой камере ${he(P_, 'его', 'её')} нет. ${he(P_, 'Мог', 'Могла')} срезать двором: проверь соседние.`);
        for (const r of like.slice(0, 6)) { const a = document.createElement('a'); a.textContent = hhmm(r.t); a.addEventListener('mousedown', () => { paused = true; go(r.t); }); no.append(a); }
        steps.append(no);
      }
      route.forEach((q, i) => {
        // Nobody knows where he was in between.
        if (i && q.r.a - route[i - 1].r.b > 240) steps.append(el('step ash', '<b>· · ·</b>'));
        // By a door: which way he went through it says it all.
        const doors_ = [[q.r.from, he(P_, 'вышел', 'вышла')], [q.r.into, he(P_, 'вошёл', 'вошла')]].filter(([b]) => b !== null) as [number, string][];
        const place = cams[q.cam].short, lines = doors_.map(([b, w]) => `${cap(w)} · ${city.buildings[b].address}`);
        if (!doors_.some(([b]) => city.buildings[b].address === place)) lines.unshift(cap(place));
        const l = el(`step press${q.r === now?.r ? ' on' : ''}`, `<b>${hhmm(q.r.t)}</b><span>${lines.join('<br>')}</span>`);
        l.addEventListener('mousedown', () => { if (shot) return; if (q.cam === here) go(q.r.t); else put_on(q.cam, q.r.t); });
        steps.append(l);
      });
      parts.push(steps);
      // Where the city sees no further, the doors do: their recordings are given there.
      // With a loaded sled he came out of some house (moved.ts), however often he had been seen before that.
      const cameOut = !!now && sledOf(ui.k, P_, now.r.t) === 'full' && !(before && sledOf(ui.k, P_, before.r.t) === 'full');
      const k = now && cameOut && now.r.from === null ? -1 : now && now.r.into === null && !ahead_ ? 1 : now && now.r.from === null && ((!before && now === route[0]) || cameOut) ? -1 : 0;
      const way = (b: number) => {
        const label = `b${b}`, on = ui.route?.label === label, d = el(`door press${on ? ' am' : ''}`, `<span>${city.buildings[b].address}</span><span>${on ? 'маршрут ✓' : 'маршрут'}</span>`);
        d.addEventListener('mousedown', () => { ui.toggleWay(label); dirty = true; h.sfx?.('ui-click'); });
        return d;
      };
      const home = now?.r.into ?? null, near = k ? doorsFrom(now!, k) : [], foot = el('doors');
      tapes.leads = near.map((i) => cams[i].b);
      if (near.length) foot.append(el('ash', `${k > 0 ? `Куда ${he(P_, 'ушёл', 'ушла')}` : `Откуда ${he(P_, 'пришёл', 'пришла')}`} дальше, видно только с камер у дверей. Запись дают на месте:`), ...tapes.leads.map(way));
      else if (home !== null && (home !== ui.k.b.id || (ui.k.moved && !ui.trace.known) || ui.k.lost)) foot.append(el('ash', `${he(P_, 'Вошёл', 'Вошла')} сюда. Узнай, кто здесь живёт:`), way(home));
      else if (now && mine.length && ahead_ && !ui.skill('trace')) foot.append(el('ash', `Дальше ${he(P_, 'его', 'её')} видит другая камера. Стрелка покажет, в какую сторону ${he(P_, 'он ушёл', 'она ушла')}.`));
      if (foot.childElementCount) parts.push(foot);
      goalEl.replaceChildren(...parts);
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
      for (const p of familiar()) {
        const c = el(`card${goal?.p === p ? ' on' : ''}`);
        c.append(small(artOf(p, at)), p.name.split(' ')[0]);
        c.addEventListener('mousedown', () => seekFor(p));
        grid.append(c);
      }
      list.append(grid);
    } else if (!cards.length) list.append(el('empty', { new: auto() ? 'Крути запись: камера сама снимет каждого, кто пройдёт.' : 'Крути запись. Кто идёт к камере, того можно снять: наведи и щёлкни или нажми S.', note: 'Сюда попадут лица, которые нужны делу. Из заметок их можно вынести на доску.', out: 'Здесь будут те, кого ты убрал, и те, кто не подходит по приметам.' }[tab]));
    else if (tab === 'note') for (const s of cards) {
      const l = el('line'), t = el('', `<b>${s.face ? nameOf(s.p) : 'Лица не видно'}</b><br>${cap(s.p.coatName)}<br>${s.hits.map((q) => `${hhmm(q.t)} ${cams[q.cam].short}`).slice(0, 4).join('<br>')}`);
      l.dataset.key = s.key; l.append(copy(picOf(s)), t); point(l, s); list.append(l);
    } else {
      const grid = el('grid');
      for (const s of cards) { const c = el(`card${tab === 'out' ? ' off' : ''}${coming.has(s.key) && !was.has(s) ? ' wait' : landed === s.key ? ' landed' : ''}`); c.dataset.key = s.key; c.append(copy(picOf(s)), hhmm(s.hits[0].t)); point(c, s); grid.append(c); }
      list.append(grid);
    }
    list.scrollTop = top;
    // Under them.
    under.replaceChildren();
    const small_ = (text: string, act: () => void) => { const s = document.createElement('span'); s.className = 'press'; s.textContent = text; s.addEventListener('mousedown', act); under.append(s); };
    if (tab === 'new' && cards.length) small_('Убрать всех', () => set(cards, 'out'));
    if (tab === 'out' && cards.some((s) => s.state === 'out')) small_('Вернуть всех', () => set(cards.filter((s) => s.state === 'out'), 'new'));
    if (undo.length) { const z = key([zCap()], 'Отменить', back); z.style.cssText = 'display:flex;align-items:center;gap:calc(var(--u) * 2);margin-left:auto'; under.append(z); }
    laned = null; drawMap();
  };

  // ---- the map of cameras ----
  const mapEl = id<HTMLCanvasElement>('eyes'), town_ = paintMap(city), MZ = 2;
  let mapAt = { x: 0, y: 0 };
  const drawMap = () => {
    const w = Math.round(108 * u() / MZ), hh = Math.round(56 * u() / MZ), m = mapEl.getContext('2d')!;
    mapEl.width = w * MZ; mapEl.height = hh * MZ; mapEl.style.width = `${w * MZ}px`; mapEl.style.height = `${hh * MZ}px`;
    mapAt = { x: Math.round(Math.max(0, Math.min(town_.width - w, cam.mid.x - w / 2))), y: Math.round(Math.max(0, Math.min(town_.height - hh, cam.mid.y - hh / 2))) };
    m.imageSmoothingEnabled = false;
    m.drawImage(town_, mapAt.x, mapAt.y, w, hh, 0, 0, w * MZ, hh * MZ);
    const X = (x: number) => Math.round((x - mapAt.x) * MZ), Y = (y: number) => Math.round((y - mapAt.y) * MZ);
    m.fillStyle = 'rgba(247,203,124,.25)'; m.beginPath(); cam.poly.forEach((p, i) => (i ? m.lineTo(X(p.x), Y(p.y)) : m.moveTo(X(p.x), Y(p.y)))); m.fill();
    // The house it was done in, once it is known; and where the body was, if that is somewhere else.
    const { b, moved: M } = ui.k;
    if (M) { m.fillStyle = P.ink; m.fillRect(X(M.x) - 7, Y(M.y) - 7, 14, 14); m.fillStyle = P.alarm; m.fillRect(X(M.x) - 5, Y(M.y) - 5, 10, 10); }
    if (!M || ui.trace.known) { m.fillStyle = P.ink; m.fillRect(X(b.x) - 2, Y(b.y) - 2, b.w * MZ + 4, b.h * MZ + 4); m.fillStyle = P.alarm; m.fillRect(X(b.x), Y(b.y), b.w * MZ, b.h * MZ); }
    // His way, from camera to camera in the order of the clock.
    const way = goal ? route : [];
    m.strokeStyle = P.alarm; m.lineWidth = 2; m.setLineDash([4, 3]); m.beginPath();
    way.forEach(({ cam: c }, i) => (i ? m.lineTo(X(cams[c].x), Y(cams[c].y)) : m.moveTo(X(cams[c].x), Y(cams[c].y)))); m.stroke(); m.setLineDash([]);
    // Which way he went on from the recording being watched, or had come from.
    const s = goal && stepNow(), k = lost?.k ?? 1;
    if (s && (k > 0 ? s.r.into : s.r.from) === null) {
      const w = locate(city, s.r.p, k > 0 ? s.r.b : s.r.a), l = Math.hypot(w.dx, w.dy) || 1, dx = (w.dx * k) / l, dy = (w.dy * k) / l;
      m.fillStyle = P.glow;
      for (let r = 6; r < 40; r += 5) m.fillRect(X(w.x + dx * r) - 2, Y(w.y + dy * r) - 2, 4, 4);
    }
    cams.forEach((c, i) => {
      // A door's, not had yet: only those that may have him.
      const mine = tapes.has(i), lead = !mine && tapes.leads.includes(c.b);
      if (!mine && !lead) return;
      if (lead) { const lx = X(c.x), ly = Y(c.y); m.fillStyle = P.ink; m.fillRect(lx - 5, ly - 5, 10, 10); m.strokeStyle = P.glow; m.lineWidth = 2; m.strokeRect(lx - 3, ly - 3, 6, 6); return; }
      const r = i === here ? 5 : 3, seen = way.some((q) => q.cam === i), x = X(c.x), y = Y(c.y);
      m.fillStyle = P.ink; m.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2);
      m.fillStyle = i === here ? P.glow : seen ? P.alarm : opened.has(i) ? P.bone : P.steel; m.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  };
  const onMap = (e: MouseEvent) => {
    const r = mapEl.getBoundingClientRect(), x = (e.clientX - r.left) / MZ + mapAt.x, y = (e.clientY - r.top) / MZ + mapAt.y;
    let best = -1, d = 8;
    cams.forEach((c, i) => { const n = Math.hypot(c.x - x, c.y - y); if (n < d && (tapes.has(i) || tapes.leads.includes(c.b))) { d = n; best = i; } });
    return best;
  };
  let overMap = -1, mapMouse = { x: 0, y: 0 };
  mapEl.addEventListener('mousemove', (e) => { overMap = onMap(e); mapMouse = { x: e.clientX, y: e.clientY }; });
  mapEl.addEventListener('mouseleave', () => { overMap = -1; });
  const onScene = () => { const r = mapEl.getBoundingClientRect(), { b } = ui.k, x = (mapMouse.x - r.left) / MZ + mapAt.x, y = (mapMouse.y - r.top) / MZ + mapAt.y; return mapEl.matches(':hover') && (ui.k.moved ? Math.hypot(x - ui.k.moved.x, y - ui.k.moved.y) < 6 : x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h); };
  mapEl.addEventListener('mousedown', (e) => { const i = onMap(e); if (i >= 0 && !shot) put_on(i); });

  // ---- the time: the whole evening on a ruler, and below it those who passed in the piece chosen ----
  const rule = id<HTMLCanvasElement>('rule'), lane = id<HTMLCanvasElement>('lane'), inA = id<HTMLInputElement>('from'), inB = id<HTMLInputElement>('till');
  const isWhole = () => from === T0 && till === T1;
  function cut(a: number, b: number) {
    a = Math.max(T0, Math.min(T1 - 60, a)); b = Math.max(a + 60, Math.min(T1, b));
    from = a; till = b;
    if (at < from || at > till) { at = from; refresh(); }
    inA.value = hhmm(from); inB.value = hhmm(till);
    all.style.display = isWhole() ? 'none' : ''; shut.style.display = isWhole() ? '' : 'none';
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
    c.addEventListener('pointermove', (e) => { if (!e.buttons) c.style.cursor = !over && markAt(e.clientX) ? 'pointer' : { new: 'crosshair', move: 'grab', a: 'ew-resize', b: 'ew-resize' }[grip(e.clientX)]; });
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
        const q = over ? null : markAt(e.clientX);
        if (q) { paused = true; go(q.r.t); }
        else go(t0);
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  };
  byHand(rule, () => [T0, T1], true);
  byHand(lane, () => [from, till], false);
  let marks: Mark[] = [], overLane = -1, overRule = -1;
  rule.addEventListener('mousemove', (e) => { overRule = e.clientX; });
  rule.addEventListener('mouseleave', () => { overRule = -1; });
  /** An hour the neighbours named, under the pointer. */
  const hourAt = () => { const r = rule.getBoundingClientRect(), pad = 7 * u(); return overRule < 0 ? null : tapes.hours.find((q) => Math.abs(r.left + pad + ((q.t - T0) / (T1 - T0)) * (r.width - 2 * pad) - overRule) < 3 * u()) ?? null; };
  const laneRows = () => rows.filter((r) => r.t >= from && r.t <= till && (goal ? r.p === goal.p : !away(r.p, r.face)));
  let laned: Pass[] | null = null;
  lane.addEventListener('mousemove', (e) => { overLane = e.clientX; });
  lane.addEventListener('mouseleave', () => { overLane = -1; });
  const markAt = (x: number) => { const l = x - lane.getBoundingClientRect().left; return marks.filter((m) => Math.abs(m.x - l) < m.w / 2).sort((a, b) => b.w - a.w || Math.abs(a.x - l) - Math.abs(b.x - l))[0] ?? null; };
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
    // What the neighbours heard, and when.
    const told = tapes.hours;
    for (const { t } of told) { r.fillStyle = P.ink; r.fillRect(X(t) - 1.5 * n, line - n, 3 * n, th + 2 * n); r.fillStyle = P.alarm; r.fillRect(X(t) - n / 2, line, n, th); }
    r.fillStyle = '#fff6dc'; r.fillRect(X(at) - n / 2, line - 2 * n, n, th + 4 * n);

    const lw = lane.clientWidth, lh = 13 * n, l = size(lane, lw, lh);
    l.fillStyle = P.ink; l.fillRect(0, 0, lw, lh);
    const o: Lane = {
      w: lw, h: lh, n, from, till, rows: (laned ??= laneRows()), dark: darkPic,
      face: (r) => { const s = subs.get(keyOf(r.p, r.face)); return s?.face && scanned(s) && s.hits.some((k) => k.cam === here) ? picOf(s) : goal?.p === r.p ? goal.pic : null; },
      frame: (r) => (hover?.p === r.p ? '#fff6dc' : goal?.p === r.p || subs.get(keyOf(r.p, r.face))?.state === 'note' ? P.glow : null),
    };
    marks = drawLane(l, o);
    for (const { t } of told) if (t > from && t < till) { l.fillStyle = P.alarm; l.fillRect(Math.round(((t - from) / (till - from)) * lw), 0, Math.max(1, Math.round(n / 2)), lh); }
    const px = ((at - from) / (till - from)) * lw;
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
    const W = win.offsetWidth, room = innerWidth - panel(), gap = 30 * u(), top = Math.max(2 * u(), (bar.getBoundingClientRect().top - win.offsetHeight) / 2), left = o.x > room / 2;
    (win.firstElementChild as HTMLElement).style.flexDirection = left ? 'row-reverse' : 'row';
    win.style.left = `${Math.round(left ? Math.max(2 * u(), o.x - gap - W) : Math.min(room - W, o.x + gap))}px`; win.style.top = `${Math.round(top)}px`;
  };
  const take = (sub: Sub, face: boolean, line?: Sub[], fresh = false) => {
    latest = sub;
    const w = locate(city, sub.p, at), spotAt = w.b < 0 && inCone(city, cam, w.x, w.y) ? { x: w.x, y: w.y } : null;
    const genome = faceAt(sub.p, at), art = artOf(sub.p, at), heads = manifest.heads as Record<string, Marks>;
    const coat = `${cap(sub.p.coatName)}, ${headOf(sub.p)}`, times = [...new Set(sub.hits.map((q) => hhmm(q.t)))].slice(-4).join(', ');
    const words = face
      ? [nameOf(sub.p), ...describe(genome).filter((w) => !/^волосы/.test(w)).slice(0, 3).map(cap), coat, `Снят${he(sub.p, '', 'а')}: ${times}`]
      : ['Лица не видно', `${he(sub.p, 'Шёл', 'Шла')} от камеры.`, coat, cap(camLook(sub.p, cam).split(',')[0])];
    const big = innerHeight >= 860 && innerWidth >= 1300 ? 3 : 2;
    win.replaceChildren();
    const c = document.createElement('canvas'), box = el('words'), two = el('two'), ft = el('ft');
    c.className = 'pic'; c.width = c.height = N; c.style.width = c.style.height = `${N * big}px`;
    const lines = words.map((w, i) => { const p = document.createElement('p'); p.textContent = w; p.style.visibility = 'hidden'; if (!i) p.className = 'nm'; return p; });
    box.append(...lines); two.append(c, box);
    ft.append(key([hintCap('Q')], sub.state === 'out' ? 'Вернуть' : 'Убрать', () => put('out')), key([hintCap('E')], sub.state === 'note' ? 'Из заметок' : 'В заметки', () => put('note')));
    ft.append(key([hintCap('F')], goal?.p === sub.p ? 'Не следить' : 'Следить', () => seek()));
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
    if (q?.fresh && q.done && a) fly(q, a); else if (q) was.delete(q.sub);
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
    const land = () => { c.remove(); coming.delete(k); was.delete(sub); landed = k; dirty = true; h.sfx?.('ui-click'); setTimeout(() => { if (landed === k) landed = ''; }, 700); };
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
      if (seen) { if (s.face || !seen.face) addHit(seen, here, at); take(seen, seen.face); shot!.t0 -= END; return; }
      const back = subs.has(`b${s.p.id}`), sub = subFor({ p: s.p, face: s.face, t: at });
      learn('take');
      if (goal?.p === s.p && s.face) { goal.pic = small(artOf(s.p, at)); goal.name = nameOf(s.p); }
      if (back) { was.add(sub); if (sub.state === 'out') sub.state = 'new'; }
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
  /** Pointed at nobody: the one nearest the camera not taken yet, those with their faces to it first. */
  const nearest = (seen: Seen[]) => seen.filter((s) => !subs.has(`${s.p.id}`) && !(!s.face && subs.has(`b${s.p.id}`)) && !away(s.p, true)).sort((a, b) => Number(b.face) - Number(a.face) || Math.hypot(a.at.x - cam.x, a.at.y - cam.y) - Math.hypot(b.at.x - cam.x, b.at.y - cam.y))[0] ?? null;
  const press = (code: string) => {
    if (code === 'Space' && !shot) { paused = !paused; if (!paused && at >= till) at = from; }
    if (code === 'Escape') { if (shot) close(); else if (id('pick')) id('pick').remove(); else if (isWhole()) leave(); else cut(T0, T1); }
    const w = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] }[code];
    if (w && !shot) put_on(wayTo(w[0], w[1]));
    if (code === 'KeyQ') put('out');
    if (code === 'KeyE') put('note');
    if (code === 'KeyF') seek();
    if (code === 'KeyZ' && !shot) back();
    if (code === 'KeyW') follow(1);
    if (code === 'KeyR') follow(-1);
    if (code === 'Enter' || code === 'KeyS' || (code === 'Space' && shot)) on(true);
  };

  // ---- to the cameras round this one ----
  const ways = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).map(([dx, dy]) => {
    const b = div(`way${dx}${dy}`);
    b.classList.add('way');
    const plate = onPlate(b);
    b.addEventListener('mousedown', () => { const i = wayTo(dx, dy); if (i >= 0 && !shot) put_on(i); });
    return { b, dx, dy, plate };
  });
  /** The camera an arrow goes to: where he has gone that way, the one ahead of him; else the next along the street. */
  const wayTo = (dx: number, dy: number) => (goal && lost && lost.into === null && litWay(dx, dy) ? next(lost, lost.dx, lost.dy) : next(cam.mid, dx, dy));
  const litWay = (dx: number, dy: number) => { const x = lost!.dx, y = lost!.dy; return Math.abs(x) > Math.abs(y) ? !dy && dx * x > 0 : !dx && dy * y > 0; };
  /** The scene lies that way, before the next crossing or by it. */
  const toScene = (dx: number, dy: number, i: number) => {
    const to = callAt(ui.k), x = to.x - cam.mid.x, y = to.y - cam.mid.y, along = x * dx + y * dy, n = cams[i];
    return along > 4 && along < Math.hypot(n.mid.x - cam.mid.x, n.mid.y - cam.mid.y) + 4 && Math.abs(x * dy - y * dx) < 16;
  };
  const wentText = () => (lost!.k > 0 ? he(goal!.p, 'Ушёл сюда', 'Ушла сюда') : he(goal!.p, 'Пришёл отсюда', 'Пришла отсюда'));
  /** The one followed is out of view. */
  let gone = false;
  const placeWays = () => {
    const f = free(), z = zoom, hx = Math.min(f.w / 2 - 12 * u(), cam.half.x * T * z + 10 * u()), hy = Math.min(f.h / 2 - 8 * u(), cam.half.y * T * z + 9 * u());
    for (const w of ways) {
      const i = wayTo(w.dx, w.dy), lit = !!lost && lost.into === null && gone && litWay(w.dx, w.dy);
      w.b.hidden = i < 0 || !!shot || performance.now() < settle;
      if (w.b.hidden) continue;
      if (w.b.dataset.i !== `${here}:${i}${lit && lost!.k}`) {
        w.b.dataset.i = `${here}:${i}${lit && lost!.k}`; w.b.classList.toggle('lit', lit);
        w.b.replaceChildren(arrowCap(w.dx, w.dy), ...(lit ? [wentText()] : toScene(w.dx, w.dy, i) ? [ui.k.moved ? 'к телу' : ui.k.lost ? `к дому ${he(ui.k.victim, 'пропавшего', 'пропавшей')}` : ui.ruling.quiet ? 'к месту' : 'к месту убийства'] : []));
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
  /** Wound slowly at first, a step at a time if tapped, then faster and faster. */
  let winding = 0;
  const run = (dt: number) => {
    const now = performance.now(), had = at;
    ahead(reel.length < NEED ? (shot || paused ? 10 : 5) : 0);
    if (now < settle) return;
    wind = shot ? 0 : (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
    // Let go: the frame it stopped on is the one drawn.
    if (!wind && winding) stale = true;
    winding = wind ? winding + dt : 0;
    if (winding > 1) learn('wind');
    const pace = shot ? 0 : wind ? wind * Math.min(110, 8 + winding * winding * 40) : paused ? 0 : 2;
    if (!pace) return;
    at += pace * dt;
    // On somebody's trail the piece grows with him; else it holds.
    if (goal && wind && (at < from || at > till)) cut(at < from ? Math.floor(at / 60) * 60 : from, at > till ? Math.ceil(at / 60) * 60 : till);
    at = Math.max(from, Math.min(till, at));
    if (auto()) catchAll(had, at);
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
    if (!goal) { sign.hidden = true; gone = false; return; }
    const s = seen.find((q) => q.p === goal!.p);
    if (s) { const w = locate(city, goal.p, at), k = wind < 0 ? -1 : 1;  lost = { x: s.at.x, y: s.at.y, dx: w.dx * k || (s.at.x - cam.mid.x) / 99, dy: w.dy * k || (s.at.y - cam.mid.y) / 99, k, into: null, t: at }; }
    const out = lost && !s ? lost : null;
    // Wound the other way since: it is where he came from that matters.
    if (out && Math.sign(at - out.t) !== out.k && at !== out.t) {
      const k = -out.k, r = rows.filter((q) => q.p === goal!.p).sort((a, b) => Math.abs(a.t - out.t) - Math.abs(b.t - out.t))[0];
      out.k = k; out.into = null; dirty = true;
      if (r) { out.t = k > 0 ? r.b : r.a; const w = locate(city, goal.p, out.t); Object.assign(out, { x: w.x, y: w.y, dx: w.dx * k, dy: w.dy * k }); }
    }
    if (out && out.into === null) {
      const r = rows.find((q) => q.p === goal!.p && Math.abs((out.k > 0 ? q.b : q.a) - out.t) < 12);
      out.into = (r && (out.k > 0 ? r.into : r.from)) ?? null;
    }
    gone = !!out;
    // Out along the street: the arrow that way says so itself.
    sign.hidden = !out || !!shot || (out.into === null && !ui.skill('trace') && ways.some((w) => litWay(w.dx, w.dy) && wayTo(w.dx, w.dy) >= 0));
    if (out && !sign.hidden) {
      const o = spot(out.x, out.y), way = `${out.into}${out.k}`;
      if (sign.dataset.way !== way) {
        sign.dataset.way = way;
        sign.style.cssText += ';display:flex;align-items:center;gap:calc(var(--u) * 3);line-height:calc(var(--u) * 17)';
        const t = document.createElement('span');
        t.innerHTML = out.into === null ? (ui.skill('trace') ? (out.k > 0 ? he(goal.p, 'Куда пошёл', 'Куда пошла') : he(goal.p, 'Откуда пришёл', 'Откуда пришла')) : out.k > 0 ? he(goal.p, 'Ушёл сюда', 'Ушла сюда') : he(goal.p, 'Пришёл отсюда', 'Пришла отсюда')) : `<span class="am">${out.k > 0 ? he(goal.p, 'Вошёл', 'Вошла') : he(goal.p, 'Вышел', 'Вышла')}</span> · ${city.buildings[out.into].address}`;
        sign.replaceChildren(...(out.into === null && ui.skill('trace') ? [hintCap(out.k > 0 ? 'W' : 'R')] : []), t);
        plateSign();
      }
      const f = free();
      sign.style.left = `${Math.round(Math.max(3 * u(), Math.min(f.w - sign.offsetWidth - 3 * u(), o.x - sign.offsetWidth / 2)))}px`; sign.style.top = `${Math.round(Math.max(3 * u(), Math.min(f.h - sign.offsetHeight - 3 * u(), o.y - 24 - 14 * u())))}px`;
    }
  };
  const waits = () => !tapes.ready || !rolling();
  const frame = (dt: number) => {
    if (waits()) { tapes.pump(14); ahead(8); if (tapes.ready && here < 0) begin(); }
    else { const had = at; run(dt); if (performance.now() >= settle && (stale || at !== had)) { const c = corner(); stale = false; booth.draw({ t: at, vx: c.x, vy: c.y, zoom, dt, cars, figs }); } }
    if (goal && stepNow() !== stepOn) dirty = true;
    if (dirty && here >= 0) render();
    const dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr), now = at;
    if (tape.width !== W || tape.height !== H) { tape.width = W; tape.height = H; tape.style.width = `${innerWidth}px`; tape.style.height = `${innerHeight}px`; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    if (here >= 0) clk.textContent = `${hhmm(now)}:${String(Math.floor(now % 60)).padStart(2, '0')}`;
    icon.show(paused);
    if (here >= 0) { drawTime(); placeWays(); }
    if (here < 0) { snow(); return; }
    lesson();
    if (waits() || performance.now() < settle) { snow(); sign.hidden = true; tip.hidden = true; if (shot) win.style.visibility = 'hidden'; return; }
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
    const s = target(seen), over = overMap >= 0 ? cams[overMap] : overWay >= 0 ? cams[wayTo(ways[overWay].dx, ways[overWay].dy)] : null;
    const box = lane.getBoundingClientRect(), when = overLane >= 0 && !shot ? from + ((overLane - box.left) / box.width) * (till - from) : -1;
    const hour = hourAt(), scene = !over && onScene();
    tip.hidden = !s && !over && !hover && !hour && !scene && when < 0;
    if (hour || scene) {
      const r = rule.getBoundingClientRect(), x = hour ? overRule : mapMouse.x;
      says(tip, hour ? hour.text : ui.k.moved ? `Где нашли тело · ${ui.k.address}` : `${ui.k.lost ? `Дом ${he(ui.k.victim, 'пропавшего', 'пропавшей')}` : ui.ruling.quiet ? 'Место' : 'Место убийства'} · ${ui.k.b.address}`, plateTip);
      tip.style.left = `${Math.round(Math.max(4, Math.min(innerWidth - tip.offsetWidth - 4, x - tip.offsetWidth / 2)))}px`; tip.style.top = `${Math.round(hour ? r.top - 9 * u() : mapMouse.y + 9 * u())}px`;
    } else if (over) {
      const r = overWay >= 0 && overMap < 0 ? ways[overWay].b.getBoundingClientRect() : { left: mapMouse.x, bottom: mapMouse.y + 6 * u(), width: 0 };
      says(tip, `${cap(over.name)}${over.cross || tapes.doors.has(over.b) || ui.skill('doors') ? '' : ' · записи у тебя нет'}`, plateTip);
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
  // ---- what the keys do, once each ----
  const LESSONS: { id: string; caps: () => HTMLCanvasElement[]; text: string; due: () => boolean }[] = [
    { id: 'wind', caps: () => [hintCap('A'), hintCap('D')], text: ui.k.lost || ui.k.moved ? 'Держи, чтобы крутить запись назад и вперёд' : `Крути запись: кто шёл ${ui.k.street ? 'сюда' : 'к дому'} с ${hhmm(ui.win[0])} до ${hhmm(ui.win[1])}`, due: () => true },
    { id: 'take', caps: () => [hintCap('S')], text: 'Снять лицо того, кто идёт к камере', due: () => !auto() },
    { id: 'sort', caps: () => [hintCap('E'), hintCap('Q')], text: 'Наведи на лицо: нужное в заметки, лишнее убрать', due: () => subs.size > 0 },
    { id: 'follow', caps: () => [hintCap('F')], text: 'Наведи на лицо, чтобы следить, куда ушёл человек', due: () => subs.size > 0 },
    { id: 'go', caps: () => [arrowCap(0, -1), arrowCap(1, 0)], text: 'Перейти на соседнюю камеру', due: () => !!goal },
  ];
  const STORE = 'city.tape', taught = new Set<string>();
  try { for (const x of JSON.parse(localStorage.getItem(STORE) ?? '[]')) taught.add(x); } catch { /* a broken entry is none */ }
  function learn(what: string) { if (taught.has(what)) return; taught.add(what); localStorage.setItem(STORE, JSON.stringify([...taught])); }
  const lesson = () => {
    const l = LESSONS.find((q) => !taught.has(q.id) && q.due());
    teach.hidden = !l || !!shot;
    if (!l || teach.dataset.id === l.id) return;
    teach.dataset.id = l.id;
    teach.replaceChildren(...l.caps(), document.createTextNode(l.text));
    plateTeach();
  };

  // ---- on and off ----
  /** The first look: over the crossing nearest to the scene, the hours of the death. */
  let first: { cam: number; t?: number } | null = null;
  const begin = () => {
    const [a, b] = ui.win, q = first;
    first = null;
    document.body.classList.remove('tape-wait');
    if (here >= 0 && q === null) { rows = passed(here); return; }
    const i = q?.cam ?? (here >= 0 ? here : tapes.nearest), fresh = here < 0;
    if (fresh) cut(Math.floor((a - 900) / 60) * 60, Math.ceil((b + 900) / 60) * 60);
    if (tapes.goal && !goal) seekFor(tapes.goal);
    here = -1;
    put_on(i, q?.t ?? (fresh ? from : at));
    if (here < 0) put_on(cams.findIndex((_, n) => tapes.has(n)));
  };
  const windows = [tape, bar, side, tip, win, sign, teach, ...ways.map((w) => w.b)];
  const show = (on_: boolean) => { up = on_; document.body.classList.toggle('tape-up', on_); document.body.classList.toggle('tape-wait', here < 0); };
  const leave = () => {
    if (shot) close();
    held.clear();
    show(false);
    tapes.settle();
    for (const c of document.querySelectorAll('.fly')) c.remove();
    booth.close();
    ui.renderBoard();
  };
  for (const w of windows) w.classList.add('scan');
  addEventListener('blur', () => held.clear());
  show(false);
  return {
    get up() { return up; },
    open(q) {
      first = q ?? null;
      show(true);
      paused = false; stale = true; dirty = true;
      fit();
      if (tapes.ready) begin();
    },
    frame,
    key(e, down) {
      // A time being typed in: Enter or Esc is the end of it.
      if (e.target instanceof HTMLInputElement) { if (down && (e.key === 'Enter' || e.key === 'Escape')) e.target.blur(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return;
      e.preventDefault();
      if (!down) { held.delete(e.code); return; }
      if (here < 0) { if (e.code === 'Escape') leave(); return; }
      held.add(e.code);
      if (!e.repeat) press(e.code);
    },
  };
}
