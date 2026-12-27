/**
 * Gus's notebook: thirty years by hand, squared paper, coffee, things drawn in the margin. The last pages are the
 * detective's own: each case he has closed gets one, with whom he put away and for how long.
 */
import '@fontsource/caveat/cyrillic-700.css';
import '@fontsource/caveat/latin-700.css';
import '../styles/fonts.css';
import { P, pixels, sprite, type Px } from './frame';
import { hintCap } from './keyhints';
import { addCss, el, esc } from './ui/dom';

export interface Entry { n: number; face: HTMLCanvasElement | null; victim: string; killer: string; sentence: string; first: boolean; /** Who had rung before the shot. */ rang?: string }
/** One who has shooters rung up: his face, and under it those he rang, case by case (order.ts). */
export interface Web { face: HTMLCanvasElement; name: string; rank: string; foot: string; calls: { n: number; face: HTMLCanvasElement; by: string; at: string; before: string; was: string }[] }
/** `art`: a drawing under the words. `slip`: a yellow note stuck over it. */
interface Leaf { h?: string; text: string[]; art?: 'fish' | 'harris' | 'door' | 'cup'; entry?: Entry; web?: Web; /** The words to it, on the page across. */ of?: Web; slip?: string; blank?: boolean }

const LEAVES: Leaf[] = [
  { h: 'Г. Мэллори', text: ['Отдел убийств.', 'Нашедшему: верните. Денег тут нет, а почерк вы всё равно не разберёте.'], art: 'cup' },
  { h: 'Правила', text: [
    '1. Сначала слушай. Потом ещё послушай.', '2. Замок не врёт. Хозяин замка — бывает.', '3. «Не помню» — тоже показания.',
    '4. Время смерти важнее, чем чьё-то алиби на слезах.', '5. Не ешь пончики над уликами. (Два раза!)', '6. Сомневаешься — не надевай наручники.',
  ] },
  { h: 'Дело о пекаре', text: ['Все трое клялись, что спали. А у одного ботинки сырые. Дождь кончился в час.', 'С тех пор первым делом смотрю людям на ноги. Жена обижалась.'], art: 'door' },
  { h: 'Дело, которое не вышло', text: ['Он сознался за десять минут. Я обрадовался и подшил.', 'Через два года нашли настоящего.', 'Спросить надо было одно: чем? Он не знал.', 'Я к нему потом ездил. Извинялся. Дверь он открыл.'] },
  { h: 'Наши', text: [
    'Крейн — ходить к ней ногами. Про погибших говорит «мой пациент».', 'Торн — три вопроса, ни одной улыбки. Зато ни разу не соврал.', 'Дорис — помнит все адреса и все дни рождения. Мой тоже. Зараза.',
    'Картер — молодой, быстрый. Хвалить, а то уйдёт в кино.',
  ] },
  { h: 'Харрис', text: ['Орёт — значит, волнуется. Молчит — беги.', 'Портрет с натуры:'], art: 'harris' },
  { h: 'Пенсия. План', text: ['1. Удочка.', '2. Узнать, где тут рыба.', '3. Не звонить напарнику.', '4. Ладно, один раз.'], art: 'fish' },
  { h: 'Дальше твоё', text: ['Я писал сюда всех, кого довёл до конца. Не для славы: чтобы помнить имена.', 'Сначала имя того, кого убили. Потом уже всё остальное.', 'Страниц хватит. Я считал.', '— Г.'] },
];

const W = 300, H = 196, PW = 136, PH = 180, PY = 8, LX = 12, RX = W - 12 - PW;
const nz = (x: number, y: number) => { const s = Math.sin(x * 91.7 + y * 273.3) * 43758.5453; return s - Math.floor(s); };

/** The open book on its oilcloth cover, the paper squared. */
const book = () => pixels(W, H, (p) => {
  p(2, 0, W - 4, H, P.ink); p(0, 2, W, H - 4, P.ink);
  p(1, 2, W - 2, H - 4, '#1f2d33'); p(2, 1, W - 4, H - 2, '#1f2d33'); p(3, 1, W - 6, 1, '#4a636b'); p(1, 3, 1, H - 6, '#3a5058');
  for (let i = 0; i < 260; i++) { const x = 2 + Math.floor(nz(i, 1) * (W - 4)), y = 2 + Math.floor(nz(i, 2) * (H - 4)); p(x, y, 1, 1, i % 2 ? '#2b3d44' : '#172227'); }
  for (const x0 of [LX, RX]) {
    const left = x0 === LX, out = left ? -1 : 1;
    for (let i = 4; i; i--) p(x0 + out * i, PY + i, PW, PH, i % 2 ? '#a88f68' : '#d3bf95');
    p(x0, PY, PW, PH, '#ecdfba');
    for (let y = 4; y < PH; y += 6) p(x0, PY + y, PW, 1, '#d9d2b4');
    for (let x = 4; x < PW; x += 6) p(x0 + x, PY, 1, PH, '#d9d2b4');
    for (let i = 0; i < 420; i++) p(x0 + Math.floor(nz(i, x0) * PW), PY + Math.floor(nz(x0, i) * PH), 1, 1, i % 3 ? '#e4d5ab' : '#f4e9ca');
    ['#b09a70', '#c4af84', '#d3c096', '#decda5'].forEach((c, i) => p(left ? x0 + PW - 1 - i : x0 + i, PY, 1, PH, c));
    // A corner turned so many times that it has gone.
    const cx = left ? x0 : x0 + PW - 1;
    for (let i = 0; i < 5; i++) p(left ? cx : cx - 4 + i, PY + PH - 5 + i, left ? i + 1 : 5 - i, 1, '#cdb98e');
  }
  p(W / 2 - 1, PY, 2, PH + 4, '#6a5638');
  // The band that keeps it shut, hanging out.
  p(W - 34, H - 6, 3, 6, '#a8383a'); p(W - 34, H - 6, 1, 6, '#d9574a');
});
const ring = (p: Px, cx: number, cy: number) => {
  for (let a = 0; a < 300; a++) { const t = (a / 300) * 6.283; if (t > 4 && t < 4.8) continue; for (const q of t < 2.6 ? [15, 16] : [15]) p(Math.round(cx + Math.cos(t) * q), Math.round(cy + Math.sin(t) * q), 1, 1, '#c9a673'); }
};
const PEN = '#2b3a66';
const DRAW: Record<NonNullable<Leaf['art']>, HTMLCanvasElement> = {
  cup: pixels(60, 44, (p) => { ring(p, 20, 20); ring(p, 38, 26); }),
  fish: pixels(76, 40, (p) => {
    for (let i = 0; i < 30; i++) { p(8 + i, 24 - Math.round(Math.sin((i / 29) * 3.14) * 9), 1, 1, PEN); p(8 + i, 24 + Math.round(Math.sin((i / 29) * 3.14) * 8), 1, 1, PEN); }
    for (let i = 0; i < 8; i++) { p(37 + i, 24 - i, 1, 1, PEN); p(37 + i, 24 + i, 1, 1, PEN); } p(45, 17, 1, 15, PEN);
    p(14, 21, 2, 2, PEN); p(11, 27, 5, 1, PEN); for (const x of [22, 27, 32]) for (let i = 0; i < 6; i++) p(x + (i > 2 ? 5 - i : i), 21 + i, 1, 1, PEN);
    // The hook that has missed it.
    p(60, 0, 1, 22, PEN); p(56, 22, 4, 1, PEN); p(55, 19, 1, 3, PEN); p(66, 6, 1, 6, '#a8383a'); p(66, 14, 1, 1, '#a8383a');
  }),
  door: pixels(70, 40, (p) => {
    for (const x of [6, 36]) { p(x, 14, 9, 1, PEN); p(x, 14, 1, 16, PEN); p(x + 9, 14, 1, 8, PEN); p(x + 9, 22, 12, 1, PEN); p(x + 21, 23, 1, 7, PEN); p(x, 30, 22, 1, PEN); p(x, 27, 22, 1, PEN); }
    for (const [x, y] of [[9, 4], [16, 7], [24, 3], [40, 6], [48, 3], [55, 8]]) { p(x, y, 1, 4, '#5f86b8'); }
    p(4, 34, 58, 1, '#5f86b8'); p(12, 36, 30, 1, '#5f86b8');
  }),
  harris: pixels(60, 64, (p) => sprite(p, 6, 2, [
    '..x....................x..', '..xx..................xx..', '..xxx.xxxxxxxxxxxxxx.xxx..', '...xxxx............xxxx...', '...xx................xx...', '...x..................x...',
    '...x.xxxx........xxxx.x...', '...x....xxx....xxx....x...', '..xx......................', '..x.x..xxx......xxx..x.x..', '..x.x..x.x......x.x..x.x..', '..xxx..xxx......xxx..xxx..',
    '...x........x.........x...', '...x........x.........x...', '...x.......xxx........x...', '...x..................x...', '...x....xxxxxxxxxx....x...', '...x...x..........x...x...',
    '...x...xxxxxxxxxxxx...x...', '....x..x.x.x.x.x..x..x....', '....x..xxxxxxxxxxxx..x....', '.....x..............x.....', '......xxxxxxxxxxxxxx......', '.......x....xx....x.......',
    '...xxxxx...xxxx...xxxxx...', '..x.........xx.........x..', '.x..........xx..........x.', '.x.........xxxx.........x.',
  ], { x: PEN })),
};
/** A line by hand: a pixel off here and there; an arrow at its end. */
const arrow = (p: Px, x0: number, y0: number, x1: number, y1: number) => {
  const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= m; i++) { const t = i / m; p(Math.round(x0 + (x1 - x0) * t + Math.sin(t * 3.14) * 1.6), Math.round(y0 + (y1 - y0) * t), 1, 1, PEN); }
  for (let i = 1; i < 5; i++) { p(x1 - i, y1 - i, 1, 1, PEN); p(x1 + i, y1 - i, 1, 1, PEN); }
};
/** Under him, by how many there are: the middle of each picture, where its arrow starts, where the hour is written (of three: under his name). No more than three have room. */
const HUNG: [x: number, from: number, hour: number][][] = [[[59, 61, 66]], [[27, 52, 4], [91, 70, 90]], [[18, 44, 0], [59, 59, 0], [100, 74, 0]]];
/** The book shut: what is put into his hands. */
const cover = () => pixels(58, 74, (p) => {
  p(1, 0, 54, 74, P.ink); p(0, 1, 56, 72, P.ink); p(55, 4, 2, 67, '#d3bf95'); p(57, 5, 1, 66, P.ink);
  p(1, 1, 54, 72, '#1f2d33'); p(1, 1, 54, 1, '#4a636b'); p(1, 1, 5, 72, '#17232a'); p(6, 1, 1, 72, '#3a5058');
  for (let i = 0; i < 90; i++) p(7 + Math.floor(nz(i, 5) * 47), 2 + Math.floor(nz(5, i) * 70), 1, 1, i % 2 ? '#2b3d44' : '#172227');
  p(14, 14, 28, 17, P.ink); p(15, 15, 26, 15, '#ecdfba'); p(18, 19, 19, 1, PEN); p(18, 23, 14, 1, PEN); p(18, 26, 17, 1, '#c9b98e');
  for (let a = 0; a < 90; a++) { const t = (a / 90) * 6.283; if (t < 5) p(Math.round(27 + Math.cos(t) * 9), Math.round(52 + Math.sin(t) * 9), 1, 1, '#4d4638'); }
  p(46, 0, 4, 74, '#8a2c30'); p(46, 0, 1, 74, '#c4484a');
});

const U = (n: number) => `calc(var(--b) * ${n})`;
addCss(`
#gusbook { position: fixed; inset: 0; z-index: 45; background: rgba(7,6,26,.78); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${U(6)}; }
#gusbook[hidden] { display: none; }
#gusbook .bk { position: relative; width: ${U(W)}; height: ${U(H)}; flex: none; }
#gusbook canvas.bg, #gusbook .draw, #gift canvas { image-rendering: pixelated; display: block; }
#gusbook canvas.bg { width: 100%; height: 100%; }
#gusbook .pg { position: absolute; top: ${U(PY + 6)}; width: ${U(PW - 18)}; height: ${U(PH - 12)}; color: #2b3a66; font: 700 ${U(9.4)}/${U(10.4)} 'Caveat', cursive; }
#gusbook .pg.l { left: ${U(LX + 8)}; } #gusbook .pg.r { left: ${U(RX + 11)}; }
#gusbook .pg h3 { margin: 0 0 ${U(3)}; font: 700 ${U(13)}/${U(15)} 'Caveat', cursive; color: #8a2c30; }
#gusbook .pg p { margin: 0 0 ${U(3)}; text-wrap: pretty; }
#gusbook .pg .draw { position: absolute; bottom: ${U(8)}; right: ${U(6)}; }
#gusbook .pg .num { position: absolute; bottom: ${U(-1)}; left: 0; right: 0; text-align: center; font-size: ${U(7)}; color: #8b8468; }
#gusbook .pic { width: max-content; padding: ${U(3)} ${U(3)} ${U(8)}; margin: 0 0 ${U(4)} ${U(1)}; background: #f6f0de; box-shadow: 0 0 0 var(--b) #b7a67c, ${U(2)} ${U(2)} 0 #cbbb90; }
#gusbook .pic canvas { display: block; width: ${U(48)}; height: ${U(48)}; filter: grayscale(1) sepia(.35) contrast(1.05); }
#gusbook .pg .was { color: #8a2c30; }
#gusbook .pic.sm { position: absolute; margin: 0; padding: ${U(2)} ${U(2)} ${U(4)}; } #gusbook .pic.sm canvas { width: ${U(30)}; height: ${U(30)}; }
#gusbook .pic.top { position: absolute; margin: 0; left: ${U(37)}; top: ${U(18)}; padding: ${U(2)} ${U(2)} ${U(5)}; } #gusbook .pic.top canvas { width: ${U(40)}; height: ${U(40)}; }
#gusbook .ink { position: absolute; left: 0; top: 0; width: ${U(118)}; height: ${U(168)}; image-rendering: pixelated; }
#gusbook .at { position: absolute; font-size: ${U(8.6)}; line-height: ${U(9)}; text-align: center; }
#gusbook .pg .foot { position: absolute; left: 0; right: 0; bottom: ${U(9)}; margin: 0; color: #8a2c30; }
#gusbook .slip { position: absolute; right: ${U(-4)}; bottom: ${U(12)}; width: ${U(82)}; padding: ${U(5)} ${U(6)} ${U(7)}; background: #f0d468; box-shadow: ${U(2)} ${U(2)} 0 rgba(60,40,20,.35), inset 0 ${U(4)} 0 #e4c450; font-size: ${U(8.6)}; line-height: ${U(9)}; color: #2b2a3c; }
#gusbook .ft { display: flex; gap: ${U(9)}; color: #aaa5b4; font: ${U(4.2)}/${U(14)} 'Head', monospace; letter-spacing: .5px; }
#gusbook .ft > div { display: flex; align-items: center; gap: ${U(3)}; cursor: pointer; }
#gusbook .ft > div:hover { color: #f7cb7c; } #gusbook .ft > .off { visibility: hidden; }
#gift { position: fixed; left: 50%; z-index: 30; transform: translateX(-50%); animation: gift-in .3s steps(6); pointer-events: none; }
#gift canvas { width: calc(var(--u) * 58); height: calc(var(--u) * 74); }
@keyframes gift-in { from { transform: translate(-50%, 40%); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { #gift { animation: none; } }
`);

/** `low`: screen px the talk takes at the bottom. */
export function showGift(low: number): () => void {
  const g = el('div');
  g.id = 'gift';
  g.style.bottom = `calc(${low}px + var(--u) * 8)`;
  g.append(cover());
  document.body.append(g);
  return () => g.remove();
}

export class GusBook {
  private el = el('div');
  private at = 0;
  private leaves: Leaf[] = [];
  constructor(private sfx: () => void) {
    this.el.id = 'gusbook';
    this.el.hidden = true;
    this.el.addEventListener('mousedown', (e) => { if (e.target === this.el) this.close(); });
    document.body.append(this.el);
    addEventListener('resize', () => { if (this.open) this.draw(); });
  }
  get open() { return !this.el.hidden; }
  /** `missed`: he went without seeing the detective, and left word on the first page. */
  show(entries: Entry[], missed: boolean, webs: Web[] = []) {
    this.leaves = [...LEAVES.map((l, i) => (i === 0 && missed ? { ...l, art: undefined, slip: 'Не дождался: поезд, рыба, врач. Всё, что хотел сказать, внутри. Удачи, детектив. Г.' } : l)), ...entries.map((entry) => ({ text: [], entry }))];
    // Each on two pages that are seen together.
    if (webs.length && this.leaves.length % 2) this.leaves.push({ text: [], blank: true });
    for (const w of webs) this.leaves.push({ text: [], web: w }, { text: [], of: w });
    do this.leaves.push({ text: [], blank: true }); while (this.leaves.length % 2);
    this.el.hidden = false;
    this.sfx();
    this.draw();
  }
  close() { this.el.hidden = true; this.sfx(); }
  key(code: string) {
    if (/^(Escape|KeyE|Enter|Space)$/.test(code)) this.close();
    else if (code === 'KeyD' || code === 'ArrowRight') this.go(1);
    else if (code === 'KeyA' || code === 'ArrowLeft') this.go(-1);
  }
  private go(d: number) {
    const n = this.at + d * 2;
    if (n < 0 || n >= this.leaves.length) return;
    this.at = n;
    this.sfx();
    this.draw();
  }
  private draw() {
    this.el.style.setProperty('--b', `${Math.max(2, Math.floor(Math.min((innerWidth - 16) / W, (innerHeight - 80) / (H + 20))))}px`);
    const bk = el('div', 'bk'), bg = book(), ft = el('div', 'ft');
    bg.className = 'bg';
    bk.append(bg, this.page(this.at, 'l'), this.page(this.at + 1, 'r'));
    const cap = (key: string, text: string, on: boolean, run: () => void) => { const c = el('div', on ? '' : 'off'); c.append(hintCap(key), text); c.addEventListener('click', run); ft.append(c); };
    cap('A', 'Назад', this.at > 0, () => this.go(-1));
    cap('D', 'Дальше', this.at + 2 < this.leaves.length, () => this.go(1));
    cap('E', 'Закрыть', true, () => this.close());
    this.el.replaceChildren(bk, ft);
  }
  private page(i: number, side: 'l' | 'r') {
    const l = this.leaves[i], d = el('div', `pg ${side}`);
    if (l.h) d.append(el('h3', '', esc(l.h)));
    if (l.entry) {
      const e = l.entry;
      d.append(el('h3', '', esc(e.victim)));
      if (e.face) { const f = el('div', 'pic'); f.append(e.face); d.append(f); }
      d.append(el('p', '', `Дело ${e.n}. ${esc(e.killer)}.`), el('p', '', esc(e.sentence)));
      if (e.rang) d.append(el('p', 'was', esc(e.rang)));
      if (e.first) d.append(el('p', '', 'Последнее дело Гаса. Моё первое в этой книжке.'));
    }
    if (l.web) this.web(d, l.web);
    if (l.of) this.words(d, l.of);
    for (const t of l.text) d.append(el('p', '', esc(t)));
    if (l.art) { const s = DRAW[l.art], c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d')!.drawImage(s, 0, 0); c.className = 'draw'; c.style.width = U(s.width); c.style.height = U(s.height); d.append(c); }
    if (l.slip) d.append(el('div', 'slip', esc(l.slip)));
    d.append(el('div', 'num', String(i + 1)));
    return d;
  }
  /** Who rang: he at the top, an arrow down to each of those who fired. */
  private web(d: HTMLElement, w: Web) {
    const last = w.calls.slice(-3), hung = HUNG[last.length - 1], three = last.length > 2, Y = three ? 106 : 112;
    const put = (e: HTMLElement, x: number, y: number, wide?: number) => { e.style.left = U(x); e.style.top = U(y); if (wide) e.style.width = U(wide); d.append(e); };
    const pic = (face: HTMLCanvasElement, cls: string) => { const e = el('div', `pic ${cls}`); e.append(face); return e; };
    const ink = pixels(118, 168, (p) => { for (const [x, from] of hung) arrow(p, from, 90, x, Y - 3); });
    ink.className = 'ink';
    d.append(el('h3', '', 'Кто звонил'), pic(w.face, 'top'), ink);
    put(el('div', 'at', `${esc(w.name)}<br>${esc(w.rank)}`), 0, 68, 118);
    last.forEach((c, i) => {
      const [x, , hour] = hung[i];
      put(pic(c.face, 'sm'), x - 17, Y);
      put(el('div', 'at', three ? `${esc(c.by)}<br><span class="was">${c.n}: ${c.at}</span>` : `${esc(c.by)}, дело ${c.n}`), x - (three ? 20 : 30), Y + 38, three ? 40 : 60);
      if (!three) put(el('div', 'at was', c.at), hour, 95, 24);
    });
  }
  private words(d: HTMLElement, w: Web) {
    const { calls } = w, n = calls.length, many = n > 2, p = (text: string, cls = '') => el('p', cls, esc(text)), h = el('h3', '', 'Чего нет');
    d.append(el('h3', '', 'Что есть'));
    for (const c of calls.slice(-2)) d.append(p(many ? `Дело ${c.n}: ${c.at}, ${c.before}.` : `${c.at}, ${c.before}. ${c.was}`));
    if (many) d.append(p(`И раньше: ${calls.slice(0, -2).map((c) => `дело ${c.n}`).join(', ')}.`));
    if (n > 1) d.append(p(n < 5 ? `Дела ${['два', 'три', 'четыре'][n - 2]}, номер один.` : `Дел ${n}, номер один.`, 'was'));
    h.style.marginTop = U(8);
    d.append(h, p('О чём говорили. Телефон слов не хранит, стрелок тоже молчит.'));
    // Of more than one there is no room for it.
    if (n < 2) d.append(p('Звонить своим не запрещено.'));
    d.append(p(w.foot, 'foot'));
  }
}
/** Shut, on a table, from above. */
export function drawShut(g: CanvasRenderingContext2D, x: number, y: number) {
  const r = (c: string, dx: number, dy: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x) + dx, Math.round(y) + dy, w, h); };
  r('#15121f', -4, -4, 8, 9); r('#2f464e', -3, -3, 6, 7); r('#54707a', -3, -3, 6, 1); r('#ecdfba', -2, -1, 3, 2); r('#c4484a', 1, -3, 1, 7);
}
