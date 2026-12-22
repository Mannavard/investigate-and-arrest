/**
 * The dialogue box and the case plate, in game skins over one still of the city, with the present
 * one beside them. The same words and the same states run through each. Nothing here is wired to the game.
 */
import '@fontsource/ibm-plex-mono/400.css';
import { capCanvas } from '../../src/city/keyhints';
import { faceCanvas, makeGenome, type Genome } from '../../src/render/faceGen';
import { caseSkin, layer, P, pin, radioSet, talkSkin, thread, type Way } from './noir';

type Px = (x: number, y: number, w: number, h: number, c: string) => void;
type V = '0' | Way | 'C' | 'E' | 'F' | 'G' | 'H';
type S = 'radio' | 'face' | 'choice' | 'eye';

const VARS: Record<V, [string, string]> = {
  0: ['Сейчас', 'Как в игре сегодня, для сравнения.'],
  C: ['Рация: первая', 'Прошлый вариант «Рация и пузырь», от него и пляшем.'],
  1: ['1 · Помехи', 'Пузырь рвётся, как плохой сигнал. Дело — адрес и горячая термокружка.'],
  2: ['2 · Окно', 'Запотевшее стекло кофейни: огни улицы, капли, иногда проезжает машина. Дело — такое же окно.'],
  3: ['3 · Лампа', 'Одна лампа над столом, чуть качается; дальше темно. Дело — под такой же лампой.'],
  4: ['4 · Красная нить', 'Нить тянется от слов к тому, кто говорит, и дрожит. Дело — узлы на нити, последний ещё не завязан.'],
  E: ['E · Перехват', 'Диктофон: вместо портрета живая волна голоса, у каждого свой цвет. Дело — рамка нагрудной камеры.'],
  F: ['F · Смартфон', 'Разговор идёт чатом справа, прошлые реплики видны. Дело — пуш-уведомление.'],
  G: ['G · Мигалка', 'Плоская плашка с цветным ярлыком имени, лично — прямо у человека. Дело — табло на полицейской балке.'],
  H: ['H · Титры', 'Без окна: крупная реплика как в кино, говорящий отмечен в мире. Дело — титр места.'],
};
/** On the bar; the round before stays reachable with ?all. */
const SHOWN: V[] = ['0', 'C', '1', '2', '3', '4', ...(location.search.includes('all') ? ['E', 'F', 'G', 'H'] as V[] : [])];
const STATES: Record<S, string> = { radio: 'По рации', face: 'Лично', choice: 'Выбор', eye: 'Осмотр' };

interface Who { name: string; sub: string; g: Genome; ink: string; tab: string }
const harris: Who = { name: 'Полковник Харрис', sub: 'по рации', ink: '#ffc25c', tab: '#9c3340', g: { ...makeGenome('harris7', { sex: 'm', age: 2 }), clothes: 'tie', cloth: 2 } };
const cop: Who = { name: 'Патрульный', sub: 'первым на месте', ink: '#7fb4ff', tab: '#2f5aa0', g: { ...makeGenome('cop7', { sex: 'm', age: 1 }), uniform: 'police', cap: true } };
const LINES: Record<S, { who: Who | null; text: string }> = {
  radio: { who: harris, text: 'Харрис. Убийство: Тополиная, 5, кв. 11, вызов в 22:45. Патрульный на месте, тело не трогали. Квартира на 6 этаже, поднимайся. Всё по делу — на доске, клавиша\u00a0B.' },
  face: { who: cop, text: 'Дверь была открыта, когда я приехал. Соседка снизу слышала крик, она у себя и не спит.' },
  choice: { who: cop, text: 'Спрашивайте, детектив.' },
  eye: { who: null, text: 'В раковине две чашки. Одна вымыта, на второй след помады.' },
};
const ASK: [string, string, boolean][] = [['1', 'Кто вызвал полицию?', true], ['2', 'Кто заходил в квартиру?', false], ['3', 'Что слышали соседи?', false], ['Esc', 'Уйти', false]];

const ui = document.getElementById('ui')!;
const stage = document.getElementById('stage')!;
const h0 = location.hash.slice(1).split('-');
let v: V = h0[0] in VARS ? h0[0] as V : '1';
let s: S = h0[1] in STATES ? h0[1] as S : 'radio';
let small = h0[2] === 'small', route = false, shown = 0, timer = 0, wave = 0, own = -1;

const el = (cls: string, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };

/** A pixel picture w×h art px, drawn by `f`, shown u times larger. */
function pic(w: number, h: number, u: number, f: (p: Px, g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.style.width = `${w * u}px`; c.style.height = `${h * u}px`;
  const g = c.getContext('2d')!;
  f((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g);
  return c;
}
/** Paints a laid-out element's background in 4 px art pixels. */
const U = 4;
function skin(n: HTMLElement | null, f: (p: Px, w: number, h: number) => void) {
  if (!n || !n.offsetWidth) return;
  const w = Math.round(n.offsetWidth / U), h = Math.ceil(n.offsetHeight / U);
  n.style.height = `${h * U}px`;
  n.classList.add('sk');
  n.style.backgroundImage = `url(${pic(w, h, 1, (p) => f(p, w, h)).toDataURL()})`;
  n.style.backgroundSize = `${w * U}px ${h * U}px`;
}
/** Always the same scatter, so a redraw does not shimmer. */
const noise = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
/** A filled box with its corners stepped by r. */
const blob = (p: Px, x: number, y: number, w: number, h: number, r: number, c: string) => {
  for (let i = 0; i < r; i++) { const k = Math.ceil((r - i) * (r - i) / r); p(x + k, y + i, w - 2 * k, 1, c); p(x + k, y + h - 1 - i, w - 2 * k, 1, c); }
  p(x, y + r, w, h - 2 * r, c);
};

// ---- what the skins are made of ---------------------------------------------------------------------

const bubble = (tail: 'left' | 'down' | 'dots', at = 0) => (p: Px, w: number, h: number) => {
  const dark = tail === 'dots', ink = '#0c0a18', fill = dark ? '#1c2850' : '#f3eee0', lo = dark ? '#131c3c' : '#cbc3b4';
  const x = tail === 'left' ? 6 : 0, H = tail === 'left' ? h : h - 6;
  blob(p, x, 0, w - x, H, 4, ink); blob(p, x + 1, 1, w - x - 2, H - 2, 3, lo); blob(p, x + 1, 1, w - x - 2, H - 4, 3, fill);
  if (tail === 'left') for (let i = 0; i < 6; i++) { p(6 - i, 22 + i, i + 2, 1, fill); p(5 - i, 22 + i, 1, 1, ink); if (i === 5) p(0, 28, 7, 1, ink); }
  if (tail === 'down') for (let i = 0; i < 6; i++) { p(at, H - 2 + i, 7 - i, 1, i < 2 ? fill : lo); p(at - 1, H - 1 + i, 1, 1, ink); p(at + 7 - i, H - 1 + i, 1, 1, ink); }
  if (dark) { blob(p, at, H, 5, 3, 1, ink); p(at + 1, H + 1, 3, 1, fill); p(at + 4, H + 4, 2, 2, fill); }
};
const terminal = (p: Px, w: number, h: number) => {
  p(0, 0, w, h - 2, '#0b0c14'); p(1, 0, w - 2, h - 3, '#343a48'); p(2, 0, w - 4, h - 5, '#262b38'); p(1, h - 4, w - 2, 1, '#1a1e28');
  for (const x of [0, w - 6]) { blob(p, x, h - 9, 6, 9, 2, '#e0862c'); p(x + 1, h - 2, 4, 1, '#8a4c14'); }
  p(5, 4, w - 10, h - 12, '#05100f'); p(6, 5, w - 12, h - 14, '#0f302d');
  for (let y = 6; y < h - 10; y += 2) p(6, y, w - 12, 1, '#0d2b28');
  p(w >> 1, 1, 2, 2, '#66e08a');
};
const reply = (p: Px, w: number, h: number) => { blob(p, 0, 0, w, h, 4, '#0c0a18'); blob(p, 1, 1, w - 2, h - 2, 3, '#4f7f8c'); blob(p, 2, 2, w - 4, h - 4, 3, '#1b2b40'); };

/** The hand-held radio, its screen showing who is on the air. */
function radio(face: HTMLCanvasElement) {
  return pic(78, 122, U, (p, g) => {
    p(9, 0, 8, 26, '#0b0c14'); p(10, 1, 6, 25, '#2b303c'); p(11, 1, 1, 25, '#4a5162');
    for (let x = 44; x < 60; x++) p(x, 17, 1, 9, x % 2 ? '#3c4252' : '#1a1e28');
    p(43, 16, 18, 1, '#0b0c14'); p(66, 21, 5, 4, '#0b0c14'); p(67, 22, 3, 3, '#ff4a3c');
    blob(p, 0, 25, 78, 110, 5, '#0b0c14'); blob(p, 1, 26, 76, 110, 4, '#303644'); p(5, 26, 68, 1, '#596176'); p(1, 31, 1, 91, '#4a5162'); p(76, 31, 1, 91, '#1a1e28');
    p(5, 31, 68, 68, '#0b0c14'); p(7, 33, 64, 64, '#17454a');
    g.drawImage(face, 7, 33);
    g.fillStyle = 'rgba(40,220,190,0.13)'; g.fillRect(7, 33, 64, 64);
    for (let y = 34; y < 97; y += 3) p(7, y, 64, 1, 'rgba(0,20,24,0.16)');
    for (let y = 103; y < 122; y += 4) p(12, y, 54, 2, '#12151e');
  });
}

/** The voice recorder: a graphite body with a screwed bezel. */
const recorder = (p: Px, w: number, h: number) => {
  blob(p, 0, 0, w, h, 3, '#07080e'); blob(p, 1, 1, w - 2, h - 2, 2, '#2b2f3d'); p(3, 1, w - 6, 1, '#4d5468'); p(3, h - 2, w - 6, 1, '#191c26');
  p(4, 4, w - 8, h - 8, '#07080e'); p(5, 5, w - 10, h - 10, '#10131f');
  for (const x of [2, w - 3]) for (const y of [2, h - 3]) p(x, y, 1, 1, '#79809a');
};
/** The body camera's four corners. */
const corners = (p: Px, w: number, h: number) => {
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]]) {
    for (let i = 0; i < 7; i++) { p(x + i * sx, y, 1, 1, '#dfe6ff'); p(x, y + i * sy, 1, 1, '#dfe6ff'); }
  }
};
const phone = (p: Px, w: number, h: number) => {
  blob(p, 0, 0, w, h + 8, 6, '#05060b'); blob(p, 1, 1, w - 2, h + 6, 5, '#3a4052'); blob(p, 2, 2, w - 4, h + 4, 5, '#0a0b12'); blob(p, 3, 3, w - 6, h + 2, 4, '#141a30');
  p((w >> 1) - 8, 4, 16, 3, '#05060b'); p((w >> 1) + 5, 5, 1, 1, '#2f5aa0');
};
const flat = (fill: string, ink = '#0b0a16') => (p: Px, w: number, h: number) => { blob(p, 0, 0, w, h, 2, ink); blob(p, 1, 1, w - 2, h - 2, 1, fill); };
/** A patrol car's light bar: red and blue lamps, the message board between them. */
const lightbar = (p: Px, w: number, h: number) => {
  p(8, h - 5, 10, 5, '#0a0b12'); p(w - 18, h - 5, 10, 5, '#0a0b12');
  blob(p, 0, 0, w, h - 3, 3, '#07080e'); blob(p, 1, 1, w - 2, h - 5, 2, '#262a38'); p(3, 1, w - 6, 1, '#4d5468');
  for (const [x, c, hi] of [[3, '#7a1420', '#b8303c'], [w - 25, '#16337e', '#3560c0']] as [number, string, string][]) {
    p(x, 4, 22, h - 11, c); p(x, 4, 22, 2, hi); for (let i = 2; i < 22; i += 5) p(x + i, 6, 1, h - 14, hi);
  }
  p(27, 3, w - 54, h - 9, '#05060b');
  for (let y = 4; y < h - 7; y += 2) for (let x = 28; x < w - 28; x += 2) p(x, y, 1, 1, '#1c1509');
};
const badge = () => pic(16, 16, U, (p) => { blob(p, 0, 0, 16, 16, 3, '#2f5aa0'); p(7, 3, 2, 10, '#ffd98a'); p(3, 6, 10, 2, '#ffd98a'); p(5, 5, 6, 5, '#ffd98a'); p(5, 11, 2, 2, '#ffd98a'); p(9, 11, 2, 2, '#ffd98a'); p(7, 7, 2, 2, '#2f5aa0'); });

// ---- one screen ---------------------------------------------------------------------------------------

function draw(fresh = true) {
  history.replaceState(null, '', `#${v}-${s}${small ? '-small' : ''}`);
  clearInterval(timer);
  clearInterval(wave);
  const { who, text } = LINES[s];
  const line = v !== '0' || !who ? text : `— ${text}`;
  shown = s === 'choice' || !fresh ? line.length : 0;
  ui.innerHTML = '';
  const way = '1234'.includes(v) ? v as Way : null;
  ui.className = `v${v}${way ? ' vn' : ''}`;
  // The grade's strength: the player's hand on the slider wins; else on in the warm ways, off in the old.
  const grade = own >= 0 ? own : way ? 85 : 0;
  stage.style.setProperty('--grade', `${grade / 100}`);
  (document.getElementById('pal') as HTMLInputElement).value = `${grade}`;
  document.getElementById('palv')!.textContent = `${grade}%`;

  // The case.
  const c = el(`c${small ? ' small' : ''}${fresh ? ' in' : ''}`);
  const rt = `<span class="rt${route ? ' on' : ''}">${route ? 'Маршрут ✓' : 'Маршрут'}</span>`;
  const q = 'Что случилось?';
  if (v === '0') c.innerHTML = `<span class="r">УБИЙСТВО</span><span class="a">Тополиная, 5, кв. 11</span><span class="m">6 этаж</span><span class="m">вызов 22:45</span>${small ? '' : rt}<span class="q"><span class="a">?</span> ${q}</span>`;
  if (v === 'C') c.innerHTML = `<div class="row"><span class="r">● Убийство</span><span class="m">22:45</span></div><div class="addr">Тополиная, 5</div><div class="m m2">кв. 11 · 6 этаж</div><div class="q">&gt; ${q}</div><div class="row soft">${rt}<span class="q2 go">Доска</span></div>`;
  if (v === 'E') c.innerHTML = `<div class="row"><span class="r"><i class="dot"></i>Убийство</span><span class="m">вызов 22:45</span></div><div class="addr">Тополиная, 5</div><div class="m m2">кв. 11 · 6 этаж</div><div class="row lo"><span class="q">${q}<i class="kb"></i></span>${rt}</div>`;
  if (v === 'F') c.innerHTML = `<i class="ic"></i><div class="in"><div class="row"><span class="r">Убийство</span><span class="m">22:45</span></div><div class="addr">Тополиная, 5, кв. 11</div><div class="q">${q}</div></div><div class="row soft">${rt}<span class="go">Доска</span></div>`;
  if (v === 'G') c.innerHTML = `<div class="lb"><i class="lamp l"></i><i class="lamp b"></i><div class="led">Тополиная, 5 · кв. 11</div><div class="led two">Убийство · 6 этаж · 22:45</div></div><div class="under"><span class="q">${q}<i class="kb"></i></span>${rt}</div>`;
  if (v === 'H') c.innerHTML = `<div class="r">Убийство</div><div class="addr">Тополиная, 5</div><div class="m">кв. 11, 6 этаж. Вызов в 22:45</div><div class="lo"><span class="q">${q}<i class="kb"></i></span>${rt}</div>`;
  if (way) c.innerHTML = `<div class="r">Убийство<span class="m"> · 22:45</span></div><div class="addr">Тополиная, 5</div><div class="m m2">кв. 11, 6 этаж</div><div class="lo"><span class="q">${q}<i class="kb"></i></span>${rt}</div>`;
  ui.append(c);
  c.querySelector('.ic')?.append(badge());
  c.querySelector('.kb')?.append(capCanvas('B', 1, false, 2));
  c.querySelector('.rt')?.addEventListener('click', (e) => { e.stopPropagation(); route = !route; draw(false); });

  // The talk.
  const kind = s === 'eye' ? 'eye' : s === 'radio' ? 'radio' : 'face';
  const d = el(`d ${kind}${who ? '' : ' nop'}${fresh ? ' in' : ''}`);
  const name = who ? `<span class="nm">${who.name}</span><span class="sub"> · ${who.sub}</span>` : '';
  const body = el('col');
  const por = el('por');
  const face = who && faceCanvas(who.g, v === '0' ? '#2a2440' : v === 'F' || v === 'G' ? '#27304f' : undefined, true);
  if (who && face) {
    if (v === '0') por.append(face);
    if (v === 'C' && s === 'radio') { const r = el('dev'); r.append(radio(face)); ui.append(r); }
    if (v === 'G' && s === 'radio') { face.style.width = face.style.height = '128px'; por.append(face); }
    if (por.childNodes.length) d.append(por);
    if (v === '0' || v === 'C') body.append(el('', name));
    if (v === 'G') { const n = el('tab', who.name); n.style.background = who.tab; d.append(n); }
    if (v === 'H') { const n = el('nm', who.name); n.style.color = who.ink; body.append(n); }
    if (v === 'H' && s !== 'radio') { const m = el('mark', '▼'); m.style.color = who.ink; ui.append(m); }
  }
  let set: ReturnType<typeof radioSet> | null = null;
  if (way && who && face) {
    body.append(el('', name));
    if (s === 'radio') { set = radioSet(face); const n = el('dev'); n.append(set.c); ui.append(n); }
  }
  // E: whose voice, and its wave.
  const scope = pic(1, 1, U, () => {});
  if (v === 'E') {
    const hd = el('hd', `<span><i class="dot"></i>${who ? who.name : 'Заметка себе'}</span><span class="m">${who ? who.sub : 'диктофон'}</span>`);
    hd.style.color = who?.ink ?? '#8fe0c8';
    body.append(hd);
    if (who) body.append(scope);
  }
  // F: the thread so far, above what is being said.
  if (v === 'F') {
    const hd = el('hd');
    if (face) { face.style.width = face.style.height = '64px'; hd.append(face); }
    hd.append(el('', who ? `<div class="nm">${who.name}</div><div class="m">${who.sub}</div>` : '<div class="nm">Заметки</div><div class="m">осмотр квартиры</div>'));
    d.append(hd);
    const old: [string, string][] = s === 'radio' ? [['me', 'Слушаю.']] : who ? [['him', 'Патрульный, первым на месте.'], ['me', 'Что здесь было?']] : [['him', 'Дверь не взломана.']];
    for (const [k, x] of old) body.append(el(`msg ${k}`, x));
  }
  const txt = el(v === 'F' ? 'txt msg him' : 'txt');
  body.append(txt);
  d.append(body);
  if (s === 'choice') {
    const list = el(v === 'C' ? 'rep' : 'chs');
    for (const [k, t, done] of ASK) {
      const r = el(`ci${done ? ' done' : ''}`, `<span class="k">${k}</span><span>${t}</span>`);
      r.addEventListener('click', (e) => { e.stopPropagation(); answer(k); });
      list.append(r);
    }
    if (v === 'C') ui.append(list); else if (v === 'F' || v === 'G') d.append(list); else body.append(list);
  }
  const nx = el('nx');
  if (v === '0') nx.textContent = '▼'; else nx.append(capCanvas('E', 1, false, 2));
  if (s !== 'choice') d.append(nx);
  ui.append(d);

  // In the noir ways what matters to the case is lit: the address, the times, who and what.
  const parts = way ? line.split(/(Тополиная, 5, кв\. 11|22:45|6 этаже|открыта|Соседка снизу|крик|след помады)/) : [line];
  const paint = () => {
    let at = 0;
    txt.innerHTML = parts.map((x, i) => {
      const n = Math.max(0, Math.min(x.length, shown - at));
      at += x.length;
      return `<span class="${i % 2 ? 'fact' : ''}">${x.slice(0, n)}<span class="hid">${x.slice(n)}</span></span>`;
    }).join('');
    nx.classList.toggle('wait', shown < line.length);
  };
  paint();
  const $ = (x: string) => ui.querySelector<HTMLElement>(x);
  if (v === 'C') { skin(d, kind === 'radio' ? bubble('left') : kind === 'face' ? bubble('down', 86) : bubble('dots', 70)); skin(c, terminal); skin($('.rep'), reply); }
  if (way) {
    const all = [layer(d, 16, talkSkin(way, kind)), layer(c, way === '1' ? 30 : 42, caseSkin(way))];
    if (way === '4') {
      const net = el('net');
      ui.append(net);
      const x = d.offsetLeft / U + (kind === 'radio' ? 34 : kind === 'face' ? 70 : 0), y = (kind === 'face' ? d.offsetTop + d.offsetHeight : d.offsetTop) / U - (kind === 'face' ? 6 : 2);
      const to: [number, number] = kind === 'radio' ? [81, 170] : kind === 'face' ? [273, 143] : [90, 136];
      all.push(layer(net, 0, (p, _w, _h, k, loud) => { thread(p, x + 3, y + 3, to[0], to[1], k, loud); pin(p, x + 3, y + 3); }));
    }
    let k = 0;
    const beat = () => { const loud = shown < line.length; k++; for (const f of all) f(k, loud); set?.paint(k, loud); };
    beat();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) wave = window.setInterval(beat, 110);
    d.style.setProperty('--red', P.alarm);
  }
  if (v === 'E') {
    skin(c, corners);
    const w = Math.floor(body.clientWidth / U), g = scope.getContext('2d')!;
    scope.width = w; scope.height = 14;
    scope.style.width = `${w * U}px`; scope.style.height = `${14 * U}px`;
    skin(d, recorder);
    let k = 0;
    const beat = () => {
      const loud = shown < line.length ? 1 : 0.12;
      k++;
      g.clearRect(0, 0, w, 14);
      for (let x = 0; x < w; x += 2) {
        const hum = 0.35 + 0.65 * Math.abs(Math.sin((x + k * 3) * 0.045));
        const a = Math.max(1, Math.round(7 * loud * hum * noise(x + k * 2, 5)));
        g.fillStyle = who?.ink ?? '#8fe0c8';
        g.fillRect(x, 7 - a, 1, a * 2);
      }
    };
    beat();
    wave = window.setInterval(beat, 90);
  }
  if (v === 'F') { skin(d, phone); skin(c, flat('#1d2542', '#05060b')); ui.querySelectorAll<HTMLElement>('.msg').forEach((m) => skin(m, flat(m.classList.contains('me') ? '#2f5aa0' : '#2a3354', '#141a30'))); }
  if (v === 'G') { skin(d, flat('#1c1b33')); skin($('.lb'), lightbar); skin($('.under'), flat('#1c1b33')); }

  if (shown < line.length) timer = window.setInterval(() => { shown = Math.min(line.length, shown + 1); paint(); if (shown >= line.length) clearInterval(timer); }, 1000 / 70);
  finish = () => { if (shown >= line.length) return false; clearInterval(timer); shown = line.length; paint(); return true; };
  bar();
}
let finish = () => false;
/** On: finish the line, else the next of the four situations. */
function next() { if (s === 'choice' || finish()) return; const k = Object.keys(STATES) as S[]; s = k[(k.indexOf(s) + 1) % k.length]; draw(); }
function answer(k: string) { s = k === 'Esc' ? 'eye' : 'face'; draw(); }

function bar() {
  const fill = (id: string, all: [string, string][], now: string, pick: (k: string) => void) => {
    const box = document.getElementById(id)!;
    box.innerHTML = '';
    for (const [k, t] of all) { const b = document.createElement('button'); b.textContent = t; b.className = k === now ? 'on' : ''; b.onclick = () => { pick(k); draw(); }; box.append(b); }
  };
  fill('vars', SHOWN.map((k) => [k, VARS[k][0]]), v, (k) => { v = k as V; });
  fill('states', Object.entries(STATES), s, (k) => { s = k as S; });
  document.getElementById('note')!.textContent = VARS[v][1];
  document.getElementById('small')!.className = small ? 'on' : '';
}
document.getElementById('pal')!.oninput = (e) => { own = Number((e.target as HTMLInputElement).value); stage.style.setProperty('--grade', `${own / 100}`); document.getElementById('palv')!.textContent = `${own}%`; };
document.getElementById('small')!.onclick = () => { small = !small; draw(false); };
stage.addEventListener('click', next);
addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).id === 'pal') return;
  const all = SHOWN;
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { v = all[(all.indexOf(v) + (e.code === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; draw(); }
  else if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { if ((e.target as HTMLElement).tagName === 'BUTTON' && e.code !== 'KeyE') return; e.preventDefault(); next(); }
  else if (s === 'choice' && (e.code === 'Escape' || /^Digit[1-3]$/.test(e.code))) answer(e.code === 'Escape' ? 'Esc' : e.code.slice(5));
});
function fit() {
  const w = innerWidth, h = innerHeight - 60, k = Math.min(w / 1920, h / 1080);
  stage.style.transform = `translate(${(w - 1920 * k) / 2}px, ${(h - 1080 * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit);
fit();
void Promise.all([document.fonts.load("15px 'Head'", 'Дa5'), document.fonts.load("14px 'IBM Plex Mono'", 'Дa')]).then(() => draw());
