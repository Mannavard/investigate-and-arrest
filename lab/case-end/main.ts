/**
 * Lab: the end of a case, played through. The interrogation → the case laid out to the prosecutor's questions,
 * tried on the prosecutor before it is handed over → the case solved, with all it earned → the hearing → the jail.
 * ?at=ask|file|done|trial|after opens at a step. Nothing is kept, the game is not touched.
 */
import '../../src/styles/fonts.css';
import { BOARD_CSS } from '../../src/city/board';
import { behind, onSize, P, plate, unit } from '../../src/city/frame';
import { hintCap } from '../../src/city/keyhints';
import { addCss, el, esc } from '../../src/city/ui/dom';
import { faceCanvas, makeGenome } from '../../src/render/faceGen';
import { onWall } from '../../src/render/portrait/backdrop';
import { bust, loadLayers } from '../../src/render/portrait/bust';
import { FACES, mismatches } from '../../src/render/portrait/faces';
import paperUrl from '../../src/city/sfx/paper-1.mp3?url';
import doneUrl from '../../src/city/sfx/quest-done.mp3?url';
import clickUrl from '../../src/city/sfx/ui-click.mp3?url';
import thudUrl from '../../src/city/sfx/door-close.mp3?url';
import { ASKS, CONFESSION, FROM_ASKING, LAWYER, PROOFS, RECORDS, TOPICS, WAYS, type Ask, type Rec, type Topic, type Way } from './data';

const U = (n: number) => `calc(var(--u) * ${n})`;
addCss(BOARD_CSS + `
#board .cols.lab { grid-template-columns: ${U(88)} minmax(0, 1fr) ${U(136)}; }
#board .cols.lab.wide { grid-template-columns: ${U(88)} minmax(0, 1fr); }
#board .photo canvas { display: block; width: ${U(64)}; height: ${U(64)}; }
#board .photo.sm canvas { width: ${U(40)}; height: ${U(40)}; }
#board .cols .plq { margin: ${U(4)} 0 ${U(1)} ${U(1)}; }
#board .meter { margin-top: ${U(6)}; }
#board .meter .pips { display: flex; gap: ${U(2)}; margin-top: ${U(1)}; }
#board .meter i { width: ${U(8)}; height: ${U(4)}; background: #17142a; box-shadow: 0 0 0 var(--u) #15121f; }
#board .meter i.on { background: var(--c); box-shadow: inset 0 var(--u) 0 var(--l), 0 0 0 var(--u) #15121f; }
#board .meter i.hit { animation: hit .5s steps(4); }
@keyframes hit { 0%, 50% { background: #fff8e6; } 25%, 75% { background: #d9574a; } }
#board .speech { min-height: ${U(34)}; font-size: ${U(4.4)}; line-height: ${U(10)}; text-wrap: pretty; }
#board .speech .me { display: block; color: #aaa5b4; font-size: ${U(3.6)}; line-height: ${U(8)}; }
#board .opts { margin: ${U(5)} ${U(-4)} 0; padding-top: ${U(4)}; border-top: var(--u) solid #37324f; }
#board .op { display: flex; justify-content: space-between; gap: ${U(6)}; padding: ${U(1.5)} ${U(4)}; color: #d9d0c4; cursor: pointer; }
#board .op > :first-child { min-width: 0; }
#board .op .r { flex: none; color: #aaa5b4; }
#board .op .sub { display: block; color: #aaa5b4; line-height: ${U(6.5)}; padding-bottom: ${U(1)}; }
#board .op.on { background: #4a4470; box-shadow: inset var(--u) 0 0 #f7cb7c; color: #fff3d6; }
#board .op.on .sub, #board .op.on .r { color: #d9d0c4; }
#board .op.go { color: #f7cb7c; }
#board .word { padding: ${U(2.5)} 0; line-height: ${U(7.5)}; }
#board .word + .word { border-top: var(--u) solid #2b2743; }
#board .word.lie > :first-child { color: #837f9c; text-decoration: line-through; }

/* The prosecutor's three questions, the answer to each under it. */
#board .q { margin: 0 ${U(1)} ${U(5)}; padding: ${U(3)} ${U(6)} ${U(4)}; background: #28233f; box-shadow: 0 0 0 var(--u) #15121f; cursor: pointer; }
#board .q.on { background: #4a4470; box-shadow: inset 0 var(--u) 0 #837f9c, 0 0 0 var(--u) #15121f; }
#board .q .ti { color: #fff3d6; font-size: ${U(4.4)}; line-height: ${U(9.5)}; }
#board .q .an { line-height: ${U(7.5)}; color: #d9d0c4; }
#board .q .sy { margin-top: ${U(2)}; padding-top: ${U(2)}; border-top: var(--u) solid #6b6590; line-height: ${U(7.5)}; }
#board .q .sy.g2 { color: #b3cf83; } #board .q .sy.g1 { color: #f7cb7c; } #board .q .sy.g0 { color: #e8776a; }
#board .rec { margin: 0 ${U(1)} ${U(3)}; padding: ${U(2.5)} ${U(5)}; background: #28233f; color: #d9d0c4; line-height: ${U(7.5)}; cursor: pointer; }
#board .rec:hover { background: #3b3659; }
#board .rec.on { background: #4a4470; box-shadow: inset ${U(2)} 0 0 #f7cb7c; color: #fff3d6; }
#board .rec b, #board .q .an b { display: block; font-weight: 400; color: #f7cb7c; }
#board .big2 { display: flex; gap: ${U(5)}; margin-top: ${U(5)}; flex-wrap: wrap; }

/* Solved. */
#board .win.s-done .stage { flex: 1; position: relative; display: grid; grid-template-columns: ${U(100)} minmax(0, 1fr) ${U(128)}; gap: ${U(10)}; padding: ${U(12)} ${U(12)} 0; min-height: 0; overflow: auto; }
#board .stage .dim { color: #aaa5b4; }
#board .late { opacity: 0; }
#board .late.in { opacity: 1; animation: rise .25s steps(5); }
@keyframes rise { from { opacity: 0; transform: translateY(${U(6)}); } }
#board .head { font-size: ${U(9)}; line-height: ${U(18)}; color: #fff3d6; }
#board .stampit { width: max-content; margin: ${U(8)} 0 0 ${U(4)}; padding: 0 ${U(7)}; border: ${U(2)} solid #d9574a; color: #d9574a; font-size: ${U(9)}; line-height: ${U(18)}; letter-spacing: ${U(1)}; transform: rotate(-5deg); visibility: hidden; }
#board .stampit.in { visibility: visible; animation: slam .22s steps(5); }
@keyframes slam { from { transform: rotate(-5deg) scale(3.2); opacity: 0; } }
#board .shake { animation: shake .25s steps(5); }
@keyframes shake { 20% { translate: ${U(2)} ${U(1)}; } 40% { translate: ${U(-2)} ${U(-1)}; } 60% { translate: ${U(1)} ${U(-1)}; } 80% { translate: ${U(-1)} 0; } }
#board .got { display: flex; justify-content: space-between; gap: ${U(6)}; padding: ${U(2)} 0; border-bottom: var(--u) solid #37324f; }
#board .got b { font-weight: 400; color: #b3cf83; }
#board .sum { display: flex; justify-content: space-between; align-items: baseline; margin-top: ${U(3)}; color: #f7cb7c; }
#board .sum b { font-weight: 400; font-size: ${U(12)}; line-height: ${U(20)}; }
#board .buy { margin-top: ${U(4)}; padding: ${U(4)} ${U(6)}; background: #4a4470; box-shadow: inset 0 var(--u) 0 #837f9c, 0 0 0 var(--u) #15121f; line-height: ${U(7.5)}; }
#board .bar { height: ${U(4)}; margin: ${U(3)} 0; background: #17142a; box-shadow: 0 0 0 var(--u) #15121f; }
#board .bar i { display: block; height: 100%; width: 0; background: #e0a050; box-shadow: inset 0 var(--u) 0 #f7cb7c; transition: width .5s steps(8); }
#board .step { position: relative; padding: 0 0 ${U(6)} ${U(12)}; color: #837f9c; line-height: ${U(7.5)}; }
#board .step::before { content: ''; position: absolute; left: ${U(1)}; top: ${U(2)}; width: ${U(4)}; height: ${U(4)}; background: #17142a; box-shadow: 0 0 0 var(--u) #837f9c; }
#board .step:not(:last-child)::after { content: ''; position: absolute; left: ${U(2.5)}; top: ${U(8)}; bottom: 0; width: var(--u); background: #4a4768; }
#board .step.was, #board .step.now { color: #d9d0c4; }
#board .step.was::before { background: #b3cf83; } #board .step.now::before { background: #f7cb7c; }
#board .step.now > :first-child { color: #f7cb7c; }
@media (prefers-reduced-motion: reduce) { #board * { animation: none !important; transition: none !important; } }
`);

const root = el('div'); root.id = 'board'; document.body.append(root);

// ---- faces and sounds ----

await loadLayers();
await document.fonts.load("16px 'Head'", 'Дело No 1 — ДНК');
const cardFace = (id: string) => {
  const card = FACES.find((f) => f.id === id)!;
  let i = 1;
  while (i < 60000 && mismatches(makeGenome(`житель-${i}`), card).length) i++;
  return onWall(bust(makeGenome(`житель-${i}`), card));
};
const suited = (key: string, sex: 'm' | 'f', cloth: number) => faceCanvas({ ...makeGenome(key, { sex, age: 2 }), clothes: 'tie', cloth }, '#2a2440', true);
const FACE = { ingrid: cardFace('b_widow-1'), erik: cardFace('g_oldman-0'), pros: suited('pros4', 'm', 4), judge: suited('judge5', 'm', 1), harris: suited('harris1', 'm', 2) };
const copy = (c: HTMLCanvasElement) => { const d = el('canvas'); d.width = c.width; d.height = c.height; d.getContext('2d')!.drawImage(c, 0, 0); return d; };
const photo = (who: keyof typeof FACE, cls = '') => { const f = el('div', `photo ${cls}`); f.append(copy(FACE[who])); return f; };
const plq = (t: string) => el('div', 'plq', esc(t));
const sfx = (url: string, vol = 0.5, rate = 1) => { const a = new Audio(url); a.volume = vol; a.playbackRate = rate; void a.play().catch(() => {}); };

// ---- the window ----

type Step = 'ask' | 'file' | 'done' | 'trial' | 'after';
const STEPS: [Step, string][] = [['ask', 'Допрос'], ['file', 'Прокурор'], ['done', 'Дело раскрыто'], ['trial', 'Суд'], ['after', 'После суда']];
let at: Step = (new URLSearchParams(location.search).get('at') as Step) ?? 'ask';
if (!STEPS.some(([s]) => s === at)) at = 'ask';
let timers: number[] = [];
const later = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, ms)); };
const goto = (s: Step) => { timers.forEach(clearTimeout); timers = []; at = s; draw(); };

/** The rows that keys walk through. */
interface Opt { html: string; run: () => void; cls?: string }
let opts: Opt[] = [], cur = 0, back: (() => void) | null = null, enter: (() => void) | null = null;
function optList(list: Opt[]) {
  opts = list; cur = Math.min(cur, Math.max(0, list.length - 1));
  const box = el('div', 'opts');
  list.forEach((o, i) => {
    const r = el('div', `op ${o.cls ?? ''}${i === cur ? ' on' : ''}`, o.html);
    r.addEventListener('mousemove', () => light(i));
    r.addEventListener('click', o.run);
    box.append(r);
  });
  return box;
}
const light = (i: number) => {
  if (i === cur) return;
  cur = (i + opts.length) % opts.length;
  root.querySelectorAll('.op').forEach((r, j) => r.classList.toggle('on', j === cur));
};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape') { back?.(); return; }
  if (opts.length) {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') light(cur + 1);
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') light(cur - 1);
    else if (/^Digit[1-9]$/.test(e.code)) opts[Number(e.code[5]) - 1]?.run();
    else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); opts[cur]?.run(); }
  } else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); enter?.(); }
});

function draw() {
  root.innerHTML = '';
  opts = []; back = null; enter = null;
  const win = el('div', `win s-${at}`), bh = el('div', 'bh'), ft = el('div', 'ft'), tip = el('div', 'tip');
  for (const [s, name] of STEPS) {
    const t = el('div', `tab${s === at ? ' on' : ''}`, name);
    t.addEventListener('click', () => { if (s === 'ask') resetAsk(); if (s === 'trial') page = 0; cur = 0; goto(s); });
    bh.append(t);
  }
  bh.append(el('span', 'clock', 'макет'));
  win.append(bh);
  root.append(win);
  const u = unit();
  win.style.width = `${(Math.floor(innerWidth / u) - 10) * u}px`;
  win.style.height = `${(Math.floor(innerHeight / u) - 10) * u}px`;
  behind(win, 1, (p, w, h) => plate(p, w, h));
  ({ ask: drawAsk, file: drawFile, done: drawDone, trial: drawTrial, after: drawAfter })[at](win, tip);
  ft.append(tip);
  const key = (cap: string, text: string, run: () => void) => { const k = el('div', 'k'); k.append(hintCap(cap), text); k.addEventListener('click', run); ft.append(k); };
  if (opts.length) key('E', 'Выбрать', () => opts[cur]?.run());
  else if (enter) key('E', 'Дальше', () => enter?.());
  if (back) key('ESC', 'Назад', () => back?.());
  win.append(ft);
}
const cols = (win: HTMLElement, wide = false) => {
  const c = el('div', `cols lab${wide ? ' wide' : ''}`), out = [el('div'), el('div'), ...(wide ? [] : [el('div')])];
  c.append(...out); win.append(c);
  return out;
};

// ---- 1. the interrogation ----

const GUARD = 6, PATIENCE = 5;
let A = fresh();
function fresh() {
  return { guard: GUARD, patience: PATIENCE, hit: 0, said: [] as Topic[], caught: [] as Topic[], spoilt: [] as Topic[], used: new Set<string>(), ways: new Set<Way>(), menu: 'main' as 'main' | 'proof' | 'claim' | 'way', proof: '', by: {} as Partial<Record<Topic, string>>,
    me: '', her: 'Полчаса меня тут держите. У меня суп на плите.', end: null as null | 'confess' | 'lawyer' };
}
function resetAsk() { A = fresh(); }
function answer(me: string, her: string, guard = 0, patience = 0) {
  A.me = me; A.her = her; A.hit = -guard;
  A.guard = Math.max(0, A.guard + guard);
  A.patience = Math.max(0, Math.min(PATIENCE, A.patience + patience));
  A.menu = 'main'; cur = 0;
  if (A.patience === 0 && !A.end) { A.end = 'lawyer'; A.her = `${her} ${LAWYER}`; }
  sfx(guard < 0 ? doneUrl : clickUrl, guard < 0 ? 0.35 : 0.3);
  draw();
}
/** Whether a way of talking works on her now, and how the row says so beforehand. */
const force = (w: Way) => w === 'warm' ? 2 : w === 'cold' ? Math.min(2, A.caught.length) : w === 'hard' ? 0 : A.guard <= 2 ? 1 : 0;
const FORCE = ['<span class="bad">рискованно</span>', '<span class="warn">может сработать</span>', '<span class="ok">сильный ход</span>'];
function drawAsk(win: HTMLElement, tip: HTMLElement) {
  const [side, main, log] = cols(win);
  const meter = (name: string, n: number, max: number, c: string, l: string, hit = 0) => {
    const m = el('div', 'meter', `<div class="dim">${name}</div>`), p = el('div', 'pips');
    m.style.setProperty('--c', c); m.style.setProperty('--l', l);
    for (let i = 0; i < max; i++) p.append(el('i', i < n ? 'on' : i < n + hit ? 'hit' : ''));
    m.append(p);
    return m;
  };
  side.append(photo('ingrid'), plq('Ингрид Линд'), el('div', 'dim', '72 года, соседка погибшего'),
    meter('Оборона', A.guard, GUARD, '#8a5a9a', '#c08ad0', A.hit), meter('Терпение', A.patience, PATIENCE, P.amber, P.glow));
  main.append(el('div', 'speech', `${A.me ? `<span class="me">— ${esc(A.me)}</span>` : ''}${esc(A.her)}`));
  const list: Opt[] = [];
  if (A.end) {
    if (A.end === 'confess') main.append(el('div', 'ok', 'Она назвала орудие сама. Признание записано в дело.'));
    else main.append(el('div', 'warn', 'Допрос окончен. Всё, на чём она попалась, остаётся в деле.'));
    list.push({ html: 'Собрать дело для прокурора', cls: 'go', run: () => { cur = 0; goto('file'); } }, { html: 'Допросить заново (только в макете)', run: () => { resetAsk(); draw(); } });
  } else if (A.menu === 'proof') {
    for (const p of PROOFS.filter((x) => !A.used.has(x.id))) list.push({ html: `<span>${esc(p.name)}<span class="sub">${esc(p.text)}</span></span>`, run: () => { A.proof = p.id; A.menu = 'claim'; cur = 0; draw(); } });
    back = () => { A.menu = 'main'; cur = 0; draw(); };
  } else if (A.menu === 'claim') {
    // Which of her words does it break? A miss costs her patience; shown for nothing, she finds a story for it.
    const p = PROOFS.find((x) => x.id === A.proof)!, me = `${p.name}. ${p.text}.`;
    main.append(el('div', 'dim', `${esc(p.name)}. ${esc(p.text)}. Какие её слова это опровергает?`));
    for (const t of A.said.filter((x) => !A.caught.includes(x) && !A.spoilt.includes(x))) list.push({ html: `«${esc(TOPICS[t].claim)}»`, run: () => {
      if (p.against.includes(t)) { A.used.add(p.id); A.caught.push(t); A.by[t] = p.name; answer(me, p.caught, -2); }
      else answer(`${me} А вы говорили другое.`, 'И как одно мешает другому? Вы сами-то понимаете, что спрашиваете?', 0, -2);
    } });
    list.push({ html: 'Просто показать и послушать', run: () => {
      A.used.add(p.id);
      const t = p.against.find((x) => !A.said.includes(x));
      if (t) { A.said.push(t); A.spoilt.push(t); A.by[t] = p.early; }
      answer(me, p.early);
    } });
    back = () => { A.menu = 'proof'; cur = 0; draw(); };
  } else if (A.menu === 'way') {
    for (const w of (Object.keys(WAYS) as Way[]).filter((x) => !A.ways.has(x))) {
      const d = WAYS[w];
      list.push({ html: `<span>${esc(d.say)}<span class="sub">${d.name}: ${esc(d.why)}</span></span><span class="r">${FORCE[force(w)]}</span>`, run: () => {
        const f = force(w);
        A.ways.add(w);
        if (f) answer(d.say, d.good, -f, w === 'warm' ? 1 : 0); else answer(d.say, d.bad, 0, -2);
      } });
    }
    back = () => { A.menu = 'main'; cur = 0; draw(); };
  } else {
    if (A.guard === 0) list.push({ html: 'Расскажите, как это было.', cls: 'go', run: () => { A.end = 'confess'; answer('Расскажите, как это было.', CONFESSION); } });
    for (const t of (Object.keys(TOPICS) as Topic[]).filter((x) => !A.said.includes(x))) list.push({ html: esc(TOPICS[t].ask), run: () => { A.said.push(t); answer(TOPICS[t].ask, TOPICS[t].say); } });
    if (A.guard && A.used.size < PROOFS.length) list.push({ html: 'Положить на стол улику…', run: () => { A.menu = 'proof'; cur = 0; draw(); } });
    if (A.guard && A.ways.size < 4) list.push({ html: 'Сменить тон…', run: () => { A.menu = 'way'; cur = 0; draw(); } });
    list.push({ html: 'Закончить допрос', run: () => { cur = 0; goto('file'); } });
  }
  main.append(optList(list));
  log.append(el('h3', '', 'Протокол'));
  if (!A.said.length) log.append(el('div', 'dim', 'Она ещё ничего не сказала.'));
  for (const t of A.said) {
    const lie = A.caught.includes(t), bad = A.spoilt.includes(t);
    log.append(el('div', `word${lie ? ' lie' : ''}`, `<div>${esc(bad ? A.by[t]! : TOPICS[t].claim)}</div>${lie ? `<div class="bad">Ложь: ${esc(A.by[t]!)}</div>` : bad ? '<div class="dim">Нашла объяснение</div>' : ''}`));
  }
  tip.append('Сначала дай ей сказать, потом показывай улику');
}

// ---- 2. the prosecutor ----

const F = { sel: 'why' as Ask, put: {} as Partial<Record<Ask, string>>, shown: false };
const pool = (): Rec[] => [...(A.end === 'confess' ? [FROM_ASKING.confess] : []), ...(A.caught.includes('flat') ? [FROM_ASKING.lie] : []), ...RECORDS];
const chosen = (a: Ask) => pool().find((r) => r.id === F.put[a]);
const worths = () => ASKS.map((q) => chosen(q.id)?.worth ?? 0);
function drawFile(win: HTMLElement, tip: HTMLElement) {
  const [side, main, right] = cols(win);
  const w = worths(), least = Math.min(...w), full = ASKS.every((q) => F.put[q.id]);
  side.append(photo('pros'), plq('Прокурор'), el('div', 'dim', 'дежурный, здание суда'));
  const line = !F.shown ? 'Кого обвиняем и чем докажем? Три вопроса, на каждый одна запись. Покажите мне, прежде чем подписывать.'
    : least === 2 ? 'С этим я иду в суд хоть завтра. Подписывайте, детектив.'
    : least === 1 ? 'Взять могу. Но защита ударит в слабое место, и срок будет меньше. Решайте.'
    : 'Нет. С этим её отпустят в первый же час. Доработайте, дело остаётся у вас.';
  main.append(el('div', 'speech', esc(line)));
  main.lastElementChild!.setAttribute('style', `min-height:${U(24)};margin-bottom:${U(3)}`);
  for (const q of ASKS) {
    const r = chosen(q.id), c = el('div', `q${F.sel === q.id ? ' on' : ''}`, `<div class="ti">${esc(q.q)}</div>`);
    c.append(el('div', r ? 'an' : 'dim', r ? `<b>${esc(r.src)}</b>${esc(r.text)}` : esc(q.hint)));
    if (F.shown) c.append(el('div', `sy g${r?.worth ?? 0}`, r ? `— ${esc(r.says)}` : '— Здесь пусто.'));
    c.addEventListener('click', () => { F.sel = q.id; draw(); });
    main.append(c);
  }
  const acts = el('div', 'big2');
  if (!F.shown) {
    const b = el('span', `btn${full ? ' big' : ''}`, full ? 'Показать прокурору' : 'Ответь на все три вопроса');
    if (full) { b.addEventListener('click', show); enter = show; }
    acts.append(b);
  } else if (least > 0) {
    const go = () => { sfx(thudUrl, 0.5, 0.8); goto('done'); };
    const b = el('span', 'btn big', 'Подписать и передать в суд');
    b.addEventListener('click', go); enter = go;
    acts.append(b);
  }
  main.append(acts);
  const list = pool().filter((r) => r.ask === F.sel);
  right.append(el('h3', '', `Подходящие записи <span class="n">${list.length}</span>`));
  for (const r of list) {
    const c = el('div', `rec${F.put[F.sel] === r.id ? ' on' : ''}`, `<b>${esc(r.src)}</b>${esc(r.text)}`);
    c.addEventListener('click', () => {
      F.put[F.sel] = r.id; F.shown = false; sfx(paperUrl, 0.4);
      const next = ASKS.find((q) => !F.put[q.id]);
      if (next) F.sel = next.id;
      draw();
    });
    right.append(c);
  }
  tip.append(F.shown && least < 2 ? 'Замени слабую запись и покажи снова' : 'Щёлкни по записи, чтобы ответить ею на вопрос');
}
function show() { F.shown = true; sfx(paperUrl, 0.5); draw(); }

// ---- 3. solved ----

const outcome = () => {
  const strong = worths().every((x) => x === 2) || !ASKS.every((q) => F.put[q.id]);
  const rows: [string, number][] = [['Дело принято прокурором', 2], ...(strong ? [['Все три ответа крепкие', 2] as [string, number]] : []), ...(A.end === 'confess' ? [['Признание', 1] as [string, number]] : [])];
  return { rows, pts: rows.reduce((s, r) => s + r[1], 0), years: A.end === 'confess' ? 18 : strong ? 22 : 14 };
};
function drawDone(win: HTMLElement, tip: HTMLElement) {
  const { rows, pts } = outcome(), COST = 5;
  const stage = el('div', 'stage'), left = el('div'), mid = el('div'), right = el('div');
  stage.append(left, mid, right); win.append(stage);
  left.append(photo('ingrid'), plq('Ингрид Линд'), el('div', 'dim', 'передана в суд'));
  const stamp = el('div', 'stampit', 'РАСКРЫТО'); left.append(stamp);
  const L = (n: HTMLElement) => { n.classList.add('late'); return n; };
  const head = L(el('div', 'head', 'Дело Эрика Дюпре')), story = L(el('div', '', 'Он поставил на стол две чашки. Из второй пила та, кто его убила.'));
  mid.append(head, story);
  const facts = ([['От вызова до передачи', '6 часов 59 минут'], ['Опрошено людей', '3'], ['Поймано на лжи', `${A.caught.length}`]] as [string, string][]).map(([a, b]) => L(el('div', 'got', `<span class="dim">${a}</span><span>${b}</span>`)));
  facts[0].style.marginTop = U(6);
  mid.append(...facts);
  const har = L(el('div', 'vic')); har.style.marginTop = U(9);
  const say = el('div', '', '<span class="t">Полковник Харрис</span><br>Чисто сработано, детектив. Она почти всех провела. Тебя не смогла.');
  har.append(photo('harris', 'sm'), say); mid.append(har);
  const h = L(el('h3', '', 'Награда отделу')); right.append(h);
  const gots = rows.map(([t, n]) => L(el('div', 'got', `<span>${t}</span><b>+${n}</b>`))); right.append(...gots);
  const sum = L(el('div', 'sum', '<span>Очки отдела</span><b>0</b>')), num = sum.querySelector('b')!;
  const buy = L(el('div', 'buy', `<div class="ti">Лаборатория: ночная смена</div><div class="dim">Результаты за 10 минут вместо 20</div><div class="bar"><i></i></div><div class="say"></div>`));
  const bar = buy.querySelector<HTMLElement>('.bar i')!, word = buy.querySelector<HTMLElement>('.say')!;
  right.append(sum, buy);
  const court = L(el('div', '', '<h3>Заседание суда</h3><div>Понедельник, 21 декабря, 10:00</div><div class="dim">Приходить не обязательно: приговор появится в деле.</div>')); court.style.marginTop = U(7);
  const acts = el('div', 'big2'), stay = el('span', 'btn big', 'Вернуться в город'), next = el('span', 'btn', 'Следующее дело');
  stay.addEventListener('click', () => goto('after')); next.addEventListener('click', () => goto('after'));
  acts.append(stay, next); court.append(acts); right.append(court);
  // One after another; a press shows the rest at once.
  const seq: [number, () => void][] = [];
  let t = 250, got = 0;
  const add = (dt: number, f: () => void) => { seq.push([t, f]); t += dt; };
  const inn = (n: HTMLElement) => n.classList.add('in');
  add(500, () => { inn(head); sfx(paperUrl, 0.4); });
  add(700, () => inn(story));
  for (const f of facts) add(260, () => { inn(f); sfx(clickUrl, 0.35); });
  add(850, () => { stamp.classList.add('in'); stage.classList.add('shake'); sfx(thudUrl, 0.9, 0.7); });
  add(300, () => inn(h));
  const score = () => { num.textContent = String(got); bar.style.width = `${Math.min(100, (got / COST) * 100)}%`; word.innerHTML = got >= COST ? '<span class="ok">Хватает. Можно взять в отделе</span>' : `<span class="dim">${got} из ${COST}</span>`; };
  add(200, () => { inn(sum); inn(buy); score(); });
  rows.forEach(([, n], i) => add(520, () => { inn(gots[i]); got += n; score(); sfx(doneUrl, 0.5, 1 + i * 0.12); }));
  add(700, () => inn(har));
  add(0, () => { inn(court); timers = []; tip.textContent = `Отделу начислено: ${pts}`; });
  let i = 0;
  const run = () => { const s = seq[i++]; if (!s) return; s[1](); if (seq[i]) later(seq[i][0] - s[0], run); };
  later(250, run);
  const skip = () => { timers.forEach(clearTimeout); timers = []; while (i < seq.length) seq[i++][1](); };
  enter = () => { if (i < seq.length) skip(); else goto('after'); };
  stage.addEventListener('click', (e) => { if (i < seq.length && !(e.target as HTMLElement).closest('.btn')) skip(); });
}

// ---- 4. the hearing, for whoever comes ----

let page = 0;
function drawTrial(win: HTMLElement, tip: HTMLElement) {
  const { years } = outcome(), owned = A.end === 'confess';
  const pages: ['judge' | 'pros' | 'ingrid', string, string, string][] = [
    ['judge', 'Судья', 'председательствует', 'Слушается дело об убийстве Эрика Дюпре. Обвиняемая, встаньте.'],
    ['pros', 'Прокурор', 'обвинение', 'Она угрожала ему накануне. Она вошла в дом без девяти десять. Её кожа осталась у него под ногтями. Всё это нашёл детектив, который сидит в зале.'],
    ['ingrid', 'Ингрид Линд', 'последнее слово', owned ? 'Я не прошу снисхождения. Я каждую ночь слышу, как он смеётся.' : 'Я старая женщина. Я его не трогала. Бог видел.'],
    ['judge', 'Судья', 'приговор', `Виновна. ${years} ${years === 22 ? 'года' : 'лет'} окружной тюрьмы.${owned ? ' Суд учёл признание.' : ''}`],
  ];
  const [who, name, sub, text] = pages[page];
  const [side, main] = cols(win, true);
  side.append(photo(who), plq(name), el('div', 'dim', sub));
  main.append(el('div', 'dim', 'Понедельник, 21 декабря, 10:00. Зал суда'), el('div', 'speech', esc(text)));
  if (page === 3) sfx(thudUrl, 0.8, 0.8);
  enter = () => { if (++page < pages.length) draw(); else { page = 0; judged = true; goto('after'); } };
  tip.append(`${page + 1} из ${pages.length}`);
}

// ---- 5. what became of her ----

let judged = false;
function drawAfter(win: HTMLElement, tip: HTMLElement) {
  const { years } = outcome(), [side, main, right] = cols(win);
  side.append(photo('ingrid'), plq('Ингрид Линд'), el('div', 'dim', judged ? 'окружная тюрьма, камера 14' : 'ждёт суда в участке'));
  main.append(el('h3', '', 'Что с ней дальше'));
  const step = (st: string, a: string, b: string) => main.append(el('div', `step ${st}`, `<div>${a}</div><div class="dim">${b}</div>`));
  step('was', 'Задержана', '18 декабря, 01:32');
  step('was', 'Дело передано в суд', '18 декабря, 05:16');
  step(judged ? 'was' : 'now', 'Заседание суда', 'Понедельник, 21 декабря, 10:00');
  step(judged ? 'was' : '', 'Приговор', judged ? `Виновна, ${years} ${years === 22 ? 'года' : 'лет'}` : 'после заседания');
  step(judged ? 'now' : '', 'Окружная тюрьма', judged ? 'Камера 14. Свидания с 10 до 17' : 'если суд признает виновной');
  right.append(el('h3', '', judged ? 'Навестить' : 'Прийти на суд'), el('div', 'dim', judged ? 'Она в своей камере, с ней можно поговорить.' : 'Можно прийти и услышать приговор. Можно заняться другим делом: решение придёт само.'));
  const acts = el('div', 'big2'), b = el('span', 'btn big', judged ? 'Проложить путь к тюрьме' : 'Проложить путь к суду');
  if (!judged) b.addEventListener('click', () => { page = 0; goto('trial'); });
  acts.append(b);
  if (!judged) { const n = el('span', 'btn', 'Не приходить (промотать)'); n.addEventListener('click', () => { judged = true; draw(); }); acts.append(n); }
  right.append(acts);
  tip.append(judged ? 'Дело остаётся в архиве, к нему можно вернуться' : 'До заседания три дня');
}

draw();
onSize(() => { if (at !== 'done') draw(); });
