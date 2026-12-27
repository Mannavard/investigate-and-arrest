/**
 * The cards a case is put together from: a frame, a motive, the killer's nature, the way he did it, and what the
 * innocent hide. A card says what it gives and what it takes away; which evidence there is comes of the hand dealt
 * (docs/case-schema.md, part 2). Nobody writes a set of evidence by hand.
 *
 * Only what the cards are. Dealing and weighing them: deck.ts. The frames, which also say whom to cast: frames.ts.
 */
import type { Motive } from './case';
import type { Way } from './hand';
import type { Kind } from './grill';
import type { ProofBy, SecretKind } from './secret';

/** Where a reason is seen (`phone`, given by a frame: her phone lies there at all): a paper, the phone, people's talk, her bank. */
export type Place4 = 'paper' | 'phone' | 'talk' | 'bank';
/** What shows he was near: a passer-by, a neighbour at the window or the spyhole, a camera, his own at home («he was out»). */
export type Near = 'street' | 'window' | 'camera' | 'kin';
/** What shows his touch: the same words as `touches` in hand.ts, and his fingers. */
export type Touch = 'fibres' | 'nails' | 'cups' | 'print' | 'torn' | 'gun' | 'blade' | 'fingers'
  // Of a staged suicide (staged.ts): the victim's keys at his home, his finger on a round, his hand in the note.
  | 'keys' | 'round' | 'script';
export type Sign = Place4 | Near | Touch;
export const NEAR: Near[] = ['street', 'window', 'camera', 'kin'];

export interface Card<Id extends string = string> {
  id: Id;
  name: string;
  /** What it brings, and how likely (1 — always). */
  gives: Partial<Record<Sign, number>>;
  /** What it does away with, whatever the others bring, and how likely. */
  takes: Partial<Record<Sign, number>>;
  /** How often it comes up beside the others of its row. */
  weight: number;
  /** The number of the deck it came with (deck.ts): a case begun with an earlier one is not dealt it. */
  since: number;
}

// ---- why ----

/** `seen`: where it shows, the likeliest places first; a case takes the first two there are. */
export interface MotiveCard extends Card<Motive> { seen: Place4[] }
const why = (id: Motive, name: string, seen: Place4[]): MotiveCard => ({ id, name, seen, gives: { [seen[0]]: 1, [seen[1]]: 1 }, takes: {}, weight: 1, since: 3 });
export const MOTIVE_CARDS: Record<Motive, MotiveCard> = {
  debt: why('debt', 'Долг', ['paper', 'bank', 'talk']),
  work: why('work', 'Работа', ['paper', 'talk', 'phone']),
  ex: why('ex', 'Развод', ['paper', 'talk', 'phone']),
  heir: why('heir', 'Наследство', ['paper', 'bank', 'talk']),
  partner: why('partner', 'Компаньон', ['paper', 'bank', 'talk']),
  grudge: why('grudge', 'Ссора', ['talk', 'phone', 'paper']),
  jealous: why('jealous', 'Ревность', ['phone', 'talk', 'paper']),
  gang: why('gang', 'Банда', ['phone', 'talk', 'paper']),
};

// ---- who he is ----

/** `guest`: what tells of a guest at all (hand.ts). `ways`: how each of them goes about it; `gun` only for one who has a gun. */
export interface NatureCard extends Card<Kind> { guest: 'cups' | 'washed' | 'print'; ways: Partial<Record<Way, number>> }
export const NATURES: Record<Kind, NatureCard> = {
  hot: { id: 'hot', name: 'Вспыльчивый', guest: 'print', ways: { house: 8, cord: 2, blade: 1, gun: 7 }, gives: { print: 1, fingers: 1, torn: 0.4 }, takes: { cups: 1 }, weight: 1, since: 3 },
  soft: { id: 'soft', name: 'Испуганный', guest: 'cups', ways: { house: 7, cord: 3, gun: 5 }, gives: { cups: 1, fingers: 1, torn: 0.7 }, takes: {}, weight: 1, since: 3 },
  // He has thought of it all: no quarrel, nothing under her nails, his cup washed, the handles wiped.
  sly: { id: 'sly', name: 'Расчётливый', guest: 'washed', ways: { house: 3, cord: 4, blade: 3, gun: 5 }, gives: { fingers: 1, torn: 0.1 }, takes: { cups: 1, fingers: 0.85, nails: 0.8, phone: 0.5 }, weight: 7, since: 3 },
  cold: { id: 'cold', name: 'Хладнокровный', guest: 'print', ways: { house: 2, cord: 3, blade: 5, gun: 7 }, gives: { print: 1, fingers: 1, torn: 0.1 }, takes: { cups: 1, fingers: 0.7, nails: 0.5 }, weight: 4, since: 3 },
  gang: { id: 'gang', name: 'Бандит', guest: 'print', ways: { house: 3, blade: 5, gun: 12 }, gives: { print: 1, fingers: 1, torn: 0.1 }, takes: { cups: 1 }, weight: 0.8, since: 3 },
};

// ---- how ----

export const WAY_CARDS: Record<Way, Card<Way>> = {
  house: { id: 'house', name: 'Что попалось под руку', gives: { fibres: 1, nails: 1 }, takes: {}, weight: 1, since: 3 },
  cord: { id: 'cord', name: 'Шнур', gives: { fibres: 1, nails: 1 }, takes: {}, weight: 1, since: 3 },
  blade: { id: 'blade', name: 'Свой нож', gives: { blade: 1, nails: 1 }, takes: { fibres: 1 }, weight: 1, since: 3 },
  // From across the room: no struggle.
  gun: { id: 'gun', name: 'Пистолет', gives: { gun: 1 }, takes: { fibres: 1, nails: 1, torn: 1 }, weight: 1, since: 3 },
};

// ---- what the innocent hide ----

/** `clears`: what can take the suspicion off him; two of them at least are in the case (secret.ts). */
export interface SecretCard { id: SecretKind; name: string; /** What makes him look guilty. */ gives: string; takes: Partial<Record<Sign, number>>; clears: ProofBy[]; since: number }
export const SECRET_CARDS: Record<SecretKind, SecretCard> = {
  affair: { id: 'affair', name: 'Роман', gives: 'врёт, где был', takes: {}, clears: ['cam', 'word'], since: 3 },
  visited: { id: 'visited', name: 'Был раньше', gives: 'отпечатки на месте', takes: {}, clears: ['note', 'word'], since: 3 },
  found: { id: 'found', name: 'Нашёл тело', gives: 'второй след и кошелёк дома', takes: {}, clears: ['cam', 'word', 'lab'], since: 3 },
  covers: { id: 'covers', name: 'Прикрывает близкого', gives: 'ложное алиби', takes: {}, clears: ['cam', 'word'], since: 3 },
  side: { id: 'side', name: 'Карты или подработка', gives: 'врёт, где был', takes: {}, clears: ['cam', 'word'], since: 3 },
  police: { id: 'police', name: 'Боится полиции', gives: 'отказ сдать образец', takes: {}, clears: ['base', 'word', 'cam'], since: 3 },
};

// ---- a hand of them laid together ----

/** What the cards bring between them: all that any of them gives, less all that any of them takes. `roll`: 0…1. */
export function lay(cards: Pick<Card, 'gives' | 'takes'>[], roll: () => number): Set<Sign> {
  const out = new Set<Sign>();
  for (const c of cards) for (const [s, p] of Object.entries(c.gives) as [Sign, number][]) if (roll() < p) out.add(s);
  for (const c of cards) for (const [s, p] of Object.entries(c.takes) as [Sign, number][]) if (roll() < p) out.delete(s);
  return out;
}
/** The two places a reason is seen in, of those there are in this case. `told`: people have watched it grow, and talk. */
export function placesOf(m: MotiveCard, o: { phone: boolean; told: boolean }): Place4[] {
  const all = m.seen.filter((p) => p !== 'phone' || o.phone);
  return (o.told ? ['talk' as const, ...all.filter((p) => p !== 'talk')] : all).slice(0, 2);
}
