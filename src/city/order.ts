/**
 * Who ordered it. A gang's man does not fire of his own accord: before he left home his chief rang him up (street.ts).
 * The call is a minute of both their evenings, and all else only reads it: the shooter's phone when his home is searched
 * or he is held, a question to either of them, and the page in Gus's notebook that is kept from case to case. The case
 * at hand does not rest on it: to ring one's own people is no crime, and what was said nobody knows.
 *
 * Draft wording.
 */
import { Rng } from '../core/rng';
import { evening, type Case } from './case';
import type { Ev, Phone } from './devices';
import { T0, type City, type Person, type Stay } from './gen';
import { realize } from './move';
import type { CaseRec } from './world';
import { he, hhmm } from './words';

/** `at`: when the chief (a person's id) rang. */
export interface Order { boss: number; at: number }
/** What the notebook keeps of it: when the shots were, and where the chief was as he rang. */
export type Kept = Order & { tk: number; was: string };
/** Someone's phone as it is looked through: his calls, and what they come to. */
export interface Mobile { pid: number; phone: Phone; say: string; ev: Ev }

/** So long they talk, s; and so long he needs to be where he is before it and after. */
const TALK = 80, ROOM = 40;

/** The stay of his he can talk on the phone in all that time, by its number; −1: asleep, washing, on his way or out of town. */
function free(city: City, p: Person, at: number): number {
  const i = realize(city, p).filter((s) => s.k === 'stay').findIndex((s) => s.t0 <= at - ROOM && at + TALK + ROOM <= s.t1), pl = p.stays[i]?.place;
  return pl && pl.k !== 'edge' && pl.act !== 'sleep' && pl.act !== 'bath' && pl.act !== 'toilet' && pl.pose !== 'lie' ? i : -1;
}
/** When he rang: some minutes before that one left home, or earlier in the evening, if the chief was not to be had then. Dice of its own. Null: he has no chief any more, or they never could have. */
export function rang(city: City, n: number, K: Person, dep: number): Order | null {
  const B = city.people[city.gangs.find((g) => g.id === K.gang)!.boss];
  if (!B || B === K || B.gone || !B.resident) return null;
  const last = Math.floor(dep / 60) * 60, soon = new Rng(`order ${city.seed} ${n}`).shuffle([3, 4, 5, 6, 7, 8, 9, 10]), ok = (at: number) => free(city, K, at) >= 0 && free(city, B, at) >= 0;
  for (const m of soon) if (ok(last - m * 60)) return { boss: B.id, at: last - m * 60 };
  for (let at = last - 660; at > T0 + 600; at -= 60) if (ok(at)) return { boss: B.id, at };
  return null;
}
/** His evening with the call in it: he stands or sits where he did. The two pieces it adds are marked, for the saves (night.ts). */
export function onPhone(city: City, p: Person, at: number): Stay[] {
  const i = free(city, p, at), s = p.stays[i];
  if (!s) return p.stays;
  return [...p.stays.slice(0, i), { place: s.place, until: at, call: true }, { place: { ...s.place, act: 'phone' } as Stay['place'], until: at + TALK, call: true }, s, ...p.stays.slice(i + 1)];
}

// ---- in words ----

export const byName = (p: Person) => p.name.split(' ').slice(1).join(' ') || p.name;
export const chiefOf = (city: City, p: Person) => `главарь банды ${city.gangs.find((g) => g.boss === p.id)?.name ?? ''}`.trim();
const MINUTES = ['минуту', 'минуту', 'две минуты', 'три минуты', 'четыре минуты', 'пять минут', 'шесть минут', 'семь минут', 'восемь минут', 'девять минут', 'десять минут', 'одиннадцать минут', 'двенадцать минут', 'тринадцать минут', 'четырнадцать минут', 'пятнадцать минут'];
/** «за десять минут до выстрелов». */
export function before(at: number, tk: number): string {
  const m = Math.round((tk - at) / 60), h = Math.round(m / 60);
  return `за ${MINUTES[m] ?? (m < 25 ? 'двадцать минут' : m < 45 ? 'полчаса' : h < 2 ? 'час' : `${['', '', 'два', 'три', 'четыре'][h] ?? h} ${h < 5 ? 'часа' : 'часов'}`)} до выстрелов`;
}

/** The phone of one of the gang. Whoever has nothing to do with it has no such call. */
export function phoneOf(k: Case, city: City, p: Person): Mobile {
  const P = city.people, rng = new Rng(`phone ${city.seed} ${k.n} ${p.id}`), o = k.street?.order, calls: Phone['calls'] = [];
  const other = !o ? null : p === k.killer ? P[o.boss] : p.id === o.boss ? k.killer : null;
  if (o && other) calls.push({ name: other.name, day: 'Сегодня', time: hhmm(o.at), out: p.id === o.boss, missed: false });
  // Those of his own life, by day, before the evening began. Not his own gang's: they have phones too, and those can be looked through.
  const kin = [...new Set(p.links.filter((l) => !/ссор/.test(l.kind)).map((l) => P[l.to]))].filter((q) => q && !q.gone && q !== k.victim && (q.gang === undefined || q.gang !== p.gang));
  const rest = rng.shuffle(kin).slice(0, 4).map((q, i) => { const out = rng.chance(0.45); return { name: q.name, day: i < 2 ? 'Сегодня' : 'Вчера', time: hhmm(rng.int(11 * 60, 17 * 60 + 40) * 60), out, missed: !out && rng.chance(0.3) }; });
  calls.push(...rest.sort((a, b) => (a.day === b.day ? (a.time < b.time ? 1 : -1) : a.day === 'Сегодня' ? -1 : 1)));
  const say = !o || !other ? 'За вечер звонков нет.'
    : `${other.name}, ${hhmm(o.at)}: ${before(o.at, k.tk)}.${p === k.killer ? ` На учёте как ${chiefOf(city, other)}.` : ''}`;
  return { pid: p.id, phone: { chats: [], calls, photos: [], battery: rng.int(12, 88) }, say, ev: { key: `calls:${p.id}`, title: 'Телефон', text: `${p.name}, телефон. ${other ? `${p === k.killer ? 'Входящий' : 'Исходящий'}: ` : ''}${say}`, tags: [] } };
}
/** For the notebook. */
export function keep(k: Case, city: City): Kept | null {
  const o = k.street?.order;
  if (!o) return null;
  const B = city.people[o.boss], where = evening(city, { ...B, segs: null }, o.at, o.at + 60)[0]?.text;
  return { ...o, tk: k.tk, was: where ? `${byName(B)} ${he(B, 'был', 'была')} ${where}.` : '' };
}
/** The chiefs who have rung a shooter up, each with all his cases, the first at the top. */
export function chains(cases: CaseRec[]): { boss: number; calls: (CaseRec & { order: Kept })[] }[] {
  const out = new Map<number, (CaseRec & { order: Kept })[]>();
  for (const e of cases) if (e.order) out.set(e.order.boss, [...(out.get(e.order.boss) ?? []), e as CaseRec & { order: Kept }]);
  return [...out].map(([boss, calls]) => ({ boss, calls }));
}
/** Asked of it, once the phone has been looked through. */
export function orderAsk(k: Case, city: City, p: Person): { key: string; text: string; ask: () => { text: string; tags: [] } } | null {
  const o = k.street?.order;
  if (!o || (p !== k.killer && p.id !== o.boss)) return null;
  const B = city.people[o.boss];
  return p === k.killer
    ? { key: 'order', text: `${byName(B)} ${he(B, 'звонил', 'звонила')} вам в ${hhmm(o.at)}. О чём говорили?`, ask: () => ({ text: `О погоде. ${he(B, 'Он спросил', 'Она спросила')}, не холодно ли мне. Мне не холодно.`, tags: [] }) }
    : { key: 'order', text: `В ${hhmm(o.at)} вы звонили. На том конце ${k.killer.name}. Зачем?`, ask: () => ({ text: 'Я своим каждый вечер звоню. Спрашиваю, все ли поели. Это теперь статья?', tags: [] }) };
}
