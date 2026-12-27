/**
 * Lab: step 5в (docs/roadmap-cases.md), the page of the one who ordered it, in Gus's notebook. The book, the phone and the
 * faces are the game's own; only the new page is drawn here, to be looked at before there is any code.
 * City 3 as the game deals it: cases 1–4, two shootings by one gang (2 and 4), the same chief behind both. Where he was at
 * the hour of each call is his own evening: by the laundry with the company, and at home «говорит по телефону».
 * ?show=book|phone, ?take=chain|list, ?n=2|4 (how many cases are behind).
 */
import '../../src/city/city.css';
import { Closeup } from '../../src/city/closeup';
import type { Things } from '../../src/city/devices';
import { pixels } from '../../src/city/frame';
import { faceAt, generateCity, type Person } from '../../src/city/gen';
import { GusBook, type Entry } from '../../src/city/gusbook';
import { addCss, el } from '../../src/city/ui/dom';
import { faceCanvas } from '../../src/render/faceGen';
import { onWall } from '../../src/render/portrait/backdrop';
import { loadLayers } from '../../src/render/portrait/bust';

const q = new URL(location.href).searchParams;
const show = q.get('show') ?? 'book', take = q.get('take') ?? 'chain', n = q.get('n') === '2' ? 2 : 4;

const bar = document.getElementById('mock')!;
const group = (label: string, key: string, opts: [string, string][], now: string) => {
  const d = document.createElement('div');
  d.append(label);
  for (const [v, text] of opts) {
    const b = document.createElement('button'); b.textContent = text; b.setAttribute('aria-pressed', String(v === now));
    b.addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set(key, v); location.href = u.href; });
    d.append(b);
  }
  bar.append(d);
};
group('Показать', 'show', [['book', 'Блокнот'], ['phone', 'Телефон стрелка']], show);
group('Прошло', 'n', [['2', 'одно дело банды'], ['4', 'два дела банды']], String(n));
if (show === 'book') group('Страница', 'take', [['chain', 'Схема'], ['list', 'Список']], take);

// The drawn faces: without their layers a face comes out as the old small one.
await loadLayers();
await document.fonts.load("20px 'Head'");
const city = generateCity(3), P = city.people, BOSS = P[44];
/** `at`: when he rang; `before`: how long before the shots. */
const CALLS = [
  { n: 2, K: P[101], V: P[36], at: '21:52', before: 'за двенадцать минут до выстрелов', where: 'Ланге стоял у прачечной.' },
  { n: 4, K: P[86], V: P[66], at: '21:23', before: 'за десять минут до выстрелов', where: 'Ланге сидел дома.' },
].filter((c) => c.n <= n);
const CASES: [number, number, number, string][] = [[1, 68, 51, '14 лет'], [2, 101, 36, '19 лет'], [3, 65, 91, '16 лет'], [4, 86, 66, '18 лет']];
const face = (p: Person) => onWall(faceCanvas(faceAt(p, 12 * 3600, true), undefined, true));
const by = (p: Person) => p.name.split(' ')[1];

// ---- the page ----

const U = (v: number) => `calc(var(--b) * ${v})`, PEN = '#2b3a66', RED = '#8a2c30';
addCss(`
#gusbook .pg .was { color: ${RED}; }
#gusbook .pic.sm { position: absolute; margin: 0; padding: ${U(2)} ${U(2)} ${U(4)}; }
#gusbook .pic.sm canvas { width: ${U(30)}; height: ${U(30)}; }
#gusbook .top { position: absolute; margin: 0; left: ${U(37)}; top: ${U(16)}; padding: ${U(2)} ${U(2)} ${U(5)}; }
#gusbook .top canvas { width: ${U(40)}; height: ${U(40)}; }
#gusbook .ink { position: absolute; left: 0; top: 0; image-rendering: pixelated; }
#gusbook .at { position: absolute; font-size: ${U(8.6)}; line-height: ${U(9)}; text-align: center; }
#gusbook .foot { position: absolute; left: 0; right: 0; bottom: ${U(9)}; margin: 0 !important; color: ${RED}; }
#gusbook .rowc { display: flex; gap: ${U(5)}; margin-bottom: ${U(4)}; }
#gusbook .rowc .pic { position: static; flex: none; }
#gusbook .rowc p { margin: 0; font-size: ${U(8.6)}; line-height: ${U(9.2)}; }
`);
const pic = (p: Person, cls = '') => { const d = el('div', `pic ${cls}`); d.append(face(p)); return d; };
const put = (d: HTMLElement, x: number, y: number, w?: number) => { d.style.left = U(x); d.style.top = U(y); if (w) d.style.width = U(w); return d; };
const p = (text: string, cls = '') => el('p', cls, text);

/** A line by hand: a pixel off here and there. */
const stroke = (px: (x: number, y: number, w: number, h: number, c: string) => void, x0: number, y0: number, x1: number, y1: number, c = PEN) => {
  const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= m; i++) { const t = i / m, off = Math.sin(t * 3.14) * 1.6; px(Math.round(x0 + (x1 - x0) * t + off), Math.round(y0 + (y1 - y0) * t), 1, 1, c); }
};

const HEAD = 'Кто звонил';
function chain(d: HTMLElement) {
  d.append(el('h3', '', HEAD));
  const xs = CALLS.length === 1 ? [59] : [27, 91], Y = 112;
  const ink = pixels(118, 168, (px) => xs.forEach((x) => {
    const x0 = CALLS.length === 1 ? 61 : x < 59 ? 52 : 70;
    stroke(px, x0, 90, x, Y - 3);
    for (let i = 1; i < 5; i++) { px(x - i, Y - 3 - i, 1, 1, PEN); px(x + i, Y - 3 - i, 1, 1, PEN); }
  }));
  ink.className = 'ink'; ink.style.width = U(118); ink.style.height = U(168);
  d.append(pic(BOSS, 'top'), ink, put(el('div', 'at', `${BOSS.name}<br>главарь банды ${city.gangs[BOSS.gang!].name}`), 0, 67, 118));
  CALLS.forEach((c, i) => {
    d.append(put(pic(c.K, 'sm'), xs[i] - 17, Y), put(el('div', 'at', `${by(c.K)}, дело ${c.n}`), xs[i] - 30, Y + 38, 60));
    d.append(put(el('div', 'at was', c.at), CALLS.length === 1 ? 66 : i ? 90 : 4, 95, 24));
  });
}
function notes(d: HTMLElement) {
  d.append(el('h3', '', 'Что есть'));
  for (const c of CALLS) d.append(p(`${c.at}, ${c.before}. ${c.where}`));
  if (CALLS.length > 1) d.append(p('Дела два, номер один.', 'was'));
  const h = el('h3', '', 'Чего нет');
  h.style.marginTop = U(8);
  d.append(h, p('О чём говорили. Телефон слов не хранит, стрелок тоже молчит.'), p('Звонить своим не запрещено.'), p('Взять пока не на чем.', 'foot'));
}
function list(d: HTMLElement) {
  d.append(el('h3', '', HEAD));
  const top = el('div', 'rowc');
  top.append(pic(BOSS, 'sm'), p(`${BOSS.name}. Главарь банды ${city.gangs[BOSS.gang!].name}. Взять пока не на чем.`));
  d.append(top);
  for (const c of CALLS) d.append(p(`Дело ${c.n}, ${c.K.name}: звонок в ${c.at}, ${c.before}.`));
  if (CALLS.length > 1) d.append(p('Дела два, номер один.', 'was'));
}

// ---- shown ----

if (show === 'book') {
  const book = new GusBook(() => {}), own = book as unknown as { leaves: { text: string[]; blank?: boolean; mine?: (d: HTMLElement) => void }[]; at: number; page(i: number, side: string): HTMLElement; draw(): void };
  const plain = own.page.bind(book);
  own.page = (i, side) => { const d = plain(i, side), num = d.querySelector('.num')!; own.leaves[i].mine?.(d); d.append(num); return d; };
  const entries = CASES.filter((c) => c[0] <= n).map(([no, k, v, years]): Entry => ({ n: no, face: face(P[k]), victim: P[v].name, killer: P[k].name, sentence: `${P[k].sex === 'f' ? 'Осуждена' : 'Осуждён'}: ${years}. Окружная тюрьма.`, first: no === 1 }));
  book.show(entries, false);
  while (own.leaves[own.leaves.length - 1].blank) own.leaves.pop();
  const first = own.leaves.length;
  for (const mine of take === 'chain' ? [chain, notes] : [list]) own.leaves.push({ text: [], mine });
  if (own.leaves.length % 2) own.leaves.push({ text: [], blank: true });
  // In the shooters' own cases, a line under the sentence: written the night the phone was looked through.
  own.leaves.forEach((l) => { const e = (l as { entry?: Entry }).entry, c = CALLS.find((x) => x.n === e?.n); if (c) l.mine = (d) => d.append(p(`Перед выстрелом звонил ${BOSS.name}.`, 'was')); });
  own.at = q.get('at') ? Number(q.get('at')) : first;
  own.draw();
  addEventListener('keydown', (e) => { if (/^(KeyA|KeyD|Arrow)/.test(e.code)) book.key(e.code); });
} else {
  const c = CALLS[CALLS.length - 1], up = new Closeup(), kin = c.K.links.map((l) => P[l.to]).filter((x) => x && x !== BOSS && x !== c.V).slice(0, 3);
  const calls = [{ name: BOSS.name, day: 'Сегодня', time: c.at, out: false, missed: false }, ...kin.map((x, i) => ({ name: x.name, day: i ? 'Вчера' : 'Сегодня', time: ['18:40', '20:15', '13:02'][i], out: i !== 1, missed: i === 1 }))];
  const t = { spots: [], pc: null, wallet: null, phone: { chats: [], calls, photos: [], battery: 41 } } as unknown as Things;
  const own = up as unknown as { start(...a: unknown[]): void; phoneOpen: boolean; render(): void };
  own.start(t, '00:48', () => {}, { k: 'phone', app: 'calls', chat: null, photo: null });
  own.phoneOpen = true;
  own.render();
  // The game's own line under a thing looked at (closeup.ts `.cap`).
  document.getElementById('closeup')!.append(el('div', 'cap', `${BOSS.name}, ${c.at}: ${c.before}. На учёте как главарь банды ${city.gangs[BOSS.gang!].name}.`));
}
document.body.dataset.ready = '1';
