/**
 * Lab: a suspect's home, let into at once. ?who=62 Ида Делакруа (a family's house), ?who=106 Адам Вейл (a flat, alone);
 * ?seed=4&case=3&who=killer (a knife), &who=found (the dead one's wallet), ?seed=3&case=2&who=killer (a gun).
 * ?at=room or a piece of furniture (wardrobe, coats, night, basin…). Only the warrant and the patrol's drive are staged;
 * the rest is the game's own. The player's own game is put back.
 */
import type { CaseUI } from '../../src/city/caseui';
import { Ending } from '../../src/city/ending';
import { FT } from '../../src/city/gen';
import type { HomeSpot } from '../../src/city/home';

const url = new URL(location.href), q = url.searchParams, SEED = q.get('seed') ?? '7', CASE = q.get('case') ?? '2';
const whose = q.get('who') ?? '62';
let who = Number(whose);
const at = q.get('at') ?? 'room';
q.set('seed', SEED); q.set('intro', '0'); if (SEED === '7') q.set('kind', 'known'); q.set('case', CASE); q.set('start', 'police');
// `at` is the game's own word for a tile.
q.delete('at');
history.replaceState(null, '', url);

const KEEP = ['city.game', 'city.case.meta', 'city.garage', `city.world.${SEED}`], kept = KEEP.map((k) => localStorage.getItem(k));
addEventListener('pagehide', () => KEEP.forEach((k, i) => { const v = kept[i]; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }));
localStorage.removeItem(`city.world.${SEED}`);

const bar = document.getElementById('mock')!;
const go = (o: Record<string, string>) => { const u = new URL(location.pathname, location.origin); for (const [k, v] of Object.entries({ seed: SEED, case: CASE, who: whose, at, ...o })) u.searchParams.set(k, v); location.href = u.href; };
const group = (label: string, key: string, opts: [string, string][], now: string, also: Record<string, string> = {}) => {
  const d = document.createElement('div');
  d.append(label);
  for (const [v, text] of opts) { const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', String(v === now)); b.addEventListener('click', () => go({ ...also, [key]: v })); d.append(b); }
  bar.append(d);
};
group('Чьё жильё', 'who', [['62', 'Ида Делакруа: дом, семья'], ['106', 'Адам Вейл: квартира, один']], whose, { seed: '7', case: '2' });
group('Показать', 'at', [['room', 'Комната'], ['wardrobe', 'Шкаф'], ['coats', 'Вешалка'], ['night', 'Тумбочка'], ['sideboard', 'Комод'], ['kitchen', 'Стол'], ['basin', 'Раковина'], ['bin', 'Мусор'], ['toilet', 'Унитаз'], ['washer', 'Стиральная машина']], at);

let frames = 0;
const was = Ending.prototype.tick;
Ending.prototype.tick = function () {
  was.call(this);
  if (++frames === 10) void setUp((this as unknown as { ui: CaseUI }).ui);
};
await import('../../src/city/main');

async function setUp(ui: CaseUI) {
  if (whose === 'killer') who = ui.k.killer.id;
  if (whose === 'found') who = ui.k.secrets!.find((s) => s.kind === 'found')!.p.id;
  const { h } = ui, { city, det } = h, p = city.people[who], u = city.units[p.home!], b = city.buildings[u.b];
  const inside = ui as unknown as { calls: unknown[]; dlg: { close(): void }; homeOf(unit: number): HomeSpot[]; lookHome(s: HomeSpot): void };
  const quiet = () => { inside.calls.length = 0; inside.dlg.close(); };
  quiet();
  // Torn has signed; the patrol is not waited for: they are at the house already, and walk up to the door.
  ui.warrants.add(who);
  ui.posts.send(p);
  const posts = ui.posts as unknown as { all: { car: { onThere: unknown } | null }[]; arrive(q: unknown, t: number): void }, post = posts.all[posts.all.length - 1];
  if (post.car) { post.car.onThere = null; post.car = null; }
  posts.arrive(post, h.now());
  h.advance(240);
  for (let i = 0; i < 400 && !/у двери/.test(ui.posts.state(p) ?? ''); i++) await new Promise((r) => setTimeout(r, 100));
  ui.posts.report(u.id);
  quiet();
  const spots = inside.homeOf(u.id), to = spots.find((s) => s.surf === at) ?? spots[0], fl = b.floors[to.f];
  let best = { d: 1e9, x: 0, y: 0 };
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x, d = Math.hypot(b.x + x + 0.5 - to.x, b.y + y + 0.5 - to.y);
    if (fl.t[i] === FT.FLOOR && !fl.solid[i] && fl.room[i] >= 0 && fl.rooms[fl.room[i]].unit === u.id && d < best.d) best = { d, x, y };
  }
  Object.assign(det, { b: b.id, f: to.f, x: b.x + best.x + 0.5, y: b.y + best.y + 0.5, half: false });
  if (at !== 'room' && to.surf === at) inside.lookHome(to);
  Object.assign(window, { lab: { ui, det, spots } });
  document.body.dataset.ready = '1';
}
