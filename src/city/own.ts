/**
 * A death called in as a suicide that was one. It comes in the same words as a killing laid out to look so (staged.ts),
 * with the same things lying there; only here one or two of them are odd by chance, and somebody next door can say why:
 * the keys were left with him, he had tea there, it was he who went down the stairs. Nobody offers it: he has to be
 * asked, and in a killing the same question gets a «no». In `Case` the killer is then the dead one: nobody else is.
 *
 * And what comes after a wrong word: a killing put down as a suicide is remembered by somebody who knew the dead, and
 * in the next case he rings up with the one thing that never fitted (`doubtOf`). Of a true one nobody rings.
 *
 * Draft wording.
 */
import type { Rng } from '../core/rng';
import type { Case, Note } from './case';
import type { City, Person } from './gen';
import { nameIn } from './speech';
import { STEPS, type SignId, type Staged } from './staged';
import { he, hhmm } from './words';

/** What can be odd with nobody to blame. */
export type Odd = Extract<SignId, 'keys' | 'cup' | 'steps' | 'plan'>;
export const ODDS: Odd[] = ['keys', 'cup', 'steps', 'plan'];
/** Who can say why, and what he says. */
export type Reasons = Partial<Record<SignId, { who: number; text: string }>>;

const r5 = (t: number) => hhmm(Math.round(t / 300) * 300);
/** How long before it the guest had his tea. */
const TEA = 50 * 60;

const WHY: Record<Odd, (p: Person, V: Person, tk: number) => string> = {
  keys: (p, V) => `У меня. ${he(V, 'Он', 'Она')} днём ${he(V, 'занёс', 'занесла')}: уезжаю, поливайте цветы. А уже поздно, перед сном, ${he(V, 'попросил', 'попросила')} запереть ${he(V, 'его', 'её')} снаружи, замок заедает. Я и ${he(p, 'запер', 'заперла')}. Про ключи меня никто не спросил.`,
  cup: (p, V, tk) => `Я ${he(p, 'заходил', 'заходила')}, около ${r5(tk - TEA)}. Выпили чаю, чашку я за собой ${he(p, 'вымыл', 'вымыла')}, привычка. ${he(V, 'Он', 'Она')} всё меня ${he(V, 'благодарил', 'благодарила')}. Я не ${he(p, 'понял', 'поняла')} за что.`,
  steps: (p) => `Я. Мусор ${he(p, 'выносил', 'выносила')}. Дверь ${he(p, 'придержал', 'придержала')}, чтобы не хлопнула: люди спят.`,
  plan: (p, V) => `Об этом ${he(V, 'он договорился', 'она договорилась')} ещё месяц назад. А вчера ${he(V, 'сказал', 'сказала')}: не пойду, уже незачем. Я не ${he(p, 'спросил', 'спросила')} почему.`,
};
const NO: Record<Odd, (p: Person, V: Person) => string> = {
  keys: (_p, V) => `Не у меня. ${he(V, 'Он', 'Она')} мне ключей не ${he(V, 'оставлял', 'оставляла')}.`,
  cup: (p, V) => `Не знаю. Я к ${he(V, 'нему', 'ней')} в тот вечер не ${he(p, 'заходил', 'заходила')}.`,
  steps: (p) => `Нет. Я после хлопка ${he(p, 'сидел', 'сидела')} дома и ${he(p, 'слушал', 'слушала')}.`,
  plan: (_p, V) => `Мне ${he(V, 'он', 'она')} про завтра ничего не ${he(V, 'говорил', 'говорила')}.`,
};

/** One or two odd things, each with somebody awake next door who can explain it. null: there is nobody. `in_`: he is at home then. */
export function layOwn(rng: Rng, V: Person, o: { tk: number; leave: number; house: boolean; heard: Map<number, string>; caller: Person; note: string; plan: Staged['plan']; people: Person[]; home: (p: Person, t: number) => boolean }): Staged | null {
  // Whoever called it in has told the patrolman all he knew.
  const near = rng.shuffle([...o.heard.keys()].filter((id) => id !== o.caller.id && o.people[id].age >= 16)), own: Reasons = {};
  const steps = [...o.heard].filter(([, t]) => t.includes(STEPS)).map(([id]) => id);
  const rest = rng.shuffle(ODDS.filter((x) => x !== 'keys')), order: Odd[] = rng.chance(0.65) ? ['keys', ...rest] : [...rest, 'keys'], want = rng.int(1, 2);
  let walk: number[] = [];
  for (const id of order) {
    if (Object.keys(own).length >= want) break;
    // Past the houses of a suburb nobody carries his rubbish; and somebody else has to have heard him.
    const can = near.filter((q) => (id === 'cup' ? o.home(o.people[q], o.tk - TEA) : id === 'steps' ? !o.house && steps.includes(q) && steps.length > 1 : true));
    const who = can.find((q) => !Object.values(own).some((x) => x.who === q)) ?? can[0];
    if (who === undefined) continue;
    own[id] = { who, text: WHY[id](o.people[who], V, o.tk) };
    if (id === 'steps') walk = steps.filter((x) => x !== who);
  }
  const signs = ODDS.filter((x) => own[x]);
  return signs.length ? { signs, left: false, note: o.note, plan: o.plan, walk, own } : null;
}

// ---- asked next door ----

/** `has`: a note with this key is there. The same questions whatever it was, once there is something to ask about. */
export function oddAsks(k: Case, p: Person, has: (key: string) => boolean): { key: string; text: string; short?: string; ask: () => { text: string; tags: [] } }[] {
  const s = k.staged, V = k.victim;
  if (!s || p === V || (p !== k.caller && !k.heard.has(p.id))) return [];
  const met: Record<Odd, boolean> = { keys: has('door') && s.signs.includes('keys'), cup: has('washed'), steps: s.walk.some((id) => has(`talk:${id}:saw`)), plan: has('paper:plan') };
  const text: Record<Odd, string> = {
    keys: `У кого ещё были ключи от ${he(V, 'его', 'её')} ${k.house ? 'дома' : 'квартиры'}?`, cup: `Кто заходил к ${he(V, 'нему', 'ней')} в тот вечер?`,
    steps: `После хлопка кто-то ${k.house ? 'ушёл по дорожке' : 'спустился по лестнице'}. Не вы?`, plan: `${he(V, 'Он говорил', 'Она говорила')} что-нибудь про завтра?`,
  };
  return ODDS.filter((id) => met[id]).map((id) => ({ key: `odd:${id}`, text: text[id], ask: () => ({ text: s.own?.[id]?.who === p.id ? s.own[id]!.text : NO[id](p, V), tags: [] }) }));
}
/** He has been told why it is so, and has it in his notes. */
export function explained(k: Case, id: SignId, notes: Note[]): boolean {
  const w = k.staged?.own?.[id];
  return !!w && notes.some((n) => n.key.startsWith(`talk:${w.who}:odd:${id}`));
}
/** Harris on a thing that has its reason already. */
export const KNOWN: Record<Odd, string> = {
  keys: 'Ключи у соседей, ты сам это записал. Заперли по просьбе. Что ещё?',
  cup: 'Чашку вымыл гость, и ты с ним говорил. До хлопка. Что ещё?',
  steps: 'По лестнице шли с мусором. Ты сам это записал. Что ещё?',
  plan: 'От этого давно отказались, тебе же сказали. Что ещё?',
};

// ---- what the experts find: nothing ----

export const ownWound = (V: Person) => `Пуля из того пистолета, что лежал рядом. На правой руке следы выстрела. Борьбы не было. ${he(V, 'Стрелял он сам', 'Стреляла она сама')}.`;
export const ownRound = (V: Person) => `Пистолет: номер спилен, по базам его не найти. На рукоятке и на патронах пальцы ${he(V, 'погибшего', 'погибшей')}. Чужих нет.`;

// ---- remembered ----

/** Who rang about it and what he said, in the record of a case (world.ts); `told`: in which case the detective heard it. */
export interface Doubt { who: number; text: string; told?: number }
/** Of a killing put down as a suicide: somebody of the dead one's, and the thing he cannot get over. Read off what was there. */
export function doubtOf(k: Case, city: City): Doubt | null {
  const s = k.staged, V = k.victim, P = city.people;
  if (!s || s.own) return null;
  const ok = (p: Person | undefined): p is Person => !!p && p !== k.killer && p !== V && !p.gone;
  const pal = V.links.filter((l) => /друг|подруга|сестра|брат|мать|отец|сын|дочь/.test(l.kind)).map((l) => P[l.to]).find(ok), any = pal ?? (ok(k.caller) ? k.caller : undefined);
  const has = (id: SignId) => s.signs.includes(id), to = s.bye && P[s.bye.to], walker = s.walk.map((id) => P[id]).find(ok);
  if (has('late') && ok(to)) return { who: to.id, text: `прощальное сообщение пришло в ${hhmm(s.bye!.at)}, а соседи слышали хлопок раньше` };
  if (has('script') && any) return { who: any.id, text: `в записке не ${he(V, 'его', 'её')} почерк` };
  if (has('side') && any) return { who: any.id, text: `${he(V, 'он был левша', 'она была левша')}, а пистолет лежал справа` };
  if (has('steps') && walker) return { who: walker.id, text: 'после хлопка кто-то вышел оттуда, и никто не спросил кто' };
  return any ? { who: any.id, text: `${he(V, 'его', 'её')} ключей так и не нашли, а дверь была заперта` } : null;
}
/** The dispatcher passes it on, and says no more of it than that. */
export function rang(d: Doubt, V: Person, city: City): string {
  const p = city.people[d.who], tie = V.links.find((l) => l.to === p.id)?.kind ?? he(p, 'сосед', 'соседка');
  return `Диспетчер. Это не по вашему вызову. ${he(p, 'Звонил', 'Звонила')} ${p.name}, ${tie}, насчёт ${nameIn(V, 'gen')}. Говорит, ${d.text}. ${he(p, 'Просил', 'Просила')} передать. Передаю.`;
}
