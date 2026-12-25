/**
 * The case's board (B): one dark window over the town, its tabs on top and the keys at the foot.
 *
 * ДЕЛО: the task he works on now with the way to it (tasks.ts; the banner shows the same one), the ones after
 * it, and beside them all that is known. ПОДОЗРЕВАЕМЫЕ: everyone met, a line each — motive, chance, signs, the
 * lab; a cell opened on the right takes the player's word and the note it stands on. ЗАПИСИ: every note, by
 * whom it came from. ВЕРСИЯ alone is a cork board: the player's own wall — the victim pinned at the top, and
 * only what he chooses to pin up, with red thread between; what is not up yet lies in the drawer under the
 * cork, and papers are pinned as they are. Paper, photos, pins and cork are Pixellab art (paper.ts).
 * КАМЕРЫ and СУД come up once there is something in them.
 *
 * Of people it says only what the department has been told (dossier.ts): one whose name stood in a letter has no
 * face, clothes, work or tie to the victim here till he is met and asked.
 *
 * The signs are the player's: he marks what a witness said. Only the lab's paper marks itself.
 */
import { el, esc } from './ui/dom';
import { he, hhmm } from './words';
import '../styles/fonts.css';
import type { Person } from './gen';
import { type Note } from './case';
import { COLOUR_WORDS, WEAR, WEARS, colourWord, fibreColour, light, type Wear } from './wear';
import type { CaseUI } from './caseui';
import { FACT_NAME, type Fact } from './facts';
import { paperEl } from './closeup';
import { behind, onSize, pixels, plate, unit } from './frame';
import { hintCap, hintMouse } from './keyhints';
import { artUrl, dress, PHOTO, POL, POLAROID, type Paper } from './paper';
import { doneTitle, taskOf } from './tasks';
import { tieSaid, workSaid } from './dossier';
import { world } from './world';
import { WEATHER } from './season';
import { eyeCanvas } from './quests';

/** The polaroid's size in screen px: it grows with the window as the notes do. */
const polW = () => POLAROID.w * POL * unit(), polH = () => POLAROID.h * POL * unit();

const PRINT_URL = import.meta.glob('./prints/*.png', { eager: true, import: 'default' }) as Record<string, string>;
/**
 * A rolled card: the person's fingers in ink and the pattern's letter. `found`: where at the scene that
 * pattern was lifted, so the board says what the player compared, never what it means.
 */
function printStrip(ui: CaseUI, id: number, small = false): HTMLElement | null {
  const card = ui.printCard(id);
  if (!card) return null;
  const box = el('div', `fp${small ? ' small' : ''}`);
  const row = el('div', 'fingers');
  for (const f of card.fingers) {
    const u = PRINT_URL[`./prints/${f}.png`];
    const i = el('span', 'finger');
    if (u) { i.style.maskImage = `url(${u})`; i.style.webkitMaskImage = `url(${u})`; }
    row.append(i);
  }
  box.append(row, el('div', 'lt', `узор <span class="L">${esc(card.letter)}</span>`));
  if (!small) box.append(el('div', 's', card.found.length ? `с места: ${esc(card.found.join(', '))}` : 'на месте пока не найден'));
  return box;
}

export type SignId = 'sex' | 'tall' | 'tone' | 'colour' | 'wear';
export type Signs = Record<SignId, string | null>;
export type BoardTab = 'case' | 'people' | 'notes' | 'cams' | 'wall' | 'charge';

const SIGN_IDS: SignId[] = ['sex', 'tall', 'tone', 'colour', 'wear'];
const SIGN_HEAD: Record<SignId, string> = { sex: 'Пол', tall: 'Рост', tone: 'Одежда', colour: 'Цвет одежды', wear: 'Что надето' };
const tallKey = (h: number) => (h >= 183 ? 'high' : h <= 168 ? 'low' : 'mid');

/** What he is by this sign: the value the strip's chips are keyed by. */
export function signOf(p: Person, s: SignId): string {
  if (s === 'sex') return p.sex;
  if (s === 'tall') return tallKey(p.height);
  if (s === 'tone') return light(p) ? 'light' : 'dark';
  if (s === 'wear') return p.genome.clothes;
  return fibreColour(p);
}
/** null: the sign is not marked, or he has not been seen yet; else whether he fits it. */
export function fits(ui: CaseUI, p: Person, s: SignId): boolean | null {
  const v = ui.signs[s];
  return v === null || !ui.introduced(p) ? null : signOf(p, s) === v;
}
const struck = (ui: CaseUI, p: Person) => SIGN_IDS.some((s) => fits(ui, p, s) === false);

/** The chips of a sign: all there can be, so the list itself tells nothing of anyone. */
function chips(ui: CaseUI, s: SignId): [string, string][] {
  if (s === 'sex') return [['m', 'мужчина'], ['f', 'женщина']];
  if (s === 'tall') return [['low', 'невысокий'], ['mid', 'среднего роста'], ['high', 'высокий']];
  if (s === 'tone') return [['dark', 'тёмная'], ['light', 'светлая']];
  if (s === 'wear') {
    return WEARS.filter((w) => WEATHER !== 'snow' || WEAR[w].snow || ui.signs.wear === w).map((w): [Wear, string] => [w, WEAR[w].name]);
  }
  const m = new Map<string, string>(COLOUR_WORDS);
  for (const p of people(ui)) if (ui.introduced(p)) m.set(fibreColour(p), colourWord(p));
  const lk = ui.signs.colour;
  if (lk && !m.has(lk)) m.set(lk, ui.colourWord ?? lk);
  return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
}
const chipName = (ui: CaseUI, s: SignId, v: string) => chips(ui, s).find((c) => c[0] === v)?.[1] ?? v;

/** Everyone met but the victim. */
const people = (ui: CaseUI) => [...ui.known].map((id) => ui.h.city.people[id]).filter((p) => p && p !== ui.k.victim);

// ---- the questions ------------------------------------------------------------------------------------

export interface Question { id: string; q: string; a: string | null; hint?: string }
const talkOf = (n: Note) => { const [, pid, key] = n.key.split(':'); return { pid: Number(pid), key }; };
const after = (t: string) => t.slice(t.indexOf(' — ') + 3);
const shortT = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The case as questions, in the order a detective takes them. Answered ones keep their answer. */
export function questions(ui: CaseUI): Question[] {
  const k = ui.k;
  const P = ui.h.city.people;
  const seen = (kind: string) => !!k.clues.find((c) => c.kind === kind)?.seen;
  const out: Question[] = [];
  out.push({ id: 'what', q: 'Что случилось?', a: seen('body') ? `${k.cause}. Смерть между ${hhmm(k.win[0])} и ${hhmm(k.win[1])}.` : null });
  out.push({ id: 'door', q: 'Как убийца попал внутрь?', a: seen('door') ? 'Без взлома: дверь открыли сами.' : null });
  // Who had a reason: whoever a note names with one.
  const motiveIds = [...new Set(ui.notes.flatMap((n) => n.tags.filter((t) => t.cat === 'motive').map((t) => t.about)))].filter((id) => id !== k.victim.id);
  const papersDone = k.clues.filter((c) => c.kind === 'spot').every((c) => c.seen);
  out.push({ id: 'motive', q: 'У кого был повод?', a: motiveIds.length ? motiveIds.map((id) => P[id].name).join(', ') + '.' : papersDone ? 'Ни в бумагах, ни в телефоне — никого.' : null });
  const heard = ui.notes.find((n) => n.kind === 'talk' && k.heard.has(talkOf(n).pid) && talkOf(n).key === 'saw');
  out.push({ id: 'heard', q: 'Что слышали соседи?', a: heard ? `${heard.src}: ${shortT(after(heard.text), 110)}` : null });
  const takeable = k.clues.filter((c) => (c.takeable || c.kind === 'nails') && c.seen);
  if (takeable.length) {
    const done = takeable.every((c) => ui.notes.some((n) => n.key === `lab:${c.kind}`));
    const sent = takeable.filter((c) => c.sent).length;
    out.push({
      id: 'lab', q: 'Что скажет лаборатория?',
      a: done ? takeable.map((c) => shortT(ui.notes.find((n) => n.key === `lab:${c.kind}`)!.text, 90)).join(' ') : null,
      hint: done ? undefined : sent ? 'улики в лаборатории' : takeable.some((c) => c.taken) ? 'улики с собой — сдать в Отделе' : 'улики на месте',
    });
  }
  const marked = SIGN_IDS.filter((s) => ui.signs[s] !== null);
  out.push({ id: 'look', q: 'Как выглядит убийца?', a: marked.length >= 2 ? lookOf(ui) + '.' : null, hint: marked.length === 1 ? 'одна примета' : undefined });
  for (const id of motiveIds) {
    const p = P[id];
    const n = ui.notes.find((x) => x.kind === 'talk' && talkOf(x).pid === id && talkOf(x).key === 'where');
    out.push({ id: `where:${id}`, q: `Где ${he(p, 'был', 'была')} ${p.name}?`, a: n ? shortT(after(n.text), 110) : null });
  }
  const fit = people(ui).filter((p) => !struck(ui, p));
  out.push({
    id: 'who', q: 'Кто это сделал?', a: ui.arrested ? `Задержан${he(ui.arrested, '', 'а')}: ${ui.arrested.name}.` : null,
    hint: marked.length ? `под приметы подходит: ${fit.length} из ${people(ui).length}` : undefined,
  });
  // What will stand in court: a sample that matches a trace from the scene.
  const match = ui.notes.find((n) => n.kind === 'lab' && n.tags.some((t) => t.cat === 'phys'));
  const samples = k.clues.filter((c) => c.kind === 'sample' || c.kind === 'coat' || c.kind === 'shoes');
  if (match || samples.length || ui.arrested || k.clues.some((c) => c.kind === 'nails')) {
    out.push({
      id: 'proof', q: 'Чем это доказать?', a: match ? shortT(match.text, 110) : null,
      hint: samples.some((c) => c.sent && !ui.notes.some((n) => n.key === `lab:${c.kind}:${c.pid}`)) ? 'в лаборатории'
        : samples.some((c) => !c.sent) ? 'изъятое с собой — сдать в Отделе'
        : ui.warrants.size && [...ui.warrants].some((id) => !ui.searched.has(id)) ? 'ордер есть — обыск у него дома'
        : 'образец ДНК или обыск по ордеру',
    });
  }
  if (ui.arrested || ui.closed) {
    const picked = Object.values(ui.charge).filter(Boolean).length;
    out.push({ id: 'court', q: 'Что передать прокурору?', a: ui.closed ? 'Дело в суде.' : null, hint: `мотив, возможность, экспертиза: ${picked} из 3` });
  }
  return out;
}
/**
 * What the detective is after now: the first open question past the last one answered (a step skipped
 * does not pull him back), else the first open one.
 */
export function currentQ(ui: CaseUI): Question | null {
  const qs = questions(ui);
  const chosen = qs.find((q) => q.id === ui.focusQ && q.a === null);
  if (chosen) return chosen;
  let last = -1;
  qs.forEach((q, i) => { if (q.a !== null) last = i; });
  return qs.slice(last + 1).find((q) => q.a === null) ?? qs.find((q) => q.id === 'who' && q.a === null) ?? qs.find((q) => q.a === null) ?? null;
}

// ---- the board ----------------------------------------------------------------------------------------

const U = (n: number) => `calc(var(--u) * ${n})`;
/** The window's edge to the screen's, art px. */
const EDGE = 5;

export const BOARD_CSS = `

#board { position: fixed; inset: 0; z-index: 30; background: rgba(7,6,26,.72); font: ${U(3.6)}/${U(8)} 'Head', monospace; letter-spacing: .5px; color: #f4e6c8; }
#board[hidden] { display: none; }
body.board-open #hud, body.board-open #bannerWrap, body.board-open #keys, body.board-open #mini, body.board-open #toast, body.board-open #dlg, body.board-open #doorplate { visibility: hidden; }
#board .win { position: absolute; isolation: isolate; left: ${U(EDGE)}; top: ${U(EDGE)}; display: flex; flex-direction: column; }
#board .bh { display: flex; flex: none; margin: ${U(1)} ${U(1)} 0; padding: 0 ${U(8)} 0 ${U(3)}; border-bottom: var(--u) solid #37324f; line-height: ${U(15)}; }
#board .tab { position: relative; padding: 0 ${U(7)}; white-space: nowrap; color: #aaa5b4; cursor: pointer; }
#board .tab:hover { color: #f4e6c8; }
#board .tab.on { color: #f7cb7c; box-shadow: inset 0 ${U(-2)} 0 #e0a050; }
#board .tab .n { margin-left: ${U(2)}; color: #837f9c; }
#board .tab .dot { position: absolute; right: ${U(2.5)}; top: ${U(4)}; width: ${U(2)}; height: ${U(2)}; background: #f7cb7c; }
#board .bh .clock { margin-left: auto; color: #aaa5b4; }
#board .ft { display: flex; justify-content: flex-end; flex: none; gap: ${U(9)}; margin: 0 ${U(1)} ${U(1)}; padding: 0 ${U(9)}; background: #17142a; color: #aaa5b4; font-size: ${U(3.4)}; line-height: var(--keys); white-space: nowrap; }
#board .ft > div { display: flex; align-items: center; gap: ${U(3)}; }
#board .ft .tip { margin-right: auto; }
#board .ft .k { cursor: pointer; }
#board .ft .k:hover { color: #f7cb7c; }

/* The dark tabs: columns with a line between. */
#board .cols { flex: 1; display: grid; grid-template: minmax(0, 1fr) / ${U(88)} minmax(0, 1fr); margin: 0 ${U(1)}; min-height: 0; }
#board .cols.case { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
#board .cols.people { grid-template-columns: minmax(0, 1fr) ${U(112)}; }
#board .cols > * { min-width: 0; overflow: auto; box-sizing: border-box; scrollbar-width: thin; scrollbar-color: #4a4768 transparent; padding: ${U(7)} ${U(8)}; }
#board .cols > * + * { border-left: var(--u) solid #37324f; }
#board h3 { margin: ${U(7)} 0 ${U(3)}; font: inherit; color: #f7cb7c; }
#board h3:first-child { margin-top: 0; }
#board h3 .n { color: #837f9c; }
#board .cols .dim { color: #aaa5b4; }
#board .t { color: #f2a06c; }
#board .cols .ok { color: #b3cf83; }
#board .cols .bad { color: #e8776a; }
#board .cols .warn { color: #f7cb7c; }
#board .cols .empty { color: #aaa5b4; padding: ${U(8)} 0; }
#board .btn { flex: none; align-self: center; padding: 0 ${U(4)}; background: #37324f; color: #d9d0c4; cursor: pointer; white-space: nowrap; }
#board .btn:hover { background: #4a4470; color: #fff3d6; }
#board .btn.on { background: #e0a050; color: #201c33; }
#board .btn.lock { background: #b3cf83; color: #201c33; cursor: default; }
#board .btn.big { margin: var(--u); line-height: ${U(9)}; background: #e0a050; color: #201c33; box-shadow: inset 0 var(--u) 0 #f7cb7c, 0 0 0 var(--u) #15121f; }
#board .btn.big:hover { background: #f7cb7c; }
#board .acts, #board .chips { display: flex; flex-wrap: wrap; gap: ${U(2)}; }
#board .acts { margin-top: ${U(2)}; }
#board .row { display: flex; gap: ${U(4)}; justify-content: space-between; }
#board .row + .row { margin-top: ${U(3)}; }
#board .row > div { min-width: 0; text-wrap: pretty; }
#board .photo { flex: none; align-self: start; width: max-content; margin: ${U(2)}; background: #3a3558; box-shadow: 0 0 0 var(--u) #837f9c, 0 0 0 ${U(2)} #15121f; }
#board .photo img { display: block; image-rendering: pixelated; }
#board .plq { width: max-content; padding: ${U(1)} ${U(5)}; color: #201c33; background: #e0a050; box-shadow: inset 0 var(--u) 0 #f7cb7c, 0 0 0 var(--u) #15121f; }
#board .plq.no { color: #d9d0c4; background: #37324f; box-shadow: 0 0 0 var(--u) #15121f; }

/* The task he works on, the rest under it. */
#board .task { position: relative; margin: ${U(6)} var(--u) 0; padding: ${U(9)} ${U(7)} ${U(4)}; background: #4a4470; box-shadow: inset 0 var(--u) 0 #837f9c, 0 0 0 var(--u) #15121f; }
#board .task > .plq { position: absolute; left: ${U(6)}; top: ${U(-5)}; }
#board .task .ti, #board .ask .ti { color: #fff3d6; font-size: ${U(5)}; line-height: ${U(10)}; }
#board .task .why { color: #d9d0c4; }
#board .task .wh { display: flex; justify-content: space-between; align-items: center; gap: ${U(4)}; margin-top: ${U(4)}; padding-top: ${U(3)}; border-top: var(--u) solid #6b6590; }
#board .task .dim { color: #b9b3bd; margin-right: ${U(2)}; }
#board .todo { display: flex; gap: ${U(5)}; align-items: baseline; padding: ${U(1)} 0; cursor: pointer; }
#board .todo:hover { color: #f7cb7c; }
#board .todo i { flex: none; width: ${U(5)}; height: ${U(5)}; box-sizing: border-box; border: var(--u) solid #837f9c; transform: translateY(var(--u)); }
#board .todo:hover i { border-color: #f7cb7c; }
#board .qrow { display: flex; align-items: center; gap: ${U(4)}; }
#board .qrow > :first-child { flex: 1; min-width: 0; }
#board .eye { flex: none; padding: ${U(1)} ${U(2)}; border: 0; background: none; cursor: pointer; }
#board .eye canvas { display: block; width: ${U(13)}; height: ${U(7)}; image-rendering: pixelated; }
#board .eye:hover, #board .eye:focus-visible { background: #37324f; outline: none; }
#board .was { padding: ${U(1)} 0; color: #837f9c; }
#board .vic { display: flex; gap: ${U(6)}; }
#board .vic > :last-child { min-width: 0; padding-top: ${U(2)}; }
#board .vic .plq { margin-bottom: ${U(2)}; }
#board .kv { display: grid; grid-template-columns: ${U(34)} minmax(0, 1fr); gap: ${U(2)} 0; margin-top: ${U(3)}; }
#board .kv > :nth-child(odd) { color: #aaa5b4; }
#board .faces { display: flex; flex-wrap: wrap; gap: ${U(3)} ${U(9)}; }
#board .fc { display: flex; gap: ${U(3)}; cursor: pointer; line-height: ${U(7.5)}; }
#board .fc:hover { color: #f7cb7c; }
#board .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 ${U(12)}; margin-top: ${U(7)}; }

/* The suspects, a line each. */
#board .ask { padding: ${U(3)} ${U(6)}; background: #4a4470; box-shadow: inset ${U(2)} 0 0 #f7cb7c; color: #d9d0c4; cursor: pointer; }
#board .ask:hover, #board .ask.on { background: #565081; }
#board .tbl { margin-top: ${U(3)}; }
#board .tbl .tr { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, .95fr); border-top: var(--u) solid #37324f; cursor: pointer; line-height: ${U(7.5)}; }
#board .tbl .hdr { border: 0; cursor: default; color: #aaa5b4; }
#board .tbl .hdr > *, #board .cell { padding: ${U(3)} ${U(3)}; }
#board .tbl .tr:not(.hdr):hover { background: #28233f; }
#board .tbl .tr.sel { background: #322d4d; }
#board .cell { min-width: 0; overflow-wrap: anywhere; }
#board .cell:hover { background: #3b3659; }
#board .cell.on { background: #4a4470; box-shadow: inset 0 0 0 var(--u) #f7cb7c; }
#board .cell > .dim { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#board .tr.out > * { opacity: .45; }
#board .man { display: flex; gap: ${U(4)}; padding: ${U(2)}; min-width: 0; }
#board .man > :last-child { min-width: 0; padding-top: ${U(2)}; }
#board .tag { padding: 0 ${U(2)}; background: #a8383a; color: #f4e6c8; font-size: ${U(3)}; }
#board .file .top { display: flex; gap: ${U(5)}; }
#board .file .top > :last-child { min-width: 0; }
#board .file .nm { color: #f7cb7c; }
#board .file h3 { padding-top: ${U(4)}; border-top: var(--u) solid #37324f; }
#board .file h3:first-child { padding-top: 0; border: 0; }
#board .file .sg { margin: ${U(3)} 0 ${U(1)}; }
#board .pt { line-height: ${U(7.5)}; text-wrap: pretty; }
#board .pt + .pt { margin-top: ${U(4)}; }
#board .lay { margin: 0 ${U(-3)}; padding: ${U(2)} ${U(3)}; line-height: ${U(7.5)}; cursor: pointer; }
#board .lay:hover { background: #2b2743; }
#board .lay.on { background: #4a4470; box-shadow: inset var(--u) 0 0 #f7cb7c; }
#board .fp { display: flex; align-items: center; gap: ${U(3)}; flex-wrap: wrap; }
#board .fp .fingers { display: flex; gap: ${U(1)}; background: #efe6d2; padding: ${U(1)}; }
#board .fp .finger { width: ${U(12)}; height: ${U(18)}; background: #1c1a2a; -webkit-mask: center/contain no-repeat; mask: center/contain no-repeat; }
#board .fp .L { color: #f7cb7c; }
#board .fp .s { flex-basis: 100%; color: #aaa5b4; }

/* What was found and said. */
#board .pick { display: flex; justify-content: space-between; padding: ${U(1.5)} ${U(4)}; color: #d9d0c4; cursor: pointer; }
#board .pick:hover { background: #2b2743; }
#board .pick.on { background: #4a4470; box-shadow: inset var(--u) 0 0 #f7cb7c; color: #fff3d6; }
#board .pick .n { color: #aaa5b4; }
#board .grp { display: grid; grid-template-columns: ${U(66)} minmax(0, 1fr); gap: 0 ${U(6)}; padding: ${U(3)} 0; }
#board .grp + .grp { border-top: var(--u) solid #2b2743; }
#board .grp .src { color: #d9d0c4; }
#board .nt { display: grid; grid-template-columns: ${U(20)} minmax(0, 1fr) auto; gap: ${U(4)}; }
#board .nt > .btn { align-self: start; }
#board .nt + .nt { margin-top: ${U(4)}; }
#board .nt .tx { white-space: pre-line; text-wrap: pretty; }
#board .nt .tm { color: #837f9c; }
#board .said0 { display: block; color: #aaa5b4; }
#board .cam { cursor: pointer; padding: ${U(1)} ${U(3)}; }
#board .cam:hover { background: #2b2743; }
#board input, #board select { box-sizing: border-box; width: 100%; background: #17142a; color: #f4e6c8; border: var(--u) solid #37324f; font: inherit; padding: ${U(1)} ${U(2)}; color-scheme: dark; }
#board input:focus, #board select:focus { outline: none; border-color: #e0a050; }
#board .cols.charge .plq { margin: ${U(5)} 0 ${U(3)} var(--u); }
#board .cols.charge .row { margin-top: ${U(4)}; }
#board .cols.charge .acts { margin-top: ${U(8)}; }
#board label { display: block; color: #aaa5b4; margin-bottom: ${U(4)}; }

/* The wall: cork, and what is pinned to it. */
#board .cork { min-height: 0; overflow: auto; background: radial-gradient(ellipse 75% 85% at 50% 35%, transparent 35%, rgba(18,10,26,.5)), linear-gradient(#b4b096, #b4b096), #8a6242 url(${artUrl('cork')}) 0 0 / 256px 256px; background-blend-mode: normal, multiply, normal; background-attachment: local, local, local; border: 12px solid #5b4026; border-color: #654730 #4f3720 #463019 #5b4026; box-shadow: 0 0 0 1px #2a1c10, inset 0 0 0 1px #2e1f12, inset 0 2px 10px rgba(0,0,0,.35), inset 0 0 90px rgba(30,14,8,.3); padding: 20px 18px; box-sizing: border-box; }
#board .pin { position: absolute; top: -18px; left: 50%; width: 28px; height: 34px; margin-left: -14px; background: url(${artUrl('pin-red')}) 0 0 / 28px 34px no-repeat; image-rendering: pixelated; z-index: 1; filter: drop-shadow(-3px 3px 1px rgba(0,0,0,.5)); transform: rotate(var(--pt, -6deg)); }
#board .stamp { position: absolute; right: -6px; top: 22px; padding: 0 5px; border: 2px solid #a01020; color: #a01020; font: 10px/1.7 'Head', monospace; transform: rotate(12deg); background: rgba(230,223,204,.88); letter-spacing: 1px; }
#board .stamp.held { border-color: #15121c; color: #15121c; transform: rotate(-6deg); top: 4px; right: auto; left: -6px; }
#board .fp.small { gap: 4px; justify-content: center; margin-top: 3px; flex-wrap: nowrap; }
#board .fp.small .fingers { padding: 2px; gap: 2px; }
#board .fp.small .finger { width: 12px; height: 18px; }
#board .fp.small .lt { color: #3a2a20; font-size: 11px; }
#board .fp.small .lt .L { font-size: 11px; color: #a01020; }
#board .wallc { flex: 1; margin: ${U(4)}; padding: 0; position: relative; scrollbar-width: thin; scrollbar-color: #5b4026 #2e1f12; }
#board .wall { position: relative; min-width: 100%; min-height: 100%; }
#board .wall > [data-key] { position: absolute; cursor: grab; user-select: none; box-shadow: 3px 4px 0 rgba(0,0,0,.55); }
#board .wall > .pol.struck { --f: brightness(.5); }
#board .wall > .lift { cursor: grabbing; box-shadow: 8px 12px 10px rgba(0,0,0,.55); }
#board .wall > .pin { cursor: crosshair; background: none; margin: 0; z-index: 3; box-shadow: none; }
#board .wall .pin:hover { filter: brightness(1.35); }
#board .threads { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
#board .threads .th { fill: none; stroke: #c4182c; stroke-width: 2.2; }
#board .threads .th.pull { stroke-dasharray: 6 4; }
#board .threads .sh { fill: none; stroke: rgba(0,0,0,.45); stroke-width: 2.2; transform: translate(2px, 3px); }
#board .threads .hit { fill: none; stroke: transparent; stroke-width: 12; pointer-events: stroke; cursor: pointer; }
#board .threads .hit:hover + .pn, #board .threads .hit:hover { stroke: rgba(255,90,110,.25); }
#board .threads .pn { fill: #ff3d55; stroke: #000; stroke-width: 1; }
#board .paper { background-color: transparent !important; box-shadow: none !important; background-repeat: no-repeat; image-rendering: pixelated; filter: var(--f, brightness(1)) drop-shadow(3px 4px 0 rgba(0,0,0,.5)); box-sizing: border-box; }
#board .paper .tx, #board .paper .qq, #board .paper .qa, #board .paper .qh, #board .paper .row { image-rendering: auto; }
#board .wc { width: calc(var(--u) * 88); font: calc(var(--u) * 3.3)/calc(var(--u) * 7) 'Head', monospace; letter-spacing: .3px; color: #0e0c14; position: relative; transform: rotate(var(--tilt, 0deg)); }
#board .wc .hd { font: inherit; letter-spacing: inherit; display: flex; gap: 6px; align-items: baseline; color: #6a4a3a; }
#board .wc.factc { width: calc(var(--u) * 66); }
#board .factc .big { color: var(--c); font-size: calc(var(--u) * 4); font-weight: 400; }
#board .factc .said { color: #5a5468; font-size: calc(var(--u) * 2.8); line-height: calc(var(--u) * 6); }
#board .wc .hd .tm { margin-left: auto; color: #6a6478; font: inherit; }
#board .wc .fx { font-weight: 400; }
#board .pol { position: relative; width: ${U(POLAROID.w * POL)}; height: ${U(POLAROID.h * POL)}; background: url(${artUrl('polaroid')}) 0 0 / 100% 100% no-repeat; image-rendering: pixelated; color: #15121c; text-align: center; font-family: 'Head', monospace; transform: rotate(var(--tilt, 0deg)); filter: var(--f, brightness(1)) drop-shadow(3px 4px 0 rgba(0,0,0,.5)); }
#board .pol .ph { position: absolute; left: ${U(PHOTO.x * POL)}; top: ${U(PHOTO.y * POL)}; width: ${U(PHOTO.w * POL)}; height: ${U(PHOTO.h * POL)}; filter: sepia(.18) contrast(1.05); }
#board .pol b, #board .pol small { position: absolute; left: 4px; right: 4px; white-space: nowrap; font-weight: 400; }
#board .pol b { top: ${U(60.5)}; font-size: ${U(3.6)}; line-height: ${U(8)}; }
#board .pol small { top: ${U(68)}; font-size: ${U(3.2)}; line-height: ${U(7)}; color: #5a5468; }
/* A paper pinned as it is: a receipt, a statement, a letter. */
#board .sheet { position: relative; transform: rotate(var(--tilt, 0deg)); filter: drop-shadow(3px 4px 0 rgba(0,0,0,.5)); }
#board .sheet .pdoc { position: absolute; left: 0; top: 0; transform-origin: 0 0; pointer-events: none; }
/* The rolled card clipped under the photo. */
#board .pol .fp.small { position: absolute; left: 50%; top: calc(100% + 3px); transform: translateX(-50%); margin: 0; background: #efe6d2; padding: 3px 6px; border: 1px solid #b9ab8a; box-shadow: 2px 3px 0 rgba(0,0,0,.45); white-space: nowrap; }
#board .pol .fp.small .fingers { background: none; border: 0; padding: 0; }
#board .pol .stamp { font-size: ${U(3.4)}; }
#board .pol.victim .stamp { top: auto; bottom: ${U(24)}; right: ${U(-5)}; transform: rotate(-9deg); }
#board .wall > .pol { box-shadow: none; }
/* What takes a thing down: a cross in red marker on its corner, straight whatever the card's tilt. */
#board .wall .un { position: absolute; right: ${U(-6)}; top: ${U(-6)}; width: ${U(14)}; height: ${U(14)}; cursor: pointer; display: none; z-index: 2; transform: rotate(calc(var(--tilt, 0deg) * -1)); }
#board .wall .un canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
#board .wall .un .lit, #board .wall .un:hover canvas { display: none; }
#board .wall .un:hover .lit { display: block; }
#board .wall > [data-key]:hover .un { display: block; }
/* The drawer under the cork: what is not up yet sticks out of it. */
#board .drawer { flex: none; margin: 0 ${U(1)}; background: #201c33; box-shadow: 0 calc(var(--u) * -1) 0 #15121f, inset 0 var(--u) 0 #4a4768; font: calc(var(--u) * 3.4)/calc(var(--u) * 11) 'Head', monospace; letter-spacing: .5px; }
#board .drawer.off { background: #4a2a35; }
#board .dh { display: flex; padding: var(--u) calc(var(--u) * 5) 0; }
#board .dh > span { padding: 0 calc(var(--u) * 5); color: #aaa5b4; cursor: pointer; white-space: nowrap; }
#board .dh > span:hover { color: #f4e6c8; }
#board .dh > .on { background: #4a4470; color: #fff3d6; }
#board .dh i { font-style: normal; color: #837f9c; margin-left: calc(var(--u) * 2); }
#board .strip { display: flex; gap: calc(var(--u) * 6); height: calc(var(--u) * 46); box-sizing: border-box; padding: calc(var(--u) * 6) calc(var(--u) * 10) 0; background: #17142a; box-shadow: inset 0 calc(var(--u) * 2) 0 #15121f; overflow: auto hidden; scrollbar-width: thin; scrollbar-color: #4a4768 #17142a; }
#board .th { flex: none; position: relative; cursor: grab; user-select: none; transition: transform .1s; }
#board .th:hover { transform: translateY(calc(var(--u) * -3)); }
#board .th > * { transform-origin: 0 0; pointer-events: none; }
#board .strip .none { color: #837f9c; padding-top: calc(var(--u) * 8); }
#board .ghost { position: fixed !important; z-index: 50; pointer-events: none; transform: rotate(-2deg); }
`;

/** A slight tilt per card, the same every time it is drawn. */
const tilt = (e: HTMLElement, seed: number) => e.style.setProperty('--tilt', `${(((seed * 7919) % 9) - 4) * 0.35}deg`);
/** A cross in red marker, two strokes a little past each other; brighter under the cursor. */
const crossArt = (red: string) => pixels(14, 14, (p) => {
  for (const [d, c] of [[1, '#15121f'], [0, red]] as [number, string][]) for (const [x0, y0, x1, y1] of [[0, 1, 9, 9], [9, 0, 1, 10]]) for (let i = 0; i <= 20; i++) {
    const t = i / 20, x = Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI)) + d, y = Math.round(y0 + (y1 - y0) * t) + d;
    p(x + 1, y, 1, 3, c); p(x, y + 1, 3, 1, c);
  }
});
/** What takes a thing off the wall: the cross on its corner, seen while the cursor is over the thing. */
export function crossOff(title: string): HTMLElement {
  const un = el('span', 'un'), lit = crossArt('#f0344a');
  lit.className = 'lit';
  un.title = title;
  un.append(crossArt('#c4182c'), lit);
  return un;
}
const framed = (img: HTMLElement) => { const f = el('div', 'photo'); f.append(img); return f; };
/** What he is to the victim, else what he does. */
const tie = (ui: CaseUI, p: Person) => tieSaid(world(), ui.k.victim, p) ?? workSaid(world(), p.id) ?? (ui.introduced(p) ? he(p, 'о себе не рассказывал', 'о себе не рассказывала') : nameFrom(p));
/** Whose word or what paper his name comes from. */
const FROM: Record<string, string> = { Телефон: 'из телефона', Патрульный: 'со слов патрульного' };
const nameFrom = (p: Person) => { const s = world().dossier?.[p.id]?.f.name?.src; return !s ? 'известно только имя' : FROM[s] ?? (/^со слов/.test(s) ? s : `имя: ${s[0].toLowerCase()}${s.slice(1)}`); };

/** The tabs there are: the cameras and the court come up once there is something in them. */
function tabsOf(ui: CaseUI): [BoardTab, string][] {
  const t: [BoardTab, string][] = [['case', 'Дело'], ['people', 'Подозреваемые'], ['notes', 'Записи']];
  if (ui.tapes.length || ui.tab === 'cams') t.push(['cams', 'Камеры']);
  t.push(['wall', 'Версия']);
  if (ui.arrested || ui.closed || ui.tab === 'charge') t.push(['charge', 'Суд']);
  return t;
}
/** The next tab over, or the one before. */
export function stepTab(ui: CaseUI, d: 1 | -1) {
  if (drag) return;
  const t = tabsOf(ui), i = t.findIndex(([id]) => id === ui.tab);
  ui.tab = t[(i + d + t.length) % t.length][0];
  ui.renderBoard();
}
/** What the mouse does in a tab. */
const TIP: Record<BoardTab, string> = {
  case: 'Сделать активным',
  people: 'Щёлкни по клетке, чтобы подложить под неё запись',
  notes: 'Щёлкни по цветному слову, чтобы отправить его на версию',
  cams: 'Щёлкни по строке, чтобы она попала в записи',
  wall: 'Тяни бумаги на доску. От булавки к булавке — нить. Обратно в ящик — снять',
  charge: 'К каждому пункту нужна одна запись',
};

/** The window on whole art px, or its outline comes out uneven. */
function place(win: HTMLElement) {
  const u = unit();
  win.style.width = `${(Math.floor(innerWidth / u) - 2 * EDGE) * u}px`;
  win.style.height = `${(Math.floor(innerHeight / u) - 2 * EDGE) * u}px`;
  behind(win, 1, (p, w, h) => plate(p, w, h));
}
let shown: CaseUI | null = null;
onSize(() => { if (shown?.boardOpen) shown.renderBoard(); });

type Col = (keep: string, cls?: string) => HTMLElement;

/** The board, drawn whole into `root` from the case's state. */
export function drawBoard(ui: CaseUI, root: HTMLElement) {
  // Mid-drag the board waits: it is drawn again when the mouse lets go.
  if (drag) { pending = true; return; }
  shown = ui;
  // Each column keeps its scroll while what it shows is the same.
  const was = new Map([...root.querySelectorAll<HTMLElement>('[data-keep]')].map((e) => [e.dataset.keep!, [e.scrollLeft, e.scrollTop]]));
  root.innerHTML = '';
  ui.fresh.delete(ui.tab);
  // Head: the tabs, the clock. Foot: what the mouse does here, the keys.
  const win = el('div', 'win'), bh = el('div', 'bh'), ft = el('div', 'ft');
  const count: Partial<Record<BoardTab, number>> = { people: people(ui).length, notes: ui.notes.length };
  for (const [id, name] of tabsOf(ui)) {
    const n = count[id];
    const t = el('div', `tab${ui.tab === id ? ' on' : ''}`, `${name}${n ? `<span class="n">${n}</span>` : ''}${ui.fresh.has(id) ? '<span class="dot"></span>' : ''}`);
    t.addEventListener('click', () => { ui.tab = id; ui.renderBoard(); });
    bh.append(t);
  }
  bh.append(el('span', 'clock', hhmm(ui.h.now())));
  const key = (caps: string[], text: string, run: () => void) => {
    const k = el('div', 'k');
    k.append(...caps.map(hintCap), text);
    k.addEventListener('click', run);
    return k;
  };
  const tip = el('div', 'tip');
  if (ui.tab !== 'charge') tip.append(hintMouse());
  tip.append(TIP[ui.tab]);
  ft.append(tip, key(['Q', 'E'], 'Вкладки', () => stepTab(ui, 1)), key(['ESC'], 'Закрыть', () => ui.toggleBoard(false)));
  win.append(bh);
  root.append(win);
  place(win);
  if (ui.tab === 'wall') drawWall(ui, win);
  else {
    const cols = el('div', `cols ${ui.tab}`);
    win.append(cols);
    /** A column; `keep` names what it shows. */
    const col: Col = (keep, cls = '') => { const c = el('div', cls); c.dataset.keep = keep; cols.append(c); return c; };
    if (ui.tab === 'case') drawCase(ui, col);
    if (ui.tab === 'people') drawPeople(ui, col);
    if (ui.tab === 'notes') drawRecords(ui, col);
    if (ui.tab === 'cams') ui.boardCams(col('cams:side'), col('cams'));
    if (ui.tab === 'charge') {
      const side = col('charge:side'), acc = ui.arrested;
      if (acc) side.append(framed(ui.boardFace(acc, 'bust')), nameTab(acc.name), el('div', 'dim', esc(ui.whereHeld(acc))));
      ui.boardCharge(col('charge'));
    }
  }
  win.append(ft);
  for (const e of root.querySelectorAll<HTMLElement>('[data-keep]')) {
    const s = was.get(e.dataset.keep!);
    if (s) { e.scrollLeft = s[0]; e.scrollTop = s[1]; }
  }
}
const nameTab = (name: string, known = true) => el('div', `plq${known ? '' : ' no'}`, esc(name));
/** A button that takes a way or lets it go. */
function wayBtn(ui: CaseUI, route: string, cls = '') {
  const on = ui.route?.label === route;
  const b = el('span', `btn ${cls}${on ? ' on' : ''}`, on ? 'маршрут ✓' : 'маршрут');
  b.addEventListener('click', (e) => { e.stopPropagation(); ui.toggleWay(route); });
  return b;
}

// ---- ДЕЛО: what to do now, and all that is known --------------------------------------------------------

/** A quest's line with the eye at its end: whether it is in sight in the town. */
function withEye(ui: CaseUI, id: string, line: HTMLElement) {
  const on = ui.questInSight(id), row = el('div', 'qrow'), b = document.createElement('button');
  b.className = 'eye';
  b.title = on ? 'Убрать с экрана' : 'Показывать на экране';
  b.setAttribute('aria-label', b.title);
  b.setAttribute('aria-pressed', String(on));
  b.append(eyeCanvas(on));
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', () => ui.toggleQuest(id));
  row.append(line, b);
  return row;
}

function drawCase(ui: CaseUI, col: Col) {
  const k = ui.k, V = k.victim, P = ui.h.city.people;
  const left = col('case'), right = col('case:right');
  const qs = questions(ui), cur = currentQ(ui), now = qs.find((q) => q.id === cur?.id);
  if (now) {
    const t = taskOf(ui, now), card = el('div', 'task');
    card.append(nameTab('Активное'), withEye(ui, now.id, el('div', 'ti', esc(t.title))), el('div', 'why', esc(t.why)));
    if (t.where || t.tab) {
      const w = el('div', 'wh');
      if (t.where) w.append(el('span', '', `<span class="dim">Где</span> ${esc(t.where.text)}`), wayBtn(ui, t.where.route, 'big'));
      else {
        const b = el('span', 'btn big', t.tab!.text);
        b.addEventListener('click', () => { ui.tab = t.tab!.to; if (now.id === 'look') cell = 'look'; ui.renderBoard(); });
        w.append(el('span', 'dim', 'На доске'), b);
      }
      card.append(w);
    }
    left.append(card);
  }
  const open = qs.filter((q) => q.a === null && q !== now);
  if (open.length) left.append(el('h3', '', 'Доступные'));
  for (const q of open) {
    const r = el('div', 'todo', `<i></i>${esc(taskOf(ui, q).title)}`);
    r.addEventListener('click', () => ui.pickQuest(q.id));
    left.append(withEye(ui, q.id, r));
  }
  // The last one first, by name only: what came of it he puts together himself, from the notes.
  const done = qs.filter((q) => q.a !== null).reverse();
  if (done.length) left.append(el('h3', '', `Выполнено <span class="dim">${done.length}</span>`));
  for (const q of done) left.append(el('div', 'was', esc(doneTitle(ui, q))));

  // The victim.
  const seen = !!k.clues.find((c) => c.kind === 'body')?.seen, door = qs.find((q) => q.id === 'door')?.a;
  const job = workSaid(world(), V.id);
  const he0 = el('div', 'vic'), ph = el('div', 'photo'), info = el('div');
  ph.append(ui.boardFace(seen ? V : null, 'bust'));
  info.append(nameTab(ui.identified ? V.name : seen ? he(V, 'Неизвестный', 'Неизвестная') : 'Жертва', ui.identified));
  info.append(el('div', 'dim', ui.identified ? `жертва · ${V.age}${job ? ` · ${esc(job)}` : ''}` : seen ? 'личность не установлена' : 'тело ещё не осмотрено'));
  const kv = el('div', 'kv');
  const put = (a: string, b: string | null, cls = '') => kv.append(el('span', '', a), b ? el('span', cls, esc(b)) : el('span', 'dim', 'неизвестно'));
  put('Причина', seen ? k.cause : null);
  put('Время', seen ? `${hhmm(k.win[0])}–${hhmm(k.win[1])}` : null, 't');
  put('Вход', door ? 'без взлома, дверь открыли сами' : null);
  info.append(kv);
  he0.append(ph, info);
  right.append(he0);
  // Who had a reason.
  const why = [...new Set(ui.notes.flatMap((n) => n.tags.filter((t) => t.cat === 'motive').map((t) => t.about)))].filter((id) => id !== V.id);
  if (why.length) {
    right.append(el('h3', '', 'У кого был повод'));
    const row = el('div', 'faces');
    for (const id of why) {
      const f = el('div', 'fc');
      f.append(framed(ui.boardFace(P[id], 'small')), el('div', '', `${esc(P[id].name)}<div class="dim">${esc(tie(ui, P[id]))}</div>`));
      f.addEventListener('click', () => { ui.sel = id; ui.tab = 'people'; cell = null; ui.renderBoard(); });
      row.append(f);
    }
    right.append(row);
  }
  ui.boardCase(right);
}

// ---- ПОДОЗРЕВАЕМЫЕ: a line each, what stands against him and what for ------------------------------------

/** The cell opened on the right; null — the file of the one picked. */
let cell: 'm' | 'a' | 'look' | null = null;
interface Cell { st: string; cls: 'ok' | 'warn' | 'bad' | 'dim'; sub: string; note?: Note }
const KIN: Partial<Record<string, string>> = { sample: 'образец ДНК', coat: 'одежда', shoes: 'обувь' };
const said = (n: Note) => shortT(n.key.startsWith('talk:') ? after(n.text) : n.text.replace(/\n+/g, ' '), 100);
const from = (n: Note) => (n.kind === 'talk' ? `со слов: ${n.src}` : n.src.toLowerCase());
const laid = (ui: CaseUI, p: Person, c: 'm' | 'a') => ui.notes.find((n) => n.id === ui.proofs.get(`${p.id}:${c}`));

/** His own word on a cell stands over what the notes say by themselves. */
function motiveCell(ui: CaseUI, p: Person): Cell {
  const m = ui.marks.get(p.id)?.m, mine = laid(ui, p, 'm');
  const n = mine ?? ui.notes.find((x) => x.tags.some((t) => t.cat === 'motive' && t.about === p.id));
  if (m === 2) return { st: 'нет', cls: 'bad', sub: mine ? from(mine) : 'так ты решил', note: mine };
  if (m === 1 || n) return { st: 'есть', cls: 'ok', sub: n ? from(n) : 'пока без записи', note: n };
  return { st: 'не найден', cls: 'dim', sub: '' };
}
function chanceCell(ui: CaseUI, p: Person): Cell {
  const a = ui.marks.get(p.id)?.a, mine = laid(ui, p, 'a');
  const near = ui.notes.find((n) => n.who?.includes(p.id) && n.tags.some((t) => t.cat === 'opp' && t.about === p.id));
  const told = ui.notes.find((x) => x.kind === 'talk' && talkOf(x).pid === p.id && talkOf(x).key === 'where');
  if (a === 1) return { st: 'алиби', cls: 'bad', sub: mine ? from(mine) : 'пока без записи', note: mine };
  if (a === 2 || near) { const n = mine ?? near; return { st: he(p, 'был рядом', 'была рядом'), cls: 'ok', sub: n ? from(n) : 'пока без записи', note: n }; }
  const n = mine ?? told;
  if (n) return { st: 'не проверено', cls: 'warn', sub: mine ? from(mine) : he(p, 'только его слова', 'только её слова'), note: n };
  return { st: he(p, 'не спрошен', 'не спрошена'), cls: 'dim', sub: '' };
}
function labCell(ui: CaseUI, p: Person): Cell {
  const own = ui.k.clues.filter((c) => c.pid === p.id && KIN[c.kind]);
  const done = ui.notes.filter((n) => n.kind === 'lab' && own.some((c) => n.key === `lab:${c.kind}:${p.id}`));
  const hit = done.find((n) => n.tags.some((t) => t.cat === 'phys'));
  if (hit) return { st: 'совпало', cls: 'ok', sub: KIN[hit.key.split(':')[1]]!, note: hit };
  const out = own.find((c) => ui.labReady(c));
  if (own.some((c) => !c.sent)) return { st: 'с собой', cls: 'warn', sub: 'сдать в Отделе' };
  if (out) return { st: 'в лаборатории', cls: 'warn', sub: `к ${hhmm(ui.labReady(out)!)}` };
  if (done.length) return { st: 'не совпало', cls: 'bad', sub: KIN[done[0].key.split(':')[1]]!, note: done[0] };
  if (ui.refused.has(p.id)) return { st: 'отказ', cls: 'warn', sub: he(p, 'не дал образец', 'не дала образец') };
  return { st: 'образца нет', cls: 'dim', sub: '' };
}

const signCls = (ui: CaseUI, p: Person, s: SignId) => { const f = fits(ui, p, s); return f === null ? 'dim' : f ? 'ok' : 'bad'; };
const tallWord = (p: Person) => ({ high: he(p, 'высокий', 'высокая'), low: he(p, 'невысокий', 'невысокая'), mid: 'среднего роста' })[tallKey(p.height)];
/** His clothes against every sign marked of them: one that does not fit is enough. */
const wearCls = (ui: CaseUI, p: Person) => { const f = (['tone', 'colour', 'wear'] as const).map((s) => fits(ui, p, s)).filter((x) => x !== null); return !f.length ? 'dim' : f.every(Boolean) ? 'ok' : 'bad'; };
/** The marked signs in words. */
function lookOf(ui: CaseUI): string {
  const out: string[] = [];
  for (const s of SIGN_IDS) if (ui.signs[s] !== null && !(s === 'tone' && ui.signs.colour !== null)) out.push(chipName(ui, s, ui.signs[s]!) + (s === 'tone' || s === 'colour' ? ' одежда' : ''));
  return out.join(', ');
}

function drawPeople(ui: CaseUI, col: Col) {
  const list = people(ui), mid = col('people');
  const sel = list.find((p) => p.id === ui.sel) ?? list[0];
  const k = ui.k, look = lookOf(ui), body = k.clues.find((c) => c.kind === 'body')!.seen;
  const top = el('div', `ask${cell === 'look' ? ' on' : ''}`, `<div class="ti">${ui.arrested ? `${he(ui.arrested, 'Задержан', 'Задержана')}: ${esc(ui.arrested.name)}` : 'Кто это сделал?'}</div>`
    + `${look ? `убийца: ${esc(look)}` : 'приметы убийцы пока не отмечены'}${body ? ` · смерть между ${hhmm(k.win[0])} и ${hhmm(k.win[1])}` : ''}`);
  top.addEventListener('click', () => { cell = cell === 'look' ? null : 'look'; ui.renderBoard(); });
  mid.append(top);
  const side = col(`file:${sel?.id}:${cell}`, 'file');
  if (!sel) {
    mid.append(el('div', 'empty', 'Пока никого. Сюда попадёт каждый, с кем ты познакомишься.'));
    if (cell === 'look') drawSigns(ui, side);
    return;
  }
  const tb = el('div', 'tbl');
  tb.append(el('div', 'tr hdr', '<span></span><span>Мотив</span><span>Возможность</span><span>Приметы</span><span>Экспертиза</span>'));
  for (const p of list) {
    const opp = chanceCell(ui, p);
    const r = el('div', `tr${p === sel ? ' sel' : ''}${opp.st === 'алиби' ? ' out' : ''}`);
    const who = el('div', 'man');
    const held = ui.arrested === p ? he(p, 'задержан', 'задержана') : ui.warrants.has(p.id) ? 'ордер' : '';
    who.append(framed(ui.boardFace(p, 'small')), el('div', '', `${esc(p.name)}<div class="dim">${esc(tie(ui, p))}</div>${held ? `<span class="tag">${held}</span>` : ''}`));
    const put = (c: Cell, id: typeof cell) => {
      const d = el('div', `cell${p === sel && id && cell === id ? ' on' : ''}`, `<span class="${c.cls}">${esc(c.st)}</span><div class="dim">${esc(c.sub)}</div>`);
      d.addEventListener('click', (e) => { e.stopPropagation(); ui.sel = p.id; cell = id; ui.renderBoard(); });
      return d;
    };
    const lk = el('div', `cell${p === sel && cell === 'look' ? ' on' : ''}`, !ui.introduced(p) ? '<span class="dim">нет данных</span>' : `<div class="${signCls(ui, p, 'sex')}">${p.sex === 'f' ? 'женщина' : 'мужчина'}</div>${ui.signs.tall !== null ? `<div class="${signCls(ui, p, 'tall')}">${tallWord(p)}</div>` : ''}<div class="${wearCls(ui, p)}">${esc(p.coatName)}</div>`);
    lk.addEventListener('click', (e) => { e.stopPropagation(); ui.sel = p.id; cell = 'look'; ui.renderBoard(); });
    r.append(who, put(motiveCell(ui, p), 'm'), put(opp, 'a'), lk, put(labCell(ui, p), null));
    r.addEventListener('click', () => { ui.sel = p.id; cell = null; ui.renderBoard(); });
    tb.append(r);
  }
  mid.append(tb);
  drawFile(ui, sel, side);
}

/** The signs the player marks; what the lab has marked is locked. */
function drawSigns(ui: CaseUI, side: HTMLElement) {
  side.append(el('h3', '', 'Приметы убийцы'));
  for (const s of SIGN_IDS) {
    const list = chips(ui, s);
    if (!list.length) continue;
    const row = el('div', 'chips'), lock = ui.locked.has(s);
    for (const [v, name] of list) {
      const on = ui.signs[s] === v;
      const c = el('span', `btn${on ? (lock ? ' lock' : ' on') : ''}`, esc(name));
      if (!lock) c.addEventListener('click', () => { ui.signs[s] = on ? null : v; ui.renderBoard(); });
      row.append(c);
    }
    side.append(el('div', 'dim sg', `${SIGN_HEAD[s]}${lock ? ' · <span class="ok">лаборатория</span>' : ''}`), row);
  }
}

/** The picked person: what the case against him stands on and what can be done; or the cell picked, to put a note under it. */
function drawFile(ui: CaseUI, p: Person, box: HTMLElement) {
  const home = world().dossier?.[p.id]?.f.address?.text;
  const top = el('div', 'top'), id = el('div', '', `<span class="nm">${esc(p.name)}</span>, ${p.age}<div class="dim">${esc(tie(ui, p))}</div>${home ? `<div class="dim">${esc(home)}</div>` : ''}`);
  const acts = el('div', 'acts');
  if (p.home !== null) acts.append(wayBtn(ui, `p${p.id}`));
  const wk = `p${p.id}`, up = ui.wall.has(wk);
  const w = el('span', `btn${up ? ' on' : ''}`, up ? 'на версии' : 'на версию');
  w.addEventListener('click', () => { if (up) unpin(ui, wk); else pinTo(ui, wk); ui.renderBoard(); });
  acts.append(w);
  id.append(acts);
  top.append(framed(ui.boardFace(p, 'head')), id);
  box.append(top);
  const ment = ui.notes.filter((n) => n.who?.includes(p.id) || (n.kind === 'talk' && talkOf(n).pid === p.id) || n.tags.some((t) => t.cat === 'motive' && t.about === p.id));
  if (cell === 'look') { drawSigns(ui, box); return; }
  const m = ui.marks.get(p.id);
  if (cell && m) {
    const c = cell;
    box.append(el('h3', '', c === 'm' ? 'Был ли мотив' : `${he(p, 'Мог ли он', 'Могла ли она')} там быть`));
    const row = el('div', 'chips');
    for (const [v, name] of (c === 'm' ? [[1, 'есть'], [2, 'нет'], [0, 'не решено']] : [[2, he(p, 'был рядом', 'была рядом')], [1, 'алиби'], [0, 'не решено']]) as [number, string][]) {
      const b = el('span', `btn${m[c] === v ? ' on' : ''}`, name);
      b.addEventListener('click', () => { m[c] = v; ui.renderBoard(); });
      row.append(b);
    }
    box.append(row, el('h3', '', 'На чём это держится'));
    const now = (c === 'm' ? motiveCell(ui, p) : chanceCell(ui, p)).note;
    // His own notes first, then the tapes and the rest: a face on a tape is his to recognise.
    const rest = ui.notes.filter((n) => !ment.includes(n) && (n.kind === 'cam' || n.kind === 'talk' || n.kind === 'paper'));
    for (const n of [...ment, ...rest]) {
      const r = el('div', `lay${n === now ? ' on' : ''}`, `<div class="dim">${esc(n.src)}, ${hhmm(n.t)}</div>${esc(said(n))}`);
      r.addEventListener('click', () => { const key = `${p.id}:${c}`; if (ui.proofs.get(key) === n.id) ui.proofs.delete(key); else ui.proofs.set(key, n.id); ui.renderBoard(); });
      box.append(r);
    }
    if (!ment.length && !rest.length) box.append(el('div', 'dim', 'Подходящих записей пока нет.'));
    return;
  }
  box.append(el('h3', '', 'На чём держится'));
  const cs: [string, Cell][] = [['Мотив', motiveCell(ui, p)], ['Возможность', chanceCell(ui, p)], ['Экспертиза', labCell(ui, p)]];
  for (const [name, c] of cs) box.append(el('div', 'pt', `<div class="row"><span class="dim">${name}</span><span class="${c.cls}">${esc(c.st)}</span></div>${esc(c.note ? said(c.note) : c.sub)}`));

  box.append(el('h3', '', 'Что можно сделать'));
  const can = (what: string, how: string, cls = 'dim') => box.append(el('div', 'pt', `${what}<div class="${cls}">${esc(how)}</div>`));
  const g = ui.grounds(p);
  if (ui.warrants.has(p.id)) can('Обыскать дом', ui.searched.has(p.id) ? 'обыск проведён' : 'ордер подписан', 'ok');
  else can('Просить ордер', g.length >= 2 ? `${g.join(', ')}: достаточно` : g.length ? `есть только ${g[0]}, нужно два основания` : 'оснований пока нет', g.length >= 2 ? 'ok' : 'dim');
  if (!ui.sampleOf(p) && !ui.refused.has(p.id)) can('Взять образец ДНК', 'попроси при разговоре');
  const lack = cs.filter(([, c]) => c.cls !== 'ok').map(([n]) => ({ Мотив: 'мотива', Возможность: 'возможности', Экспертиза: 'экспертизы' })[n]);
  if (ui.arrested === p) can(he(p, 'Задержан', 'Задержана'), ui.whereHeld(p), 'warn');
  else can('Задержать', lack.length ? `для суда не хватает ${lack.join(', ')}` : 'для суда всё есть', lack.length ? 'dim' : 'ok');

  const fp = printStrip(ui, p.id);
  if (fp) box.append(el('h3', '', 'Отпечатки'), fp);
  if (ment.length) box.append(el('h3', '', `Записи о ${he(p, 'нём', 'ней')} <span class="n">${ment.length}</span>`));
  for (const n of ment.slice().reverse()) {
    const c = el('div', 'pt', `<div class="dim">${esc(n.src)}, ${hhmm(n.t)}</div>${words(ui, n)}`);
    c.dataset.note = String(n.id);
    box.append(c);
  }
}

/** What each kind of note is written on. */
const PAPER: Record<Note['kind'], Paper> = { scene: 'card', paper: 'legal', talk: 'notebook', lab: 'card', cam: 'card' };

/** A person as a polaroid: the face, the name and what he is to her on the strip; stamps over it. */
function personPin(ui: CaseUI, p: Person, victim: boolean): HTMLElement {
  const c = el('div', `pol${!victim && struck(ui, p) ? ' struck' : ''}${victim ? ' victim' : ''}`);
  // Not looked at yet, the victim is nobody: no face, not even whether a man or a woman.
  const blank = victim && !ui.identified && !ui.k.clues.find((x) => x.kind === 'body')?.seen;
  const f = ui.photo(blank ? null : p);
  f.className = 'ph';
  c.append(f, el('b', '', esc(blank ? 'Неизвестно' : victim && !ui.identified ? he(p, 'Неизвестный', 'Неизвестная') : p.name)));
  c.append(el('small', '', esc(blank ? 'тело не осмотрено' : victim ? he(p, 'погибший', 'погибшая') : tie(ui, p))));
  if (victim) c.append(el('span', 'stamp', 'ЖЕРТВА'));
  const fp = printStrip(ui, p.id, true);
  if (fp) c.append(fp);
  if (ui.arrested === p) c.append(el('span', 'stamp held', he(p, 'ЗАДЕРЖАН', 'ЗАДЕРЖАНА')));
  return c;
}
/** A note on its own paper: who it came from and when, then the words. */
function notePin(ui: CaseUI, n: Note): HTMLElement {
  const c = el('div', 'wc');
  c.dataset.note = String(n.id);
  c.dataset.paper = PAPER[n.kind];
  c.append(el('div', 'hd', `${esc(n.src)}<span class="tm">${hhmm(n.t)}</span>`), el('div', 'tx', ui.noteHtml(n)));
  return c;
}
/** A note that is a paper: the paper itself. */
function docPin(n: Note): HTMLElement {
  const c = el('div', 'sheet'), p = paperEl(n.doc!);
  c.append(p.el);
  c.title = n.src;
  sheets.set(c, { fit: p.fit, w: n.doc!.bill || n.doc!.st ? 270 : n.doc!.paper === 'sticky' ? 105 : n.doc!.paper === 'a4' || n.doc!.paper === 'a4stamp' ? 216 : 162 });
  return c;
}
/** Papers not yet measured: how to fit their words, and how wide they hang. */
const sheets = new WeakMap<HTMLElement, { fit: () => void; w: number }>();
/** Gives a pinned thing its size, once it is in the page. */
function settle(node: HTMLElement) {
  if (node.dataset.paper) dress(node, node.dataset.paper as Paper);
  const s = sheets.get(node);
  if (!s) return;
  s.fit();
  const p = node.firstElementChild as HTMLElement, w = p.offsetWidth, h = p.offsetHeight, k = s.w / w;
  p.style.transform = `scale(${k})`;
  node.style.width = `${s.w}px`;
  node.style.height = `${Math.round(h * k)}px`;
}
/** A fact on a card of its own: what it is, the fact large, whose words and the sentence it stood in. */
function factPin(f: Fact): HTMLElement {
  const c = el('div', `wc factc ${f.kind}`);
  c.dataset.paper = 'card';
  c.append(el('div', 'hd', FACT_NAME[f.kind]), el('div', 'big', esc(f.text)), el('div', 'said', `${esc(f.src)}: ${esc(shortT(f.said, 90))}`));
  return c;
}

// ---- ЗАПИСИ: everything found, by whom it came from ----------------------------------------------------

const KINDS: { k: Note['kind']; name: string }[] = [
  { k: 'scene', name: 'На месте' },
  { k: 'paper', name: 'Бумаги и телефон' },
  { k: 'talk', name: 'Разговоры' },
  { k: 'lab', name: 'Лаборатория' },
  { k: 'cam', name: 'Камеры' },
];
/** The kind picked in the left column; null — all of them. */
let only: Note['kind'] | null = null;

/** A note's words, its facts lit; what he asked himself stands apart from the answer. */
const words = (ui: CaseUI, n: Note) => {
  const html = ui.noteHtml(n);
  return n.kind === 'talk' ? html.replace(/^«([^]*?)» — /, '<span class="said0">$1</span>') : html;
};

function drawRecords(ui: CaseUI, col: Col) {
  const side = col('notes:side');
  const of = (k: Note['kind']) => ui.notes.filter((n) => n.kind === k);
  if (only && !of(only).length) only = null;
  const pick = (k: Note['kind'] | null, name: string, n: number) => {
    if (k && !n) return;
    const e = el('div', `pick${only === k ? ' on' : ''}`, `${name}<span class="n">${n}</span>`);
    e.addEventListener('click', () => { only = k; ui.renderBoard(); });
    side.append(e);
  };
  pick(null, 'Все', ui.notes.length);
  for (const K of KINDS) pick(K.k, K.name, of(K.k).length);

  const mid = col(`notes:${only}`);
  if (!ui.notes.length) { mid.append(el('div', 'empty', 'Пока пусто. Осмотри место, поговори с людьми.')); return; }
  for (const K of KINDS) {
    if (only && only !== K.k) continue;
    const groups = new Map<string, Note[]>();
    for (const n of of(K.k)) {
      const id = K.k === 'talk' && n.key.startsWith('talk:') ? `p${talkOf(n).pid}` : n.src;
      groups.set(id, [...(groups.get(id) ?? []), n]);
    }
    if (!groups.size) continue;
    if (!only) mid.append(el('h3', '', K.name));
    for (const [id, list] of groups) {
      const g = el('div', 'grp'), src = el('div', 'src'), body = el('div');
      const p = K.k === 'talk' && /^p\d+$/.test(id) ? ui.h.city.people[Number(id.slice(1))] : null;
      if (p) src.append(framed(ui.boardFace(p, 'small')));
      src.append(list[0].src);
      for (const n of list) {
        const r = el('div', 'nt', `<span class="tm">${hhmm(n.t)}</span><div class="tx">${words(ui, n)}</div>`);
        r.dataset.note = String(n.id);
        const key = `n${n.id}`, on = ui.wall.has(key);
        const b = el('span', `btn${on ? ' on' : ''}`, on ? 'на версии' : 'на версию');
        b.addEventListener('click', () => { if (on) unpin(ui, key); else pinTo(ui, key); ui.renderBoard(); });
        r.append(b);
        body.append(r);
      }
      g.append(src, body);
      mid.append(g);
    }
  }
}

// ---- ВЕРСИЯ: the player's wall --------------------------------------------------------------------------

const SVGNS = 'http://www.w3.org/2000/svg';
/** A card being dragged, a thread being pulled from a pin, or something taken from the tray; the board is not redrawn meanwhile. */
let drag:
  | { kind: 'card'; key: string; sx: number; sy: number; ox: number; oy: number }
  | { kind: 'thread'; from: string; x: number; y: number }
  | { kind: 'new'; key: string; sx: number; sy: number; ghost: HTMLElement; gx: number }
  | null = null;
let pending = false;
/** The wall now on screen (one at a time): what the window's mouse handlers work on. */
let live: { ui: CaseUI; wall: HTMLElement; nodes: Map<string, HTMLElement>; threads: () => void; grow: () => void } | null = null;
let installed = false;
/** The wall's width in this window (the board's edges and the frame off it), on screen or not: things are pinned from the talk and the other tabs too. */
const wallWidth = () => { const u = unit(); return Math.max(600, (Math.floor(innerWidth / u) - 2 * EDGE - 8) * u - 24); };
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** −1…1, the same for a key every time. */
const jit = (key: string, salt: number) => ((hash(key + salt) % 1000) / 500) - 1;
const sizeOf = (key: string) => (key[0] === 'n' ? { w: 264, h: 170 } : key[0] === 'f' ? { w: 198, h: 150 } : { w: polW(), h: polH() });

/** A free place under the victim, near the middle, for something pinned without being placed. */
function autoSpot(ui: CaseUI, key: string): { x: number; y: number } {
  const s = sizeOf(key);
  const boxes = [...ui.wall].map(([k, q]) => {
    const n = live?.nodes.get(k);
    // (A wall not on screen now has no sizes to give.)
    const z = n?.offsetWidth ? { w: n.offsetWidth, h: n.offsetHeight } : sizeOf(k);
    return { x: q.x, y: q.y, r: q.x + z.w, b: q.y + z.h };
  });
  const W = wallWidth();
  for (let y = 56 + polH(); y < 6000; y += 30) {
    for (let i = 0; i < 60; i++) {
      const x = Math.round(W / 2 - s.w / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 40 + jit(key, 1) * 6);
      if (x < 12 || x + s.w > W - 12) continue;
      if (boxes.every((b) => x + s.w + 18 < b.x || x > b.r + 18 || y + s.h + 22 < b.y || y > b.b + 22)) return { x, y };
    }
  }
  return { x: 20, y: 20 };
}
export function pinTo(ui: CaseUI, key: string, at?: { x: number; y: number }) {
  ui.wall.set(key, at ?? autoSpot(ui, key));
}
export function unpin(ui: CaseUI, key: string) {
  ui.wall.delete(key);
  ui.threads = ui.threads.filter((t) => t.a !== key && t.b !== key);
}

/** How far under its top edge a thing out of the drawer is held. */
const GRIP = 16;
const drawerEl = () => document.querySelector<HTMLElement>('#board .drawer');
const overDrawer = (e: MouseEvent) => { const r = drawerEl()?.getBoundingClientRect(); return !!r && e.clientY > r.top; };
/** The kind of thing the drawer shows (null — all), and how far it is leafed through. */
let sort: string | null = null, leaf = 0;

function install() {
  if (installed) return;
  installed = true;
  addEventListener('mousemove', (e) => {
    if (!drag) return;
    if (drag.kind === 'new') {
      drag.ghost.style.left = `${e.clientX - drag.gx}px`;
      drag.ghost.style.top = `${e.clientY - GRIP}px`;
      return;
    }
    if (!live) return;
    const r = live.wall.getBoundingClientRect();
    if (drag.kind === 'card') {
      const pos = live.ui.wall.get(drag.key)!;
      pos.x = Math.max(0, drag.ox + e.clientX - drag.sx);
      pos.y = Math.max(0, drag.oy + e.clientY - drag.sy);
      const n = live.nodes.get(drag.key)!;
      n.style.left = `${pos.x}px`;
      n.style.top = `${pos.y}px`;
      live.grow();
      drawerEl()?.classList.toggle('off', drag.key !== 'v' && overDrawer(e));
    } else { drag.x = e.clientX - r.left; drag.y = e.clientY - r.top; }
    live.threads();
  });
  addEventListener('mouseup', (e) => {
    if (!drag || !live) return;
    const d = drag;
    drag = null;
    if (d.kind === 'new') {
      d.ghost.remove();
      // Dropped on the cork: there. Only clicked: a free place under the victim. Dropped elsewhere: nothing.
      const cork = live.wall.parentElement!.getBoundingClientRect();
      const r = live.wall.getBoundingClientRect();
      const inside = e.clientX > cork.left && e.clientX < cork.right && e.clientY > cork.top && e.clientY < cork.bottom;
      if (inside) pinTo(live.ui, d.key, { x: Math.max(0, e.clientX - r.left - d.gx), y: Math.max(0, e.clientY - r.top - GRIP) });
      else if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) pinTo(live.ui, d.key);
      pending = false;
      live.ui.renderBoard();
      return;
    }
    if (d.kind === 'card') {
      live.nodes.get(d.key)?.classList.remove('lift');
      // Let go over the drawer: back into it (the victim stays where he was). Not moved at all: a paper is taken up and read.
      if (overDrawer(e)) {
        const q = live.ui.wall.get(d.key)!;
        if (d.key === 'v') { q.x = d.ox; q.y = d.oy; } else unpin(live.ui, d.key);
        pending = true;
      } else if (d.key[0] === 'n' && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) {
        const n = live.ui.notes.find((x) => `n${x.id}` === d.key);
        if (n) live.ui.readAgain(n);
      }
    } else {
      const to = cardUnder(e.clientX, e.clientY, false);
      const T = live.ui.threads;
      if (to && to !== d.from && !T.some((t) => (t.a === d.from && t.b === to) || (t.a === to && t.b === d.from))) T.push({ a: d.from, b: to });
    }
    // (What was taken off has no place any more: the wall is drawn anew, not its threads.)
    if (pending) { pending = false; live.ui.renderBoard(); } else live.threads();
  });
}

/** The card under a point, looking through the threads; with onPin, only if the point is on its pin. */
function cardUnder(x: number, y: number, onPin: boolean): string | undefined {
  for (const e of document.elementsFromPoint(x, y)) {
    if (e instanceof SVGElement) continue;
    if (onPin && !e.classList.contains('pin')) continue;
    const k = (e as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key;
    if (k) return k;
  }
  return undefined;
}

function drawWall(ui: CaseUI, root: HTMLElement) {
  install();
  const cork = el('div', 'cork wallc');
  const wall = el('div', 'wall');
  cork.append(wall);
  cork.dataset.keep = 'wall';
  root.append(cork);
  const V = ui.k.victim;
  ui.settleNames();
  const pos = ui.wall;
  // The victim is the first thing up, at the top in the middle.
  if (!pos.has('v')) pos.set('v', { x: Math.round(wallWidth() / 2 - polW() / 2), y: 26 });

  // What there is to pin: everyone met, every note.
  const all = new Map<string, () => HTMLElement>();
  all.set('v', () => personPin(ui, V, true));
  for (const p of people(ui)) all.set(`p${p.id}`, () => personPin(ui, p, false));
  for (const n of ui.notes) all.set(`n${n.id}`, () => (n.doc ? docPin(n) : notePin(ui, n)));
  for (const [k, f] of ui.facts) all.set(k, () => factPin(f));
  for (const k of [...pos.keys()]) if (!all.has(k)) unpin(ui, k);

  // The drawer: what is not up yet, the newest first. Click — pinned under the victim; drag — pinned where it is let go.
  const loose = [...all.keys()].filter((k) => !pos.has(k)).reverse();
  const kindOf = (k: string) => (k[0] === 'n' ? ui.notes.find((n) => `n${n.id}` === k)!.kind : k[0]);
  const drawer = el('div', 'drawer'), dh = el('div', 'dh'), strip = el('div', 'strip');
  const sorts: [string, string][] = [['p', 'Люди'], ['scene', 'На месте'], ['paper', 'Бумаги'], ['talk', 'Разговоры'], ['lab', 'Лаборатория'], ['cam', 'Камеры'], ['f', 'Сведения']];
  if (sort && !loose.some((k) => kindOf(k) === sort)) sort = null;
  const pick = (id: string | null, name: string) => {
    const n = id ? loose.filter((k) => kindOf(k) === id).length : loose.length;
    if (!n) return;
    const b = el('span', sort === id ? 'on' : '', `${name}<i>${n}</i>`);
    b.addEventListener('click', () => { sort = id; leaf = 0; ui.renderBoard(); });
    dh.append(b);
  };
  pick(null, 'Всё');
  for (const [id, name] of sorts) pick(id, name);
  drawer.append(dh, strip);
  root.append(drawer);
  if (!loose.length) strip.append(el('div', 'none', 'Ящик пуст: всё уже на доске'));
  for (const k of loose) {
    if (sort && kindOf(k) !== sort) continue;
    const t = el('div', 'th'), node = all.get(k)!();
    t.append(node);
    strip.append(t);
    settle(node);
    // A photo goes in whole, with its name; a paper is known by its top.
    const s = node.classList.contains('pol') ? (37 * unit()) / polH() : 0.8;
    t.style.width = `${Math.round(node.offsetWidth * s)}px`;
    node.style.transform = `scale(${s})`;
    t.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const ghost = all.get(k)!();
      ghost.classList.add('ghost');
      root.append(ghost);
      settle(ghost);
      const gx = Math.round(ghost.offsetWidth / 2);
      ghost.style.left = `${e.clientX - gx}px`;
      ghost.style.top = `${e.clientY - GRIP}px`;
      drag = { kind: 'new', key: k, sx: e.clientX, sy: e.clientY, ghost, gx };
    });
  }
  strip.scrollLeft = leaf;
  strip.addEventListener('scroll', () => { leaf = strip.scrollLeft; });
  strip.addEventListener('wheel', (e) => { e.preventDefault(); strip.scrollLeft += e.deltaY || e.deltaX; }, { passive: false });

  // The wall itself: only what the player put up.
  const keys = [...pos.keys()];
  const nodes = new Map<string, HTMLElement>();
  for (const k of keys) {
    const node = all.get(k)!();
    node.dataset.key = k;
    tilt(node, hash(k));
    if (k !== 'v') {
      const un = crossOff('снять');
      un.addEventListener('mousedown', (e) => e.stopPropagation());
      un.addEventListener('click', () => { unpin(ui, k); ui.renderBoard(); });
      node.append(un);
    }
    const q = pos.get(k)!;
    node.style.left = `${q.x}px`;
    node.style.top = `${q.y}px`;
    wall.append(node);
    nodes.set(k, node);
  }
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.classList.add('threads');
  wall.append(svg);
  // The pins sit over the thread (it is wound under their heads), so they are a layer of their own, above it.
  const pins = new Map<string, HTMLImageElement>();
  for (const k of keys) {
    const pn = el('img', 'pin');
    pn.src = artUrl(k === 'v' ? 'pin-brass' : 'pin-red');
    pn.draggable = false;
    pn.dataset.key = k;
    pn.style.setProperty('--pt', `${(hash(k) % 25) - 12}deg`);
    wall.append(pn);
    pins.set(k, pn);
  }
  const box = (k: string) => { const q = pos.get(k)!; const n = nodes.get(k)!; return { x: q.x, y: q.y, r: q.x + n.offsetWidth, b: q.y + n.offsetHeight }; };
  const grow = () => {
    // (Never less than the cork: its min-width and min-height.)
    let w = 0, h = 0;
    for (const k of keys) { const b = box(k); w = Math.max(w, b.r + 16); h = Math.max(h, b.b + 40); }
    wall.style.width = `${w}px`;
    wall.style.height = `${h}px`;
  };

  // The threads: from pin head to pin head, sagging a little under their own weight.
  const pinAt = (k: string) => { const q = pos.get(k)!; return { x: q.x + nodes.get(k)!.offsetWidth / 2, y: q.y - 6 }; };
  const path = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const sag = Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.1);
    return `M${a.x},${a.y} Q${(a.x + b.x) / 2},${(a.y + b.y) / 2 + sag} ${b.x},${b.y}`;
  };
  const mk = (tag: string, at: Record<string, string>) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); svg.append(e); return e; };
  const threads = () => {
    for (const [k, pn] of pins) { const a = pinAt(k); pn.style.left = `${a.x - 14}px`; pn.style.top = `${a.y - 12}px`; }
    svg.innerHTML = '';
    ui.threads = ui.threads.filter((t) => nodes.has(t.a) && nodes.has(t.b));
    for (const t of ui.threads) {
      const d = path(pinAt(t.a), pinAt(t.b));
      mk('path', { d, class: 'sh' });
      mk('path', { d, class: 'th' });
      const hit = mk('path', { d, class: 'hit' });
      // A thread lies over the pins it ends at: pressed over a pin it pulls a new thread from it, pressed elsewhere it comes off.
      hit.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const p = cardUnder(e.clientX, e.clientY, true);
        if (p) { const r = wall.getBoundingClientRect(); drag = { kind: 'thread', from: p, x: e.clientX - r.left, y: e.clientY - r.top }; return; }
        ui.threads = ui.threads.filter((x) => x !== t);
        threads();
      });
    }
    if (drag?.kind === 'thread') mk('path', { d: path(pinAt(drag.from), drag), class: 'th pull' });
  };
  live = { ui, wall, nodes, threads, grow };
  // Paper first takes its size, then the wall and the threads are measured.
  for (const n of nodes.values()) settle(n);
  requestAnimationFrame(() => { if (live?.wall === wall) { grow(); threads(); } });
  grow();
  threads();

  wall.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    const card = t.closest<HTMLElement>('[data-key]');
    // A lit fact on a note is for the click that takes it.
    if (!card || t.closest('.fx')) return;
    e.preventDefault();
    const key = card.dataset.key!;
    if (t.classList.contains('pin')) {
      const r = wall.getBoundingClientRect();
      drag = { kind: 'thread', from: key, x: e.clientX - r.left, y: e.clientY - r.top };
    } else {
      const q = pos.get(key)!;
      drag = { kind: 'card', key, sx: e.clientX, sy: e.clientY, ox: q.x, oy: q.y };
      // On top of the others: last of the cards, under the threads and the pins.
      wall.insertBefore(card, svg);
      card.classList.add('lift');
    }
  });
}
