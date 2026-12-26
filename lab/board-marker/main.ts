/**
 * Lab: the case's board with papers made up for it. The board is the game's own (src/city/wall.ts), so what is
 * seen here is what is in the game. Kept in localStorage; `?new` starts it anew.
 */
import '../../src/styles/fonts.css';
import { BOARD_CSS } from '../../src/city/board';
import type { CaseUI } from '../../src/city/caseui';
import { newDesk, packDesk, unpackDesk, type DeskSave, type Pt } from '../../src/city/desk';
import { onSize } from '../../src/city/frame';
import { dress, whenReady, type Paper } from '../../src/city/paper';
import { addCss, el } from '../../src/city/ui/dom';
import { keepInk, showWall, WALL_CSS, wallBusy, wallKey, type Around } from '../../src/city/wall';
import { makeGenome } from '../../src/render/faceGen';
import { bust, loadLayers } from '../../src/render/portrait/bust';
import { FACES, mismatches } from '../../src/render/portrait/faces';

addCss(BOARD_CSS + WALL_CSS);
const root = document.getElementById('board')!, KEEP = 'lab-board';
interface Kept { wall: [string, Pt][]; threads: { a: string; b: string }[]; desk: DeskSave }
if (new URLSearchParams(location.search).has('new')) { localStorage.removeItem(KEEP); history.replaceState(null, '', location.pathname); }
let kept: Kept | null = null;
try { kept = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as Kept | null; } catch { /* begins anew */ }

await loadLayers();
await document.fonts.load("16px 'Head'", 'Дело No 1 — ДНК');
await new Promise<void>((r) => whenReady(r));

// ---- the case's papers, made up for the lab ----
const face = (id: string) => {
  const card = FACES.find((f) => f.id === id)!;
  let i = 1;
  while (i < 60000 && mismatches(makeGenome(`житель-${i}`), card).length) i++;
  return bust(makeGenome(`житель-${i}`), card);
};
const photo = (id: string, name: string, who: string, victim = false) => {
  const c = el('div', `pol${victim ? ' victim' : ''}`), ph = face(id);
  ph.className = 'ph';
  c.append(ph, el('b', '', name), el('small', '', who));
  if (victim) c.append(el('span', 'stamp', 'ЖЕРТВА'));
  return c;
};
const note = (paper: Paper, head: string, tm: string, text: string) => {
  const c = el('div', 'wc', `<div class="hd">${head}<span class="tm">${tm}</span></div><div class="tx">${text}</div>`);
  c.dataset.paper = paper;
  return c;
};
const papers = new Map<string, { kind: string; make: () => HTMLElement }>([
  ['v', { kind: 'p', make: () => photo('g_oldman-0', 'Йонас Новак', 'погибший', true) }],
  ['p1', { kind: 'p', make: () => photo('b_widow-2', 'Эва Новак', 'бывшая жена') }],
  ['p2', { kind: 'p', make: () => photo('a_docker-0', 'Марк Ривера', 'сосед') }],
  ['p3', { kind: 'p', make: () => photo('d_barmaid-2', 'Лена Орт', 'барменша') }],
  ['n1', { kind: 'lab', make: () => note('card', 'Лаборатория', '23:02', 'Соскоб из-под ногтей погибшего: чужая кожа. ДНК — женщина, в базе не числится.') }],
  ['n2', { kind: 'scene', make: () => note('notebook', 'Банковская карта', '22:30', 'Банк «Северный кредит», карта **** 9520, на имя ЙОНАС НОВАК.') }],
  ['n3', { kind: 'lab', make: () => note('card', 'Лаборатория', '23:30', 'Вторая чашка: следы слюны. ДНК — женщина, в базе не числится.') }],
  ['n4', { kind: 'lab', make: () => note('card', 'Лаборатория', '23:30', 'Кухонный нож: отпечатков нет — вытерт. Волокна синие, нейлон.') }],
  ['n5', { kind: 'talk', make: () => note('notebook', 'Марк Ривера', '23:48', 'Около десяти слышал, как хлопнула дверь. Женский голос.') }],
]);

// ---- the case, as much of it as the board asks for ----
const lab = {
  boardOpen: true, notes: [], readAgain() {}, toggleBoard() {}, renderBoard: draw,
  wall: new Map<string, Pt>(kept?.wall ?? [['v', { x: 2672, y: 440 }], ['p1', { x: 3130, y: 480 }], ['n1', { x: 2180, y: 470 }], ['s1', { x: 2250, y: 860 }]]),
  threads: kept?.threads ?? [{ a: 'v', b: 'p1' }, { a: 'v', b: 's1' }],
  desk: kept ? unpackDesk(kept.desk) : newDesk(),
};
if (!kept) { lab.desk.slips.set('s1', { pad: 'yellow', text: 'Кто пил из второй чашки? Спросить Эву!' }); lab.desk.nid = 2; }
const ui = lab as unknown as CaseUI;
const around: Around = {
  papers: () => new Map([...papers].map(([k, p]) => [k, p.make])),
  settle: (n) => { if (n.dataset.paper) dress(n, n.dataset.paper as Paper); },
  sorts: [['p', 'Люди'], ['scene', 'На месте'], ['talk', 'Разговоры'], ['lab', 'Лаборатория']],
  kindOf: (_, k) => papers.get(k)!.kind,
  step() {},
};
function draw() {
  if (wallBusy(ui)) return;
  root.innerHTML = '';
  const win = el('div', 'win'), ft = el('div', 'ft');
  win.append(el('div', 'bh', '<span class="tab">Дело</span><span class="tab">Подозреваемые<span class="n">3</span></span><span class="tab">Записи<span class="n">23</span></span><span class="tab on">Доска</span><span class="clock">01:41</span>'));
  root.append(win);
  showWall(ui, root, win, ft, around);
}
draw();
onSize(draw);
addEventListener('keydown', (e) => { if (wallKey(ui, e)) e.preventDefault(); });
function keep() {
  keepInk(ui);
  try { localStorage.setItem(KEEP, JSON.stringify({ wall: [...lab.wall], threads: lab.threads, desk: packDesk(lab.desk) } satisfies Kept)); } catch { /* not kept */ }
}
addEventListener('pagehide', keep);
setInterval(keep, 20000);
