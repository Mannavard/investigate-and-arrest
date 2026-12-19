/**
 * Lab (dev only): the case's board, as the main game draws it — paper on pins over cork.
 *
 * ДЕЛО: what happened, the places, and the open questions of the case (the first unanswered one is
 * what the banner shows: it is what the detective is after now). ПОДОЗРЕВАЕМЫЕ: everyone met, a card
 * each, read against the signs the player has marked in the strip on top; a picked card opens the
 * file beside. ЗАМЕТКИ: every note, a card each, by where it came from. КАМЕРЫ and СУД as before.
 *
 * The signs are the player's: he marks what a witness said. Only the lab's paper marks itself.
 */
import '../../src/styles/fonts.css';
import type { Person } from './gen';
import { fibreColour, he, hhmm, lightCoat, type Note } from './case';
import type { CaseUI } from './caseui';

export type SignId = 'sex' | 'tall' | 'tone' | 'colour';
export type Signs = Record<SignId, string | null>;
export type BoardTab = 'case' | 'people' | 'notes' | 'cams' | 'charge';

const SIGN_IDS: SignId[] = ['sex', 'tall', 'tone', 'colour'];
const SIGN_HEAD: Record<SignId, string> = { sex: 'Пол', tall: 'Рост', tone: 'Пальто', colour: 'Цвет пальто' };
const tallKey = (h: number) => (h >= 183 ? 'high' : h <= 168 ? 'low' : 'mid');
const coatWord = (p: Person) => p.coatName.split(' ')[0];

/** What he is by this sign: the value the strip's chips are keyed by. */
export function signOf(p: Person, s: SignId): string {
  if (s === 'sex') return p.sex;
  if (s === 'tall') return tallKey(p.height);
  if (s === 'tone') return lightCoat(p) ? 'light' : 'dark';
  return fibreColour(p);
}
/** null: the sign is not marked; else whether he fits it. */
export function fits(ui: CaseUI, p: Person, s: SignId): boolean | null {
  const v = ui.signs[s];
  return v === null ? null : signOf(p, s) === v;
}
const struck = (ui: CaseUI, p: Person) => SIGN_IDS.some((s) => fits(ui, p, s) === false);

/** The chips of a sign: fixed for the body, the coats as far as the people met have them. */
function chips(ui: CaseUI, s: SignId): [string, string][] {
  if (s === 'sex') return [['m', 'мужчина'], ['f', 'женщина']];
  if (s === 'tall') return [['low', 'невысокий'], ['mid', 'среднего роста'], ['high', 'высокий']];
  if (s === 'tone') return [['dark', 'тёмное'], ['light', 'светлое']];
  const m = new Map<string, string>();
  for (const p of people(ui)) m.set(fibreColour(p), coatWord(p));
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
  const papersDone = seen('papers') && seen('phone');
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
  out.push({ id: 'look', q: 'Как выглядит убийца?', a: marked.length >= 2 ? marked.filter((s) => s !== 'tone' || ui.signs.colour === null).map((s) => chipName(ui, s, ui.signs[s]!) + (s === 'tone' || s === 'colour' ? ' пальто' : '')).join(', ') + '.' : null, hint: marked.length === 1 ? 'одна примета' : undefined });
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
  let last = -1;
  qs.forEach((q, i) => { if (q.a !== null) last = i; });
  return qs.slice(last + 1).find((q) => q.a === null) ?? qs.find((q) => q.id === 'who' && q.a === null) ?? qs.find((q) => q.a === null) ?? null;
}

// ---- the board ----------------------------------------------------------------------------------------

export const BOARD_CSS = `
#board { position: fixed; inset: 0; z-index: 30; background: rgba(8,6,20,0.97); display: flex; flex-direction: column; gap: 10px; padding: 12px 22px 18px; box-sizing: border-box; font: 13px/1.45 'IBM Plex Mono', monospace; color: #ebe6f6; }
#board[hidden] { display: none; }
body.board-open #hud, body.board-open #bannerWrap, body.board-open #keys, body.board-open #mini, body.board-open #toast, body.board-open #dlg { visibility: hidden; }
#board > .cork, #board > .prow { flex: 1; }
#board .bh { display: flex; align-items: flex-end; gap: 6px; border-bottom: 2px solid #3a3468; flex: none; min-width: 0; }
#board .bh h1 { font: 21px/1.7 'Head', monospace; white-space: nowrap; color: #ff3d55; margin: 0 18px 0 0; letter-spacing: 1px; font-weight: normal; }
#board .tab { font: 15px/1.7 'Head', monospace; white-space: nowrap; padding: 2px 12px 0; border: 2px solid #3a3468; border-bottom: 0; color: #8e88b2; background: #14112b; cursor: pointer; letter-spacing: 1px; }
#board .tab:hover { color: #ebe6f6; }
#board .tab.on { color: #ebe6f6; background: #1c1840; border-color: #ebe6f6; }
#board .tab .n { display: inline-block; background: #8e88b2; color: #0a0818; padding: 0 5px; margin-left: 6px; line-height: 1.3; }
#board .tab.on .n { background: #f0c050; }
#board .tab .dot { color: #ff3d55; margin-left: 4px; }
#board .bh .sp { flex: 1; }
#board .bh .clock { color: #8e88b2; margin-bottom: 6px; }
#board .bh .x { background: none; border: 0; color: #8e88b2; font: 20px monospace; cursor: pointer; margin: 0 0 4px 12px; }
#board .bh .x:hover { color: #ebe6f6; }
#board .signs { flex: none; display: flex; gap: 22px; flex-wrap: wrap; background: #14112b; border: 2px solid #3a3468; padding: 6px 12px 8px; }
#board .signs[hidden] { display: none; }
#board .sg h5 { font: 10px/1.7 'Head', monospace; color: #8e88b2; margin: 0; font-weight: normal; letter-spacing: 1px; }
#board .chips { display: flex; gap: 4px; flex-wrap: wrap; }
#board .chip { border: 2px solid #3a3468; padding: 1px 8px; cursor: pointer; color: #ebe6f6; background: #0a0818; user-select: none; }
#board .chip:hover { border-color: #8e88b2; }
#board .chip.yes { border-color: #a8d67c; color: #a8d67c; }
#board .chip.lock { border-color: #f0c050; color: #f0c050; cursor: default; }
#board .chip.no { color: #5a5478; border-color: #24203e; }
#board .cork { min-height: 0; overflow: auto; background: repeating-linear-gradient(45deg, #2a1f18 0 6px, #251b15 6px 12px); border: 3px solid #4a3828; box-shadow: inset 0 0 40px #000; padding: 20px 18px; box-sizing: border-box; }
#board .prow { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-height: 0; }
#board .prow > .cork { min-height: 0; }
#board .prow.withfile { grid-template-columns: minmax(0, 1fr) 380px; }
#board .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 22px 16px; align-content: start; }
#board .card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 12px 8px 9px; background: #e6dfcc; color: #15121c; box-shadow: 3px 4px 0 rgba(0,0,0,.6); cursor: pointer; transform: rotate(var(--tilt, 0deg)); transition: transform .12s; text-align: center; font-size: 12px; line-height: 1.3; }
#board .card:hover { transform: rotate(0deg) scale(1.03); z-index: 1; }
#board .card img { width: 64px; height: 64px; background: #2a2440; image-rendering: pixelated; margin-bottom: 4px; }
#board .card b { font-size: 13px; }
#board .card small { color: #5a5468; font-size: 11px; }
#board .card.struck { filter: brightness(.42); }
#board .card.sel { outline: 3px solid #f0c050; outline-offset: 3px; z-index: 2; }
#board .card.sel .pin { background: #f0c050; }
#board .pin { position: absolute; top: -5px; left: 50%; width: 10px; height: 10px; margin-left: -5px; background: #ff3d55; border-radius: 50%; box-shadow: 1px 2px 0 #000; }
#board .tr { color: #3a3448; }
#board .tr.ok { color: #2d6a1a; font-weight: 600; }
#board .tr.bad { color: #a01020; text-decoration: line-through; }
#board .stamp { position: absolute; right: -6px; top: 22px; padding: 0 5px; border: 2px solid #a01020; color: #a01020; font: 10px/1.7 'Head', monospace; transform: rotate(12deg); background: rgba(230,223,204,.88); letter-spacing: 1px; }
#board .stamp.ok { border-color: #2d6a1a; color: #2d6a1a; transform: rotate(-12deg); top: 46px; }
#board .stamp.held { border-color: #15121c; color: #15121c; transform: rotate(-6deg); top: 4px; right: auto; left: -6px; }
#board .cols { display: flex; gap: 22px; align-items: flex-start; padding: 0 6px; }
#board .col { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
#board .col > h4 { font: 12px/1.7 'Head', monospace; color: #e6dfcc; margin: 0 0 -8px; letter-spacing: 1px; font-weight: normal; text-shadow: 1px 1px 0 #000; }
#board .col > h4 .n { color: #8e88b2; }
#board .pp { position: relative; background: #e6dfcc; color: #15121c; box-shadow: 3px 4px 0 rgba(0,0,0,.6); padding: 12px 12px 10px; transform: rotate(var(--tilt, 0deg)); }
#board .pp.y { background: #f2e3a6; }
#board .pp .hd { font: 10px/1.7 'Head', monospace; letter-spacing: 1px; padding-top: 3px; display: flex; gap: 6px; align-items: baseline; }
#board .pp .hd i { display: inline-block; width: 9px; height: 9px; flex: none; }
#board .pp .hd .tm { margin-left: auto; color: #6a6478; font: 11px 'IBM Plex Mono', monospace; }
#board .pp .tx { margin-top: 2px; }
#board .pp h3 { font: 11px/1.7 'Head', monospace; color: #a01020; margin: 10px 0 0; font-weight: normal; letter-spacing: 1px; }
#board .pp h3:first-child { margin-top: 0; }
#board .pp .row { padding: 4px 0; border-bottom: 1px solid #cfc6ad; color: #15121c; }
#board .pp .row:last-child { border-bottom: 0; }
#board .pp .dim { color: #5a5468; }
#board .pp .t { color: #8a5a00; }
#board .pp .nm { color: #15121c; font-weight: 600; }
#board .pp .who { display: flex; gap: 10px; align-items: flex-start; }
#board .pp .who img { width: 48px; height: 48px; flex: none; image-rendering: pixelated; background: #2a2440; }
#board .pp .btn { color: #1d3f8a; border: 1px solid #8a90b0; background: #efe9d8; padding: 0 6px; cursor: pointer; white-space: nowrap; }
#board .pp .btn:hover { background: #fff; }
#board .pp .btn.on { color: #8a5a00; border-color: #c08000; }
#board .q { position: relative; }
#board .q .qq { font-weight: 600; }
#board .q .qa { color: #2d4a1a; margin-top: 2px; }
#board .q .qh { color: #8a5a00; margin-top: 2px; font-size: 12px; }
#board .q.done { filter: brightness(.82); }
#board .q.done .qa { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#board .q.done .qq { color: #5a5468; }
#board .q.now { outline: 3px solid #f0c050; outline-offset: 2px; }
#board .q .mk { position: absolute; right: 8px; top: 6px; font: 15px/1.7 'Head', monospace; }
#board .q.done .mk { color: #2d6a1a; }
#board .q.now .mk { color: #c08000; }
#board .file { min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; background: rgba(20,17,43,.98); border: 2px solid #f0c050; padding: 12px 14px; box-sizing: border-box; }
#board .file .top { display: flex; gap: 12px; align-items: flex-start; }
#board .file .top img { width: 72px; height: 72px; image-rendering: pixelated; background: #2a2440; flex: none; }
#board .file .top h2 { font: 16px/1.7 'Head', monospace; color: #ff3d55; margin: -4px 0 0; font-weight: normal; letter-spacing: 1px; }
#board .file .top .s { color: #8e88b2; }
#board .file .top .x { margin-left: auto; background: none; border: 0; color: #8e88b2; font: 18px monospace; cursor: pointer; }
#board .file table { border-collapse: collapse; width: 100%; }
#board .file th { font: 10px/1.7 'Head', monospace; color: #8e88b2; font-weight: normal; text-align: left; letter-spacing: 1px; }
#board .file td { padding: 3px 4px 3px 0; border-top: 1px solid #2a2550; }
#board .file td.k { color: #8e88b2; }
#board .file .ok { color: #a8d67c; }
#board .file .bad { color: #ff3d55; }
#board .file h4 { font: 11px/1.7 'Head', monospace; color: #ff3d55; margin: 4px 0 0; font-weight: normal; letter-spacing: 1px; }
#board .file .mini { background: #e6dfcc; color: #15121c; padding: 6px 8px; font-size: 12px; }
#board .file .mini .s { color: #6a6478; }
#board .marks { display: flex; gap: 6px; flex-wrap: wrap; }
#board .mark { cursor: pointer; border: 2px solid #3a3468; padding: 0 8px; color: #8e88b2; }
#board .mark.yes { color: #a8d67c; border-color: #3a6a3a; }
#board .mark.no { color: #ff3d55; border-color: #6a2a34; }
#board .file .btn { color: #8fb8ff; border: 1px solid #2f3a5a; background: rgba(20,24,44,.8); padding: 0 8px; cursor: pointer; }
#board .dark { max-width: 820px; margin: 0 auto; background: rgba(20,17,43,.98); border: 2px solid #3a3468; padding: 12px 16px; }
#board .dark h3 { margin: 10px 0 4px; font: 14px/1.7 'Head', monospace; color: #ff3d55; letter-spacing: 1px; font-weight: normal; }
#board .dark h3:first-child { margin-top: 0; }
#board .dark .row { padding: 5px 0; border-bottom: 1px solid #1e1c30; color: #cfcae0; }
#board .dark .t { color: #ffe2a8; }
#board .dark .src { color: #8fb8ff; }
#board .dark .dim { color: #8a86a0; }
#board .dark .who { display: flex; gap: 8px; align-items: flex-start; }
#board .dark .who img { width: 40px; height: 40px; flex: none; }
#board .dark .who .nm { color: #ffe2a8; }
#board .dark .cam { cursor: pointer; }
#board .dark .cam:hover { background: #16142a; }
#board .dark .cam.pin { color: #ffe2a8; }
#board .dark select { width: 100%; background: #14122a; color: #ebe6f6; border: 1px solid #2f2b48; font: inherit; margin: 2px 0 8px; }
#board .dark input[type=time] { background: #14122a; color: #ebe6f6; border: 1px solid #2f2b48; font: inherit; }
@media (max-width: 1280px) { #board .bh h1 { font-size: 17px; margin-right: 10px; } #board .tab { font-size: 13px; padding: 2px 8px 0; } #board .bh .clock { display: none; } }
#board .wallc { padding: 0; position: relative; }
#board .wall { position: relative; min-width: 100%; min-height: 100%; }
#board .wall > [data-key] { position: absolute; cursor: grab; user-select: none; box-shadow: 3px 4px 0 rgba(0,0,0,.55); }
#board .wall > .wc { width: 212px; box-sizing: border-box; font-size: 12px; line-height: 1.38; }
#board .wall > .wc.photo { background: #d9d4c8; border: 6px solid #f2efe6; border-bottom-width: 14px; }
#board .wall > .wp { width: 122px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 12px 6px 7px; background: #e6dfcc; color: #15121c; font-size: 12px; line-height: 1.25; transform: rotate(var(--tilt, 0deg)); }
#board .wall > .wp img { width: 48px; height: 48px; image-rendering: pixelated; background: #2a2440; margin-bottom: 3px; }
#board .wall > .wp small { color: #5a5468; font-size: 11px; }
#board .wall > .wp.victim { background: #efd9d0; padding-bottom: 26px; }
#board .wall > .wp.victim .stamp { top: auto; bottom: 3px; right: 50%; margin-right: -32px; transform: rotate(-7deg); }
#board .wall > .wp.struck { filter: brightness(.5); }
#board .wall > .lift { cursor: grabbing; box-shadow: 8px 12px 10px rgba(0,0,0,.55); }
#board .wall .pin { width: 13px; height: 13px; margin-left: -6px; top: -6px; cursor: crosshair; z-index: 1; }
#board .wall .pin:hover { background: #ff8a96; }
#board .threads { position: absolute; left: 0; top: 0; pointer-events: none; }
#board .threads .th { fill: none; stroke: #c4182c; stroke-width: 2.2; }
#board .threads .th.pull { stroke-dasharray: 6 4; }
#board .threads .sh { fill: none; stroke: rgba(0,0,0,.45); stroke-width: 2.2; transform: translate(2px, 3px); }
#board .threads .hit { fill: none; stroke: transparent; stroke-width: 12; pointer-events: stroke; cursor: pointer; }
#board .threads .hit:hover + .pn, #board .threads .hit:hover { stroke: rgba(255,90,110,.25); }
#board .threads .pn { fill: #ff3d55; stroke: #000; stroke-width: 1; }
#board .empty { color: #b8a890; text-align: center; margin-top: 40px; font: 15px/1.7 'Head', monospace; letter-spacing: 1px; }
#banner .now { flex-basis: 100%; text-align: center; color: #ebe6f6; cursor: pointer; }
#banner .now .k { color: #f0c050; }
#banner .now .h { color: #8a86a0; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** A slight tilt per card, the same every time it is drawn. */
const tilt = (e: HTMLElement, seed: number) => e.style.setProperty('--tilt', `${(((seed * 7919) % 9) - 4) * 0.35}deg`);
const pin = () => el('span', 'pin');

/** The board, drawn whole into `root` from the case's state. */
export function drawBoard(ui: CaseUI, root: HTMLElement) {
  // Mid-drag the board waits: it is drawn again when the mouse lets go.
  if (drag) { pending = true; return; }
  const prev = root.querySelector('.cork');
  const scroll = root.dataset.tab === ui.tab && prev ? [prev.scrollLeft, prev.scrollTop] : null;
  root.dataset.tab = ui.tab;
  root.innerHTML = '';
  ui.fresh.delete(ui.tab);
  // Head: the title, the tabs, the clock, close.
  const bh = el('div', 'bh');
  bh.append(el('h1', '', 'ДОСКА РАССЛЕДОВАНИЯ'));
  const count: Partial<Record<BoardTab, number>> = { people: people(ui).length, notes: ui.notes.length };
  const tabs: [BoardTab, string][] = [['case', 'ДЕЛО'], ['people', 'ПОДОЗРЕВАЕМЫЕ'], ['notes', 'СТЕНА'], ['cams', 'КАМЕРЫ'], ['charge', 'СУД']];
  for (const [id, name] of tabs) {
    const n = count[id];
    const t = el('div', `tab${ui.tab === id ? ' on' : ''}`, `${name}${n ? `<span class="n">${n}</span>` : ''}${ui.fresh.has(id) ? '<span class="dot">•</span>' : ''}`);
    t.addEventListener('click', () => { ui.tab = id; ui.renderBoard(); });
    bh.append(t);
  }
  bh.append(el('span', 'sp'), el('span', 'clock', hhmm(ui.h.now())));
  const x = el('button', 'x', '✕');
  x.addEventListener('click', () => ui.toggleBoard(false));
  bh.append(x);
  root.append(bh);

  // The signs strip, over the people and the notes.
  const signs = el('div', 'signs');
  signs.hidden = ui.tab !== 'people' && ui.tab !== 'notes';
  for (const s of SIGN_IDS) {
    const list = chips(ui, s);
    if (!list.length) continue;
    const g = el('div', 'sg');
    g.append(el('h5', '', SIGN_HEAD[s]));
    const row = el('div', 'chips');
    const lock = ui.locked.has(s);
    for (const [v, name] of list) {
      const on = ui.signs[s] === v;
      const c = el('span', `chip${on ? (lock ? ' lock' : ' yes') : ui.signs[s] !== null ? ' no' : ''}`, `${on ? '✓ ' : ''}${esc(name)}`);
      if (lock && on) c.title = 'лаборатория';
      if (!lock) c.addEventListener('click', () => { ui.signs[s] = on ? null : v; ui.renderBoard(); });
      row.append(c);
    }
    g.append(row);
    signs.append(g);
  }
  root.append(signs);

  if (ui.tab === 'case') drawCase(ui, root);
  if (ui.tab === 'people') drawPeople(ui, root);
  if (ui.tab === 'notes') drawWall(ui, root);
  if (ui.tab === 'cams' || ui.tab === 'charge') {
    const cork = el('div', 'cork');
    const dark = el('div', 'dark');
    if (ui.tab === 'cams') ui.boardCams(dark); else ui.boardCharge(dark);
    cork.append(dark);
    root.append(cork);
  }
  const cork = root.querySelector('.cork');
  if (scroll && cork) { cork.scrollLeft = scroll[0]; cork.scrollTop = scroll[1]; }
}

function drawCase(ui: CaseUI, root: HTMLElement) {
  const cork = el('div', 'cork');
  const cols = el('div', 'cols');
  const left = el('div', 'col');
  left.append(el('h4', '', 'ДЕЛО'));
  const pp = el('div', 'pp');
  tilt(pp, 3);
  pp.append(pin());
  ui.boardCase(pp);
  left.append(pp);
  const mid = el('div', 'col');
  const qs = questions(ui);
  const cur = currentQ(ui);
  const now = qs.find((q) => q.id === cur?.id);
  mid.append(el('h4', '', `ВОПРОСЫ <span class="n">· открыто ${qs.filter((q) => q.a === null).length}</span>`));
  qs.forEach((q, i) => {
    const c = el('div', `pp q${q.a !== null ? ' done' : ''}${q === now ? ' now' : ''}`);
    tilt(c, i + 5);
    c.append(pin(), el('span', 'mk', q.a !== null ? '✓' : '?'), el('div', 'qq', esc(q.q)));
    if (q.a !== null) c.append(el('div', 'qa', esc(q.a)));
    else if (q.hint) c.append(el('div', 'qh', esc(q.hint)));
    mid.append(c);
  });
  cols.append(left, mid);
  cork.append(cols);
  root.append(cork);
  // The question being worked on stays in view.
  requestAnimationFrame(() => mid.querySelector('.now')?.scrollIntoView({ block: 'nearest' }));
}

function drawPeople(ui: CaseUI, root: HTMLElement) {
  const list = people(ui);
  const sel = list.find((p) => p.id === ui.sel) ?? null;
  const prow = el('div', `prow${sel ? ' withfile' : ''}`);
  const cork = el('div', 'cork');
  if (!list.length) cork.append(el('div', 'empty', 'Пока никого'));
  const grid = el('div', 'grid');
  const V = ui.k.victim;
  for (const p of list) {
    const c = el('div', `card${struck(ui, p) ? ' struck' : ''}${sel === p ? ' sel' : ''}`);
    tilt(c, p.id);
    c.append(pin(), ui.boardFace(p));
    c.append(el('b', '', esc(p.name)));
    const l = V.links.find((x) => x.to === p.id);
    c.append(el('small', '', esc(l ? l.kind : p.job ? p.job.title : p.status)));
    const cls = (s: SignId) => { const f = fits(ui, p, s); return f === null ? 'tr' : f ? 'tr ok' : 'tr bad'; };
    const f = p.sex === 'f';
    const tallW = p.height >= 183 ? (f ? 'высокая' : 'высокий') : p.height <= 168 ? (f ? 'невысокая' : 'невысокий') : 'среднего роста';
    c.append(el('div', '', `<span class="${cls('sex')}">${f ? 'женщина' : 'мужчина'}</span>, <span class="${cls('tall')}">${tallW}</span>`));
    const coatCls = ui.signs.colour !== null ? cls('colour') : cls('tone');
    c.append(el('div', '', `<span class="${coatCls}">${esc(p.coatName)}</span>`));
    const m = ui.marks.get(p.id);
    if (m?.m === 1) c.append(el('span', 'stamp', 'МОТИВ'));
    if (m?.a === 1) c.append(el('span', 'stamp ok', 'АЛИБИ'));
    if (ui.arrested === p) c.append(el('span', 'stamp held', he(p, 'ЗАДЕРЖАН', 'ЗАДЕРЖАНА')));
    else if (ui.warrants.has(p.id)) c.append(el('span', 'stamp held', 'ОРДЕР'));
    c.addEventListener('click', () => { ui.sel = sel === p ? null : p.id; ui.renderBoard(); });
    grid.append(c);
  }
  cork.append(grid);
  prow.append(cork);
  if (sel) prow.append(drawFile(ui, sel));
  root.append(prow);
}

/** The picked person: what he is against the signs, the marks, every note that names him. */
function drawFile(ui: CaseUI, p: Person): HTMLElement {
  const city = ui.h.city;
  const V = ui.k.victim;
  const box = el('div', 'file');
  const top = el('div', 'top');
  const home = p.home !== null ? city.units[p.home] : null;
  const l = V.links.find((x) => x.to === p.id);
  const info = el('div', '', `<h2>${esc(p.name)}</h2><div class="s">${p.age} · ${esc(p.job ? `${p.job.title}, ${p.job.where}` : p.status)}</div>`
    + `${l ? `<div>${esc(he(V, 'Погибшему', 'Погибшей'))}: ${esc(l.kind)}</div>` : ''}<div class="s">~${Math.round(p.height / 5) * 5} см</div>`);
  const x = el('button', 'x', '✕');
  x.addEventListener('click', () => { ui.sel = null; ui.renderBoard(); });
  top.append(ui.boardFace(p), info, x);
  box.append(top);
  // His signs against the board's.
  const t = el('table');
  t.append(el('tr', '', '<th></th><th>НА ДОСКЕ</th><th>У НЕГО</th><th></th>'));
  for (const s of SIGN_IDS) {
    if (s === 'colour' && ui.signs.colour === null) continue;
    const f = fits(ui, p, s);
    const mine = s === 'colour' || s === 'tone' ? (s === 'colour' ? coatWord(p) : chipName(ui, s, signOf(p, s))) : chipName(ui, s, signOf(p, s));
    t.append(el('tr', '', `<td class="k">${SIGN_HEAD[s]}</td><td>${ui.signs[s] ? esc(chipName(ui, s, ui.signs[s]!)) : '—'}</td><td class="${f === null ? '' : f ? 'ok' : 'bad'}">${esc(mine)}</td><td class="${f ? 'ok' : 'bad'}">${f === null ? '' : f ? '✓' : '✗'}</td>`));
  }
  box.append(t);
  // The player's own marks.
  const m = ui.marks.get(p.id);
  if (m) {
    const marks = el('div', 'marks');
    const mk = (label: string, key: 'm' | 'a') => {
      const v = m[key];
      const b = el('span', `mark${v === 1 ? ' yes' : v === 2 ? ' no' : ''}`, `${label} ${v === 1 ? '✓' : v === 2 ? '✗' : '?'}`);
      b.addEventListener('click', () => { m[key] = (m[key] + 1) % 3; ui.renderBoard(); });
      marks.append(b);
    };
    mk('мотив', 'm');
    mk('алиби', 'a');
    if (home) {
      const lab = `p${p.id}`;
      const r = el('span', 'btn', ui.route?.label === lab ? 'маршрут ✓' : 'маршрут');
      r.addEventListener('click', () => { if (ui.route?.label === lab) ui.route = null; else { ui.routeToB(city.buildings[home.b], lab, home.id); ui.toggleBoard(false); } ui.renderBoard(); });
      marks.append(r);
    }
    box.append(marks);
  }
  // The petition as the prosecutor would read it.
  const g = ui.grounds(p);
  box.append(el('h4', '', 'ОСНОВАНИЯ ДЛЯ ОРДЕРА'));
  box.append(el('div', '', ui.warrants.has(p.id) ? `<span class="ok">ордер подписан${ui.searched.has(p.id) ? ' · обыск проведён' : ''}</span>` : g.length ? `${esc(g.join(', '))} <span class="${g.length >= 2 ? 'ok' : 'bad'}">${g.length >= 2 ? '— достаточно' : '— мало'}</span>` : '<span class="bad">нет</span>'));
  const ment = ui.notes.filter((n) => n.who?.includes(p.id) || n.tags.some((tg) => tg.cat === 'motive' && tg.about === p.id));
  box.append(el('h4', '', `УПОМИНАНИЯ · ${ment.length}`));
  for (const n of ment.slice().reverse()) box.append(el('div', 'mini', `<span class="s">${hhmm(n.t)} · ${esc(n.src)}</span><br>${esc(n.text)}`));
  return box;
}

const KINDS: { k: Note['kind']; name: string; col: string; y?: boolean }[] = [
  { k: 'scene', name: 'НА МЕСТЕ', col: '#a01020' },
  { k: 'paper', name: 'БУМАГИ И ТЕЛЕФОН', col: '#c08000', y: true },
  { k: 'talk', name: 'РАЗГОВОРЫ', col: '#3a5aa0' },
  { k: 'lab', name: 'ЛАБОРАТОРИЯ', col: '#2d6a1a', y: true },
  { k: 'cam', name: 'КАМЕРЫ', col: '#6a3aa0' },
];

// ---- the wall: notes and people pinned where the player wants them, red thread between them ----------

const SVGNS = 'http://www.w3.org/2000/svg';
/** A card being dragged, or a thread being pulled from a pin; the board is not redrawn meanwhile. */
let drag: { kind: 'card'; key: string; sx: number; sy: number; ox: number; oy: number } | { kind: 'thread'; from: string; x: number; y: number } | null = null;
let pending = false;
/** The wall now on screen (one at a time): what the window's mouse handlers work on. */
let live: { ui: CaseUI; wall: HTMLElement; nodes: Map<string, HTMLElement>; threads: () => void; grow: () => void } | null = null;
let installed = false;
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** −1…1, the same for a key every time. */
const jit = (key: string, salt: number) => ((hash(key + salt) % 1000) / 500) - 1;

function install() {
  if (installed) return;
  installed = true;
  addEventListener('mousemove', (e) => {
    if (!drag || !live) return;
    const r = live.wall.getBoundingClientRect();
    if (drag.kind === 'card') {
      const pos = live.ui.wall.get(drag.key)!;
      pos.x = Math.max(0, drag.ox + e.clientX - drag.sx);
      pos.y = Math.max(0, drag.oy + e.clientY - drag.sy);
      const n = live.nodes.get(drag.key)!;
      n.style.left = `${pos.x}px`;
      n.style.top = `${pos.y}px`;
      live.grow();
    } else { drag.x = e.clientX - r.left; drag.y = e.clientY - r.top; }
    live.threads();
  });
  addEventListener('mouseup', (e) => {
    if (!drag || !live) return;
    const d = drag;
    drag = null;
    if (d.kind === 'card') live.nodes.get(d.key)?.classList.remove('lift');
    else {
      const to = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-key]')?.dataset.key;
      const T = live.ui.threads;
      if (to && to !== d.from && !T.some((t) => (t.a === d.from && t.b === to) || (t.a === to && t.b === d.from))) T.push({ a: d.from, b: to });
    }
    live.threads();
    if (pending) { pending = false; live.ui.renderBoard(); }
  });
}

/** A person pinned on the wall: the face, the name, what he is to her; the victim marked. */
function personPin(ui: CaseUI, p: Person, victim: boolean): HTMLElement {
  const c = el('div', `wp${!victim && struck(ui, p) ? ' struck' : ''}${victim ? ' victim' : ''}`);
  c.append(ui.boardFace(p), el('b', '', esc(p.name)));
  const l = ui.k.victim.links.find((x) => x.to === p.id);
  c.append(el('small', '', esc(victim ? he(p, 'погибший', 'погибшая') : l ? l.kind : p.job ? p.job.title : p.status)));
  if (victim) c.append(el('span', 'stamp', 'ЖЕРТВА'));
  if (ui.arrested === p) c.append(el('span', 'stamp held', he(p, 'ЗАДЕРЖАН', 'ЗАДЕРЖАНА')));
  return c;
}
function notePin(n: Note): HTMLElement {
  const K = KINDS.find((x) => x.k === n.kind)!;
  const c = el('div', `wc pp${K.y ? ' y' : ''}${n.kind === 'cam' ? ' photo' : ''}`);
  c.append(el('div', 'hd', `<i style="background:${K.col}"></i>${esc(n.src)}<span class="tm">${hhmm(n.t)}</span>`), el('div', 'tx', esc(n.text)));
  return c;
}

function drawWall(ui: CaseUI, root: HTMLElement) {
  install();
  const cork = el('div', 'cork wallc');
  const wall = el('div', 'wall');
  cork.append(wall);
  root.append(cork);
  const V = ui.k.victim;
  const items: { key: string; node: HTMLElement; group: string }[] = [];
  if (ui.known.has(V.id)) items.push({ key: 'v', node: personPin(ui, V, true), group: 'people' });
  for (const p of people(ui)) items.push({ key: `p${p.id}`, node: personPin(ui, p, false), group: 'people' });
  for (const n of ui.notes) items.push({ key: `n${n.id}`, node: notePin(n), group: n.kind });
  if (!items.length) { cork.append(el('div', 'empty', 'Пока пусто')); live = null; return; }
  const nodes = new Map<string, HTMLElement>();
  for (const it of items) {
    it.node.dataset.key = it.key;
    tilt(it.node, hash(it.key));
    const pn = el('span', 'pin');
    pn.title = 'нить';
    it.node.prepend(pn);
    wall.append(it.node);
    nodes.set(it.key, it.node);
  }
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.classList.add('threads');
  wall.append(svg);

  // New cards find a place: the people in a row along the top, the notes under them in loose heaps by
  // where they came from, each a little off the last, the way paper gets pinned up.
  const pos = ui.wall;
  const box = (k: string) => { const q = pos.get(k)!; const n = nodes.get(k)!; return { x: q.x, y: q.y, r: q.x + n.offsetWidth, b: q.y + n.offsetHeight }; };
  let px = 20;
  for (const it of items.filter((i) => i.group === 'people')) {
    if (!pos.has(it.key)) {
      const right = Math.max(20, ...items.filter((i) => i.group === 'people' && pos.has(i.key)).map((i) => box(i.key).r + 26));
      pos.set(it.key, { x: Math.max(px, right) + jit(it.key, 1) * 8, y: 22 + jit(it.key, 2) * 10 });
    }
    px = box(it.key).r + 26;
  }
  const top = Math.max(22, ...items.filter((i) => i.group === 'people').map((i) => box(i.key).b)) + 34;
  // The notes: masonry across the wall, kind after kind, each card dropped into the lowest column.
  const cols = Math.max(2, Math.floor((cork.clientWidth - 30) / 238));
  const CW = Math.max(238, (cork.clientWidth - 30) / cols);
  const bottom = Array.from({ length: cols }, () => top);
  const notes = KINDS.flatMap((K) => items.filter((i) => i.group === K.k));
  for (const it of notes.filter((i) => pos.has(i.key))) {
    const b = box(it.key);
    const c = Math.min(cols - 1, Math.max(0, Math.floor((b.x + 106 - 20) / CW)));
    bottom[c] = Math.max(bottom[c], b.b);
  }
  for (const it of notes) {
    if (pos.has(it.key)) continue;
    const c = bottom.indexOf(Math.min(...bottom));
    pos.set(it.key, { x: 20 + c * CW + jit(it.key, 3) * 10, y: bottom[c] + 14 + jit(it.key, 4) * 8 });
    it.node.style.left = `${pos.get(it.key)!.x}px`;
    bottom[c] = box(it.key).b;
  }
  for (const it of items) { const q = pos.get(it.key)!; it.node.style.left = `${q.x}px`; it.node.style.top = `${q.y}px`; }
  const grow = () => {
    let w = cork.clientWidth, h = cork.clientHeight;
    for (const it of items) { const b = box(it.key); w = Math.max(w, b.r + 40); h = Math.max(h, b.b + 60); }
    wall.style.width = `${w}px`;
    wall.style.height = `${h}px`;
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
  };
  grow();

  // The threads: from pin to pin, sagging a little under their own weight.
  const pinAt = (k: string) => { const q = pos.get(k)!; return { x: q.x + nodes.get(k)!.offsetWidth / 2, y: q.y + 1 }; };
  const path = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const sag = Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.1);
    return `M${a.x},${a.y} Q${(a.x + b.x) / 2},${(a.y + b.y) / 2 + sag} ${b.x},${b.y}`;
  };
  const mk = (tag: string, at: Record<string, string>) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); svg.append(e); return e; };
  const threads = () => {
    svg.innerHTML = '';
    const ends: { x: number; y: number }[] = [];
    ui.threads = ui.threads.filter((t) => nodes.has(t.a) && nodes.has(t.b));
    for (const t of ui.threads) {
      if (!nodes.has(t.a) || !nodes.has(t.b)) continue;
      const a = pinAt(t.a), b = pinAt(t.b);
      const d = path(a, b);
      mk('path', { d, class: 'sh' });
      mk('path', { d, class: 'th' });
      const hit = mk('path', { d, class: 'hit' });
      hit.addEventListener('click', () => { ui.threads = ui.threads.filter((x) => x !== t); threads(); });
      ends.push(a, b);
    }
    if (drag?.kind === 'thread') { const a = pinAt(drag.from); mk('path', { d: path(a, drag), class: 'th pull' }); ends.push(a); }
    for (const e of ends) mk('circle', { cx: String(e.x), cy: String(e.y), r: '5', class: 'pn' });
  };
  live = { ui, wall, nodes, threads, grow };
  threads();

  wall.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    const card = t.closest<HTMLElement>('[data-key]');
    if (!card) return;
    e.preventDefault();
    const key = card.dataset.key!;
    if (t.classList.contains('pin')) {
      const r = wall.getBoundingClientRect();
      drag = { kind: 'thread', from: key, x: e.clientX - r.left, y: e.clientY - r.top };
    } else {
      const q = pos.get(key)!;
      drag = { kind: 'card', key, sx: e.clientX, sy: e.clientY, ox: q.x, oy: q.y };
      // On top of the others: last in the wall, under the threads.
      wall.insertBefore(card, svg);
      card.classList.add('lift');
    }
  });
}
