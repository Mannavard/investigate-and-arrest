/**
 * The frames: what sort of story a case is. A frame says whom to cast as the dead and the killer, whether they knew each
 * other, and what such a story never has. All the rest is the other cards' and the city's.
 *
 * A new one is a card of its own put into FRAMES, with the deck's next number (deck.ts): nothing here is to be changed
 * for it, and the cases already begun are not dealt it.
 */
import type { Rng } from '../core/rng';
import type { Card } from './cards';
import type { Case, Motive } from './case';
import type { City, Person } from './gen';
import { kindOf } from './grill';
import { dealHeld } from './held';
import { dealHidden } from './hidden';
import { dealLost } from './lost';

/** Whom a frame may choose from tonight. The lists are made when they are first asked for. */
export interface Casting {
  city: City; rng: Rng;
  /** Those with a reason, the strongest first, each with someone who is alone at home. */
  feuds(): Iterable<Cast>;
  /** Those who live alone, and with each a few who could have come; `unknown`: only people she has nothing to do with. */
  callers(unknown: boolean): Iterable<Cast>;
  /** Those who live alone and see nobody tonight: `K` is the same person. */
  alone(): Iterable<Cast>;
  /** Those who live alone and come home late, and with each a few in need of money who have nothing to do with her. */
  burglars(): Iterable<Cast>;
  /** Those out in front of their gang's place tonight, and with each a few armed men of the gang they are at war with. */
  shooters(): Iterable<Cast>;
}
/** `m`: his reason, or null: none known, or none at all. `comes`: when she comes home, and he is there already. */
export interface Cast { V: Person; K: Person; m: Motive | null; comes?: number }

export interface Frame extends Card {
  /** They had nothing to do with each other: he is not among those with a reason, and all of those are innocent. */
  stranger: boolean;
  /** It happens out in the street, not at the victim's home (street.ts). */
  street?: true;
  /** To the detective it is the same call as this other one: the two never come one after the other. */
  like?: string;
  cast(o: Casting): Iterable<Cast>;
  /** Made whole by its own file, of the town as it was two nights ago; null: there is nobody for it here. */
  deal?(city: City, n: number, then: () => City): Case | null;
}

/** Somebody of her own came to talk it out. */
const quarrel: Frame = {
  id: 'quarrel', name: 'Ссора дома', stranger: false, gives: { phone: 1 }, takes: {}, weight: 2, since: 3,
  *cast(o) { yield* o.feuds(); yield* o.callers(false); },
};
/** A man off the street, on a pretext: no reason, no cup, and her phone may go with him; the street shows him. */
const stranger: Frame = {
  id: 'stranger', name: 'Незнакомец', stranger: true, gives: { phone: 1, print: 1 }, takes: { cups: 1, phone: 0.4 }, weight: 1, since: 3,
  cast: (o) => o.callers(true),
};

/** A thief took the flat for empty, and she came home: nobody had a reason. The things he took lead to him, and so do the cameras (loot.ts). */
const robbery: Frame = {
  id: 'robbery', name: 'Ограбление пошло не так', stranger: true, gives: { print: 1 }, takes: { cups: 1, phone: 1 }, weight: 1, since: 4,
  cast: (o) => o.burglars(),
};

/** A gang's man shot in front of the place his own gather at: nobody says a word, and what lies on the pavement has to do (street.ts). */
const gang: Frame = {
  id: 'gang', name: 'Расправа банды', stranger: false, street: true, gives: { print: 1, phone: 1 }, takes: { cups: 1, fibres: 1, nails: 1, torn: 1 }, weight: 1, since: 5,
  cast: (o) => o.shooters(),
};

/** A calm one of her own laid it out as a suicide, and it is called in as one: what does not fit is for the detective to see (staged.ts). */
const staged: Frame = {
  id: 'staged', name: 'Подстроенное самоубийство', stranger: false, gives: { phone: 1, keys: 1, round: 1 }, takes: { cups: 1, fibres: 1, nails: 1, torn: 1, print: 1, gun: 1, fingers: 1 }, weight: 1, since: 6,
  *cast(o) {
    const calm = (K: Person, m: Motive) => ['sly', 'cold'].includes(kindOf(K, m));
    for (const c of o.feuds()) if (c.m && calm(c.K, c.m)) yield c;
    // Few towns have such a pair tonight: then an old debt nobody knew of.
    for (const c of o.callers(false)) if (calm(c.K, 'debt') && c.K.traits.greed > 0.45 && !c.V.links.some((l) => l.to === c.K.id)) yield { ...c, m: 'debt' };
  },
};

/** The same call, and it was a suicide: one in four of them. What is odd about it somebody next door can explain (own.ts). */
const own: Frame = {
  id: 'own', name: 'Самоубийство', stranger: false, like: 'staged', gives: {}, takes: {}, weight: 1 / 3, since: 7,
  cast: (o) => o.alone(),
};

/** Killed at home like in a quarrel, then taken to a park on a sled: first find where she lived (moved.ts, trace.ts). A shot would have woken the house, and a cord leaves no blood to tell the two places apart. */
const moved: Frame = {
  id: 'moved', name: 'Тело перенесли', stranger: false, gives: { phone: 1 }, takes: { gun: 1 }, weight: 1, since: 8,
  *cast(o) { yield* o.feuds(); yield* o.callers(false); },
};

/** Somebody is missing: one call, and three ways it can end, each about as likely (lost.ts, hidden.ts, held.ts): a town has fewer who could come to the second, so it is worth more. Nothing of the other cards is in it. */
const gone = (id: string, name: string, deal: Frame['deal'], like?: string, weight = 1 / 3): Frame => ({ id, name, stranger: false, ...(like && { like }), gives: {}, takes: {}, weight, since: 10, cast: () => [], deal });
const lost = gone('lost', 'Пропал: ушёл сам', dealLost), hidden = gone('hidden', 'Пропал: убит и спрятан', dealHidden, 'lost', 0.5), held = gone('held', 'Пропал: удерживают', dealHeld, 'lost');

export const FRAMES: Frame[] = [quarrel, stranger, robbery, gang, staged, own, moved, lost, hidden, held];
/** By its own name, or the lab's word for the first of them. */
export const frameOf = (id: string): Frame | undefined => FRAMES.find((f) => f.id === (id === 'known' ? 'quarrel' : id));
