/**
 * A killing laid out as a suicide: the calm one who did it took his time, and each thing he did to make it look so left
 * something that does not fit. Which of them there are tonight is settled with the case (`signsOf`); the flat, the phone
 * and the neighbours only show them, side by side with what they do not fit, and nobody says so aloud. The detective
 * names two of his notes that cannot both be (`unfit`), and only then is it a murder (ruling.ts).
 *
 * What he took away or left without knowing stands in court: her keys, his hand on the note, his finger on a round.
 *
 * Draft wording.
 */
import type { Rng } from '../core/rng';
import type { Case } from './case';
import type { Things } from './devices';
import type { Person } from './gen';
import { ownRound, type Reasons } from './own';
import { he } from './words';

/**
 * script: the note is not in her hand; side: the pistol lies by the hand she did not use; keys: locked, and no keys
 * inside; cup: somebody washed a cup after himself; plan: a thing arranged for tomorrow; late: a farewell sent after
 * the shot; steps: somebody left after it.
 */
export type SignId = 'script' | 'side' | 'keys' | 'cup' | 'plan' | 'late' | 'steps';
export interface Staged {
  signs: SignId[];
  /** The hand the watch, the mug and the pencil tell of. */
  left: boolean;
  note: string;
  plan: { what: string; at: string };
  /** The farewell in the phone: to whom, and when it was sent. */
  bye?: { to: number; at: number; text: string };
  /** Who heard the steps, or saw somebody leave. */
  walk: number[];
  /** It was a suicide after all: who can say why the odd things are so (own.ts). */
  own?: Reasons;
}

/** Stands in a neighbour's words for the steps, till it is settled whether he let himself be heard. */
export const STEPS = '{шаги}';
export const NOTES = ['Простите меня.\nЯ больше не могу.', 'Я устал{а}.\nНикого не вините.', 'Так будет лучше.\nПростите.'];
const BYES = ['Прости меня за всё.', 'Прости. Так будет лучше.', 'Не держи на меня зла.'];
export const PLANS = ['стоматолог', 'забрать пальто из химчистки', 'мастер по отоплению', 'обед с сестрой', 'окулист'];

/** Three to five of them. The keys always: he had to lock the door. `seen`: somebody looked out as he left, and that cannot be undone. */
export function signsOf(rng: Rng, o: { steps: boolean; seen: boolean; friend: boolean }): SignId[] {
  const out: SignId[] = ['keys', ...(o.seen ? ['steps' as const] : [])];
  const rest = rng.shuffle<SignId>(['script', 'script', 'side', 'cup', 'plan', ...(o.friend ? ['late' as const] : []), ...(o.steps && !o.seen ? ['steps' as const] : [])]);
  const want = rng.int(3, 5);
  for (const s of rest) if (out.length < want && !out.includes(s)) out.push(s);
  return out;
}

export function stage(rng: Rng, V: Person, o: { tk: number; heard: Map<number, string>; seen: number[]; friend: Person | null }): Staged {
  const steps = [...o.heard].filter(([, t]) => t.includes(STEPS)).map(([id]) => id);
  const signs = signsOf(rng, { steps: steps.length > 0, seen: o.seen.length > 0, friend: !!o.friend }), has = (s: SignId) => signs.includes(s);
  const text = rng.pick(BYES), after = rng.int(10, 12) * 60;
  return {
    signs, left: has('side'), note: rng.pick(NOTES).replace('{а}', he(V, '', 'а')),
    plan: { what: rng.pick(PLANS), at: `${rng.int(9, 17)}:${rng.pick(['00', '15', '30'])}` },
    ...(has('late') && o.friend && { bye: { to: o.friend.id, at: o.tk + after, text } }),
    walk: has('steps') ? [...new Set([...steps, ...o.seen])] : [],
  };
}

/** Whose hand a paper is in: 0 hers, 1 the killer's, then the others with a reason. closeup.ts writes each its own way. */
export const writerOf = (k: Case, p: Person): number => (p === k.victim ? 0 : p === k.killer ? 1 : 2 + Math.max(0, k.suspects.filter((s) => !s.killer).findIndex((s) => s.p === p)));

// ---- what does not fit ----

const witness = (key: string) => { const m = /^talk:(\d+):saw(?::|$)/.exec(key); return m ? Number(m[1]) : null; };
/** The pairs of notes that cannot both be, by their keys. `heard`, `walk`: the words of those who heard the shot, or the steps. */
const PAIRS: Record<SignId, [string, string][]> = {
  script: [['paper:farewell', 'paper:shopping']],
  side: [['weapon', 'body'], ['weapon', 'paper:mug']],
  keys: [['patrol', 'door'], ['door', 'body'], ['patrol', 'body']],
  cup: [['washed', 'paper:mug'], ['washed', 'patrol']],
  plan: [['paper:farewell', 'paper:plan'], ['phone:bye', 'paper:plan']],
  late: [['phone:bye', 'heard'], ['phone:bye', 'patrol']],
  steps: [['walk', 'patrol'], ['walk', 'paper:farewell'], ['walk', 'door']],
};
export function unfit(k: Case, a: string, b: string): SignId | null {
  const s = k.staged;
  if (!s) return null;
  const is = (key: string, want: string) => {
    const w = witness(key);
    return want === 'heard' ? w !== null && k.heard.has(w) : want === 'walk' ? w !== null && s.walk.includes(w) : key === want;
  };
  return s.signs.find((id) => PAIRS[id].some(([x, y]) => (is(a, x) && is(b, y)) || (is(b, x) && is(a, y)))) ?? null;
}
/** Harris on the two he was told. */
export const AGREED: Record<SignId, (V: Person) => string> = {
  script: (V) => `Записку писал${he(V, ' не он', 'а не она')}. Тогда кто?`,
  side: (V) => `${he(V, 'Он был левша', 'Она была левша')}, а пистолет справа. Кто-то положил его и не подумал.`,
  keys: () => 'Заперто, а ключей внутри нет. Значит, они ушли вместе с кем-то.',
  cup: () => 'Кто-то пил чай и вымыл за собой чашку. Вежливый гость.',
  plan: (V) => `${he(V, 'Он собирался', 'Она собиралась')} жить дальше, хотя бы до завтра. Мне этого хватит.`,
  late: () => 'Сообщение ушло после выстрела. Мёртвые не пишут.',
  steps: (V) => `Кто-то вышел оттуда уже после выстрела. ${he(V, 'Он', 'Она')} там ${he(V, 'был не один', 'была не одна')}.`,
};

// ---- the words of the scene ----

const side = (left: boolean) => (left ? 'левом' : 'правом');
/** A watch is worn on the other hand. */
export const wristOf = (s: Staged) => ` На ${side(!s.left)} запястье часы. В карманах ничего, кроме платка.`;
export const mugOf = (s: Staged) => (s.left ? 'Кружка чая, выпита наполовину. Стоит ручкой влево, карандаш лежит слева.' : 'Кружка чая, выпита наполовину. Стоит ручкой вправо, карандаш лежит справа.');
export const patrolSays = (k: Case, who: string) => `Вызов в {t}. Звонил${he(k.caller, '', 'а')} ${who}: слышал${he(k.caller, '', 'а')} один хлопок. Дверь была заперта, открыл слесарь. Внутри ${he(k.victim, 'мёртвый мужчина', 'мёртвая женщина')}, больше никого. Рядом пистолет, есть записка. Похоже, ${he(k.victim, 'сам', 'сама')}.`;
export const DOOR = 'Замок цел, следов взлома нет. Защёлки нет: чтобы закрыть, нужен ключ. Крючок для ключей у двери пуст.';
/** Locked from the inside: nothing odd about it. */
const INSIDE = 'Замок цел, следов взлома нет. Заперто изнутри, ключ в замке.';
export const doorOf = (s: Staged) => (s.signs.includes('keys') ? DOOR : INSIDE);
export const PISTOL = 'Пистолет на полу, у правой руки. Девятый калибр, номер спилен.';

// ---- the laboratory ----

export const roundOf = (V: Person, own = false) => own ? ownRound(V) : `Пистолет: номер спилен, по базам его не найти. На рукоятке пальцы ${he(V, 'погибшего', 'погибшей')}. На патроне в магазине чужой отпечаток, неполный. Для сравнения нужны пальцы того, кто заряжал.`;
export const roundSays = (k: Case, p: Person) => (k.staged!.own ? 'Отпечатков этого человека на пистолете и патронах нет.' : p === k.killer ? 'Отпечаток на патроне совпадает: большой палец правой руки. Пистолет заряжал этот человек.' : 'Отпечаток на патроне не совпадает.');
export function scriptSays(k: Case, p: Person): string {
  if (!k.staged!.signs.includes('script')) return `Почерк, ${p.name}: записка написана рукой ${he(k.victim, 'погибшего', 'погибшей')}.${k.staged!.own ? '' : ' Похоже, это строки из старого письма.'}`;
  return p === k.killer ? `Почерк, ${p.name}: та же рука, что в записке. Те же наклон, нажим и буква «т».` : `Почерк, ${p.name}: записку писал другой человек.`;
}

/** Every one of them can be found where it is said to be. */
export function shownIn(k: Case, T: Things): boolean {
  const keys = new Set([...T.spots.flatMap((s) => s.items.map((i) => i.ev?.key)), ...(T.phone?.chats.flatMap((c) => c.ev?.map((e) => e.key)) ?? []), 'patrol', 'door', 'body', 'weapon', ...(k.clues.some((c) => c.kind === 'washed') ? ['washed'] : [])]);
  const there = (key: string) => (key === 'heard' ? k.heard.size > 0 : key === 'walk' ? k.staged!.walk.length > 0 : keys.has(key));
  return k.staged!.signs.every((id) => PAIRS[id].some(([a, b]) => there(a) && there(b)));
}
