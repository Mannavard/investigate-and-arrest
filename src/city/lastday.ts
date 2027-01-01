/**
 * The board's page of one who is missing: his last day by the hour. A strip from morning till deep in the night, the evening
 * wider than the day; on it what somebody has told of, and between it the hours nobody has. Under it the same in words.
 * It is read from the notes: a piece is here once he has it there, and it says only what its source said.
 *
 * Draft wording.
 */
import type { CaseUI } from './caseui';
import { feeds, pairOf } from './held';
import { bagOf } from './hidden';
import { MESSAGE } from './lost';
import { sledOf } from './moved';
import { P as C, faceToScreen } from './frame';
import { faceAt, type Person } from './gen';
import { onWall } from '../render/portrait/backdrop';
import { faceCanvas } from '../render/faceGen';
import { el, esc } from './ui/dom';
import { workSaid } from './dossier';
import { cap, he, hhmm } from './words';
import { world } from './world';

export type Lane = 'people' | 'bank' | 'phone' | 'cams';
const COLOUR: Record<Lane, string> = { people: C.amber, bank: '#b3cf83', phone: '#8fb4d9', cams: '#d98a8a' };
/** `b`: till when; none — a moment. `face`: whose word it is. */
export interface Bit { a: number; b?: number; lane: Lane; what: string; src: string; text: string; face?: Person }
/** The hours nobody has told of. */
export interface Hole { a: number; b: number }
const A = 6 * 3600, B = 26 * 3600, GAP = 20 * 60;
/** The hour as people say it: to a quarter. */
export const quarter = (t: number) => Math.round(t / 900) * 900;
const after = (t: string) => { const i = t.indexOf(' — '); return i < 0 ? t : t.slice(i + 3); };

/** What is known of the day so far, by the clock. */
export function bitsOf(ui: CaseUI): Bit[] {
  const { k, search: S, tapes } = ui, L = k.lost!, V = k.victim, P = ui.h.city.people, out: Bit[] = [];
  const word = (p: Person, key: string) => { const n = S.said(p, key); return n && after(n.text); };
  const by = (p: Person, kind: string) => `${p.name}, ${kind}`;
  const told = word(L.asker, 'lost');
  if (told) out.push({ a: L.phoned, lane: 'phone', what: `${he(V, 'говорил', 'говорила')} по телефону`, src: by(L.asker, L.asker.sex === 'f' ? 'заявительница' : 'заявитель'), text: 'Голос обычный. С тех пор телефон выключен.', face: L.asker });
  const work = L.work && word(L.work.mate, 'seen');
  if (L.work && work) out.push({ a: L.work.a, b: quarter(L.work.b), lane: 'people', what: 'на работе', src: by(L.work.mate, 'коллега'), text: work, face: L.work.mate });
  const near = L.heard.map((id) => P[id]).find((p) => word(p, 'seen'));
  if (near) out.push({ a: Math.min(quarter(L.go) - 900, Math.max(L.home, L.go - 3600)), b: quarter(L.go), lane: 'people', what: 'дома, слышен телевизор', src: by(near, he(near, 'сосед', 'соседка')), text: word(near, 'seen')!, face: near });
  if (S.has('bank:statement')) out.push({ a: L.atm, lane: 'bank', what: `${ui.hunt.on ? 'сняли' : he(V, 'снял', 'сняла')} ${L.sum}, почти всё`, src: 'Банк', text: `Банкомат. На счёте осталось ${L.rest}.` });
  if (S.has('lost:phone')) out.push({ a: L.off.t, lane: 'phone', what: 'телефон выключен', src: 'Оператор связи', text: `Выключили с кнопки, ${L.off.street}. Больше в сети не появлялся.` });
  if (L.sent && word(L.asker, 'msg')) out.push({ a: L.sent, lane: 'phone', what: `сообщение: ${MESSAGE(V)}`, src: by(L.asker, he(L.asker, 'заявитель', 'заявительница')), text: word(L.asker, 'msg')!, face: L.asker });
  // The one who came and went with what was his (hidden.ts): seen for what it is once it is a murder.
  const K = ui.hunt.on || ui.rescue.captive || ui.rescue.saved !== null ? tapes.subOf(L.host) : null;
  // A whole way with it is one line.
  let run = null as { kind: string; bit: Bit } | null;
  if (K?.state === 'note') for (const q of K.hits) {
    const sled = sledOf(k, K.p, q.t), kind = sled === 'full' ? 'с гружёными санками' : sled ? 'с пустыми санками' : feeds(k, K.p, q.t) ? 'с пакетом еды' : bagOf(k, K.p, q.t) ? 'с чужой сумкой' : '', at = cap(tapes.eyes[q.cam].short);
    if (!kind) { run = null; continue; }
    if (run?.kind === kind) { if (q.t - run.bit.a >= 60) run.bit.b = q.t; if (!run.bit.text.includes(at)) run.bit.text = `${run.bit.text.slice(0, -1)}, ${at}.`; continue; }
    out.push((run = { kind, bit: { a: q.t, lane: 'cams', what: `${L.host.name}, ${kind}`, src: 'Камеры', text: `${at}.`, face: L.host } }).bit);
  }
  if (near && L.dead && !L.held) out.push({ a: quarter(L.dead.in), lane: 'people', what: 'дверь открыли ключом', src: by(near, he(near, 'сосед', 'соседка')), text: word(near, 'seen')!, face: near });
  const s = tapes.subOf(V);
  if (s?.state === 'note') for (const q of s.hits) {
    const r = tapes.passOf(s.p, q), eye = tapes.eyes[q.cam], at = (b: number) => ui.h.city.buildings[b].address;
    const what = r?.into != null ? `${he(V, 'вошёл', 'вошла')}: ${at(r.into)}` : r?.from != null ? `${he(V, 'вышел', 'вышла')}: ${at(r.from)}` : `${pairOf(k, V, q.t) ? 'идёт, рядом ещё кто-то' : he(V, 'идёт один', 'идёт одна')}${bagOf(k, V, q.t) ? ', с сумкой' : ''}`;
    out.push({ a: q.t, lane: 'cams', what, src: eye.cross ? 'Камера на перекрёстке' : 'Камера у двери', text: `${cap(eye.short)}.`, face: V });
  }
  const saw = L.saw.map((id) => P[id]).find((p) => word(p, 'seen'));
  if (saw) out.push({ a: quarter(L.there), lane: 'people', what: `${he(V, 'пришёл', 'пришла')}: ${ui.h.city.buildings[L.b.id].address}`, src: by(saw, he(saw, 'жилец дома', 'жилица дома')), text: word(saw, 'seen')!, face: saw });
  return out.sort((x, y) => x.a - y.a || (x.b ?? x.a) - (y.b ?? y.a));
}
export function holesOf(bits: Bit[]): Hole[] {
  const out: Hole[] = [];
  let t = A;
  for (const x of bits) { if (x.a - t >= GAP) out.push({ a: t, b: x.a }); t = Math.max(t, x.b ?? x.a); }
  if (B - t >= GAP) out.push({ a: t, b: B });
  return out;
}
/** Whom there is still to ask: sorts of people, never names, and nothing of who will have something to say. */
function leftOf(ui: CaseUI): string[] {
  const { search: S, tapes, k } = ui, P = ui.h.city.people, U = ui.h.city.units;
  const asked = (ok: (p: Person) => boolean) => [...ui.known].some((id) => ok(P[id]) && S.said(P[id], 'seen'));
  return [
    ...(k.victim.job && !asked((p) => p.job?.where === k.victim.job!.where) ? ['коллеги'] : []),
    ...(!asked((p) => p.home !== null && U[p.home].b === k.b.id) ? [k.house ? 'соседи по улице' : 'соседи по дому'] : []),
    ...(!asked((p) => k.victim.links.some((l) => l.to === p.id && !/коллега|сосед/.test(l.kind))) ? ['друзья и родня'] : []),
    ...(!S.has('bank:statement') ? ['банк'] : []), ...(!S.has('lost:phone') ? ['оператор связи'] : []), ...(!tapes.town ? ['записи камер за тот вечер'] : []),
  ];
}

/** A shift begun before the day's first hour has no beginning here. */
const span = (x: Bit) => (!x.b ? hhmm(x.a) : x.a < A ? `до ${hhmm(x.b)}` : `${hhmm(x.a)} – ${hhmm(x.b)}`);
const long = (s: number) => { const m = Math.round(s / 300) * 5, h = Math.floor(m / 60), r = m % 60; return [h && `${h} ч`, r && `${r} мин`].filter(Boolean).join(' '); };
/** The evening matters more than the morning: from six o'clock on the hours are wider. */
const X = (t: number) => { const m = 18 * 3600, q = Math.max(A, Math.min(B, t)); return q < m ? ((q - A) / (m - A)) * 30 : 30 + ((q - m) / (B - m)) * 70; };

const U = (n: number) => `calc(var(--u) * ${n})`;
export const DAY_CSS = `
#board .cols.day { grid-template-columns: minmax(0, 1fr) ${U(112)}; }
#board .day .ask { cursor: default; } #board .day .ask:hover { background: #4a4470; }
#board .strip8 { margin: ${U(8)} ${U(4)} 0; }
#board .strip8 .sum { position: relative; height: ${U(16)}; background: #17142a; box-shadow: 0 0 0 var(--u) #15121f; }
#board .strip8 .hours { position: relative; height: ${U(10)}; color: #837f9c; font-size: ${U(3.2)}; line-height: ${U(10)}; }
#board .strip8 .hours span { position: absolute; transform: translateX(-50%); }
#board .strip8 .hole, #board .strip8 .bit { position: absolute; top: 0; height: 100%; cursor: pointer; }
#board .strip8 .bit { min-width: ${U(2)}; background: var(--c); }
#board .strip8 .hole { background: repeating-linear-gradient(135deg, #28233f 0 ${U(2)}, #1b172b ${U(2)} ${U(4)}); }
#board .strip8 .bit:hover, #board .strip8 .hole:hover { filter: brightness(1.25); }
#board .strip8 .on { box-shadow: 0 0 0 var(--u) #fff3d6; z-index: 1; }
#board .rows8 { margin-top: ${U(7)}; }
#board .rw { display: grid; grid-template-columns: ${U(42)} minmax(0, 1fr) minmax(0, .85fr); gap: ${U(4)}; padding: ${U(1.5)} ${U(4)}; border-top: var(--u) solid #2b2743; line-height: ${U(8)}; cursor: pointer; }
#board .rw:hover { background: #28233f; }
#board .rw.on { background: #4a4470; box-shadow: inset ${U(1)} 0 0 #f7cb7c; }
#board .rw .s { color: #aaa5b4; }
#board .rw .s i { display: inline-block; width: ${U(4)}; height: ${U(4)}; margin-right: ${U(3)}; background: var(--c); }
#board .who8 { display: flex; gap: ${U(5)}; margin-bottom: ${U(4)}; }
#board .say8 { display: flex; gap: ${U(4)}; margin-top: ${U(3)}; }
#board .say8 > :last-child { min-width: 0; text-wrap: pretty; line-height: ${U(7.5)}; }
#board .ppl8 { display: flex; gap: ${U(4)}; padding: ${U(3)} ${U(4)}; border-top: var(--u) solid #2b2743; cursor: pointer; }
#board .ppl8:hover { background: #28233f; } #board .ppl8.on { background: #4a4470; }
#board .ppl8 > :last-child { min-width: 0; text-wrap: pretty; }
`;

const photo = (n: HTMLElement) => { const f = el('div', 'photo'); f.append(n); return f; };
const face = (p: Person) => { const c = faceToScreen(onWall(faceCanvas(faceAt(p, 12 * 3600, true), undefined, true)), 28); c.style.display = 'block'; return c; };

/** What is picked on the strip, by its hour: the last thing known if nothing is. */
let sel: { at: number; hole: boolean } | null = null;

export function drawDay(ui: CaseUI, col: (keep: string, cls?: string) => HTMLElement) {
  const { k, search: S } = ui, V = k.victim, bits = S.begun ? bitsOf(ui) : [], holes = holesOf(bits), mid = col('day'), side = col('day:side', 'file');
  const till = (x: Bit) => x.b ?? x.a, last = bits.reduce<Bit | undefined>((m, x) => (m && till(m) > till(x) ? m : x), undefined), end = last && till(last);
  mid.append(el('div', 'ask', `<div class="ti">Последний день: позавчера</div>${!last ? 'пока ничего не известно' : bits.length === 1 ? `известен только один разговор, в ${hhmm(last.a)}` : `последнее, что известно: ${hhmm(end!)}`}`));
  if (!last) { side.append(el('div', 'dim', 'Поговори с тем, кто ждёт в Отделе.')); return; }
  const now: Bit | Hole = (sel && (sel.hole ? holes.find((h) => h.a <= sel!.at && sel!.at < h.b) : bits.find((x) => x.a === sel!.at))) || last;
  const pick = (d: HTMLElement, x: Bit | Hole) => {
    if (now === x) d.classList.add('on');
    d.addEventListener('click', () => { sel = { at: x.a, hole: !('lane' in x) }; ui.renderBoard(); });
    return d;
  };
  const put = (d: HTMLElement, a: number, b?: number) => { d.style.left = `${X(a)}%`; if (b) d.style.width = `${X(b) - X(a)}%`; return d; };
  const strip = el('div', 'strip8'), sum = el('div', 'sum'), hours = el('div', 'hours');
  for (const h of holes) sum.append(pick(put(el('div', 'hole'), h.a, h.b), h));
  // The long ones first, or a moment inside one would be under it.
  for (const x of [...bits].sort((p, q) => Number(!!q.b) - Number(!!p.b))) { const d = pick(put(el('div', 'bit'), x.a, x.b), x); d.style.setProperty('--c', COLOUR[x.lane]); sum.append(d); }
  for (const t of [6, 9, 12, 15, 18, 19, 20, 21, 22, 23, 24, 25, 26]) hours.append(put(el('span', '', hhmm(t * 3600)), t * 3600));
  strip.append(sum, hours);
  const rows = el('div', 'rows8');
  for (const x of bits) rows.append(pick(el('div', 'rw', `<span class="t">${span(x)}</span><span>${esc(x.what)}</span><span class="s"><i style="--c:${COLOUR[x.lane]}"></i>${esc(x.src)}</span>`), x));
  mid.append(strip, rows);

  const who = el('div', 'who8');
  who.append(photo(face(V)), el('div', '', `<div class="nm">${esc(V.name)}, ${V.age}</div><div class="dim">${esc(workSaid(world(), V.id) ?? '')}</div><div class="dim">${ui.hunt.on ? he(V, 'убит', 'убита') : S.found ? he(V, 'найден', 'найдена') : 'не отвечает двое суток'}</div>`));
  side.append(who);
  if ('lane' in now) {
    side.append(el('h3', '', `${span(now)}, ${esc(now.what)}`));
    const s = el('div', 'say8');
    if (now.face && now.face !== V) s.append(photo(face(now.face)));
    s.append(el('div', '', `<div class="dim">${esc(now.src)}</div>${esc(now.text)}`));
    side.append(s);
  } else side.append(el('h3', '', `${hhmm(now.a)} – ${hhmm(now.b)}`), el('div', '', `Про эти ${long(now.b - now.a)} никто не рассказал.`));
  const left = leftOf(ui);
  if (left.length && !ui.closed) side.append(el('h3', '', 'Кого ещё не спросили'), ...left.map((x) => el('div', 'dim', esc(x))));
}

/** Everybody he has got to know, and what each said of the missing one. Nobody is suspected of anything. */
export function drawAsked(ui: CaseUI, list: Person[], col: (keep: string, cls?: string) => HTMLElement, way: (route: string) => HTMLElement, tie: (p: Person) => string) {
  const mid = col('people'), S = ui.search, V = ui.k.victim, all = list.filter((p) => p !== V), now = all.find((p) => p.id === ui.sel) ?? all[0], side = col(`file:${now?.id}`, 'file');
  mid.append(el('div', 'ask', `<div class="ti">Кто ${he(V, 'его', 'её')} видел?</div>всем один вопрос: когда ${he(V, 'его', 'её')} видели в последний раз`));
  if (!now) { mid.append(el('div', 'empty', 'Пока никого. Сюда попадёт каждый, с кем ты познакомишься.')); return; }
  for (const p of all) {
    const n = S.said(p, 'seen') ?? S.said(p, 'lost'), r = el('div', `ppl8${p === now ? ' on' : ''}`);
    r.append(photo(ui.boardFace(p, 'small')), el('div', '', `${esc(p.name)} <span class="dim">${esc(tie(p))}</span><div class="${n ? '' : 'dim'}">${n ? esc(after(n.text)) : 'ещё не спрашивали'}</div>`));
    r.addEventListener('click', () => { ui.sel = p.id; ui.renderBoard(); });
    mid.append(r);
  }
  const top = el('div', 'who8');
  top.append(photo(ui.boardFace(now, 'head')), el('div', '', `<span class="nm">${esc(now.name)}</span>, ${now.age}<div class="dim">${esc(tie(now))}</div>`));
  // Whoever has come to the station waits there, not at home.
  if (now.home !== null) top.lastElementChild!.append(way(now === ui.k.lost!.asker ? 'office' : `p${now.id}`));
  side.append(top);
  const own = ui.notes.filter((n) => n.key.startsWith(`talk:${now.id}:`) || n.who?.includes(now.id));
  if (own.length) side.append(el('h3', '', `Записи <span class="n">${own.length}</span>`));
  for (const n of own.slice().reverse()) side.append(el('div', 'pt', `<div class="dim">${esc(n.src)}, ${hhmm(n.t)}</div>${esc(n.text)}`));
}
