/**
 * The killer's hand: how he did it, and what a man like him leaves behind. His nature is the one he is
 * questioned by (grill.ts): the hot one quarrels at the door and leaves his fingers everywhere, the scared one
 * drops something of his own, the sly one washes his cup and takes the phone, the cold one comes in gloves.
 * With what he killed decides the rest: a thing of the house keeps fibres of his sleeve, a gun leaves a case on
 * the floor, his own knife goes home with him.
 *
 * It only chooses; case.ts lays it out, prints.ts and devices.ts go by it. Whatever is chosen leaves at least two
 * things that show his touch (`touches`), so no case hangs on one.
 */
import { Rng } from '../core/rng';
import { armed } from './danger';
import type { City, Person } from './gen';
import { kindOf, type Kind } from './grill';
import { WEAR, wearOf, type Wear } from './wear';
import { he } from './words';

/** house — with a thing that was there; blade — a knife of his own, taken away; gun; cord — strangled. */
export type Way = 'house' | 'blade' | 'gun' | 'cord';
export type WeaponId = 'knife' | 'statue' | 'hammer' | 'bottle' | 'cord' | 'blade' | 'pistol';
/** What a coat loses in a struggle, by what it is done up with. */
export type Torn = 'button' | 'slider' | 'lace';

export interface Hand {
  kind: Kind; way: Way; weapon: WeaponId;
  /** Threads of his sleeve on what he killed with. */
  fibres: boolean;
  /** His skin under the victim's nails. */
  nails: boolean;
  /** What tells of a guest: two cups; one of them washed; no more than a wet sole by the door. */
  guest: 'cups' | 'washed' | 'print';
  /** A wet sole by the door, whatever else the guest left. */
  print: boolean;
  /** Something of his clothes torn off by the body. */
  torn: Torn | null;
  /** He went over what he had touched; or never took his gloves off. */
  wiped: boolean; gloves: boolean;
  /** The victim's phone went with him. */
  phoneGone: boolean;
  /** Nothing of his fingers is left (deck.ts); none: a case from before the cards, where it was left to chance. */
  clean?: boolean;
  /** Laid out as a suicide (staged.ts): the pistol lies there, and what gives him away is her keys and a round he loaded. */
  staged?: true;
  /** Nobody did it but the dead one (own.ts): there is no touch of anybody else's. */
  own?: true;
}

interface Weapon {
  name: string; cause: string;
  /** Where it had stood, for a thing of the house. */
  from: string;
  /** What is to be seen there now. */
  gap: string;
  /** The killer's own words of it, once he tells. */
  told: (p: Person) => string;
}
const a = (p: Person) => he(p, '', 'а');
export const WEAPON: Record<WeaponId, Weapon> = {
  knife: { name: 'кухонный нож', cause: 'Ножевое ранение в грудь', from: 'в подставке на кухне одного не хватает', gap: 'В подставке на кухне одно гнездо пустое.', told: (p) => `Нож взял${a(p)} там же, на кухне.` },
  statue: { name: 'бронзовая статуэтка', cause: 'Удар тяжёлым предметом по голове', from: 'стояла в комнате', gap: 'На полке в комнате пустое место.', told: (p) => `На полке стояла статуэтка, бронзовая. Я ударил${a(p)} ею.` },
  hammer: { name: 'молоток', cause: 'Удар тяжёлым предметом по голове', from: 'ящик с инструментами в прихожей открыт', gap: 'Ящик с инструментами в прихожей открыт.', told: (p) => `В прихожей стоял ящик с инструментами. Я взял${a(p)} молоток.` },
  bottle: { name: 'винная бутылка', cause: 'Удар тяжёлым предметом по голове', from: 'такие же стоят на кухне', gap: 'На кухне стоят такие же.', told: (p) => `На столе была бутылка. Я ударил${a(p)} бутылкой.` },
  cord: { name: 'шнур от торшера', cause: 'Удушение, на шее след шнура', from: 'торшер в комнате без провода', gap: 'Торшер в комнате без провода.', told: (p) => `Шнур я вырвал${a(p)} из торшера. Дальше всё было быстро.` },
  blade: { name: 'складной нож', cause: 'Ножевое ранение в грудь', from: '', gap: '', told: (p) => `Нож был мой. Я ${he(p, 'унёс', 'унесла')} его с собой.` },
  pistol: { name: 'пистолет', cause: 'Огнестрельное ранение в грудь', from: '', gap: '', told: (p) => `Выстрелил${a(p)} один раз. Гильзу искал${a(p)}, не ${he(p, 'нашёл', 'нашла')}.` },
};
export const HOUSE: WeaponId[] = ['knife', 'statue', 'hammer', 'bottle'];

/** How each nature goes about it; `gun` counts only for one who has a gun. For cases from before the cards: those have theirs in cards.ts. */
const WAYS: Record<Kind, Record<Way, number>> = {
  hot: { house: 8, cord: 2, blade: 1, gun: 7 },
  soft: { house: 7, cord: 3, blade: 0, gun: 5 },
  sly: { house: 2, cord: 4, blade: 3, gun: 5 },
  cold: { house: 2, cord: 3, blade: 5, gun: 7 },
  gang: { house: 3, cord: 0, blade: 5, gun: 12 },
};

export function tornOf(p: Person): Torn {
  const w = WEAR[p.genome.clothes as Wear] ? (p.genome.clothes as Wear) : 'coat', cloth = wearOf(p).cloth;
  return w === 'hoodie' ? 'lace' : w === 'zip' || cloth === 'nylon' ? 'slider' : 'button';
}
export const TORN: Record<Torn, { name: string; what: string; gone: string }> = {
  button: { name: 'оторванная пуговица', what: 'Пуговица, вырвана с нитками', gone: 'не хватает пуговицы' },
  slider: { name: 'бегунок от молнии', what: 'Бегунок от молнии, погнут и сорван', gone: 'на молнии нет бегунка' },
  lace: { name: 'обрывок шнурка', what: 'Обрывок шнурка от капюшона', gone: 'шнурок капюшона оборван' },
};

/** The things that show his touch: to each there is something of his to lay beside it. */
export function touches(h: Hand): string[] {
  if (h.own) return [];
  if (h.staged) return ['keys', 'round'];
  return [h.fibres && 'fibres', h.nails && 'nails', h.guest === 'cups' && 'cups', h.print && 'print', h.torn && 'torn', h.way === 'gun' && 'gun', h.way === 'blade' && 'blade'].filter((x): x is string => !!x);
}

/** As it was before the hands were told apart: the first case, and the cases of old saves. */
export const plainHand = (kind: Kind, weapon: WeaponId, stranger: boolean): Hand =>
  ({ kind, way: 'house', weapon, fibres: true, nails: true, guest: stranger ? 'print' : 'cups', print: stranger, torn: null, wiped: false, gloves: false, phoneGone: false });

/** Before the cards (now: `handsBy` in deck.ts): the ways he might have done it, the likeliest for him first; the last always leaves the most to go by. */
export function handsOf(city: City, K: Person, n: number, motive: string, stranger: boolean): Hand[] {
  const rng = new Rng(city.seed * 6151 + n * 3571 + K.id * 17), kind = kindOf(K, motive);
  const gun = armed(city, K, n), left = new Map((Object.keys(WAYS[kind]) as Way[]).filter((w) => WAYS[kind][w] && (w !== 'gun' || gun)).map((w) => [w, WAYS[kind][w]]));
  const out: Hand[] = [];
  while (left.size) {
    let r = rng.next() * [...left.values()].reduce((s, x) => s + x, 0);
    const way = [...left].find(([, x]) => (r -= x) < 0)?.[0] ?? [...left.keys()][0];
    left.delete(way);
    out.push(handOf(rng, K, kind, way, stranger));
  }
  out.push({ ...plainHand(kind, rng.pick(HOUSE), stranger) });
  return out;
}

function handOf(rng: Rng, K: Person, kind: Kind, way: Way, stranger: boolean): Hand {
  const weapon = way === 'house' ? rng.pick(HOUSE) : way === 'gun' ? 'pistol' : way;
  const guest = stranger || kind === 'cold' || kind === 'gang' || kind === 'hot' ? 'print' : kind === 'sly' ? 'washed' : 'cups';
  const h: Hand = {
    kind, way, weapon, guest, print: guest === 'print',
    fibres: way === 'house' || way === 'cord',
    // Shot from across the room, or taken unawares: no struggle.
    nails: way !== 'gun' && !(kind === 'cold' && rng.next() < 0.5),
    torn: way !== 'gun' && rng.next() < (kind === 'soft' ? 0.7 : kind === 'hot' ? 0.4 : 0.1) ? tornOf(K) : null,
    wiped: kind === 'sly', gloves: kind === 'cold' && !stranger,
    phoneGone: kind === 'sly' && rng.next() < 0.6,
  };
  if (touches(h).length < 2) h.print = true;
  return h;
}

/** What came through the wall, after «Около 22:05 за стеной —». */
export function noiseOf(h: Hand): string {
  const row = h.kind === 'hot' ? 'ругались двое, всё громче, потом ' : '';
  if (h.way === 'gun') return `${row}хлопок, громкий, как выстрел, и сразу тихо.`;
  if (h.way === 'cord') return `${row}возня, что-то упало и разбилось, и сразу тихо.`;
  return !h.nails ? row + 'глухой удар, что-то тяжело упало, и больше ни звука.' : `${row}крик, потом что-то тяжело упало.`;
}

/** With what, as far as it can be seen without a weapon there; null — it lies there itself. */
export const goneWeapon = (h: Hand, street = false): string | null => (street ? 'Пистолет: на снегу три гильзы. Самого пистолета нет.' : h.way === 'gun' ? 'Пистолет: на полу гильза. Самого пистолета нет.' : h.way === 'blade' ? 'Нож. Его здесь нет: убийца унёс его с собой.' : null);

/** What the autopsy adds of the weapon that is not there. */
export const woundOf = (h: Hand, street = false, staged = false): string | null => (staged ? 'Пуля из того пистолета, что лежал рядом. А на руках следов выстрела нет. Стрелял кто-то другой.' : street ? 'Пуля девятого калибра, я её достала. Стреляли шагов с пяти, от гильз. Найдёте пистолет, лаборатория скажет, тот ли.' : h.way === 'gun' ? 'Пуля девятого калибра, я её достала. Стреляли с пары шагов. Найдёте пистолет, лаборатория скажет, тот ли.'
  : h.way === 'blade' ? 'Клинок узкий, сантиметров десять, у острия зазубрина. Это не кухонный нож. Такие носят в кармане.' : null);
