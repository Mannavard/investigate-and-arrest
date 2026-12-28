/**
 * Lab: a mock-up of «Последний день» (step 8а of docs/roadmap-cases.md): the page of the board where the last day of one
 * who is missing is put together. The window, its tabs, the faces and the keys are the game's own; the page is drawn here,
 * and what stands in it is made up on one resident of city 4.
 * ?take=strip|list; ?know=start (only what the friend told) | mid (as far as the trail goes).
 */
import type { CaseUI } from '../../src/city/caseui';
import { Ending } from '../../src/city/ending';
import { P as C, faceToScreen } from '../../src/city/frame';
import { faceAt, type Person } from '../../src/city/gen';
import { addCss, el, esc } from '../../src/city/ui/dom';
import { faceCanvas } from '../../src/render/faceGen';
import { onWall } from '../../src/render/portrait/backdrop';

const url = new URL(location.href), q = url.searchParams, SEED = '4', take = q.get('take') ?? 'strip', know = q.get('know') ?? 'mid';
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
    b.addEventListener('click', () => { const u = new URL(location.pathname, location.origin); for (const [a, x] of Object.entries({ take, know, [key]: v })) u.searchParams.set(a, x); location.href = u.href; });
    d.append(b);
  }
  bar.append(d);
};
group('Вид', 'take', [['strip', 'А. Полоса часов'], ['list', 'Б. Список']], take);
group('Собрано', 'know', [['start', 'Начало дела'], ['mid', 'Середина']], know);

// ---- the day ----

type Lane = 'people' | 'bank' | 'phone' | 'cams';
const COLOUR: Record<Lane, string> = { people: C.amber, bank: '#b3cf83', phone: '#8fb4d9', cams: '#d98a8a' };
/** `b`: till when; none — a moment. */
interface Bit { a: number; b?: number; lane: Lane; what: string; src: string; text: string; face?: number; early?: true }
const at = (h: number, m: number) => h * 60 + m, A = at(6, 0), B = at(26, 0);
const hh = (t: number) => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const ALL: Bit[] = [
  { a: A, b: at(14, 0), lane: 'people', what: 'на работе, почта', src: 'Нико Фишер, коллега', text: 'Смену отработала до конца. На завтра поменялась со мной: сказала, надо выспаться.', face: 25 },
  { a: at(17, 40), b: at(18, 5), lane: 'people', what: 'дома, слышен телевизор', src: 'Лукас Мартен, сосед', text: 'Телевизор за стенкой слышал, когда собирался на смену. Потом ушёл.', face: 46 },
  { a: at(19, 10), b: at(19, 22), lane: 'phone', what: 'говорила с Анной Линд', src: 'Анна Линд, подруга', text: 'Договорились на субботу. Голос обычный. С тех пор трубку не берёт.', face: 154, early: true },
  { a: at(20, 52), lane: 'bank', what: 'сняла 600, почти всё', src: 'Банк', text: 'Банкомат у торгового центра. На счёте осталось 14.' },
  { a: at(21, 23), b: at(23, 17), lane: 'people', what: 'бар «Якорь»', src: 'бармен «Якоря»', text: 'Сидела одна, смотрела на дверь. Расплатилась и ушла, никто за ней не вышел.' },
  { a: at(23, 26), lane: 'cams', what: 'идёт одна, с сумкой', src: 'Камера на перекрёстке', text: 'Свернула не к своему дому, а от него.', face: 68 },
  { a: at(23, 31), lane: 'phone', what: 'телефон выключен', src: 'Оператор связи', text: 'Выключили с кнопки. Больше в сети не появлялся.' },
];
const BITS = ALL.filter((x) => know === 'mid' || x.early);
/** The hours nobody has told of. */
interface Hole { a: number; b: number }
const holes = (): Hole[] => {
  const out: Hole[] = [];
  let t = A;
  for (const x of BITS) { if (x.a - t >= 20) out.push({ a: t, b: x.a }); t = Math.max(t, x.b ?? x.a); }
  if (B - t >= 20) out.push({ a: t, b: B });
  return out;
};
const long = (m: number) => { const h = Math.floor(m / 60), r = Math.round((m % 60) / 5) * 5; return [h && `${h} ч`, r && `${r} мин`].filter(Boolean).join(' '); };
const LEFT = know === 'mid' ? ['другие соседи', 'родня'] : ['коллеги с почты', 'соседи по дому', 'банк', 'оператор связи', 'записи камер за тот вечер'];

/** The evening matters more than the morning: from six o'clock on the hours are wider. */
const X = (t: number) => { const m = at(18, 0); return t < m ? ((t - A) / (m - A)) * 30 : 30 + ((t - m) / (B - m)) * 70; };
let sel: Bit | Hole = know === 'mid' ? BITS[5] : BITS[0];
const isBit = (x: Bit | Hole): x is Bit => 'lane' in x;

// ---- the page ----

const U = (n: number) => `calc(var(--u) * ${n})`;
addCss(`
#board .cols.day { grid-template-columns: minmax(0, 1fr) ${U(112)}; }
#board .day .ask { cursor: default; } #board .day .ask:hover { background: #4a4470; }
#board .strip8 { margin: ${U(8)} ${U(4)} 0; }
#board .strip8 .sum { position: relative; height: ${U(16)}; background: #17142a; box-shadow: 0 0 0 var(--u) #15121f; }
#board .strip8 .hours { position: relative; height: ${U(10)}; color: #837f9c; font-size: ${U(3.2)}; line-height: ${U(10)}; }
#board .strip8 .hours span { position: absolute; transform: translateX(-50%); }
#board .strip8 .hole, #board .strip8 .bit { position: absolute; top: 0; height: 100%; cursor: pointer; }
#board .strip8 .bit { min-width: ${U(2)}; background: var(--c); }
#board .rw .s i { display: inline-block; width: ${U(4)}; height: ${U(4)}; margin-right: ${U(3)}; background: var(--c); }
#board .hole { background: repeating-linear-gradient(135deg, #28233f 0 ${U(2)}, #1b172b ${U(2)} ${U(4)}); }
#board .strip8 .bit:hover, #board .strip8 .hole:hover { filter: brightness(1.25); }
#board .strip8 .on { box-shadow: 0 0 0 var(--u) #fff3d6; z-index: 1; }
#board .rows8 { margin-top: ${U(7)}; }
#board .rw { display: grid; grid-template-columns: ${U(42)} minmax(0, 1fr) minmax(0, .85fr); gap: ${U(4)}; padding: ${U(1.5)} ${U(4)}; border-top: var(--u) solid #2b2743; line-height: ${U(8)}; cursor: pointer; }
#board .rw:hover { background: #28233f; }
#board .rw.on { background: #4a4470; box-shadow: inset ${U(1)} 0 0 #f7cb7c; }
#board .rw .s { color: #aaa5b4; }
#board .rw.hole { color: #aaa5b4; }
#board .rw.hole.on { background: #37324f; }
#board .who8 { display: flex; gap: ${U(5)}; }
#board .say8 { display: flex; gap: ${U(4)}; margin-top: ${U(3)}; }
#board .say8 > :last-child { min-width: 0; text-wrap: pretty; line-height: ${U(7.5)}; }
`);
const line = (h: HTMLElement, cls: string, html: string) => { h.append(el('div', cls, html)); };
const face = (p: Person) => { const c = faceToScreen(onWall(faceCanvas(faceAt(p, 12 * 3600, true), undefined, true)), 28); c.style.display = 'block'; return c; };
const photo = (n: HTMLElement) => { const f = el('div', 'photo'); f.append(n); return f; };

function page(ui: CaseUI, cols: HTMLElement) {
  const P = ui.h.city.people, Z = P[68], mid = el('div'), side = el('div', 'file'), last = BITS[BITS.length - 1];
  const again = () => ui.renderBoard();
  mid.append(el('div', 'ask', `<div class="ti">Последний день: позавчера</div>${know === 'mid' ? `след теряется в ${hh(last.a)}, на Портовой` : 'известен только один разговор, в 19:10'}`));
  const pick = (d: HTMLElement, x: Bit | Hole) => { if (sel === x || (!isBit(sel) && !isBit(x) && sel.a === x.a)) d.classList.add('on'); d.addEventListener('click', () => { sel = x; again(); }); return d; };
  const H = holes();
  if (take === 'strip') {
    const g = el('div', 'strip8'), put = (d: HTMLElement, a: number, b?: number) => { d.style.left = `${X(a)}%`; if (b) d.style.width = `${X(b) - X(a)}%`; return d; };
    const sum = el('div', 'sum'), hours = el('div', 'hours');
    for (const h of H) sum.append(pick(put(el('div', 'hole'), h.a, h.b), h));
    for (const x of BITS) { const d = pick(put(el('div', 'bit'), x.a, x.b), x); d.style.setProperty('--c', COLOUR[x.lane]); sum.append(d); }
    for (const t of [6, 9, 12, 15, 18, 19, 20, 21, 22, 23, 24, 25, 26]) hours.append(put(el('span', '', hh(t * 60)), t * 60));
    g.append(sum, hours);
    mid.append(g);
  }
  const rows = el('div', 'rows8');
  const list: (Bit | Hole)[] = take === 'strip' ? BITS : [...BITS, ...H].sort((x, y) => x.a - y.a);
  for (const x of list) {
    const when = `<span class="t">${hh(x.a)}${x.b ? ` – ${hh(x.b)}` : ''}</span>`;
    rows.append(pick(isBit(x) ? el('div', 'rw', `${when}<span>${esc(x.what)}</span><span class="s">${take === 'strip' ? `<i style="--c:${COLOUR[x.lane]}"></i>` : ''}${esc(x.src)}</span>`) : el('div', 'rw hole', `<span>${hh(x.a)} – ${hh(x.b)}</span><span>ничего не известно</span><span>${long(x.b - x.a)}</span>`), x));
  }
  mid.append(rows);

  const who = el('div', 'who8');
  who.append(photo(face(Z)), el('div', '', `<div class="nm">${esc(Z.name)}, ${Z.age}</div><div class="dim">${esc(Z.job!.title)}</div><div class="dim">не отвечает двое суток</div>`));
  side.append(who);
  if (isBit(sel)) {
    line(side, '', '');
    side.append(el('h3', '', `${hh(sel.a)}${sel.b ? ` – ${hh(sel.b)}` : ''}, ${esc(sel.what)}`));
    const s = el('div', 'say8');
    if (sel.face !== undefined) s.append(photo(face(P[sel.face])));
    s.append(el('div', '', `<div class="dim">${esc(sel.src)}</div>${esc(sel.text)}`));
    side.append(s);
  } else {
    side.append(el('h3', '', `${hh(sel.a)} – ${hh(sel.b)}`), el('div', '', `Про эти ${long(sel.b - sel.a)} никто не рассказал.`));
  }
  side.append(el('h3', '', 'Кого ещё не спросили'));
  for (const x of LEFT) line(side, 'dim', esc(x));
  cols.append(mid, side);
}

// ---- in the game's board ----

let frames = 0, ready = false;
const was = Ending.prototype.tick;
Ending.prototype.tick = function () {
  was.call(this);
  const { ui, dlg } = this as unknown as { ui: CaseUI; dlg: { open: boolean; close(): void } };
  // The dispatcher's call is not what is looked at here.
  if (dlg.open && !ready) dlg.close();
  if (++frames !== 5) return;
  const own = ui.renderBoard.bind(ui);
  let on = true;
  ui.renderBoard = () => {
    if (on) ui.tab = 'notes';
    own();
    const root = document.getElementById('board')!, tabs = root.querySelector('.bh');
    if (!ui.boardOpen || !tabs) return;
    const t = el('div', `tab${on ? ' on' : ''}`, 'Последний день');
    t.addEventListener('click', () => { on = true; ui.renderBoard(); });
    for (const x of tabs.querySelectorAll('.tab')) if (x.firstChild?.textContent === 'Подозреваемые') x.firstChild.textContent = 'Люди';
    tabs.insertBefore(t, tabs.children[1]);
    for (const x of tabs.querySelectorAll('.tab')) if (x !== t) { if (on) x.classList.remove('on'); x.addEventListener('click', () => { on = false; }, true); }
    if (!on) return;
    const cols = root.querySelector<HTMLElement>('.cols')!;
    cols.className = 'cols day'; cols.innerHTML = '';
    page(ui, cols);
    const tip = root.querySelector('.ft .tip');
    if (tip?.lastChild) tip.lastChild.textContent = 'Щёлкни по отрезку, чтобы узнать, откуда он известен';
  };
  setTimeout(() => { ready = true; if (dlg.open) dlg.close(); ui.toggleBoard(true); }, 1500);
};
await import('../../src/city/main');
