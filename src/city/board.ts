/**
 * The case's board (B): one dark window over the town, its tabs on top and the keys at the foot.
 *
 * ДЕЛО: the task he works on now with the way to it (tasks.ts; the banner shows the same one), the ones after
 * it, and beside them all that is known. ПОДОЗРЕВАЕМЫЕ: everyone met, a line each — motive, chance, signs, the
 * lab; a cell opened on the right takes the player's word and the note it stands on. ЗАПИСИ: every note, by
 * whom it came from. ДОСКА alone is a cork board: the player's own wall (wall.ts) — the victim pinned near the
 * top, and only what he chooses to pin up, papers as they are, with what he draws and writes on it himself.
 * Paper, photos, pins and cork are Pixellab art (paper.ts).
 * КАМЕРЫ and СУД come up once there is something in them.
 *
 * Of people it says only what the department has been told (dossier.ts): one whose name stood in a letter has no
 * face, clothes, work or tie to the victim here till he is met and asked.
 *
 * The signs are the player's: he marks what a witness said. Only the lab's paper marks itself.
 */
import { catsOf } from './prosecutor';
import { drawAsked, drawDay } from './lastday';
import { sledWay } from './moved';
import { enough, lackOf } from './danger';
import { el, esc } from './ui/dom';
import { yearsWord } from './prosecutor';
import { nameIn } from './speech';
import { cap, he, hhmm } from './words';
import '../styles/fonts.css';
import { homeAddress, type Person } from './gen';
import { type Note } from './case';
import { goneWeapon } from './hand';
import { trackWay } from './street';
import { COLOUR_WORDS, WEAR, WEARS, colourWord, fibreColour, type Wear } from './wear';
import type { CaseUI } from './caseui';
import { FACT_NAME, type Fact } from './facts';
import { paperEl } from './closeup';
import { behind, onSize, plate, unit } from './frame';
import { hintCap, hintMouse } from './keyhints';
import { artUrl, dress, PHOTO, POL, POLAROID, type Paper } from './paper';
import { crossOff, leaveWall, pinTo, showWall, unpin, wallBusy, type Around } from './wall';
import { taskOf } from './tasks';
import { NO_DNA } from './swab';
import { tieSaid, workSaid } from './dossier';
import { world } from './world';
import { WEATHER } from './season';
import { eyeCanvas } from './quests';

export { crossOff };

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
export type BoardTab = 'case' | 'day' | 'people' | 'notes' | 'cams' | 'wall' | 'charge';

const SIGN_IDS: SignId[] = ['sex', 'tall', 'tone', 'colour', 'wear'];
const SIGN_HEAD: Record<SignId, string> = { sex: 'Пол', tall: 'Рост', tone: 'Одежда', colour: 'Цвет одежды', wear: 'Что надето' };
const tallKey = (h: number) => (h >= 183 ? 'high' : h <= 168 ? 'low' : 'mid');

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
const after = (t: string) => { const i = t.indexOf(' — '); return i < 0 ? t : t.slice(i + 3); };
const shortT = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The hour of death as far as it is known. */
const deathAt = (ui: CaseUI) => `Смерть ${ui.autopsy.told === null ? 'примерно ' : ''}между ${hhmm(ui.win[0])} и ${hhmm(ui.win[1])}`;

/** What is done at the scene before anyone else is sent for, in the order of a real inspection. */
const SCENE = ['patrol', 'what', 'sled', 'farewell', 'name', 'place', 'weapon', 'guest', 'door', 'missing', 'prints', 'motive', 'crew', 'crew2'];
/** What a neighbour awake at the time has told of it. */
export const neighbourSaid = (ui: CaseUI) => ui.notes.find((n) => n.kind === 'talk' && ui.k.heard.has(talkOf(n).pid) && talkOf(n).key === 'saw');

/** The same of one who is missing: whoever waits at the station first; then his home and what each source has of the day. */
function lostQuestions(ui: CaseUI): Question[] {
  const { k, search: S, tapes } = ui, V = k.victim, L = k.lost!, P = ui.h.city.people, him = he(V, 'его', 'её');
  const out: Question[] = [{ id: 'asker', q: 'Кто пропал?', a: S.begun ? `${V.name}, ${V.age}.` : null }];
  if (!S.begun) return out;
  const open = !S.found, put = (q: Question) => { if (open || q.a !== null) out.push(q); };
  const home = k.clues.some((c) => c.kind === 'pegs' && c.seen), told = ui.notes.filter((n) => /^talk:\d+:seen:/.test(n.key) && n.src !== L.asker.name);
  if (ui.rescue.wantsTalk || S.said(L.asker, 'call') || ui.rescue.called) put({ id: 'call', q: 'Кто звонил с закрытого номера?', a: ui.rescue.called ? 'Рассказано.' : null });
  put({ id: 'home', q: `Что ${he(V, 'он оставил', 'она оставила')} дома?`, a: home ? 'Дом осмотрен.' : null });
  put({ id: 'seen', q: `Кто видел ${him} в тот день?`, a: told.length ? `Опрошено людей: ${told.length}.` : null });
  put({ id: 'phone', q: 'Что с телефоном?', a: ui.notes.find((n) => n.key === 'lost:phone')?.text ?? null });
  put({ id: 'bank', q: 'Что говорит банк?', a: S.has('bank:statement') ? 'Выписка получена.' : null });
  put({ id: 'cams', q: 'Что видели камеры?', a: tapes.town ? 'Записи за позавчера получены.' : null });
  if (tapes.town || S.traced) put({ id: 'where', q: `Куда ${he(V, 'он ушёл', 'она ушла')}?`, a: S.traced ? `${ui.h.city.buildings[L.b.id].address}.` : null });
  if (S.traced) out.push({ id: 'hide', q: `У кого ${he(V, 'он', 'она')}?`, a: S.found ? `${L.host.name}.` : S.denied ? `${L.host.name}: ${he(V, 'зашёл и ушёл', 'зашла и ушла')}.` : S.empty ? `${cap(L.unit.label)}: там никто не живёт.` : null });
  if ((S.denied || S.empty) && ui.ruling.missing && !ui.ruling.ruled) out.push({ id: 'odd', q: 'Что не сходится?', a: null, hint: 'доложить Харрису по рации' });
  if (ui.rescue.captive) out.push({ id: 'paper', q: 'Как туда войти?', a: ui.rescue.paper ? 'Ордер подписан.' : null }, ...(ui.rescue.paper ? [{ id: 'free', q: `Как ${he(V, 'его', 'её')} вытащить?`, a: null, hint: ui.takedown.state || 'группа, по рации' }] : []));
  if (S.found && !L.held) out.push({ id: 'tell', q: `Что сказать: ${P[L.asker.id].name}?`, a: S.done ? S.done.told === 'address' ? 'Адрес.' : `Что ${he(V, 'жив', 'жива')}.` : null });
  return out;
}

/**
 * The case as questions, in the order a detective takes them. Answered ones keep their answer. What cannot be done
 * yet is not among them: the scene comes first, then those who saw and heard; the experts once they have an answer.
 */
export function questions(ui: CaseUI): Question[] {
  const k = ui.k, F = ui.forensics;
  const P = ui.h.city.people;
  const seen = (kind: string) => !!k.clues.find((c) => c.kind === kind)?.seen;
  const out: Question[] = [];
  if (k.lost) return ui.ruling.missing ? lostQuestions(ui) : huntQuestions(ui);
  // The first case: his partner first; till he is spoken with there is nothing else to do, unless the detective has begun without him.
  if (ui.mentor) {
    out.push({ id: 'gus', q: 'Что скажет Мэллори?', a: ui.mentor.waits ? null : ui.mentor.stage === 'gone' ? 'Дело я веду сам.' : 'Мэллори ведёт дело со мной.' });
    if (ui.mentor.waits && !seen('body') && !seen('door') && !seen('patrol')) return out;
  }
  const patrol = ui.notes.some((n) => n.key === 'patrol');
  out.push({ id: 'patrol', q: 'Что видел патрульный?', a: patrol ? `${k.caller.name}: звонок в ${hhmm(k.call)}.` : null });
  const open = ui.ruling.open;
  if (!patrol && !seen('body') && F.sceneDue && !ui.arrested && !ui.closed) return out;
  out.push({ id: 'what', q: 'Что случилось?', a: seen('body') ? `${k.cause}. ${deathAt(ui)}.` : null });
  // Found where nothing happened: first how the body came there, and who takes it away; then where it was done.
  const M2 = k.moved, home = ui.trace;
  if (M2) {
    out.push({ id: 'sled', q: 'Как тело попало сюда?', a: seen('sled') ? `На санках. ${sledWay(ui.h.city, M2)}` : F.sceneDue ? null : 'Этим занялись криминалисты.' });
    if (!F.sceneDue || out.every((q) => q.a !== null)) out.push({ id: 'crew', q: 'Кто заберёт тело?', a: F.sceneDue ? null : 'Криминалисты вызваны.' });
  }
  out.push({ id: 'name', q: 'Кто погибший?', a: ui.identified ? `${k.victim.name}, ${k.victim.age}.` : null });
  if (M2 && (seen('body') || home.known || !F.sceneDue)) out.push({ id: 'place', q: 'Где убили?', a: home.known ? `${home.address}.` : null, hint: home.hint });
  /** The rest is asked of where it was done: nothing of it till that is found, but the ways there. */
  const inside = !M2 || home.known;
  // What he left undone the technicians do once they are called.
  const due = F.sceneDue || F.flatOpen, theirs = due ? null : 'Этим занялись криминалисты.';
  const read = (key: string) => ui.notes.find((n) => n.key === key);
  if (k.staged) out.push({ id: 'farewell', q: 'Что в записке?', a: read('paper:farewell')?.text ?? theirs });
  if (inside) out.push({ id: 'weapon', q: k.staged ? 'Из чего стреляли?' : 'Чем убили?', a: seen('weapon') ? `${k.weapon[0].toUpperCase()}${k.weapon.slice(1)}.` : seen(k.hand.way === 'gun' ? 'casing' : 'body') ? goneWeapon(k.hand, !!k.street) ?? theirs : theirs });
  if (k.street) out.push({ id: 'guest', q: 'Куда ушёл стрелок?', a: seen('print') ? trackWay(ui.h.city, k.street) : theirs });
  // No guest is known of till it is a murder, and then only by the cup.
  else if (inside && (!k.staged || (!open && k.hand.guest === 'washed'))) out.push({ id: 'guest', q: 'Был ли здесь чужой?', a: seen('cups') ? 'Две чашки: гостя угощали.' : seen('washed') ? 'Вымытую чашку: гость убрал за собой.' : seen('print') ? 'След ботинка у порога.' : theirs });
  if (!k.street && inside) out.push({ id: 'door', q: k.staged ? 'Как закрыли дверь?' : 'Как убийца попал внутрь?', a: seen('door') ? k.staged ? k.staged.signs.includes('keys') ? 'Ключом. Внутри его нет.' : 'Изнутри. Ключ в замке.' : k.loot ? `Выломал замок. ${he(k.victim, 'Хозяина', 'Хозяйки')} дома не было.` : 'Без взлома: дверь открыли сами.' : null });
  if (k.loot && (seen('door') || seen('mess') || seen('dust'))) { const { list, any } = ui.missing; out.push({ id: 'missing', q: 'Что пропало?', a: any || list.length === 4 ? `${list.map((r) => r.text).join('; ')}.` : theirs && list.length ? `${list.map((r) => r.text).join('; ')}.` : null, hint: list.length ? `в списке: ${list.length}` : undefined }); }
  if (!k.street && !open && inside) out.push({ id: 'prints', q: 'Чьи здесь отпечатки?', a: ui.notes.some((n) => n.key.startsWith('fp:')) ? 'Отпечатки с места сняты.' : theirs });
  // Who had a reason: whoever a note names with one.
  const motiveIds = [...new Set(ui.notes.flatMap((n) => n.tags.filter((t) => t.cat === 'motive').map((t) => t.about)))].filter((id) => id !== k.victim.id);
  // Led by Gus, he reads all there is before the technicians are called: one name found is not the end of it.
  const more = ui.mentor?.stage === 'with' && F.sceneDue && ui.unread;
  // Out in the street nothing there tells of a reason: the laboratory has to speak first.
  if (!k.street && !open && inside) out.push({ id: 'motive', q: 'У кого был повод?', a: motiveIds.length && !more ? motiveIds.map((id) => P[id].name).join(', ') + '.' : null, hint: motiveIds.length ? 'прочитано ещё не всё' : undefined });
  if (k.staged) {
    const heard = neighbourSaid(ui);
    if (open && (seen('body') || heard)) out.push({ id: 'heard', q: 'Что слышали соседи?', a: heard ? `${heard.src}: ${shortT(after(heard.text), 110)}` : null });
    if (!open || ui.ruling.wanted) out.push({ id: 'ruling', q: 'Самоубийство или убийство?', a: open ? null : ui.ruling.suicide ? 'Самоубийство. Дело закрыто.' : 'Убийство.', hint: 'решение ждёт Харрис' });
    if (open) return out;
    // Closed: what he never got to is asked no more.
    if (ui.ruling.suicide) return out.filter((q) => q.a !== null && q.id !== 'motive' && q.id !== 'prints');
  }
  if (M2) { if (home.known && (!F.flatOpen || out.every((q) => q.a !== null || q.id === 'crew'))) out.push({ id: 'crew2', q: 'Кто заберёт улики из дома?', a: theirs && 'Криминалисты вызваны.' }); }
  else if (!F.sceneDue || out.every((q) => q.a !== null)) out.push({ id: 'crew', q: 'Кто заберёт улики?', a: theirs && 'Криминалисты вызваны.' });
  /** From here on: once the scene is in good hands, or if it is answered already. */
  const later = (q: Question) => { if (!F.sceneDue || q.a !== null) out.push(q); };
  if (k.loot) {
    const M = ui.missing, q = M.buyer;
    if (M.list.length) later({ id: 'sale', q: 'Где краденое?', a: q ? `У скупщика: ${q.name}.` : null, hint: M.waits ? 'список передан, ждём ответа' : 'передать список по рации' });
    if (q) later({ id: 'buyer', q: `Кто принёс вещи: ${q.name}?`, a: M.named ? `${k.killer.name}.` : null });
  }
  const heard = neighbourSaid(ui);
  if (inside) later({ id: 'heard', q: 'Что слышали соседи?', a: heard ? `${heard.src}: ${shortT(after(heard.text), 110)}` : null });
  // Those who stood there: only while one of them waits to be heard, and once one has been.
  if (k.street) for (const { p, at } of ui.silence.waits) if (at !== 'way') out.push({ id: `mum:${p.id}`, q: `Что расскажет ${p.name}?`, a: null, hint: at === 'station' ? 'ждёт в Отделе' : 'у двери патрульный' });
  if (k.street && ui.silence.spoke.length) out.push({ id: 'mum', q: 'Кто видел стрелка?', a: `${ui.silence.spoke.map((p) => p.name).join(', ')}.` });
  // The city's recordings; who was about on them; where the one he follows went to, and who lives there.
  const tapes = ui.tapes;
  later({ id: 'cams', q: 'Что видели камеры?', a: tapes.town ? 'Записи городских камер получены.' : null });
  if (tapes.town) {
    const faces = tapes.noted.filter((s) => s.face), on = tapes.followed, home = on && tapes.houseOf(on);
    later({ id: 'faces', q: M2 ? 'Кто вёз санки?' : k.street ? 'Кто ходил рядом с местом?' : 'Кто ходил рядом с домом?', a: faces.length ? `Снято лиц: ${faces.length}.` : null });
    if (on || faces.some((s) => !tapes.named(s.p))) later({ id: 'way', q: `Куда ${on ? he(on.p, 'ушёл незнакомец', 'ушла незнакомка') : 'ушёл человек'} с записи?`, a: home ? `${home.address}.` : null });
    if (on && home) later({ id: 'house', q: `Кто живёт: ${home.address}?`, a: tapes.named(on.p) ? `${on.p.name}.` : null });
  }
  return ending(ui, out, motiveIds, inside, later);
}
const toldSafe = (ui: CaseUI) => !!ui.search.said(ui.k.lost!.asker, 'safe');
/** One who was missing and is dead: what is known of his day, then where he is; from there on as in any other. */
function huntQuestions(ui: CaseUI): Question[] {
  const { k, hunt: H, forensics: F } = ui, V = k.victim, P = ui.h.city.people;
  const out = lostQuestions(ui).filter((q) => q.a !== null);
  const saved = ui.rescue.saved !== null;
  out.push({ id: 'ruling', q: `Что с ${he(V, 'ним', 'ней')} случилось?`, a: saved ? `${he(V, 'Жив. Его', 'Жива. Её')} держали силой.` : `${he(V, 'Убит', 'Убита')}.` });
  const motiveIds = [...new Set(ui.notes.flatMap((n) => n.tags.filter((t) => t.cat === 'motive').map((t) => t.about)))].filter((id) => id !== V.id);
  out.push({ id: 'motive', q: 'У кого был повод?', a: motiveIds.length ? motiveIds.map((id) => P[id].name).join(', ') + '.' : null });
  if (saved) { if (!ui.closed || toldSafe(ui)) out.push({ id: 'safe', q: `Кто скажет ${nameIn(k.lost!.asker, 'dat')}?`, a: toldSafe(ui) ? 'Я сказал.' : null }); return ending(ui, out, motiveIds, false, (q) => out.push(q)); }
  if (!ui.tapes.noted.some((s) => s.p.id === k.killer.id)) out.push({ id: 'cams2', q: `Кто вышел из того дома после ${hhmm(k.lost!.there)}?`, a: null });
  if (H.found || (!ui.arrested && !ui.closed) || H.told) out.push({ id: 'grove', q: 'Где тело?', a: H.found ? `${H.name}.` : null, hint: H.run ? `патруль ищет, до ${hhmm(H.run.at)}` : H.sledSeen || H.told ? undefined : 'без него суду нужно больше' });
  if (H.found) out.push({ id: 'what', q: 'Что видно по телу?', a: H.body!.seen ? `${k.cause}.` : F.sceneDue ? null : 'Этим занялись криминалисты.' }, { id: 'crew', q: 'Кто заберёт тело?', a: F.sceneDue ? null : 'Криминалисты вызваны.' });
  return ending(ui, out, motiveIds, false, (q) => out.push(q));
}
/** Who it was, what will prove it, and the court. */
function ending(ui: CaseUI, out: Question[], motiveIds: number[], inside: boolean, later: (q: Question) => void): Question[] {
  const { k, forensics: F } = ui, P = ui.h.city.people;
  // The experts at the station tell what they have found in person. Till they are done there is nothing to do about it.
  const told = k.clues.flatMap((c) => (c.takeable && !c.late ? ui.notes.filter((n) => n.key === `lab:${c.kind}`) : []));
  if (ui.expert.waits || told.length) out.push({ id: 'lab', q: 'Что скажет лаборатория?', a: ui.expert.waits ? null : told.map((n) => shortT(n.text, 90)).join(' '), hint: 'Картер ждёт в Отделе' });
  if (k.street && motiveIds.length) out.push({ id: 'motive', q: 'У кого был повод?', a: motiveIds.map((id) => P[id].name).join(', ') + '.' });
  const A = ui.autopsy;
  if (A.waits || A.told) out.push({ id: 'autopsy', q: 'Что покажет вскрытие?', a: A.told ? `${deathAt(ui)}.` : null, hint: 'доктор Крейн ждёт в Отделе' });
  if (ui.ruling.again) out.push({ id: 'again', q: 'Всё-таки самоубийство?', a: null, hint: 'решение можно изменить' });
  const marked = SIGN_IDS.filter((s) => ui.signs[s] !== null);
  if (inside) later({ id: 'look', q: 'Как выглядит убийца?', a: marked.length >= 2 ? lookOf(ui) + '.' : null, hint: marked.length === 1 ? 'одна примета' : undefined });
  // Once something points at one of them it is he who is asked where he was, and the rest are left in peace: first the
  // one the laboratory has named, then those the detective has himself taken off a recording.
  const named = motiveIds.filter((id) => ui.notes.some((n) => n.kind === 'lab' && n.tags.some((t) => t.cat === 'phys' && t.about === id)));
  const taken = motiveIds.filter((id) => ui.tapes.noted.some((s) => s.face && s.p.id === id));
  const asked = named.length ? named : taken.length ? taken : motiveIds;
  for (const id of motiveIds) {
    const p = P[id];
    const { note: n, stale } = A.alibi(p);
    if (!asked.includes(id) && (!n || stale)) continue;
    later({ id: `where:${id}`, q: `Где ${he(p, 'был', 'была')} ${p.name}?`, a: n && !stale ? shortT(after(n.text), 110) : ui.freed.has(id) ? 'Больше не хочет говорить.' : null, hint: stale ? 'спросить о точном времени' : undefined });
  }
  if ((!F.sceneDue && inside) || k.lost || ui.arrested || ui.closed || ui.takedown.due || ui.takedown.ripe.length) out.push({
    id: 'who', q: 'Кто это сделал?', a: ui.arrested ? `Задержан${he(ui.arrested, '', 'а')}: ${ui.arrested.name}.` : null,
    hint: ui.takedown.state || (ui.takedown.ripe.length ? 'основания для задержания есть' : undefined),
  });
  // What will stand in court: a sample that matches a trace from the scene.
  const match = ui.notes.find((n) => n.kind === 'lab' && n.tags.some((t) => t.cat === 'phys'));
  const samples = k.clues.filter((c) => c.kind === 'sample' || c.kind === 'coat' || c.kind === 'shoes' || c.kind === 'gun' || c.kind === 'blade' || c.kind === 'keys' || c.kind === 'script' || c.kind === 'sledge' || c.kind === 'stain');
  if (match || samples.length || ui.arrested || k.clues.some((c) => c.kind === 'nails')) {
    out.push({
      id: 'proof', q: 'Чем это доказать?', a: match ? shortT(match.text, 110) : null,
      hint: samples.some((c) => c.sent && !ui.notes.some((n) => n.key === `lab:${c.kind}:${c.pid}`)) ? 'в лаборатории'
        : samples.some((c) => !c.sent) ? 'улики ждут криминалистов'
        : ui.warrants.size && [...ui.warrants].some((id) => !ui.searched.has(id)) ? 'ордер подписан, жильё ещё не осмотрено'
        : 'образец ДНК или обыск по ордеру',
    });
  }
  if (ui.arrested) out.push({ id: 'ask', q: `Что скажет ${he(ui.arrested, 'задержанный', 'задержанная')}?`, a: ui.closed ? 'Допрос окончен.' : ui.ending.asked(ui.arrested), hint: ui.ending.hint(ui.arrested) });
  if (ui.arrested || ui.closed) {
    const picked = Object.values(ui.charge).filter(Boolean).length;
    out.push({ id: 'court', q: 'Что передать прокурору?', a: ui.closed ? 'Дело в суде.' : null, hint: `прокурору отвечено: ${picked} из ${catsOf(k).length}` });
    const { trial, done } = ui.ending;
    if (trial || done) out.push({ id: 'trial', q: 'Каким будет приговор?', a: trial ? null : `${done!.years} ${yearsWord(done!.years)}.`, hint: trial ? `заседание ${ui.ending.day(trial.at)} в ${hhmm(trial.at)}` : '' });
  }
  return out;
}
/**
 * What the detective is after now. The experts who wait come first, and what they have made of his word (ruling.ts); then the scene, step by step, a skipped step
 * too; after it the first open question past the last one answered (a step skipped there does not pull him back).
 */
export function currentQ(ui: CaseUI): Question | null {
  const qs = questions(ui);
  const open = qs.filter((q) => q.a === null);
  const chosen = open.find((q) => q.id === ui.focusQ);
  if (chosen) return chosen;
  const expert = open.find((q) => q.id === 'lab' || q.id === 'autopsy') ?? open.find((q) => q.id === 'again');
  if (expert) return expert;
  if (ui.ruling.missing) return open.find((q) => q.id === 'paper' || q.id === 'free') ?? (ui.rescue.wantsTalk ? open.find((q) => q.id === 'call') : undefined) ?? open.find((q) => q.id === 'tell' || q.id === 'hide' || q.id === 'odd') ?? open[0] ?? null;
  if (ui.k.lost && !ui.arrested && !ui.closed && !ui.takedown.due) { const next = open.find((q) => ['cams2', 'what', 'crew'].includes(q.id)) ?? (ui.hunt.run ? undefined : open.find((q) => q.id === 'grove' && ui.hunt.sledSeen)) ?? (ui.takedown.ripe.length ? undefined : open.find((q) => q.id === 'motive' || q.id === 'proof')); if (next) return next; }
  const step = !ui.arrested && !ui.closed && !ui.takedown.due && open.find((q) => q.id === 'gus' || SCENE.includes(q.id));
  if (step) return step;
  let last = -1;
  qs.forEach((q, i) => { if (q.a !== null && q.id !== 'autopsy' && q.id !== 'lab') last = i; });
  return qs.slice(last + 1).find((q) => q.a === null) ?? open.find((q) => q.id === 'who') ?? open[0] ?? null;
}

/** What is his to work out, kept by what it is worked out from: his look round the scene, the home found later, and the rest. */
const ROUND = new Set(['what', 'sled', 'farewell', 'name', 'weapon', 'guest', 'door', 'missing', 'prints', 'motive', 'crew']);
const THERE = new Set(['weapon', 'guest', 'door', 'prints', 'motive', 'crew2']);
const OWN = new Set(['name', 'place', 'motive', 'heard', 'cams', 'faces', 'way', 'house', 'look', 'where', 'proof', 'who', 'sale', 'cams2', 'grove']);
const DAY = new Set(['call', 'home', 'seen', 'phone', 'bank', 'cams', 'where', 'hide', 'odd']);
/**
 * The quests he is shown. The game does not think for him: of the questions above he sees only what has happened and
 * waits for him (one to be heard, an expert, the court), and for all that he is to find and put together himself there
 * is one broad quest at a time. The questions themselves are for Gus, when he is asked for help (advice.ts).
 */
export function quests(ui: CaseUI): Question[] {
  const { k, forensics: F } = ui, out: Question[] = [], over = !!ui.arrested || ui.closed;
  const put = (q: Question) => { if (!out.some((x) => x.id === q.id)) out.push(q); };
  const solve: Question = { id: 'solve', q: 'Кто это сделал?', a: over ? 'Решено.' : null };
  for (const q of questions(ui)) {
    const id = q.id.split(':')[0];
    if (ui.ruling.missing) put(DAY.has(id) ? { id: 'find', q: 'Где он?', a: ui.search.found ? 'Нашёлся.' : null } : q);
    // The squad is on its way or waits for him at the door.
    else if (id === 'who' && ui.takedown.due) put(q);
    else if (k.lost) put(DAY.has(id) ? { id: 'find', q: 'Где он?', a: 'Известно.' } : OWN.has(id) ? solve : q);
    else if (k.moved && THERE.has(id)) put({ id: 'rooms', q: 'Что было в доме?', a: F.flatOpen ? null : 'Осмотрено.' });
    else if (ROUND.has(id) && !(k.moved && id === 'name') && !(k.street && id === 'motive')) {
      // The body was taken away before he had looked at it: the doctor has the word.
      if (id === 'what' && !F.sceneDue && q.a === null) put(q);
      else put({ id: 'scene', q: 'Что здесь случилось?', a: F.sceneDue ? null : 'Осмотрено.' });
    } else if (!OWN.has(id)) put(q);
    // Till he has ruled what it was, nobody is looked for.
    else if (!ui.ruling.open && !ui.ruling.suicide && !(F.sceneDue && q.a === null && !over && !ui.takedown.ripe.length)) put(solve);
  }
  return out;
}
/** The one he is on: his own choice, else whoever waits for him, else what there is to look through or to solve. */
export function currentQuest(ui: CaseUI): Question | null {
  const open = quests(ui).filter((q) => q.a === null);
  return open.find((q) => q.id === ui.focusQ) ?? open.find((q) => q.id === 'lab' || q.id === 'autopsy') ?? open.find((q) => q.id !== 'solve' && q.id !== 'find') ?? open[0] ?? null;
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
#board .shot { float: left; width: ${U(21)}; height: ${U(21)}; margin: 0 ${U(4)} ${U(2)} 0; image-rendering: pixelated; box-shadow: 0 0 0 1px #5a5678; }
#board .nt.cam { grid-template-columns: ${U(21)} minmax(0, 1fr) auto; } #board .nt.cam .shot { float: none; margin: 0; } #board .nt.cam .acts { display: flex; flex-direction: column; gap: ${U(2)}; align-items: flex-end; }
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

const framed = (img: HTMLElement) => { const f = el('div', 'photo'); f.append(img); return f; };
/** What he is to the victim, else what he does. */
const tie = (ui: CaseUI, p: Person) => tieSaid(world(), ui.k.victim, p) ?? workSaid(world(), p.id) ?? (ui.introduced(p) ? he(p, 'о себе не рассказывал', 'о себе не рассказывала') : nameFrom(p));
/** Whose word or what paper his name comes from. */
const FROM: Record<string, string> = { Телефон: 'из телефона', Патрульный: 'со слов патрульного' };
const nameFrom = (p: Person) => { const s = world().dossier?.[p.id]?.f.name?.src; return !s ? 'известно только имя' : FROM[s] ?? (/^со слов/.test(s) ? s : `имя: ${s[0].toLowerCase()}${s.slice(1)}`); };

/** The tabs there are: the cameras and the court come up once there is something in them. */
function tabsOf(ui: CaseUI): [BoardTab, string][] {
  const t: [BoardTab, string][] = [['case', 'Дело'], ['people', ui.ruling.quiet ? 'Люди' : 'Подозреваемые'], ['notes', 'Записи']];
  if (ui.k.lost) t.splice(1, 0, ['day', 'Последний день']);
  if (ui.tapes.any || ui.tab === 'cams') t.push(['cams', 'Камеры']);
  t.push(['wall', 'Доска']);
  if (ui.arrested || (ui.closed && !ui.ruling.suicide && !ui.ruling.missing) || ui.tab === 'charge') t.push(['charge', 'Суд']);
  return t;
}
/** The next tab over, or the one before. */
export function stepTab(ui: CaseUI, d: 1 | -1) {
  if (wallBusy(ui)) return;
  const t = tabsOf(ui), i = t.findIndex(([id]) => id === ui.tab);
  ui.tab = t[(i + d + t.length) % t.length][0];
  ui.renderBoard();
}
/** What the mouse does in a tab. */
const TIP: Record<Exclude<BoardTab, 'wall'>, string> = {
  case: 'Сделать активным',
  day: 'Щёлкни по отрезку, чтобы узнать, откуда он известен',
  people: 'Щёлкни по клетке, чтобы подложить под неё запись',
  notes: 'Щёлкни по цветному слову, чтобы отправить его на доску',
  cams: 'Щёлкни «на записи», чтобы увидеть это место на камере',
  charge: 'На эти вопросы отвечают прокурору лично',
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
  // With something in the hand the board waits: it is drawn again when the mouse lets go.
  if (wallBusy(ui)) return;
  if (ui.tab !== 'wall') leaveWall(ui);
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
  if (ui.tab !== 'wall') {
    const tip = el('div', 'tip');
    if (ui.tab !== 'charge') tip.append(hintMouse());
    tip.append(ui.ruling.missing && ui.tab === 'people' ? 'Щёлкни по человеку, чтобы открыть записи о нём' : TIP[ui.tab]);
    ft.append(tip, key(['Q', 'E'], 'Вкладки', () => stepTab(ui, 1)), key(['ESC'], 'Закрыть', () => ui.toggleBoard(false)));
  }
  win.append(bh);
  root.append(win);
  place(win);
  if (ui.tab === 'wall') { ui.settleNames(); showWall(ui, root, win, ft, AROUND); }
  else {
    const cols = el('div', `cols ${ui.tab}`);
    win.append(cols);
    /** A column; `keep` names what it shows. */
    const col: Col = (keep, cls = '') => { const c = el('div', cls); c.dataset.keep = keep; cols.append(c); return c; };
    if (ui.tab === 'case') drawCase(ui, col);
    if (ui.tab === 'day') drawDay(ui, col);
    if (ui.tab === 'people') { if (ui.ruling.missing) drawAsked(ui, people(ui), col, (r) => wayBtn(ui, r), (p) => tie(ui, p)); else drawPeople(ui, col); }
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
  const qs = quests(ui), cur = currentQuest(ui), now = qs.find((q) => q.id === cur?.id);
  if (now) {
    const t = taskOf(ui, now), card = el('div', 'task');
    card.append(nameTab('Активное'), withEye(ui, now.id, el('div', 'ti', esc(t.title))), el('div', 'why', esc(t.why)));
    if (t.where || t.tab) {
      const w = el('div', 'wh');
      if (t.where) w.append(el('span', '', `<span class="dim">Где</span> ${esc(t.where.text)}`), wayBtn(ui, t.where.route, 'big'));
      else {
        const b = el('span', 'btn big', t.tab!.text);
        b.addEventListener('click', () => { ui.tab = t.tab!.to; ui.renderBoard(); });
        w.append(el('span', 'dim', 'Вкладка'), b);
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
  for (const q of done) left.append(el('div', 'was', esc(taskOf(ui, q).title)));

  if (k.lost) {
    const S = ui.search, card = el('div', 'vic'), f = el('div', 'photo'), t = el('div'), d = el('div', 'kv'), job = workSaid(world(), V.id);
    f.append(ui.boardFace(S.begun ? V : null, 'bust'));
    t.append(nameTab(S.begun ? V.name : 'Пропавший человек', S.begun), el('div', 'dim', S.begun ? `${ui.hunt.on ? he(V, 'убит', 'убита') : ui.rescue.saved !== null ? he(V, 'спасён', 'спасена') : ui.rescue.captive ? he(V, 'похищен', 'похищена') : S.found ? he(V, 'найден', 'найдена') : he(V, 'пропал', 'пропала')} · ${V.age}${job ? ` · ${esc(job)}` : ''}` : 'подробности в Отделе'));
    const kv = (a: string, b: string | null) => d.append(el('span', '', a), el('span', b ? '' : 'dim', b ? esc(b) : 'неизвестно'));
    kv('Не отвечает', S.begun ? 'двое суток' : null);
    kv('Кто заявил', S.begun ? k.lost.asker.name : null);
    if (ui.hunt.on) { kv('Время', `${ui.rescue.late ? 'сегодня' : 'позавчера'}, ${ui.autopsy.told === null ? ui.rescue.late ? 'около шести утра' : `после ${hhmm(k.lost.there)}` : `${hhmm(ui.win[0])}–${hhmm(ui.win[1])}`}`); kv('Тело', ui.hunt.found ? ui.hunt.name : 'не найдено'); }
    if (S.found) kv('Где', homeAddress(ui.h.city, k.lost.unit));
    t.append(d);
    card.append(f, t);
    right.append(card);
    ui.boardCase(right);
    return;
  }
  // The victim.
  const seen = !!k.clues.find((c) => c.kind === 'body')?.seen, door = questions(ui).find((q) => q.id === 'door')?.a;
  const job = workSaid(world(), V.id);
  const he0 = el('div', 'vic'), ph = el('div', 'photo'), info = el('div');
  ph.append(ui.boardFace(seen ? V : null, 'bust'));
  info.append(nameTab(ui.identified ? V.name : seen ? he(V, 'Неизвестный', 'Неизвестная') : 'Жертва', ui.identified));
  info.append(el('div', 'dim', ui.identified ? `${ui.ruling.quiet ? he(V, 'погибший', 'погибшая') : 'жертва'} · ${V.age}${job ? ` · ${esc(job)}` : ''}` : seen ? 'личность не установлена' : 'тело ещё не осмотрено'));
  const kv = el('div', 'kv');
  const put = (a: string, b: string | null, cls = '') => kv.append(el('span', '', a), b ? el('span', cls, esc(b)) : el('span', 'dim', 'неизвестно'));
  put('Причина', seen ? k.cause : null);
  put('Время', seen ? `${ui.autopsy.told === null ? 'примерно ' : ''}${hhmm(ui.win[0])}–${hhmm(ui.win[1])}` : null, 't');
  if (!k.street) put('Вход', door ? k.staged ? 'заперто на ключ' : k.loot ? 'выломан замок' : 'замок цел' : null);
  info.append(kv);
  he0.append(ph, info);
  right.append(he0);
  ui.boardCase(right);
}

// ---- ПОДОЗРЕВАЕМЫЕ: a line each, what stands against him and what for ------------------------------------

/** The cell opened on the right; null — the file of the one picked. */
let cell: 'm' | 'a' | 'look' | null = null;
interface Cell { st: string; cls: 'ok' | 'warn' | 'bad' | 'dim'; sub: string; note?: Note }
const KIN: Partial<Record<string, string>> = { sample: 'образец ДНК', coat: 'одежда', shoes: 'обувь', gun: 'пистолет', blade: 'нож' };
const said = (n: Note) => shortT(n.key.startsWith('talk:') ? after(n.text) : n.text.replace(/\n+/g, ' '), 100);
const from = (n: Note) => (n.kind === 'talk' ? `со слов: ${n.src}` : n.src.toLowerCase());
const laid = (ui: CaseUI, p: Person, c: 'm' | 'a') => ui.notes.find((n) => n.id === ui.proofs.get(`${p.id}:${c}`));

/** Motive and chance are for him to settle: the table holds his own word, and the note he has put under it. What a note means it does not say. */
function motiveCell(ui: CaseUI, p: Person): Cell {
  const m = ui.marks.get(p.id)?.m, mine = laid(ui, p, 'm');
  if (m === 2) return { st: 'нет', cls: 'bad', sub: mine ? from(mine) : 'так ты решил', note: mine };
  if (m === 1) return { st: 'есть', cls: 'ok', sub: mine ? from(mine) : 'пока без записи', note: mine };
  return { st: 'не решено', cls: 'dim', sub: mine ? from(mine) : '', note: mine };
}
function chanceCell(ui: CaseUI, p: Person): Cell {
  const a = ui.marks.get(p.id)?.a, mine = laid(ui, p, 'a');
  if (a === 1) return { st: 'алиби', cls: 'bad', sub: mine ? from(mine) : 'пока без записи', note: mine };
  if (a === 2) return { st: he(p, 'был рядом', 'была рядом'), cls: 'ok', sub: mine ? from(mine) : 'пока без записи', note: mine };
  return { st: 'не решено', cls: 'dim', sub: mine ? from(mine) : '', note: mine };
}
function labCell(ui: CaseUI, p: Person): Cell {
  const own = ui.k.clues.filter((c) => c.pid === p.id && KIN[c.kind]);
  const done = ui.notes.filter((n) => n.kind === 'lab' && own.some((c) => n.key === `lab:${c.kind}:${p.id}`));
  const hit = done.find((n) => n.tags.some((t) => t.cat === 'phys'));
  if (hit) return { st: 'совпало', cls: 'ok', sub: KIN[hit.key.split(':')[1]]!, note: hit };
  const out = own.find((c) => ui.labReady(c));
  const held = own.find((c) => !c.sent);
  if (held) return { st: held.wait && !held.taken ? 'отмечено' : 'изъято', cls: 'warn', sub: ui.forensics.stateOf(held) };
  if (out) return { st: 'в лаборатории', cls: 'warn', sub: `к ${hhmm(ui.labReady(out)!)}` };
  // His fingers are there, whatever else is not his: he was in the flat, and nobody says when.
  const hand = done.find((n) => n.text.includes('совпадают с узором'));
  if (hand) return { st: 'отпечатки', cls: 'warn', sub: he(p, 'бывал там', 'бывала там'), note: hand };
  // Nothing but fingers to go by: that clears nobody.
  if (done.length === 1 && done[0].text.includes(NO_DNA)) return { st: 'не совпало', cls: 'dim', sub: 'но ДНК с места нет', note: done[0] };
  if (done.length) return { st: 'не совпало', cls: 'bad', sub: KIN[done[0].key.split(':')[1]]!, note: done[0] };
  if (ui.refused.has(p.id)) return { st: 'отказ', cls: 'warn', sub: he(p, 'не дал образец', 'не дала образец') };
  return { st: 'образца нет', cls: 'dim', sub: '' };
}

const tallWord = (p: Person) => ({ high: he(p, 'высокий', 'высокая'), low: he(p, 'невысокий', 'невысокая'), mid: 'среднего роста' })[tallKey(p.height)];
/** The marked signs in words. */
function lookOf(ui: CaseUI): string {
  const out: string[] = [];
  for (const s of SIGN_IDS) if (ui.signs[s] !== null && !(s === 'tone' && ui.signs.colour !== null)) out.push(chipName(ui, s, ui.signs[s]!) + (s === 'tone' || s === 'colour' ? ' одежда' : ''));
  return out.join(', ');
}

function drawPeople(ui: CaseUI, col: Col) {
  const list = people(ui), mid = col('people');
  const sel = list.find((p) => p.id === ui.sel) ?? list[0];
  const k = ui.k, look = lookOf(ui), body = !!k.clues.find((c) => c.kind === 'body')?.seen;
  const top = el('div', `ask${cell === 'look' ? ' on' : ''}`, `<div class="ti">${ui.arrested ? `${he(ui.arrested, 'Задержан', 'Задержана')}: ${esc(ui.arrested.name)}` : ui.ruling.quiet ? 'Кто был рядом?' : 'Кто это сделал?'}</div>`
    + `${ui.ruling.suicide ? 'дело закрыто: самоубийство' : ui.ruling.open ? 'что это было, ещё не решено' : look ? `убийца: ${esc(look)}` : 'приметы убийцы пока не отмечены'}${body ? ` · ${deathAt(ui).toLowerCase()}` : ''}`);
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
    const r = el('div', `tr${p === sel ? ' sel' : ''}`);
    const who = el('div', 'man');
    const held = ui.arrested === p ? he(p, 'задержан', 'задержана') : ui.warrants.has(p.id) ? 'ордер' : '';
    who.append(framed(ui.boardFace(p, 'small')), el('div', '', `${esc(p.name)}<div class="dim">${esc(tie(ui, p))}</div>${held ? `<span class="tag">${held}</span>` : ''}`));
    const put = (c: Cell, id: typeof cell) => {
      const d = el('div', `cell${p === sel && id && cell === id ? ' on' : ''}`, `<span class="${c.cls}">${esc(c.st)}</span><div class="dim">${esc(c.sub)}</div>`);
      d.addEventListener('click', (e) => { e.stopPropagation(); ui.sel = p.id; cell = id; ui.renderBoard(); });
      return d;
    };
    const lk = el('div', `cell${p === sel && cell === 'look' ? ' on' : ''}`, !ui.introduced(p) ? '<span class="dim">нет данных</span>' : `<div>${p.sex === 'f' ? 'женщина' : 'мужчина'}</div><div>${tallWord(p)}</div><div>${esc(p.coatName)}</div>`);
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
  side.append(el('h3', '', ui.ruling.quiet ? 'Приметы' : 'Приметы убийцы'));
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
  const w = el('span', `btn${up ? ' on' : ''}`, up ? 'на доске ✓' : 'на доску');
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
  // The rule only: whether there is enough against him he weighs himself, or hears when he asks for it.
  if (ui.warrants.has(p.id)) can('Осмотреть жильё', ui.searched.has(p.id) ? 'обыск проведён, опись в записях' : ui.posts.state(p) || 'ордер подписан', 'ok');
  else can('Просить ордер', 'у прокурора, нужны два основания');
  if (!ui.sampleOf(p) && !ui.refused.has(p.id) && !ui.freed.has(p.id)) can('Взять образец ДНК', 'попроси при разговоре');
  if (ui.refused.has(p.id) && ui.truth.on && !ui.wasAsked(`${p.id}:why`)) can('Узнать причину отказа', 'спроси при разговоре, почему');
  const lack = cs.filter(([, c]) => c.cls !== 'ok').map(([n]) => ({ Мотив: 'мотива', Возможность: 'возможности', Экспертиза: 'экспертизы' })[n]);
  if (ui.arrested === p) can(he(p, 'Задержан', 'Задержана'), ui.whereHeld(p), 'warn');
  else {
    const G = ui.groundsOf(p), other = ui.takedown.state || (ui.arrested ? 'уже есть задержанный' : ''), ok = !other && enough(G), way = other || (ok ? 'группу вызывают по рации' : lackOf(G, !!ui.k.street, true));
    can('Задержать', `${way}${ok && lack.length ? `. Для суда не хватает ${lack.join(', ')}` : ''}`, ok ? 'ok' : 'dim');
  }

  const arms = ui.dangers(p);
  if (arms.length && ui.arrested !== p) {
    box.append(el('h3', '', `${he(p, 'Опасен', 'Опасна')} ли`));
    for (const s of arms) can(esc(s.text), s.src);
    box.append(el('div', arms.length > 1 ? 'warn' : 'dim', arms.length > 1 ? 'Признаков больше одного: скорее всего, есть оружие.' : 'Один признак ещё ничего не значит.'));
  }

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
  const c = el('div', `pol${victim ? ' victim' : ''}`);
  // Not looked at yet, the victim is nobody: no face, not even whether a man or a woman.
  const blank = victim && !ui.identified && !ui.looked;
  const f = ui.photo(blank ? null : p);
  f.className = 'ph';
  c.append(f, el('b', '', esc(blank ? 'Неизвестно' : victim && !ui.identified ? he(p, 'Неизвестный', 'Неизвестная') : p.name)));
  c.append(el('small', '', esc(blank ? ui.k.lost ? 'спроси в Отделе' : 'тело не осмотрено' : victim ? ui.rescue.saved !== null ? he(p, 'потерпевший', 'потерпевшая') : ui.ruling.missing ? he(p, 'пропавший', 'пропавшая') : he(p, 'погибший', 'погибшая') : tie(ui, p))));
  if (victim) c.append(el('span', 'stamp', ui.rescue.saved !== null ? he(p, 'СПАСЁН', 'СПАСЕНА') : !ui.ruling.missing ? 'ЖЕРТВА' : ui.search.found ? he(p, 'НАЙДЕН', 'НАЙДЕНА') : he(p, 'ПРОПАЛ', 'ПРОПАЛА')));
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
  const face = ui.tapeFace(n), tx = el('div', 'tx', ui.noteHtml(n));
  if (face) tx.prepend(face);
  c.append(el('div', 'hd', `${esc(n.src)}<span class="tm">${hhmm(n.t)}</span>`), tx);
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
        const face = ui.tapeFace(n);
        if (face) r.querySelector('.tx')!.prepend(face);
        const key = `n${n.id}`, on = ui.wall.has(key);
        const b = el('span', `btn${on ? ' on' : ''}`, on ? 'на доске ✓' : 'на доску');
        b.addEventListener('click', () => { if (on) unpin(ui, key); else pinTo(ui, key); ui.renderBoard(); });
        r.append(b);
        body.append(r);
      }
      g.append(src, body);
      mid.append(g);
    }
  }
}

// ---- ДОСКА: the player's wall (wall.ts) -----------------------------------------------------------------

/** What there is to pin: everyone met, every note, the facts he took; and the drawer's kinds of them. */
const AROUND: Around = {
  papers: (ui) => {
    const all = new Map<string, () => HTMLElement>([['v', () => personPin(ui, ui.k.victim, true)]]);
    for (const p of people(ui)) all.set(`p${p.id}`, () => personPin(ui, p, false));
    for (const n of ui.notes) all.set(`n${n.id}`, () => (n.doc ? docPin(n) : notePin(ui, n)));
    for (const [k, f] of ui.facts) all.set(k, () => factPin(f));
    return all;
  },
  settle,
  sorts: [['p', 'Люди'], ['scene', 'На месте'], ['paper', 'Бумаги'], ['talk', 'Разговоры'], ['lab', 'Лаборатория'], ['cam', 'Камеры'], ['f', 'Сведения']],
  kindOf: (ui, k) => (k[0] === 'n' ? ui.notes.find((n) => `n${n.id}` === k)!.kind : k[0]),
  step: stepTab,
};
