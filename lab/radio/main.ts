/**
 * Lab: the radio the detective takes out himself, over the real town. Two takes on the window, three moments of a
 * case, the dispatcher's faces to choose from. Nothing is kept, the game is not touched; the town behind stands still.
 * ?take=a|b &face=1..6 &when=0..2 &at=list|call|shut
 */
import { CAST } from '../../src/city/cast';
import { behind, onSize, P, pixels, plate, radioSet, unit, type Px } from '../../src/city/frame';
import { capCanvas, hintCap } from '../../src/city/keyhints';
import { addCss, div, esc } from '../../src/city/ui/dom';
import { bust, loadLayers } from '../../src/render/portrait/bust';
import { FACES } from '../../src/render/portrait/faces';
import { DISPATCHER, dispatcherFace } from '../cast/dispatcher';

const url = new URL(location.href), q = url.searchParams;
const state = { take: q.get('take') === 'b' ? 'b' : 'a', face: Math.max(0, Math.min(5, Number(q.get('face') ?? 1) - 1)), when: Math.max(0, Math.min(2, Number(q.get('when') ?? 0))) };
if (!q.has('seed')) q.set('seed', '11');
q.set('case', '1');
q.set('intro', '0');
history.replaceState(null, '', url);

const U = (n: number) => `calc(var(--u) * ${n})`;
addCss(`
#rad { position: fixed; z-index: 40; inset: 0; pointer-events: none; font: ${U(3.875)}/${U(11)} 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#rad canvas { image-rendering: pixelated; display: block; }
#rad .box { pointer-events: auto; position: absolute; isolation: isolate; box-sizing: border-box; display: flex; flex-direction: column; }
#rad .in { flex: 1; min-height: 0; }
#rad .nm { color: #f7cb7c; } #rad .sub { color: #aaa5b4; font-size: ${U(3)}; }
#rad .txt { text-wrap: pretty; }
#rad .rows { margin-top: ${U(3)}; }
#rad .txt + .rows { padding-top: ${U(3)}; border-top: var(--u) solid #37324f; }
#rad .row { display: flex; gap: ${U(6)}; height: ${U(12)}; line-height: ${U(12)}; padding: 0 ${U(4)}; white-space: nowrap; color: #d9d0c4; cursor: pointer; }
#rad .row > :first-child { flex: 1; } #rad .row .r { color: #aaa5b4; }
#rad .row.on { background: #4a4470; box-shadow: inset var(--u) 0 0 #f7cb7c; color: #fff3d6; } #rad .row.on .r { color: #d9d0c4; }
#rad .ft { display: flex; justify-content: flex-end; align-items: center; gap: ${U(9)}; height: var(--keys); padding: 0 ${U(11)}; background: #17142a; color: #aaa5b4; font-size: ${U(3.4)}; }
#rad .ft div { display: flex; align-items: center; gap: ${U(3)}; cursor: pointer; }
/* A: the set as it is in the game, the window beside it. */
#rad.a { --rw: min(${U(250)}, calc(100vw - var(--u) * 98)); --rx: calc((100vw - var(--rw) - var(--u) * 86) / 2); }
#rad.a .set { position: absolute; left: var(--rx); bottom: 0; width: ${U(78)}; }
#rad.a .box { left: calc(var(--rx) + var(--u) * 86); width: var(--rw); bottom: ${U(7)}; height: calc(${U(88)} + var(--keys)); }
#rad.a .in { padding: ${U(6)} ${U(8)} 0 ${U(11)}; }
#rad.a .ft { margin: 0 var(--u) var(--u); }
/* B: one set, all of it on its screen. */
#rad.b .box { left: 0; right: 0; margin: 0 auto; bottom: 0; width: ${U(300)}; height: calc(${U(92)} + var(--keys)); }
#rad.b .in { position: relative; margin: ${U(8)} ${U(10)} 0; padding: ${U(2)} ${U(4)} 0 ${U(76)}; color: #f7cb7c; }
#rad.b .por { position: absolute; left: ${U(4)}; top: ${U(8)}; width: ${U(64)}; }
#rad.b .nm { color: #f4e6c8; } #rad.b .sub, #rad.b .row .r { color: #bf6f48; }
#rad.b .row { color: #e0a050; } #rad.b .row.on { background: #e0a050; box-shadow: none; color: #201c33; } #rad.b .row.on .r { color: #55303a; }
#rad.b .txt + .rows { border-color: #55303a; }
#rad.b .ft { background: none; color: #d9d0c4; }
/* Put away: the key that takes it out, as the tutorial shows any other. */
#rad .hint { position: absolute; left: 18px; top: 50%; display: flex; align-items: center; gap: 14px; }
#rad .hint span { color: #fff1cf; font: 600 18px/1.2 'IBM Plex Mono', monospace; letter-spacing: 1px; background: rgba(10,9,22,.78); padding: 5px 12px 5px 10px; border-left: 3px solid #ffc848; }
`);

interface Row { text: string; right?: string; who?: Who; run: () => void }
type Who = 'gus' | 'disp';
interface View { who: Who; text?: string; title?: string; rows?: Row[]; back?: string; esc: () => void; next?: () => void }

const root = div('');
root.id = 'rad';
document.body.append(root);
let view: View | null = null, at = 0, gusStep = 0;

const SCENE = 'Липовая, 14';
const CALL = [
  `Диспетчер. Убийство: ${SCENE}, звонок в 21:52. На месте патрульный, доктор Крейн выехала.`,
  'Мэллори ждёт вас у входа. Уже два раза спросил, есть ли у вас часы.',
];
const GUS = [
  { t: 'Ага, звонит! А я поспорил сам с собой, что до утра продержишься. Ну, слушай: покойник в доме есть, а гостя нет. Как он туда попал, не думал?', a: 'Гас, всё равно не понимаю, о чём ты.' },
  { t: 'Да про дверь я, напарник. Одни ломают, у других ключ, третьи звонят, как приличные люди. И каждый оставляет замок по-своему.', a: 'Гас, скажи прямо, что делать.' },
  { t: `Ладно, говорю медленно, как прокурору. ${SCENE}, входная дверь. Осмотри замок. Близко, носом. С него и начнёшь.`, a: '' },
];

const say = (who: Who, lines: string[], then: () => void) => {
  const [text, ...rest] = lines;
  show({ who, text, esc: shut, next: () => (rest.length ? say(who, rest, then) : then()) });
};
function gus() {
  const s = GUS[gusStep];
  const rows: Row[] = s.a ? [{ text: s.a, run: () => { gusStep++; gus(); } }, { text: 'Понял, спасибо.', run: shut }] : [{ text: 'Понял, спасибо.', run: shut }];
  show({ who: 'gus', text: s.t, rows, esc: shut, back: 'Убрать рацию' });
}
function dispatcher(text = 'Диспетчер. Слушаю вас, детектив.') {
  show({ who: 'disp', text, esc: list, back: 'Назад', rows: [
    { text: 'Повторите вызов.', run: () => dispatcher(`${SCENE}, звонок в 21:52. Адрес с тех пор не переехал.`) },
    { text: 'Как ночь?', run: () => dispatcher('Двое пьяных, кот на дереве и ваш покойник. Хлопот пока больше всего с котом.') },
  ] });
}
/** Who can be called at each moment: what is of no use now is not there at all. */
function list() {
  const all: Row[] = [
    { text: 'Гас Мэллори', right: 'Спросить совета', who: 'gus', run: gus },
    { text: 'Диспетчер', right: 'Уточнить вызов', who: 'disp', run: () => dispatcher() },
  ];
  if (state.when === 1) all.push({ text: 'Криминалисты', right: 'Забрать улики и тело', who: 'disp', run: () => say('disp', ['Фургон выехал. Просят ничего не трогать. Они всегда это просят.'], shut) });
  if (state.when === 2) all.push(
    { text: 'Патруль', right: 'Двое в форме', who: 'disp', run: () => say('disp', ['Патруль едет к вам. Без сирены, чтобы не портить сюрприз.'], shut) },
    { text: 'SWAT', right: 'Группа захвата', who: 'disp', run: () => say('disp', ['Группа выехала. Надеюсь, вы уверены: дверь они потом не чинят.'], shut) });
  show({ who: 'gus', title: 'Кого вызвать?', rows: all, esc: shut, back: 'Убрать рацию' });
}
const shut = () => show(null);
const call = () => say('disp', CALL, shut);

await loadLayers();
const sets = new Map<string, HTMLCanvasElement>();
function setOf(who: Who) {
  const key = who === 'gus' ? 'gus' : `d${state.face}`;
  if (!sets.has(key)) sets.set(key, radioSet(who === 'gus' ? bust(CAST.gus.genome, FACES.find((f) => f.id === CAST.gus.genome.face)!) : dispatcherFace(state.face)));
  return sets.get(key)!;
}
/** Only the amber picture off the set's screen. */
function picture(who: Who) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  c.getContext('2d')!.drawImage(setOf(who), -7, -33);
  c.className = 'por';
  return c;
}
function wideSet(p: Px, w: number, h: number) {
  const strip = Math.ceil(54 / unit());
  p(20, -26, 8, 30, P.ink); p(21, -25, 6, 30, P.dusk); p(22, -25, 1, 28, P.slate); p(21, -18, 6, 1, P.ink); p(21, -10, 6, 1, P.ink);
  p(w - 54, -8, 20, 10, P.ink); for (let x = w - 53; x < w - 35; x += 2) p(x, -7, 1, 8, P.slate);
  p(w - 28, -5, 7, 6, P.ink); p(w - 27, -4, 5, 4, P.alarm); p(w - 26, -4, 2, 1, P.glow);
  p(2, -1, w - 4, h + 1, P.ink); p(0, 1, w, h, P.ink); p(3, 0, w - 6, h, P.dusk); p(1, 2, w - 2, h, P.dusk);
  p(4, 0, w - 8, 1, P.steel); p(1, 3, 1, h - 20, P.slate); p(w - 3, 3, 2, h, P.night);
  for (const [x, y, n] of [[6, 2, 6], [5, h - 14, 3]]) p(x, y, n, 1, P.steel);
  const sh = h - strip - 8;
  p(8, 6, w - 16, sh + 2, P.ink); p(10, 8, w - 20, sh - 2, P.soot);
  for (let y = 10; y < sh + 5; y += 3) p(10, y, w - 20, 1, '#2e1e2c');
  for (let y = h - strip + 5; y < h - 2; y += 4) p(12, y, 66, 2, P.ink);
}

const keyed = (k: string, text: string, run: () => void) => { const d = div(''); d.append(hintCap(k), text); d.addEventListener('click', run); return d; };
function show(v: View | null) { view = v; at = 0; draw(); }
function draw() {
  root.className = state.take;
  root.innerHTML = '';
  mock();
  if (!view) {
    const h = div('hint');
    h.append(capCanvas('R'), div('', '')); h.lastChild!.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Рация' }));
    root.append(h);
    return;
  }
  const v = view, who = v.rows?.[at]?.who ?? v.who, box = div('box'), inn = div('in');
  if (state.take === 'a') { const s = setOf(who); s.className = 'set'; root.append(s); } else inn.append(picture(who));
  inn.append(div('', v.title ? `<span class="nm">${v.title}</span>` : who === 'gus' ? `<span class="nm">${CAST.gus.name}</span>` : `<span class="nm">${DISPATCHER.name}</span> <span class="sub">· диспетчер</span>`));
  if (v.text) inn.append(div('txt', esc(v.text)));
  if (v.rows) {
    const rows = div('rows');
    v.rows.forEach((r, i) => {
      const e = div(`row${i === at ? ' on' : ''}`, `<span>${esc(r.text)}</span>${r.right ? `<span class="r">${esc(r.right)}</span>` : ''}`);
      e.addEventListener('mousemove', () => { if (at !== i) { at = i; draw(); } });
      e.addEventListener('click', () => r.run());
      rows.append(e);
    });
    inn.append(rows);
  }
  const ft = div('ft');
  if (v.rows) ft.append(keyed('E', v.title ? 'Вызвать' : 'Выбрать', () => v.rows![at].run()), keyed('ESC', v.back ?? 'Убрать рацию', v.esc));
  else ft.append(keyed('E', 'Дальше', () => v.next?.()));
  box.append(inn, ft);
  root.append(box);
  behind(box, state.take === 'a' ? 1 : 28, state.take === 'a' ? (p, w, h) => plate(p, w, h) : wideSet);
}
onSize(draw);

function mock() {
  const bar = document.getElementById('mock')!;
  bar.innerHTML = '';
  const group = (name: string, items: [string, boolean, () => void][]) => {
    const g = div('', `<span>${name}</span>`);
    for (const [text, on, run] of items) {
      const b = document.createElement('button');
      b.textContent = text;
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => { run(); b.blur(); });
      g.append(b);
    }
    bar.append(g);
  };
  group('Вид', (['a', 'b'] as const).map((t) => [t === 'a' ? 'А. Рация и окно' : 'Б. Всё на экране', state.take === t, () => { state.take = t; draw(); }]));
  group('Момент', ['Начало', 'Место осмотрено', 'Задержание'].map((t, i) => [t, state.when === i, () => { state.when = i; list(); }]));
  group('Диспетчер', DISPATCHER.takes.map((_, i) => [String(i + 1), state.face === i, () => { state.face = i; draw(); }]));
  group('', [['Входящий вызов', false, call], ['Гас с начала', false, () => { gusStep = 0; gus(); }]]);
}

// Every key is the mock-up's: the town behind is only a picture.
for (const type of ['keydown', 'keyup'] as const) addEventListener(type, (e) => {
  if (e.ctrlKey || e.metaKey || e.code.startsWith('F') || e.code === 'Tab') { e.stopImmediatePropagation(); return; }
  if ((e.target as HTMLElement).closest?.('#mock') && (e.code === 'Enter' || e.code === 'Space')) { e.stopImmediatePropagation(); return; }
  e.preventDefault();
  e.stopImmediatePropagation();
  if (type === 'keyup' || e.repeat) return;
  if (!view) { if (e.code === 'KeyR') list(); return; }
  const n = view.rows?.length ?? 0;
  if (e.code === 'Escape' || e.code === 'KeyR') { if (e.code === 'KeyR') shut(); else view.esc(); }
  else if (n && (e.code === 'ArrowDown' || e.code === 'KeyS')) { at = (at + 1) % n; draw(); }
  else if (n && (e.code === 'ArrowUp' || e.code === 'KeyW')) { at = (at + n - 1) % n; draw(); }
  else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { if (n) view.rows![at].run(); else view.next?.(); }
}, true);

if (q.get('at') === 'call') call(); else if (q.get('at') === 'shut') shut(); else list();
await import('../../src/city/main');
