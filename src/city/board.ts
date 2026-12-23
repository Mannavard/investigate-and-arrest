/**
 * Lab (dev only): the case's board, as the main game draws it — paper on pins over cork.
 *
 * ДЕЛО: what happened, the places, and the open questions of the case (the first unanswered one is
 * what the banner shows: it is what the detective is after now). ПОДОЗРЕВАЕМЫЕ: everyone met, a card
 * each, read against the signs the player has marked in the strip on top; a picked card opens the
 * file beside. ЗАПИСИ: every note, on the paper it came on, by where it came from. ВЕРСИЯ: the player's own
 * wall — the victim pinned at the top, and only what he chooses to pin up under her, with red thread
 * between. КАМЕРЫ and СУД as before. Paper, photos, pins and cork are Pixellab art (paper.ts).
 *
 * The signs are the player's: he marks what a witness said. Only the lab's paper marks itself.
 */
import '../styles/fonts.css';
import type { Person } from './gen';
import { fibreColour, he, hhmm, lightCoat, type Note } from './case';
import type { CaseUI } from './caseui';
import { FACT_NAME, type Fact } from './facts';
import { artUrl, dress, PX, type Paper } from './paper';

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

export type SignId = 'sex' | 'tall' | 'tone' | 'colour';
export type Signs = Record<SignId, string | null>;
export type BoardTab = 'case' | 'people' | 'notes' | 'cams' | 'wall' | 'charge';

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
  const chosen = qs.find((q) => q.id === ui.focusQ && q.a === null);
  if (chosen) return chosen;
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
#board .cork { min-height: 0; overflow: auto; background: #be8067 url(${artUrl('cork')}) 0 0 / 256px 256px; border: 12px solid #5b4026; border-color: #654730 #4f3720 #463019 #5b4026; box-shadow: 0 0 0 1px #2a1c10, inset 0 0 0 1px #2e1f12, inset 0 2px 10px rgba(0,0,0,.35), inset 0 0 90px rgba(30,14,8,.3); padding: 20px 18px; box-sizing: border-box; }
#board .prow { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-height: 0; }
#board .prow > .cork { min-height: 0; }
#board .prow.withfile { grid-template-columns: minmax(0, 1fr) 380px; }
#board .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 22px 16px; align-content: start; }
#board .card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 12px 8px 9px; background: #e6dfcc; color: #15121c; box-shadow: 3px 4px 0 rgba(0,0,0,.6); cursor: pointer; transform: rotate(var(--tilt, 0deg)); transition: transform .12s; text-align: center; font-size: 12px; line-height: 1.3; }
#board .card:hover { transform: rotate(0deg) scale(1.03); z-index: 1; }
#board .card img { width: 64px; height: 64px; background: #2a2440; image-rendering: pixelated; margin-bottom: 4px; }
#board .card b { font-size: 13px; }
#board .card small { color: #5a5468; font-size: 11px; }
#board .card.struck { --f: brightness(.42); }
#board .card.sel { outline: 3px solid #f0c050; outline-offset: 3px; z-index: 2; }
#board .card.sel .pin { background-image: url(${artUrl('pin-brass')}); }
#board .pin { position: absolute; top: -18px; left: 50%; width: 28px; height: 34px; margin-left: -14px; background: url(${artUrl('pin-red')}) 0 0 / 28px 34px no-repeat; image-rendering: pixelated; z-index: 1; filter: drop-shadow(-3px 3px 1px rgba(0,0,0,.5)); transform: rotate(var(--pt, -6deg)); }
#board .tr { color: #3a3448; }
#board .tr.ok { color: #2d6a1a; font-weight: 600; }
#board .tr.bad { color: #a01020; text-decoration: line-through; }
#board .stamp { position: absolute; right: -6px; top: 22px; padding: 0 5px; border: 2px solid #a01020; color: #a01020; font: 10px/1.7 'Head', monospace; transform: rotate(12deg); background: rgba(230,223,204,.88); letter-spacing: 1px; }
#board .stamp.ok { border-color: #2d6a1a; color: #2d6a1a; transform: rotate(-12deg); top: 46px; }
#board .stamp.held { border-color: #15121c; color: #15121c; transform: rotate(-6deg); top: 4px; right: auto; left: -6px; }
#board .cols { display: flex; gap: 22px; align-items: flex-start; padding: 0 6px; }
#board .col { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 24px; }
#board .col > h4 { font: 12px/1.7 'Head', monospace; color: #e6dfcc; margin: 0 0 -8px; letter-spacing: 1px; font-weight: normal; text-shadow: 1px 1px 0 #000; }
#board .col > h4 .n { color: #8e88b2; }
#board .pp { position: relative; background: #e6dfcc; color: #0e0c14; font-size: 14px; line-height: 1.45; box-shadow: 3px 4px 0 rgba(0,0,0,.6); padding: 12px 12px 10px; transform: rotate(var(--tilt, 0deg)); }
#board .pp.y { background: #f2e3a6; }
#board .pp .hd { font: 12px/1.7 'Head', monospace; letter-spacing: 1px; padding-top: 3px; display: flex; gap: 6px; align-items: baseline; }
#board .pp .hd i { display: inline-block; width: 9px; height: 9px; flex: none; }
#board .pp .hd .tm { margin-left: auto; color: #6a6478; font: 11px 'IBM Plex Mono', monospace; }
#board .pp .tx { margin-top: 2px; }
#board .pp h3 { font: 13px/1.7 'Head', monospace; color: #a01020; margin: 10px 0 0; font-weight: normal; letter-spacing: 1px; }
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
#board .qs { padding: 16px 16px 10px; }
#board .qs .q { position: relative; display: grid; grid-template-columns: 22px 1fr; column-gap: 6px; padding: 7px 6px; border-bottom: 1px solid #cfc6ad; cursor: pointer; }
#board .qs .q:last-child { border-bottom: 0; }
#board .qs .q.done { cursor: default; }
#board .qs .q:not(.done):hover { background: rgba(240,192,80,.18); }
#board .qs .q .mk { grid-row: span 2; font: 15px/1.4 'Head', monospace; }
#board .qs .q .qa, #board .qs .q .qh { grid-column: 2; }
#board .qs .q.now { background: rgba(240,192,80,.28); outline: 2px solid #c08000; outline-offset: -2px; }
#board .q { position: relative; }
#board .q .qq { font-weight: 600; }
#board .q .qa { color: #2d4a1a; margin-top: 2px; }
#board .q .qh { color: #8a5a00; margin-top: 2px; font-size: 12px; }
#board .q.done { --f: brightness(.8); }
#board .q.done .qa { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#board .q.done .qq { color: #5a5468; }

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
#board .fp { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
#board .fp .fingers { display: flex; gap: 4px; background: #efe6d2; padding: 4px; border: 1px solid #b9ab8a; }
#board .fp .finger { width: 34px; height: 51px; background: #1c1a2a; -webkit-mask: center/contain no-repeat; mask: center/contain no-repeat; }
#board .fp .lt { color: #ffe2a8; }
#board .fp .lt .L { font: 14px/1.7 'Head', monospace; color: #ff3d55; font-weight: normal; }
#board .fp .s { color: #8e88b2; flex-basis: 100%; }
#board .fp.small { gap: 4px; justify-content: center; margin-top: 3px; flex-wrap: nowrap; }
#board .fp.small .fingers { padding: 2px; gap: 2px; }
#board .fp.small .finger { width: 12px; height: 18px; }
#board .fp.small .lt { color: #3a2a20; font-size: 11px; }
#board .fp.small .lt .L { font-size: 11px; color: #a01020; }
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
#board .wall > .wc { width: 232px; box-sizing: border-box; font-size: 13px; line-height: 1.4; }
#board .wall > .wc.photo { background: #d9d4c8; border: 6px solid #f2efe6; border-bottom-width: 14px; }
#board .wall > .wp { width: 122px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 12px 6px 7px; background: #e6dfcc; color: #15121c; font-size: 12px; line-height: 1.25; transform: rotate(var(--tilt, 0deg)); }
#board .wall > .wp img { width: 48px; height: 48px; image-rendering: pixelated; background: #2a2440; margin-bottom: 3px; }
#board .wall > .wp small { color: #5a5468; font-size: 11px; }
#board .wall > .wp.victim { background: #efd9d0; padding-bottom: 26px; }
#board .wall > .wp.victim .stamp { top: auto; bottom: 3px; right: 50%; margin-right: -32px; transform: rotate(-7deg); }
#board .wall > .pol.struck { --f: brightness(.5); }
#board .wall > .lift { cursor: grabbing; box-shadow: 8px 12px 10px rgba(0,0,0,.55); }
#board .wall > .pin { cursor: crosshair; background: none; margin: 0; z-index: 3; box-shadow: none; }
#board .wall .pin:hover { filter: brightness(1.35); }
#board .threads { position: absolute; left: 0; top: 0; pointer-events: none; }
#board .threads .th { fill: none; stroke: #c4182c; stroke-width: 2.2; }
#board .threads .th.pull { stroke-dasharray: 6 4; }
#board .threads .sh { fill: none; stroke: rgba(0,0,0,.45); stroke-width: 2.2; transform: translate(2px, 3px); }
#board .threads .hit { fill: none; stroke: transparent; stroke-width: 12; pointer-events: stroke; cursor: pointer; }
#board .threads .hit:hover + .pn, #board .threads .hit:hover { stroke: rgba(255,90,110,.25); }
#board .threads .pn { fill: #ff3d55; stroke: #000; stroke-width: 1; }
#board .paper { background-color: transparent !important; box-shadow: none !important; background-repeat: no-repeat; image-rendering: pixelated; filter: var(--f, brightness(1)) drop-shadow(3px 4px 0 rgba(0,0,0,.5)); box-sizing: border-box; }
#board .paper .tx, #board .paper .qq, #board .paper .qa, #board .paper .qh, #board .paper .row { image-rendering: auto; }
#board .wc { width: 238px; font-size: 13.5px; line-height: 1.42; color: #0e0c14; position: relative; transform: rotate(var(--tilt, 0deg)); }
#board .wc .hd { font: 12px/1.7 'Head', monospace; letter-spacing: 1px; display: flex; gap: 6px; align-items: baseline; color: #3a3448; }
#board .wall > .wc.factc { width: 180px; }
#board .factc .big { color: var(--c); font: 17px/1.55 'Head', monospace; }
#board .factc .said { margin-top: 4px; color: #5a5468; font-size: 11px; line-height: 1.3; }
#board .wc .hd .tm { margin-left: auto; color: #6a6478; font: 11px 'IBM Plex Mono', monospace; }
#board .pol { position: relative; width: ${32 * PX}px; height: ${41 * PX}px; background: url(${artUrl('polaroid')}) 0 0 / 100% 100% no-repeat; image-rendering: pixelated; color: #15121c; text-align: center; transform: rotate(var(--tilt, 0deg)); filter: var(--f, brightness(1)) drop-shadow(3px 4px 0 rgba(0,0,0,.5)); }
#board .pol .ph { position: absolute; left: ${3 * PX}px; top: ${3 * PX}px; width: ${25 * PX}px; height: ${26 * PX}px; object-fit: cover; image-rendering: pixelated; filter: sepia(.18) contrast(1.05); }
#board .pol b, #board .pol small { position: absolute; left: 6px; right: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.2; }
#board .pol b { top: ${30 * PX}px; font-size: 11px; }
#board .pol small { top: ${30 * PX + 15}px; font-size: 10px; color: #5a5468; }
/* The rolled card clipped under the photo. */
#board .pol .fp.small { position: absolute; left: 50%; top: calc(100% + 3px); transform: translateX(-50%); margin: 0; background: #efe6d2; padding: 3px 6px; border: 1px solid #b9ab8a; box-shadow: 2px 3px 0 rgba(0,0,0,.45); white-space: nowrap; }
#board .pol .fp.small .fingers { background: none; border: 0; padding: 0; }
#board .pol.victim .stamp { top: auto; bottom: 40px; right: -10px; transform: rotate(-9deg); }
#board .wall > .pol { box-shadow: none; }
#board .wall .un { position: absolute; right: -8px; top: -8px; width: 18px; height: 18px; line-height: 16px; text-align: center; background: #15121c; color: #e6dfcc; border: 1px solid #8e88b2; border-radius: 50%; font-size: 11px; cursor: pointer; display: none; z-index: 2; }
#board .wall > [data-key]:hover .un { display: block; }
#board .wrow { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 270px; gap: 12px; }
#board .tray { min-height: 0; overflow: auto; background: rgba(20,17,43,.98); border: 2px solid #3a3468; padding: 8px 10px; box-sizing: border-box; }
#board .tray h4 { font: 11px/1.7 'Head', monospace; color: #ff3d55; margin: 6px 0 2px; font-weight: normal; letter-spacing: 1px; }
#board .tray h4:first-child { margin-top: 0; }
#board .ti { display: flex; gap: 8px; align-items: center; padding: 4px 4px; border-bottom: 1px solid #24203e; cursor: grab; user-select: none; font-size: 12px; line-height: 1.3; }
#board .ti:hover { background: #1c1840; }
#board .ti img { width: 28px; height: 28px; image-rendering: pixelated; flex: none; }
#board .ti .s { color: #8e88b2; }
#board .ti i { flex: none; width: 22px; height: 28px; background-size: 100% 100%; image-rendering: pixelated; }
#board .bits { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px 4px 8px 34px; border-bottom: 1px solid #24203e; }
#board .bits .fx { padding: 0 6px; border: 1px solid #3a3468; text-decoration: none; font-weight: normal; font-size: 12px; }
#board .bits .fx:hover { border-color: var(--c); }
#board .ghost { position: fixed; z-index: 50; pointer-events: none; opacity: .85; transform: rotate(-3deg); }
#board .heap { display: flex; flex-wrap: wrap; gap: 26px 18px; align-items: flex-start; margin-bottom: 18px; padding: 14px 4px 0; }
#board .heaph { font: 12px/1.7 'Head', monospace; color: #e6dfcc; letter-spacing: 1px; text-shadow: 1px 1px 0 #000; }
#board .heaph .n { color: #b8a890; }
#board .pinit { display: block; margin-top: 6px; text-align: right; font: 10px/1.7 'Head', monospace; letter-spacing: 1px; color: #1d3f8a; cursor: pointer; }
#board .pinit:hover { color: #a01020; }
#board .pinit.on { color: #8a5a00; }
#board .empty { color: #b8a890; text-align: center; margin-top: 40px; font: 15px/1.7 'Head', monospace; letter-spacing: 1px; }
#banner .now { color: #f7cb7c; cursor: pointer; }
#banner .now:hover { color: #f4e6c8; }
#banner .now .h { display: block; color: #b9b3bd; font-size: calc(var(--u) * 2.6); line-height: calc(var(--u) * 6); }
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
/** A push pin, each at its own small angle. */
/** A pin, turned its own way: by what it holds, so a redraw leaves every pin as it was. */
const pin = (seed: number) => { const p = el('span', 'pin'); p.style.setProperty('--pt', `${(((seed + 3) * 37) % 25) - 12}deg`); return p; };

/** The board, drawn whole into `root` from the case's state. */
export function drawBoard(ui: CaseUI, root: HTMLElement) {
  // Mid-drag the board waits: it is drawn again when the mouse lets go.
  if (drag) { pending = true; return; }
  const prev = root.querySelector('.cork');
  const fileTop = root.querySelector('.file')?.scrollTop ?? 0, fileOf = root.dataset.file;
  root.dataset.file = String(ui.sel);
  const scroll = root.dataset.tab === ui.tab && prev ? [prev.scrollLeft, prev.scrollTop] : null;
  root.dataset.tab = ui.tab;
  root.innerHTML = '';
  ui.fresh.delete(ui.tab);
  // Head: the title, the tabs, the clock, close.
  const bh = el('div', 'bh');
  bh.append(el('h1', '', 'ДОСКА РАССЛЕДОВАНИЯ'));
  const count: Partial<Record<BoardTab, number>> = { people: people(ui).length, notes: ui.notes.length };
  const tabs: [BoardTab, string][] = [['case', 'ДЕЛО'], ['people', 'ПОДОЗРЕВАЕМЫЕ'], ['notes', 'ЗАПИСИ'], ['cams', 'КАМЕРЫ'], ['wall', 'ВЕРСИЯ'], ['charge', 'СУД']];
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
  if (ui.tab === 'notes') drawRecords(ui, root);
  if (ui.tab === 'wall') drawWall(ui, root);
  if (ui.tab === 'cams' || ui.tab === 'charge') {
    const cork = el('div', 'cork');
    const dark = el('div', 'dark');
    if (ui.tab === 'cams') ui.boardCams(dark); else ui.boardCharge(dark);
    cork.append(dark);
    root.append(cork);
  }
  // Paper takes its size from its words once it is on the page.
  for (const n of root.querySelectorAll<HTMLElement>('[data-paper]')) dress(n, n.dataset.paper as Paper);
  const cork = root.querySelector('.cork');
  if (scroll && cork) { cork.scrollLeft = scroll[0]; cork.scrollTop = scroll[1]; }
  const file = root.querySelector('.file');
  if (file && fileOf === root.dataset.file) file.scrollTop = fileTop;
}

function drawCase(ui: CaseUI, root: HTMLElement) {
  const cork = el('div', 'cork');
  const cols = el('div', 'cols');
  const left = el('div', 'col');
  left.append(el('h4', '', 'ДЕЛО'));
  const pp = el('div', 'pp');
  pp.dataset.paper = 'legal';
  tilt(pp, 3);
  pp.append(pin(3));
  ui.boardCase(pp);
  left.append(pp);
  const mid = el('div', 'col');
  const qs = questions(ui);
  const cur = currentQ(ui);
  const now = qs.find((q) => q.id === cur?.id);
  mid.append(el('h4', '', `ВОПРОСЫ <span class="n">· открыто ${qs.filter((q) => q.a === null).length}</span>`));
  // One sheet, a line a question: the one he works on now is ringed, and he picks another by clicking it.
  const sheet = el('div', 'pp qs');
  sheet.dataset.paper = 'legal';
  tilt(sheet, 5);
  sheet.append(pin(5));
  for (const q of qs) {
    const c = el('div', `q${q.a !== null ? ' done' : ''}${q === now ? ' now' : ''}`);
    c.append(el('span', 'mk', q.a !== null ? '✓' : q === now ? '▸' : '○'), el('div', 'qq', esc(q.q)));
    if (q.a !== null) c.append(el('div', 'qa', esc(q.a)));
    else if (q.hint && q === now) c.append(el('div', 'qh', esc(q.hint)));
    if (q.a === null) c.addEventListener('click', () => { ui.focusQ = q.id; ui.renderBoard(); ui.renderBanner(); });
    sheet.append(c);
  }
  mid.append(sheet);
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
    c.dataset.paper = 'card';
    tilt(c, p.id);
    c.append(pin(p.id), ui.boardFace(p));
    c.append(el('b', '', esc(p.name)));
    const l = V.links.find((x) => x.to === p.id);
    c.append(el('small', '', esc(l ? l.kind : p.job ? p.job.title : p.status)));
    const cls = (s: SignId) => { const f = fits(ui, p, s); return f === null ? 'tr' : f ? 'tr ok' : 'tr bad'; };
    const f = p.sex === 'f';
    const tallW = p.height >= 183 ? (f ? 'высокая' : 'высокий') : p.height <= 168 ? (f ? 'невысокая' : 'невысокий') : 'среднего роста';
    c.append(el('div', '', `<span class="${cls('sex')}">${f ? 'женщина' : 'мужчина'}</span>, <span class="${cls('tall')}">${tallW}</span>`));
    const coatCls = ui.signs.colour !== null ? cls('colour') : cls('tone');
    c.append(el('div', '', `<span class="${coatCls}">${esc(p.coatName)}</span>`));
    const fp = printStrip(ui, p.id, true);
    if (fp) c.append(fp);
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
  // His fingers, once rolled.
  const fp = printStrip(ui, p.id);
  if (fp) box.append(el('h4', '', 'ОТПЕЧАТКИ ПАЛЬЦЕВ'), fp);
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
    const wk = `p${p.id}`;
    const on = ui.wall.has(wk);
    const w = el('span', 'btn', on ? 'на версии ✓' : '+ на версию');
    w.addEventListener('click', () => { if (on) unpin(ui, wk); else pinTo(ui, wk); ui.renderBoard(); });
    marks.append(w);
    box.append(marks);
  }
  // The petition as the prosecutor would read it.
  const g = ui.grounds(p);
  box.append(el('h4', '', 'ОСНОВАНИЯ ДЛЯ ОРДЕРА'));
  box.append(el('div', '', ui.warrants.has(p.id) ? `<span class="ok">ордер подписан${ui.searched.has(p.id) ? ' · обыск проведён' : ''}</span>` : g.length ? `${esc(g.join(', '))} <span class="${g.length >= 2 ? 'ok' : 'bad'}">${g.length >= 2 ? '— достаточно' : '— мало'}</span>` : '<span class="bad">нет</span>'));
  const ment = ui.notes.filter((n) => n.who?.includes(p.id) || n.tags.some((tg) => tg.cat === 'motive' && tg.about === p.id));
  box.append(el('h4', '', `УПОМИНАНИЯ · ${ment.length}`));
  for (const n of ment.slice().reverse()) {
    const m = el('div', 'mini', `<span class="s">${hhmm(n.t)} · ${esc(n.src)}</span><br>${ui.noteHtml(n)}`);
    m.dataset.note = String(n.id);
    box.append(m);
  }
  return box;
}

const KINDS: { k: Note['kind']; name: string; col: string; y?: boolean }[] = [
  { k: 'scene', name: 'НА МЕСТЕ', col: '#a01020' },
  { k: 'paper', name: 'БУМАГИ И ТЕЛЕФОН', col: '#c08000', y: true },
  { k: 'talk', name: 'РАЗГОВОРЫ', col: '#3a5aa0' },
  { k: 'lab', name: 'ЛАБОРАТОРИЯ', col: '#2d6a1a', y: true },
  { k: 'cam', name: 'КАМЕРЫ', col: '#6a3aa0' },
];

/** What each kind of note is written on. */
const PAPER: Record<Note['kind'], Paper> = { scene: 'card', paper: 'legal', talk: 'notebook', lab: 'card', cam: 'card' };

/** A person as a polaroid: the face, the name and what he is to her on the strip; stamps over it. */
function personPin(ui: CaseUI, p: Person, victim: boolean): HTMLElement {
  const c = el('div', `pol${!victim && struck(ui, p) ? ' struck' : ''}${victim ? ' victim' : ''}`);
  const f = ui.boardFace(p);
  f.className = 'ph';
  c.append(f, el('b', '', esc(victim && !ui.identified ? he(p, 'Неизвестный', 'Неизвестная') : p.name)));
  const l = ui.k.victim.links.find((x) => x.to === p.id);
  c.append(el('small', '', esc(victim ? he(p, 'погибший', 'погибшая') : l ? l.kind : p.job ? p.job.title : p.status)));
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
/** A fact on a card of its own: what it is, the fact large, whose words and the sentence it stood in. */
function factPin(f: Fact): HTMLElement {
  const c = el('div', `wc factc ${f.kind}`);
  c.dataset.paper = 'card';
  c.append(el('div', 'hd', FACT_NAME[f.kind]), el('div', 'big', esc(f.text)), el('div', 'said', `${esc(f.src)}: ${esc(shortT(f.said, 90))}`));
  return c;
}

// ---- ЗАПИСИ: everything found, as it came ------------------------------------------------------------

function drawRecords(ui: CaseUI, root: HTMLElement) {
  const cork = el('div', 'cork');
  if (!ui.notes.length) cork.append(el('div', 'empty', 'Пока пусто'));
  for (const K of KINDS) {
    const list = ui.notes.filter((n) => n.kind === K.k);
    if (!list.length) continue;
    cork.append(el('div', 'heaph', `${K.name} <span class="n">· ${list.length}</span>`));
    const heap = el('div', 'heap');
    for (const n of list) {
      const c = notePin(ui, n);
      tilt(c, n.id);
      c.prepend(pin(n.id));
      const key = `n${n.id}`;
      const on = ui.wall.has(key);
      const b = el('span', `pinit${on ? ' on' : ''}`, on ? 'НА ВЕРСИИ ✓' : '+ НА ВЕРСИЮ');
      b.addEventListener('click', () => { if (on) unpin(ui, key); else pinTo(ui, key); ui.renderBoard(); });
      c.append(b);
      heap.append(c);
    }
    cork.append(heap);
  }
  root.append(cork);
}

// ---- ВЕРСИЯ: the player's wall --------------------------------------------------------------------------

const SVGNS = 'http://www.w3.org/2000/svg';
/** A card being dragged, a thread being pulled from a pin, or something taken from the tray; the board is not redrawn meanwhile. */
let drag:
  | { kind: 'card'; key: string; sx: number; sy: number; ox: number; oy: number }
  | { kind: 'thread'; from: string; x: number; y: number }
  | { kind: 'new'; key: string; sx: number; sy: number; ghost: HTMLElement }
  | null = null;
let pending = false;
/** The wall now on screen (one at a time): what the window's mouse handlers work on. */
let live: { ui: CaseUI; wall: HTMLElement; nodes: Map<string, HTMLElement>; threads: () => void; grow: () => void } | null = null;
let installed = false;
/** The wall's width in this window (the board's edges, the frame and the tray off it), on screen or not: things are pinned from the talk and the other tabs too. */
const wallWidth = () => Math.max(600, innerWidth - 44 - 282 - 24);
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** −1…1, the same for a key every time. */
const jit = (key: string, salt: number) => ((hash(key + salt) % 1000) / 500) - 1;
const sizeOf = (key: string) => (key[0] === 'n' ? { w: 238, h: 150 } : key[0] === 'f' ? { w: 180, h: 140 } : { w: 32 * PX, h: 41 * PX });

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
  for (let y = 190; y < 6000; y += 30) {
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

function install() {
  if (installed) return;
  installed = true;
  addEventListener('mousemove', (e) => {
    if (!drag) return;
    if (drag.kind === 'new') {
      drag.ghost.style.left = `${e.clientX - 20}px`;
      drag.ghost.style.top = `${e.clientY - 12}px`;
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
      if (inside) pinTo(live.ui, d.key, { x: Math.max(0, e.clientX - r.left - 20), y: Math.max(0, e.clientY - r.top - 12) });
      else if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) pinTo(live.ui, d.key);
      pending = false;
      live.ui.renderBoard();
      return;
    }
    if (d.kind === 'card') live.nodes.get(d.key)?.classList.remove('lift');
    else {
      const to = cardUnder(e.clientX, e.clientY, false);
      const T = live.ui.threads;
      if (to && to !== d.from && !T.some((t) => (t.a === d.from && t.b === to) || (t.a === to && t.b === d.from))) T.push({ a: d.from, b: to });
    }
    live.threads();
    if (pending) { pending = false; live.ui.renderBoard(); }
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
  const row = el('div', 'wrow');
  const cork = el('div', 'cork wallc');
  const wall = el('div', 'wall');
  cork.append(wall);
  const tray = el('div', 'tray');
  row.append(cork, tray);
  root.append(row);
  const V = ui.k.victim;
  ui.settleNames();
  const pos = ui.wall;
  // The victim is the first thing up, at the top in the middle.
  if (!pos.has('v')) pos.set('v', { x: Math.round(wallWidth() / 2 - 16 * PX), y: 26 });

  // What there is to pin: everyone met, every note.
  const all = new Map<string, () => HTMLElement>();
  all.set('v', () => personPin(ui, V, true));
  for (const p of people(ui)) all.set(`p${p.id}`, () => personPin(ui, p, false));
  for (const n of ui.notes) all.set(`n${n.id}`, () => notePin(ui, n));
  for (const [k, f] of ui.facts) all.set(k, () => factPin(f));
  for (const k of [...pos.keys()]) if (!all.has(k)) unpin(ui, k);

  // The tray: what is not up yet. Click — pinned under the victim; drag — pinned where it is let go.
  const loose = [...all.keys()].filter((k) => !pos.has(k));
  const ps = loose.filter((k) => k[0] === 'p');
  if (ps.length) tray.append(el('h4', '', 'ЛЮДИ'));
  for (const k of ps) {
    const p = ui.h.city.people[Number(k.slice(1))];
    const t = el('div', 'ti');
    const l = V.links.find((x) => x.to === p.id);
    t.append(ui.boardFace(p), el('div', '', `${esc(p.name)}<br><span class="s">${esc(l ? l.kind : p.job ? p.job.title : p.status)}</span>`));
    trayItem(t, k);
    tray.append(t);
  }
  const fs = [...ui.facts].filter(([k]) => !pos.has(k));
  if (fs.length) tray.append(el('h4', '', 'СВЕДЕНИЯ'));
  for (const [k, f] of fs) {
    const t = el('div', 'ti', `<div>${esc(f.text)}<br><span class="s">${esc(f.src)}</span></div>`);
    trayItem(t, k);
    tray.append(t);
  }
  for (const K of KINDS) {
    const ns = ui.notes.filter((n) => n.kind === K.k && !pos.has(`n${n.id}`));
    if (!ns.length) continue;
    tray.append(el('h4', '', K.name));
    for (const n of ns) {
      const t = el('div', 'ti');
      const i = el('i');
      i.style.backgroundImage = `url(${artUrl(PAPER[n.kind])})`;
      t.append(i, el('div', '', `<span class="s">${esc(n.src)}</span><br>${esc(shortT(n.text, 60))}`));
      trayItem(t, `n${n.id}`);
      tray.append(t);
      // What the note holds, each to be put up on its own: a click pins it.
      const seen = new Set<string>(), bits = el('div', 'bits');
      bits.dataset.note = String(n.id);
      ui.noteSpans(n).forEach((s, i) => {
        if (seen.has(s.fact.key) || ui.has(s.fact)) return;
        seen.add(s.fact.key);
        const b = el('span', `fx ${s.fact.kind}`, esc(s.fact.text));
        b.dataset.i = String(i);
        bits.append(b);
      });
      if (seen.size) tray.append(bits);
    }
  }
  if (!loose.length) tray.append(el('div', 'empty', 'Всё на стене'));
  function trayItem(t: HTMLElement, key: string) {
    t.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const ghost = t.cloneNode(true) as HTMLElement;
      ghost.className = 'ti ghost';
      ghost.style.width = `${t.offsetWidth}px`;
      ghost.style.left = `${e.clientX - 20}px`;
      ghost.style.top = `${e.clientY - 12}px`;
      root.append(ghost);
      drag = { kind: 'new', key, sx: e.clientX, sy: e.clientY, ghost };
    });
  }

  // The wall itself: only what the player put up.
  const keys = [...pos.keys()];
  const nodes = new Map<string, HTMLElement>();
  for (const k of keys) {
    const node = all.get(k)!();
    node.dataset.key = k;
    tilt(node, hash(k));
    if (k !== 'v') {
      const un = el('span', 'un', '✕');
      un.title = 'снять';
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
    let w = cork.clientWidth, h = cork.clientHeight;
    for (const k of keys) { const b = box(k); w = Math.max(w, b.r + 16); h = Math.max(h, b.b + 40); }
    wall.style.width = `${w}px`;
    wall.style.height = `${h}px`;
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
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
  for (const n of wall.querySelectorAll<HTMLElement>('[data-paper]')) dress(n, n.dataset.paper as Paper);
  delete wall.dataset.paper;
  requestAnimationFrame(() => { grow(); threads(); });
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
